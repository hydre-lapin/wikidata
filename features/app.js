(() => {
  const registry = window.__wmAverageFeatures ||= {};
  registry.app = {
    create(runtime) {
      const { isCollectionPage, isMarketplaceDetailPage, isMarketplacePage, isPullsPage,
        cleanupPriceCacheOnceDaily, reportError } = runtime.core;
      function renderAll() {
        runtime.settings.ensureButton();
        if (isCollectionPage()) {
          runtime.collectionBulk.ensureToolbar();
          runtime.collectionBulk.ensurePriceLegend();
          runtime.priceUi.renderVisibleCollectionCards();
        }
        if (isMarketplaceDetailPage()) runtime.priceUi.renderMarketplaceCurrent();
        if (isPullsPage()) {
          runtime.packs.ensurePullsToolbar();
          runtime.packs.renderPackRecap();
        }
      }
      let renderTimer = null;
      let previousPath = location.pathname + location.search;
      let observedMain = null;
      function routeIsSupported() {
        return isCollectionPage() || isMarketplacePage() || isPullsPage();
      }
      function handlePathChange() {
        const currentPath = location.pathname + location.search;
        if (currentPath === previousPath) return false;
        previousPath = currentPath;
        console.debug('[WM Average] navigation SPA détectée:', currentPath);
        return true;
      }
      function scheduleRender(delay = 70) {
        if (!routeIsSupported()) return;
        clearTimeout(renderTimer);
        renderTimer = setTimeout(() => {
          try { renderAll(); } catch (error) { reportError('rendu', error); }
        }, delay);
      }
      function mutationIsExtensionOwned(mutation) {
        const target = mutation?.target?.nodeType === Node.ELEMENT_NODE
          ? mutation.target : mutation?.target?.parentElement;
        return Boolean(target?.closest?.(
          '.wm-average-badge, .wm-tools-bar, .wm-modal-overlay, .wm-marketplace-average-wrap, ' +
          '.wm-pulls-tools, .wm-pulls-info, .wm-pack-recap, .wm-price-legend, ' +
          '.wm-settings-launch, .wm-settings-modal'
        ));
      }
      const mainObserver = new MutationObserver((mutations) => {
        handlePathChange();
        if (!mutations.every(mutationIsExtensionOwned)) scheduleRender();
      });
      function attachMainObserver() {
        const currentMain = document.querySelector('main');
        if (currentMain === observedMain) return;
        mainObserver.disconnect();
        observedMain = currentMain;
        if (observedMain) mainObserver.observe(observedMain, { childList: true, subtree: true });
      }
      const outsideObserver = new MutationObserver((mutations) => {
        const pathChanged = handlePathChange();
        const previousMain = observedMain;
        attachMainObserver();
        const hasOutsideChange = mutations.some((mutation) => {
          if (mutationIsExtensionOwned(mutation)) return false;
          if (!previousMain) return true;
          return !previousMain.contains(mutation.target);
        });
        if (pathChanged || hasOutsideChange || previousMain !== observedMain) scheduleRender();
      });
      function startObserver() {
        if (!document.body) { requestAnimationFrame(startObserver); return; }
        cleanupPriceCacheOnceDaily();
        attachMainObserver();
        outsideObserver.observe(document.body, { childList: true, subtree: true });
        renderAll();
      }
      window.addEventListener('popstate', () => {
        previousPath = location.pathname + location.search;
        attachMainObserver();
        scheduleRender(0);
      });
      return { startObserver };
    }
  };
})();