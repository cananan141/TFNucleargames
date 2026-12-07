import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const loader = readFileSync(new URL('../assets/telegram-loader.js',import.meta.url), 'utf8');
const metrics = readFileSync(new URL('../assets/metrics.js',import.meta.url), 'utf8');

test('Telegram loader exposes a promise that resolves after SDK and adapter have loaded', async () => {
  const scripts = [], webApp = {initData: 'signed-telegram-data'};
  const window = {};
  const document = {createElement: () => ({}),
    head: {appendChild: script => scripts.push(script)},
    getElementById: () => ({classList:{contains:()=>false}})};
  vm.runInNewContext(loader,{window,document,location:{hash:'#tgWebAppData=payload&tgWebAppStartParam=stats',search:''},Promise});
  assert.equal(scripts.length,1);
  assert.match(scripts[0].src,/telegram-web-app\.js$/);
  window.Telegram = {WebApp:webApp};
  scripts[0].onload();
  assert.equal(scripts.length,2);
  let finished = false;
  window.AtoTomTelegramReady.then(() => finished = true);
  await Promise.resolve();
  assert.equal(finished,false);
  scripts[1].onload();
  assert.equal(await window.AtoTomTelegramReady,webApp);
  assert.equal(finished,true);
});

test('AtoTom statistics waits for SDK before deciding whether to show its report', async () => {
  let release;
  const ready = new Promise(resolve => release = resolve);
  const calls = [], created = [], handlers = {};
  const window = {AtoTomTelegramReady: ready, AtoTomTelegramLaunch:true};
  const document = {
    addEventListener:(name,fn)=>{handlers[name]=fn;},
    createElement:(tag)=>{
      const el={tag,style:{},children:[],append(...parts){this.children.push(...parts);},
        setAttribute(){},showModal(){},remove(){}};
      created.push(el);return el;
    },
    body:{append(){}}
  };
  const expected={total:2,day:1,week:2,browsers:{total:3,day:1,week:2}};
  vm.runInNewContext(metrics,{
    window,document,location:{search:'?startapp=stats',hash:''},
    URLSearchParams,Promise,Date,
    fetch:async(url,options)=>{
      calls.push([url,options.body]);
      return Response.json(expected);
    },
    Response
  });
  const loading = handlers.DOMContentLoaded();
  assert.equal(created.length,0,'report should not check authorization before SDK');
  release({initData:'signed-telegram-data',initDataUnsafe:{start_param:'stats'}});
  await loading;
  assert.equal(calls.length,1);
  assert.equal(calls[0][0],'/api/players?report=1');
  assert.equal(calls[0][1],'signed-telegram-data');
  const message=created.find(el=>el.tag==='p');
  assert.match(message.textContent,/Игроки в Telegram/);
  assert.doesNotMatch(message.textContent,/Открой ссылку/);
});

test('ordinary browsers do not fetch the Telegram SDK', async()=>{
  const scripts=[], window={};
  const document={createElement:()=>({}),head:{appendChild:x=>scripts.push(x)}};
  vm.runInNewContext(loader,{window,document,location:{hash:'',search:''},Promise});
  assert.equal(scripts.length,0);
  assert.equal(await window.AtoTomTelegramReady,null);
});
