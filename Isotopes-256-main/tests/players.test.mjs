import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {onRequestPost} from '../functions/api/players.js';
test('signed starts are deduplicated and only the owner can read totals',async()=>{
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE isotopes_players(player TEXT PRIMARY KEY,last_seen INTEGER NOT NULL)');
 db.exec('CREATE TABLE browser_players(game TEXT NOT NULL,browser_key TEXT NOT NULL,last_seen INTEGER NOT NULL,PRIMARY KEY(game,browser_key))');
 const env={BOT_TOKEN:'test-token',PLAYER_KEY:'test-only',ADMIN_ID:'10',DB:{prepare(sql){return {bind(...args){const stmt=db.prepare(sql);return {run:()=>stmt.run(...args),first:()=>stmt.get(...args)}}}}}};
 function data(id,age=0){
   const fields=new URLSearchParams({auth_date:String(Math.floor(Date.now()/1000)-age),user:JSON.stringify({id})});
   const secret=createHmac('sha256','WebAppData').update(env.BOT_TOKEN).digest();
   const payload=[...fields].map(([k,v])=>k+'='+v).join('\n');
   fields.set('hash',createHmac('sha256',secret).update(payload).digest('hex'));return String(fields);
 }
 const call=(body,report=false)=>onRequestPost({env,request:new Request('https://game.test/api/players'+(report?'?report':''),{method:'POST',body})});
 for(const id of [10,11,11]) assert.equal((await call(data(id))).status,200);
 assert.equal((await call(data(11),true)).status,403);
 assert.equal((await call(data(11,90000))).status,401);
 assert.equal((await call(data(10)+'&user=fake')).status,401);
 const browser=(body,query='?browser=1',origin='https://game.test')=>onRequestPost({env,request:new Request('https://game.test/api/players'+query,{method:'POST',headers:{origin},body})});
 const uuid='cb5c879e-59ab-4611-ae31-9857be064079';
 assert.equal((await browser('invalid')).status,400);
 assert.equal((await browser(uuid,'?browser=1','https://other.test')).status,403);
 assert.equal((await browser(uuid,'?browser=1&report')).status,401);
 for(let i=0;i<2;i++)assert.equal((await browser(uuid)).status,200);
 assert.match(db.prepare('SELECT browser_key FROM browser_players').get().browser_key,/^[0-9a-f]{64}$/);
 db.prepare('INSERT INTO browser_players VALUES(?,?,?)').run('isotopes','old',1);
 db.prepare('INSERT INTO browser_players VALUES(?,?,?)').run('other','not-this-game',1);
 assert.deepEqual(await (await call(data(10),true)).json(),{total:2,week:2,day:2,browsers:{total:2,week:1,day:1}});
 db.close();
});
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
test('opening does not count; browser starts reuse persistent ID; Telegram uses signed route',async()=>{
 const script=readFileSync(new URL('../assets/metrics.js',import.meta.url),'utf8');
 const values=new Map(), requests=[], id='e36fa9ae-4590-4a65-9f5a-d4c7648ab09f';
 function open(tg){
   const window={Telegram:{WebApp:tg}};
   vm.runInNewContext(script,{window,document:{addEventListener(){}},location:{hash:''},
     crypto:{randomUUID:()=>id},localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)},
     fetch:async(url,{body})=>{requests.push([url,body]);return new Response('{}',{headers:{'Content-Type':'application/json'}})}});
   return (window.SipmMetrics||window.IsotopeMetrics).start;
 }
 const begin=open({platform:'unknown'});assert.equal(requests.length,0);
 await begin();await begin();await open()();
 await open({platform:'ios',initData:'signed'})();await open({platform:'ios'})();
 assert.deepEqual(requests,[['/api/players?browser=1',id],['/api/players?browser=1',id],['/api/players','signed']]);
});
