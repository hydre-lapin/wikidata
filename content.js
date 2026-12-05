(() => {
  if (window.__wmAverageUiInstalled) return;
  window.__wmAverageUiInstalled = true;
  const featureRegistry = window.__wmAverageFeatures || {};
  const requiredFeatures = [
    'core', 'settings', 'priceUi', 'priceLoader', 'modalUi',
    'packs', 'ranking', 'collectionBulk', 'app'
  ];
  const missingFeatures = requiredFeatures.filter(
    (name) => typeof featureRegistry[name]?.create !== 'function'
  );
  if (missingFeatures.length) {
    console.error('[WM Average] initialisation annulée : modules manquants', missingFeatures);
    return;
  }
  const runtime = {};
  window.__wmAverageRuntime = runtime;
  runtime.core = featureRegistry.core.create();
  runtime.settings = featureRegistry.settings.create(runtime.core);
  runtime.priceUi = featureRegistry.priceUi.create(runtime);
  runtime.priceLoader = featureRegistry.priceLoader.create(runtime);
  runtime.modalUi = featureRegistry.modalUi.create();
  runtime.packs = featureRegistry.packs.create(runtime);
  runtime.ranking = featureRegistry.ranking.create(runtime);
  runtime.collectionBulk = featureRegistry.collectionBulk.create(runtime);
  runtime.app = featureRegistry.app.create(runtime);
  runtime.app.startObserver();
  console.debug('[WM Average] version locale chargée');
})();