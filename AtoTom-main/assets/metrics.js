// Record a Telegram account or a browser profile only after a game starts. Failures never block play.
(() => {
  const storageKey = 'science-games:atotom:browser:v1';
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
      // Wait until the asynchronously inserted Telegram SDK and adapter are ready.
      const tg = await (window.AtoTomTelegramReady || Promise.resolve(window.Telegram?.WebApp));
      const signed = tg?.initData;
      // Never count a Telegram user as a browser profile while authentication loads.
      if (!signed && (window.AtoTomTelegramLaunch ||
          (tg?.platform && tg.platform !== 'unknown') ||
          /(?:^#|&)tgWebApp(?:Data|Platform|Version|StartParam)=/.test(location.hash))) return;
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
  window.AtoTomMetrics = {start};
  document.addEventListener('DOMContentLoaded', async () => {
    // A Telegram launch can finish after DOMContentLoaded; do not check initData early.
    const tg=await (window.AtoTomTelegramReady || Promise.resolve(window.Telegram?.WebApp));
    const query=new URLSearchParams(location.search);
    const hash=new URLSearchParams((location.hash || '').replace(/^#/, ''));
    const signed=new URLSearchParams(tg?.initData||'');
    if (![tg?.initDataUnsafe?.start_param,signed.get('start_param'),
      query.get('tgWebAppStartParam'),query.get('startapp'),
      hash.get('tgWebAppStartParam'),hash.get('startapp')].includes('stats')) return;
    const dialog=document.createElement('dialog'), heading=document.createElement('h2'),
          message=document.createElement('p'), close=document.createElement('button');
    heading.textContent='Статистика AtoTom'; heading.id='stats-heading';
    dialog.setAttribute('aria-labelledby',heading.id);
    message.style.whiteSpace='pre-line';message.setAttribute('role','status');message.textContent='Загружаем отчет…';
    close.textContent='Закрыть';close.className='button-main';close.onclick=()=>dialog.remove();
    dialog.style.cssText='position:fixed;inset:0;margin:auto;width:min(88vw,350px);height:fit-content;padding:20px;border:1px solid #cedbe6;border-radius:12px;color:#1f2b36;background:white;z-index:99999';
    dialog.append(heading,message,close);document.body.append(dialog);
    if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
    if(!tg?.initData){message.textContent='Telegram не передал данные авторизации. Закрой приложение и открой ссылку на отчет заново через бот.';return;}
    try {
      const res=await fetch('/api/players?report=1',{method:'POST',body:tg.initData,cache:'no-store'});
      const hints={401:'Закрой игру и открой ссылку заново. Если ошибка повторится, проверь BOT_TOKEN проекта AtoTom.',403:'Нет доступа. Проверь личный аккаунт и ADMIN_ID проекта AtoTom.',503:'В Production проекта AtoTom проверь DB, BOT_TOKEN и PLAYER_KEY, затем повтори публикацию.',500:'Проверь, что в подключенной базе D1 создана таблица atotom_players.'};
      if(!res.ok){message.textContent='Ошибка '+res.status+'. '+(hints[res.status]||'Проверь публикацию функции /api/players.');return;}
      if(!res.headers.get('content-type')?.includes('application/json')){message.textContent='Вместо отчета получена страница игры. Проверь публикацию Cloudflare Pages Functions.';return;}
      const s=await res.json();
      if(![s.total,s.week,s.day].every(Number.isSafeInteger))throw Error();
      message.textContent=reportText(s);
    } catch {message.textContent='Не удалось получить отчет. Проверь соединение и открой ссылку заново.';}
  });
})();
