(() => {
  const registry = window.__wmBridgeFeatures ||= {};
  const RARITIES = ['L', 'UR', 'SR', 'R', 'PC', 'C'];

  function weekStartParis(date) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    const day = new Date(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day)));
    day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
    return day.toISOString().slice(0, 10);
  }

  function validPrice(value) {
    return (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) &&
      Number.isFinite(Number(value)) && Number(value) >= 0;
  }

  function weeklyAverages(json) {
    const computedAt = Date.parse(json?.computed_at);
    const referenceDate = Number.isFinite(computedAt) && computedAt > 0 && computedAt < Date.now()
      ? new Date(computedAt)
      : new Date();
    const currentWeek = weekStartParis(referenceDate);
    const averages = {};

    if (json?.by_rarity && typeof json.by_rarity === 'object' && !Array.isArray(json.by_rarity)) {
      for (const [rarity, entry] of Object.entries(json.by_rarity)) {
        if (!RARITIES.includes(rarity) || !Array.isArray(entry?.weekly)) continue;
        const latest = entry.weekly
          .filter((week) => week?.start && week.start <= currentWeek && validPrice(week.avg))
          .sort((a, b) => a.start.localeCompare(b.start))
          .at(-1);
        if (latest) averages[rarity] = Math.max(1, Math.round(Number(latest.avg)));
      }
      return averages;
    }

    // Compatibilité avec l'ancienne réponse /sales : grouper par semaine de Paris
    // au lieu de mélanger les cinq dernières ventes de plusieurs semaines.
    if (Array.isArray(json?.recent)) {
      const byRarity = new Map();
      for (const sale of json.recent) {
        const rarity = sale?.rarity;
        const price = sale?.final_price;
        const settledAt = Date.parse(sale?.settled_at);
        if (!RARITIES.includes(rarity) || !validPrice(price) || !Number.isFinite(settledAt) || settledAt > referenceDate.getTime()) continue;
        const week = weekStartParis(new Date(settledAt));
        if (week > currentWeek) continue;
        if (!byRarity.has(rarity)) byRarity.set(rarity, new Map());
        const buckets = byRarity.get(rarity);
        const total = buckets.get(week) || { sum: 0, count: 0 };
        total.sum += Number(price);
        total.count += 1;
        buckets.set(week, total);
      }
      for (const [rarity, buckets] of byRarity) {
        const latestWeek = [...buckets.keys()].sort().at(-1);
        const total = buckets.get(latestWeek);
        averages[rarity] = Math.max(1, Math.round(total.sum / total.count));
      }
      return averages;
    }

    return null;
  }

  registry.bridgePrices = {
    create(runtime) {
      const { originalFetch } = runtime.core;

      window.addEventListener('wm-average-request', async (event) => {
        const { id, requestId } = event.detail || {};
        if (!id || !requestId) return;

        let lastError = null;
        let lastRetryAfterMs = 60000;
        let rateLimited = false;

        for (let attempt = 1; attempt <= 3; attempt += 1) {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 10000);
          try {
            const response = await originalFetch(
              `/api/marketplace/cards/${encodeURIComponent(id)}/price-history`,
              {
                signal: controller.signal,
                method: 'GET',
                credentials: 'include',
                headers: { accept: '*/*' }
              }
            );

            if (!response.ok) {
              const errorPayload = await response.clone().json().catch(() => null);
              const errorText = [errorPayload?.code, errorPayload?.error, errorPayload?.message]
                .filter(Boolean).join(' ');
              const automationLimited = response.status === 403 && /automation_limit|rate.?limit/i.test(errorText);
              const retryable = response.status === 429 || response.status >= 500;
              const header = response.headers.get('Retry-After');
              const seconds = Number(header);
              const delay = header == null ? 0 : (Number.isFinite(seconds) ? seconds * 1000 : Date.parse(header) - Date.now());
              rateLimited = response.status === 429 || automationLimited;
              lastRetryAfterMs = automationLimited
                ? Math.max(600000, delay || 0)
                : Math.max(60000, Math.min(300000, delay || 0));
              lastError = new Error(`HTTP ${response.status}${automationLimited ? ' automation_limit' : ''}`);

              if (!retryable || attempt >= 3) {
                throw lastError;
              }
            } else {
              const json = await response.json();
              let averages;

              if (json?.summary && typeof json.summary === 'object' && !Array.isArray(json.summary)) {
                averages = {};
                for (const [rarity, value] of Object.entries(json.summary)) {
                  if (value && RARITIES.includes(rarity) && validPrice(value.average)) {
                    averages[rarity] = Number(value.average);
                  }
                }
              } else {
                averages = weeklyAverages(json);
                if (averages === null) throw new Error('Format de l’historique des ventes invalide');
              }

              window.dispatchEvent(new CustomEvent('wm-average-response', {
                detail: {
                  requestId,
                  id,
                  ok: true,
                  title: json?.wikipedia_title || null,
                  averages
                }
              }));
              return;
            }
          } catch (error) {
            lastError = error;

            const statusMatch = String(error?.message || '').match(/HTTP\s+(\d+)/);
            const status = statusMatch ? Number(statusMatch[1]) : null;
            const retryable = status == null || (status >= 500 && status <= 599);

            if (!retryable || attempt >= 3) {
              break;
            }
          } finally {
            clearTimeout(timeout);
          }

          // Une limitation du serveur est mise en cache, sans rafale de nouvelles requêtes.
          if (rateLimited) break;
          await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
        }

        window.dispatchEvent(new CustomEvent('wm-average-response', {
          detail: {
            requestId,
            id,
            ok: false,
            retryAfterMs: lastRetryAfterMs,
            rateLimited,
            error: String(lastError?.message || lastError || 'Erreur réseau')
          }
        }));
      });


      return {};
    }
  };
})();

