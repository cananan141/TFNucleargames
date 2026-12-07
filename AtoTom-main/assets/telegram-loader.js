/* Load the local Telegram SDK only inside Telegram, and announce when it is ready.
   The report and player counter await this promise instead of racing SDK injection. */
(() => {
  const launch = location.hash + location.search;
  const inTelegram = /(?:^|[?#&])tgWebApp(?:Data|Platform|Version|ThemeParams|StartParam)=/i.test(launch)
    || Boolean(window.TelegramWebviewProxy || window.TelegramWebviewProxyProto || window.Telegram?.WebApp);
  window.AtoTomTelegramLaunch = inTelegram;
  if (!inTelegram) {
    window.AtoTomTelegramReady = Promise.resolve(null);
    return;
  }
  window.AtoTomTelegramReady = new Promise(resolve => {
    let settled = false;
    function complete() {
      if (settled) return;
      settled = true;
      const api = window.Telegram?.WebApp || null;
      resolve(api);
      // A fast tap may have started the game while the SDK was still loading.
      if (api?.initData && document.getElementById('game')?.classList.contains('active'))
        window.AtoTomMetrics?.start();
    }
    const sdk = document.createElement('script');
    sdk.src = 'assets/vendor/telegram-web-app.js';
    sdk.async = true;
    sdk.onload = () => {
      if (!window.Telegram?.WebApp) { complete(); return; }
      const adapter = document.createElement('script');
      adapter.src = 'assets/telegram.js?v=36';
      adapter.async = true;
      adapter.onload = complete;
      adapter.onerror = complete; // Stats can still work if viewport adapter fails.
      document.head.appendChild(adapter);
    };
    sdk.onerror = complete;
    document.head.appendChild(sdk);
  });
})();
