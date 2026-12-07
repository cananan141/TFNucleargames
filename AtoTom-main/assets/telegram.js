/* AtoTom — Telegram Mini App viewport adapter.
 * Fullscreen is requested once on mobile Telegram, never on desktop or gameplay touches.
 * Native Telegram controls are excluded via safe area + content safe area.
 */
(function () {
  'use strict';

  const root = document.documentElement;
  const webApp = () => window.Telegram && window.Telegram.WebApp;
  let lastPlaying = null;
  let fullscreenAttempted = false;

  function supports(api, version) {
    try {
      return typeof api?.isVersionAtLeast === 'function' && api.isVersionAtLeast(version);
    } catch (_) { return false; }
  }

  function measureHeight() {
    const vh = window.visualViewport?.height;
    const h = Math.floor(Math.min(window.innerHeight || Infinity, vh || Infinity));
    if (Number.isFinite(h) && h > 280) {
      root.style.setProperty('--real-app-height', h + 'px');
    }
  }

  function updateSafeArea() {
    const api = webApp();
    let top = 0;
    let bottom = 0;
    if (api?.isFullscreen) {
      const device = api.safeAreaInset || {};
      const telegram = api.contentSafeAreaInset || {};
      const deviceTop = Math.max(0, Number(device.top) || 0);
      const telegramTop = Math.max(0, Number(telegram.top) || 0);
      // The Telegram API values are authoritative when they are large enough,
      // but some clients report partial/zero insets immediately after fullscreen.
      // Reserve room for the close/menu row even before all inset events arrive.
      top = Math.max(deviceTop + telegramTop, isMobileTelegram(api) && api.platform === 'ios' ? 112 : 80);
      bottom = Math.max(0, Number(device.bottom) || 0) + Math.max(0, Number(telegram.bottom) || 0);
    }
    root.classList.toggle('iso-telegram-fullscreen', Boolean(api?.isFullscreen));
    root.style.setProperty('--ato-tg-top', top + 'px');
    root.style.setProperty('--ato-tg-bottom', bottom + 'px');
    measureHeight();
  }

  function syncVerticalSwipes() {
    const api = webApp();
    const scene = document.getElementById('game');
    if (!api || !scene || !supports(api, '7.7')) return;
    const playing = scene.classList.contains('active') || document.getElementById('result')?.classList.contains('active');
    if (lastPlaying === playing) return;
    try {
      const method = playing ? 'disableVerticalSwipes' : 'enableVerticalSwipes';
      if (typeof api[method] === 'function') {
        api[method]();
        lastPlaying = playing;
      }
    } catch (_) {
      // The Telegram gesture bridge must not block gameplay.
    }
  }

  // Telegram supplies an explicit platform name. Do not infer it from the
  // screen size: a narrow desktop window is still a desktop client.
  function isMobileTelegram(api) {
    return ['ios', 'android', 'android_x'].includes(String(api?.platform || '').toLowerCase());
  }

  function configurePresentationOnce() {
    const api = webApp();
    if (fullscreenAttempted || !api) return;
    fullscreenAttempted = true;

    if (!isMobileTelegram(api)) {
      // On desktop (tdesktop, macos, unigram) and Telegram Web, retain the
      // standard Mini App window. Leave fullscreen if an earlier build set it.
      if (api.isFullscreen && supports(api, '8.0')) {
        try { api.exitFullscreen?.(); } catch (_) { /* Client controls the window. */ }
      }
      updateSafeArea();
      return;
    }

    if (!supports(api, '8.0') || typeof api.requestFullscreen !== 'function' || api.isFullscreen) {
      updateSafeArea();
      return;
    }
    try { api.requestFullscreen(); } catch (_) { /* Fall back to the regular sheet. */ }
    // Recover if the SDK updates its inset values after fullscreenChanged.
    for (const delay of [180, 600]) setTimeout(updateSafeArea, delay);
  }

  function initialize() {
    const api = webApp();
    if (api) {
      try {
        api.ready();
        if (isMobileTelegram(api)) api.expand();
        api.setBackgroundColor?.('#fbfdff');
        api.setHeaderColor?.('#fbfdff');
      } catch (_) { /* Also works as an ordinary website. */ }
      for (const event of ['viewportChanged', 'fullscreenChanged', 'safeAreaChanged', 'contentSafeAreaChanged', 'fullscreenFailed']) {
        try { api.onEvent?.(event, updateSafeArea); } catch (_) {}
      }
      configurePresentationOnce();
      if (['tdesktop','macos','unigram'].includes(api.platform)) {
        window.addEventListener('wheel', event => {
          if (event.ctrlKey || event.metaKey) event.preventDefault();
        }, {passive:false});
        window.addEventListener('keydown', event => {
          if ((event.ctrlKey || event.metaKey) && ['Equal','Minus','Digit0','NumpadAdd','NumpadSubtract'].includes(event.code)) event.preventDefault();
        });
      }
    }
    const scene = document.getElementById('game');
    if (scene && typeof MutationObserver === 'function') {
      const observer = new MutationObserver(syncVerticalSwipes);
      for (const target of [scene, document.getElementById('result')]) {
        if (target) observer.observe(target, {attributes:true, attributeFilter:['class']});
      }
    }
    window.addEventListener('resize', updateSafeArea, {passive: true});
    window.addEventListener('orientationchange', updateSafeArea, {passive: true});
    window.visualViewport?.addEventListener('resize', updateSafeArea, {passive: true});
    updateSafeArea();
    syncVerticalSwipes();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize, {once: true});
  } else initialize();
})();
