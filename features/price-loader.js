(() => {
  const registry = window.__wmAverageFeatures ||= {};

  registry.priceLoader = {
    create(runtime) {
      const {
        MAX_CONCURRENT, ERROR_CACHE_TTL, cardMetaById, idByTitle, cacheMemory,
        normalizeTitle, cacheKey, storageGet, storageSet, isCacheEntryValid,
        registerCards, reportError
      } = runtime.core;

      const queued = [];
      const queuedIds = new Set();
      const inFlightIds = new Set();
      const pendingByRequestId = new Map();
      const bulkPendingIds = new Set();
      let activeRequests = 0;
      let bulkBatchActive = false;
      let bulkTotal = 0;
      let cooldownUntil = 0;
      let cooldownTimer = null;
      const REQUEST_INTERVAL = 1000;
      const REQUEST_PACE_KEY = 'wm_avg_price_pace_v1';
      let lastRequestAt = 0;

      function getSharedRequestPace() {
        const pace = storageGet(REQUEST_PACE_KEY)[REQUEST_PACE_KEY];
        return pace && typeof pace === 'object' ? pace : {};
      }

      function notifyBulkProgress() {
        runtime.collectionBulk?.updateBulkProgress(bulkTotal, bulkPendingIds.size);
      }

      function loadCacheForCards(cards, { forceRarities = null, markBulk = false, priority = false } = {}) {
        registerCards(cards);
        cards = [...new Map(cards.filter((card) => card?.id && card?.title).map((card) => [card.id, card])).values()];

        const priorityIds = [];
        for (const card of cards) {
          const forceCard = Boolean(forceRarities?.has(card.rarity));
          if (forceCard) cacheMemory.delete(card.id);
          runtime.priceUi.renderKnownCard(card.id);
        }

        const keys = cards.map(({ id }) => cacheKey(id));
        const stored = storageGet(keys);
        const now = Date.now();

        if (markBulk) {
          bulkBatchActive = true;
          bulkPendingIds.clear();
          bulkTotal = cards.length;
        }

        for (const card of cards) {
          const { id } = card;
          const forceCard = Boolean(forceRarities?.has(card.rarity));
          const entry = stored[cacheKey(id)];
          const valid = !forceCard && isCacheEntryValid(entry, now);

          if (valid) {
            cacheMemory.set(id, entry);
            runtime.priceUi.renderKnownCard(id);
          } else {
            cacheMemory.delete(id);
            if (markBulk) bulkPendingIds.add(id);
            if (priority) priorityIds.push(id);
            else enqueue(id);
          }
        }

        // Les paquets viennent d'être ouverts : mettre leurs prix en tête de file
        // permet de les charger pendant que les cartes sont encore affichées.
        for (const id of priorityIds.reverse()) enqueue(id, true);

        if (markBulk) notifyBulkProgress();
        pumpQueue();

        if (markBulk && bulkBatchActive && bulkPendingIds.size === 0) {
          bulkBatchActive = false;
          runtime.collectionBulk.finishBulkLoad();
        }
      }

      function enqueue(id, priority = false) {
        const memoryEntry = cacheMemory.get(id);

        if (memoryEntry && isCacheEntryValid(memoryEntry)) return;
        if (memoryEntry) cacheMemory.delete(id);

        if (queuedIds.has(id)) {
          if (priority) {
            const queuedIndex = queued.indexOf(id);
            if (queuedIndex >= 0) {
              queued.splice(queuedIndex, 1);
              queued.unshift(id);
            }
          }
          return;
        }
        if (inFlightIds.has(id)) return;
        if (priority) queued.unshift(id);
        else queued.push(id);
        queuedIds.add(id);
      }

      function pumpQueue() {
        const now = Date.now();
        const sharedPace = getSharedRequestPace();
        const nextRequestAt = Math.max(
          cooldownUntil,
          lastRequestAt + REQUEST_INTERVAL,
          (Number(sharedPace.lastRequestAt) || 0) + REQUEST_INTERVAL,
          Number(sharedPace.cooldownUntil) || 0
        );
        if (now < nextRequestAt) {
          if (!cooldownTimer) cooldownTimer = setTimeout(() => {
            cooldownTimer = null;
            pumpQueue();
          }, nextRequestAt - now);
          return;
        }
        while (activeRequests < MAX_CONCURRENT && queued.length > 0) {
          const id = queued.shift();
          queuedIds.delete(id);

          const memoryEntry = cacheMemory.get(id);
          if (memoryEntry && isCacheEntryValid(memoryEntry)) continue;
          if (memoryEntry) cacheMemory.delete(id);

          if (inFlightIds.has(id)) continue;
          lastRequestAt = Date.now();
          storageSet({ [REQUEST_PACE_KEY]: { ...getSharedRequestPace(), lastRequestAt } });
          requestAverage(id);
        }
      }

      function requestAverage(id) {
        activeRequests += 1;
        inFlightIds.add(id);

        const requestId = `${id}:${Date.now()}:${Math.random().toString(36).slice(2)}`;
        const timer = setTimeout(() => finishRequest({
          requestId, id, ok: false, error: 'Délai de chargement des prix dépassé'
        }), 45000);
        pendingByRequestId.set(requestId, { id, timer });

        window.dispatchEvent(new CustomEvent('wm-average-request', {
          detail: { id, requestId }
        }));
      }

      function finishRequest(detail) {
        const pending = pendingByRequestId.get(detail.requestId);
        // Une réponse tardive ou inconnue ne doit pas libérer un autre emplacement.
        if (!pending) return;
        const { id, timer } = pending;
        clearTimeout(timer);

        pendingByRequestId.delete(detail.requestId);
        inFlightIds.delete(id);
        activeRequests = Math.max(0, activeRequests - 1);

        const entry = {
          fetchedAt: Date.now(),
          averages: detail.ok ? (detail.averages || {}) : {},
          ok: Boolean(detail.ok),
          retryAfterMs: detail.ok ? null : (Number(detail.retryAfterMs) || ERROR_CACHE_TTL)
        };

        if (detail.title) {
          const oldMeta = cardMetaById.get(id) || { id };
          const updatedMeta = { ...oldMeta, title: detail.title };
          cardMetaById.set(id, updatedMeta);
          idByTitle.set(normalizeTitle(detail.title), id);
        }

        if (detail.rateLimited) {
          cooldownUntil = Math.max(cooldownUntil, Date.now() + entry.retryAfterMs);
          storageSet({
            [REQUEST_PACE_KEY]: {
              ...getSharedRequestPace(),
              cooldownUntil
            }
          });
        }
        cacheMemory.set(id, entry);
        storageSet({ [cacheKey(id)]: entry });
        try {
          runtime.priceUi.renderKnownCard(id);
        } catch (error) {
          reportError('rendu prix', error);
        }

        if (bulkPendingIds.delete(id)) {
          notifyBulkProgress();
          if (bulkBatchActive && bulkPendingIds.size === 0) {
            bulkBatchActive = false;
            runtime.collectionBulk.finishBulkLoad();
          }
        }

        if (!detail.ok) {
          console.debug('[WM Average] échec temporaire mis en cache 60 s', id, detail.error);
        }

        pumpQueue();
      }


      window.addEventListener('wm-average-response', (event) => {
        try {
          finishRequest(event.detail || {});
        } catch (error) {
          reportError('réponse', error);
        }
      });


      function isPending(id) {
        return queuedIds.has(id) || inFlightIds.has(id);
      }

      return { loadCacheForCards, isPending };
    }
  };
})();


