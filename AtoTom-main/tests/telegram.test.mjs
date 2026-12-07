import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const script=readFileSync(new URL('../assets/telegram.js',import.meta.url),'utf8');
for(const platform of ['ios','android','tdesktop','macos','webk','unknown']){
 test(platform+': presentation and gestures',()=>{
  const calls=[], props={};let activeScene='intro',observe;
  const mobile=['ios','android'].includes(platform),api={platform,safeAreaInset:{top:51},contentSafeAreaInset:{top:64},isVersionAtLeast:()=>true,requestFullscreen(){calls.push('full');this.isFullscreen=true},ready(){},expand(){calls.push('expand')},enableVerticalSwipes(){calls.push('enable')},disableVerticalSwipes(){calls.push('disable')}};
  vm.runInNewContext(script,{window:{Telegram:{WebApp:api},addEventListener(){}},document:{documentElement:{style:{setProperty:(k,v)=>props[k]=v},classList:{toggle(){}}},getElementById:id=>({classList:{contains:()=>activeScene===id}})},MutationObserver:class{constructor(cb){observe=cb}observe(){}},setTimeout(){}});
  activeScene='game';observe();activeScene='result';observe();assert.equal(calls.at(-1),'disable');activeScene='people';observe();
  assert.deepEqual(calls,[...(mobile?['expand','full']:[]),'enable','disable','enable']);assert.equal(props['--ato-tg-top'],mobile?'115px':'0px');
 });
}
