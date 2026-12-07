// Record a Telegram account or a browser profile only after a game starts. Failures never block play.
(() => {
  const storageKey = 'science-games:sipm:browser:v1';
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  let pending = false, lastRecorded = 0;
  function browserId() {
    let id = localStorage.getItem(storageKey);
    if (!uuid.test(id)) {
      id = crypto.randomUUID();
      localStorage.setItem(storageKey, id);
    }
    return id;
  }
  async function start() {
    if (pending || Date.now() - lastRecorded < 60000) return;
    pending = true;
    try {
      const tg = window.Telegram?.WebApp;
      const signed = tg?.initData;
      if (!signed && ((tg?.platform && tg.platform !== 'unknown') ||
          /(?:^#|&)tgWebApp(?:Data|Platform|Version)=/.test(location.hash))) return;
      const response = await fetch(signed ? '/api/players' : '/api/players?browser=1', {
        method:'POST', body:signed || browserId(), cache:'no-store'
      });
      if (response.ok && response.headers.get('content-type')?.includes('application/json')) lastRecorded = Date.now();
    } catch { /* If storage or metrics are unavailable, keep the game playable. */ }
    finally { pending = false; }
  }
  function reportText(stats) {
    const block = (label, row) => label + '\nЗа 24 часа: ' + row.day + '\nЗа 7 суток: ' + row.week + '\nЗа все время: ' + row.total;
    return block('Игроки в Telegram', stats) + '\n\n' + (stats.browsers
      ? block('Браузеры', stats.browsers) : 'Данные браузеров пока недоступны.');
  }
  window.SipmMetrics = {start};
  document.addEventListener('DOMContentLoaded', async () => {
    const tg = window.Telegram?.WebApp;
    if (!tg?.initData || tg.initDataUnsafe?.start_param !== 'stats') return;
    try {
      const res = await fetch('/api/players?report=1',{method:'POST',body:tg.initData,cache:'no-store'});
      if (!res.ok) return;
      const stats = await res.json();
      window.alert('SiPM Tetris\n\n'+reportText(stats));
    } catch { /* Opening the game remains possible without analytics. */ }
  });
})();
