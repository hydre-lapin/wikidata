(() => {
  if (window.__wmAveragePriceBridgeInstalled) return;
  window.__wmAveragePriceBridgeInstalled = true;

  const registry = window.__wmBridgeFeatures || {};
  const runtime = {};
  window.__wmAverageBridgeRuntime = runtime;

  runtime.core = registry.bridgeCore.create();
  runtime.collection = registry.bridgeCollection.create(runtime);
  runtime.intercept = registry.bridgeIntercept.create(runtime);
  runtime.marketplace = registry.bridgeMarketplace.create(runtime);
  runtime.prices = registry.bridgePrices.create(runtime);

  console.debug('[WM Average] pont de prix local installé');
})();

