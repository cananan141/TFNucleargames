// Pages Function, same origin as the game. Requires the DB binding and secrets below.
const utf8 = new TextEncoder();
const algorithm = {name:'HMAC',hash:'SHA-256'};
async function key(raw, usages) {return crypto.subtle.importKey('raw',raw,algorithm,false,usages);}
async function sign(raw,text) {return crypto.subtle.sign('HMAC',await key(raw,['sign']),utf8.encode(text));}
async function verifiedId(raw,token,now) {
  const p=new URLSearchParams(raw),hash=p.get('hash');
  if (!/^[a-f0-9]{64}$/.test(hash||'') || new Set(p.keys()).size!==Array.from(p.keys()).length)return null;
  p.delete('hash');p.sort();
  const payload=[...p].map(([k,v])=>k+'='+v).join('\n');
  const signature=Uint8Array.from(hash.match(/../g),s=>parseInt(s,16));
  const secret=await sign(utf8.encode('WebAppData'),token);
  if (!await crypto.subtle.verify('HMAC',await key(secret,['verify']),signature,utf8.encode(payload)))return null;
  const age=now-Number(p.get('auth_date'));
  if (!Number.isFinite(age)||age< -60||age>86400)return null;
  try {const id=JSON.parse(p.get('user')).id;return Number.isSafeInteger(id)&&id>0?String(id):null;} catch{return null;}
}
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function onRequestPost({request,env}) {
  if (!env.DB || !env.PLAYER_KEY)return json({},503);
  const origin=request.headers.get('origin');
  if(origin && origin!==new URL(request.url).origin)return json({},403);
  const raw=await request.text();if(raw.length>12000)return json({},413);
  const now=Math.floor(Date.now()/1000);
  const params=new URL(request.url).searchParams;
  if(params.has('browser') && !params.has('report')){
    if(origin!==new URL(request.url).origin)return json({},403);
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(raw))return json({},400);
    const digest=await sign(utf8.encode(env.PLAYER_KEY),'browser:plutonium:'+raw);
    const browserKey=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
    await env.DB.prepare('INSERT INTO browser_players(game,browser_key,last_seen) VALUES(?,?,?) ON CONFLICT(game,browser_key) DO UPDATE SET last_seen=max(last_seen,excluded.last_seen)').bind('plutonium',browserKey,now).run();
    return json({ok:true});
  }
  if(!env.BOT_TOKEN)return json({},503);
  const id=await verifiedId(raw,env.BOT_TOKEN,now);
  if(!id)return json({},401);
  if(new URL(request.url).searchParams.has('report')){
    if(!env.ADMIN_ID||id!==String(env.ADMIN_ID).trim())return json({},403);
    const totals='SELECT COUNT(*) total, COUNT(CASE WHEN last_seen>=? THEN 1 END) week, COUNT(CASE WHEN last_seen>=? THEN 1 END) day';
    const telegram=await env.DB.prepare(totals+' FROM plutonium_players').bind(now-604800,now-86400).first();
    let browsers=null;
    try { browsers=await env.DB.prepare(totals+' FROM browser_players WHERE game=?').bind(now-604800,now-86400,'plutonium').first(); }
    catch { console.error('Browser statistics unavailable'); }
    return json({...telegram,browsers});
  }
  const bytes=new Uint8Array(await sign(utf8.encode(env.PLAYER_KEY),'plutonium:'+id));
  const player=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  await env.DB.prepare('INSERT INTO plutonium_players(player,last_seen) VALUES(?,?) ON CONFLICT(player) DO UPDATE SET last_seen=max(last_seen,excluded.last_seen)').bind(player,now).run();
  return json({ok:true});
}
