(() => {
  const registry = window.__wmBridgeFeatures ||= {};
  registry.bridgeIntercept = {
    create(runtime) {
      const {
        originalFetch, emitCollection, isMarketplaceDetailApi, isMarketplaceMineApi,
        isPacksOpenApi, emitMarketplaceDetail, emitMostRecentWonAuctionCard,
        emitPackOpened
      } = runtime.core;

      function observeResponse(response, url) {
        if (!response?.ok || !url) return;
        try {
          if (url.includes('/api/my-collection')) {
            response.clone().json().then(emitCollection).catch(() => {});
          } else if (isMarketplaceMineApi(url)) {
            response.clone().json().then(emitMostRecentWonAuctionCard).catch(() => {});
          } else if (isMarketplaceDetailApi(url)) {
            response.clone().json().then(emitMarketplaceDetail).catch(() => {});
          } else if (isPacksOpenApi(url)) {
            response.clone().json().then(emitPackOpened).catch(() => {});
          }
        } catch (_) {}
      }

      window.fetch = (...args) => {
        const input = args[0];
        const url = typeof input === 'string' ? input : input?.url;
        const fetchPromise = originalFetch(...args);
        fetchPromise.then((response) => observeResponse(response, url)).catch(() => {
          // Ne pas transformer une erreur réseau du site en erreur de l'extension.
        });
        return fetchPromise;
      };

      const OriginalXHR = window.XMLHttpRequest;
      if (OriginalXHR) {
        const origOpen = OriginalXHR.prototype.open;
        const origSend = OriginalXHR.prototype.send;
        OriginalXHR.prototype.open = function(method, url, ...rest) {
          this.__wmUrl = typeof url === 'string' ? url : String(url || '');
          return origOpen.call(this, method, url, ...rest);
        };
        OriginalXHR.prototype.send = function(...args) {
          const url = this.__wmUrl;
          if (url && (
            url.includes('/api/my-collection') ||
            isMarketplaceMineApi(url) ||
            isMarketplaceDetailApi(url) ||
            isPacksOpenApi(url)
          )) {
            this.addEventListener('load', () => {
              if (this.status < 200 || this.status >= 300) return;
              try {
                const json = JSON.parse(this.responseText);
                if (url.includes('/api/my-collection')) emitCollection(json);
                else if (isMarketplaceMineApi(url)) emitMostRecentWonAuctionCard(json);
                else if (isMarketplaceDetailApi(url)) emitMarketplaceDetail(json);
                else if (isPacksOpenApi(url)) emitPackOpened(json);
              } catch (_) {}
            }, { once: true });
          }
          return origSend.apply(this, args);
        };
      }

      window.addEventListener('wm-average-load-all-collection', (event) => {
        const requestId = event.detail?.requestId;
        if (!requestId) return;
        const selectedRarities = Array.isArray(event.detail?.selectedRarities)
          ? event.detail.selectedRarities : [];
        runtime.collection.fetchAllCollection(requestId, selectedRarities);
      });
      window.addEventListener('wm-average-load-tag-cards', (event) => {
        const { requestId, tagId } = event.detail || {};
        if (requestId && tagId) runtime.collection.fetchTagCards(requestId, String(tagId));
      });
      window.addEventListener('wm-average-load-starred-cards', (event) => {
        const requestId = event.detail?.requestId;
        if (requestId) runtime.collection.fetchStarredCards(requestId);
      });
      window.addEventListener('wm-average-load-tag-options', (event) => {
        const requestId = event.detail?.requestId;
        if (requestId) runtime.collection.fetchTagOptions(requestId);
      });

      return {};
    }
  };
})();
