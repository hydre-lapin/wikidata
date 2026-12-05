function getExtensionRuntime() {
  return (typeof browser !== 'undefined' && browser?.runtime)
    ? browser.runtime
    : (typeof chrome !== 'undefined' && chrome?.runtime)
      ? chrome.runtime
      : null;
}
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  (() => {
    if (window.__wmAverageBootstrapInjected) return;
    window.__wmAverageBootstrapInjected = true;
    const extensionRuntime = getExtensionRuntime();
    if (!extensionRuntime?.getURL) return;
    document.documentElement.dataset.wmExtensionVersion =
      extensionRuntime.getManifest?.().version || 'unknown';
    const paths = [
      'bridge/core.js', 'bridge/collection.js', 'bridge/intercept.js',
      'bridge/marketplace.js', 'bridge/prices.js',
      'page-bridge.js',
      'features/core.js', 'features/settings.js', 'features/price-ui.js',
      'features/price-loader.js', 'features/modal-ui.js', 'features/packs.js',
      'features/ranking.js', 'features/collection-bulk.js', 'features/app.js',
      'content.js'
    ];
    const parent = document.head || document.documentElement;
    const injectScript = (path) => new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = extensionRuntime.getURL(path);
      script.async = false;
      script.dataset.wmAverageInjected = '1';
      script.addEventListener('load', () => resolve(), { once: true });
      script.addEventListener('error', () => reject(new Error('Impossible de charger ' + path)), { once: true });
      parent.appendChild(script);
    });
    (async () => {
      try {
        for (const path of paths) await injectScript(path);
      } catch (error) {
        console.error('[WM Average] chargement interrompu', error);
      }
    })();
  })();
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { getExtensionRuntime };
}
