import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('a tap fires once, a drag only moves, pause stops the clock, results balance, replay resets',()=>{
 const nodes=new Map(),scenes=['splash1','splash2','splash3','intro','game','result','people'];
 const ctx=new Proxy({}, {get:(_,k)=>k==='measureText'?()=>({width:10}):()=>({addColorStop(){}}),set:()=>true});
 function node(id){
  if(!nodes.has(id)){
   const handlers={};nodes.set(id,{id,handlers,style:{setProperty(){}},classList:{toggle(){}},
    width:941,height:1672,clientWidth:390,clientHeight:650,getBoundingClientRect:()=>({width:390}),
    getContext:()=>ctx,addEventListener:(k,fn)=>handlers[k]=fn,
    send:(k,props={})=>handlers[k]({type:k,isPrimary:true,button:0,pointerId:1,clientX:150,clientY:140,
      preventDefault(){},stopPropagation(){},...props})});
  }return nodes.get(id);
 }
 const doc={getElementById:node,createElement:node,documentElement:node('html'),querySelector:node,
  querySelectorAll:s=>s==='.scene'?scenes.map(node):[],addEventListener(){}};
 let starts=0;const env={document:doc,window:{AtoTomMetrics:{start(){starts++}},addEventListener(){}},
  setTimeout(){},clearTimeout(){},requestAnimationFrame(){return 1},cancelAnimationFrame(){},
  performance:{now:()=>20},Image:class{complete=true;naturalWidth=300},ResizeObserver:class{observe(){}}};
 const js=readFileSync(new URL('../assets/game.js',import.meta.url),'utf8');
 vm.runInNewContext(js.replace(/\}\)\(\);\s*$/,'globalThis.state=()=>({g,screen});globalThis.advance=loop;globalThis.openScene=show;})();'),env);
 env.openScene('intro');
 const blank={target:{closest:()=>null}},scroll=node('intro');scroll.send('pointerdown',blank);scroll.send('pointermove',{...blank,clientY:200});scroll.send('click',blank);assert.equal(env.state().screen,'intro');
 scroll.send('pointerdown',blank);scroll.send('click',blank);assert.equal(env.state().screen,'game');const {g}=env.state();const field=node('stageCanvas');
 field.send('pointerdown');field.send('pointerup');field.send('pointerdown');field.send('pointerup');assert.equal(g.layers,1);
 for(let t=20;t<=1000;t+=20)env.advance(t);
 field.send('pointerdown');field.send('pointermove',{clientX:200});field.send('pointerup',{clientX:200});assert.equal(g.layers,1);assert.ok(g.aperture>458);
 node('pauseBtn').send('click');const paused=g.elapsed;env.advance(2000);assert.equal(g.elapsed,paused);node('overlayPrimary').send('click');
 for(let t=2020;t<=125000 && env.state().screen==='game';t+=40)env.advance(t);
 assert.equal(env.state().screen,'result');assert.equal(g.generated,g.caught+g.missed);
 node('toPeopleBtn').send('click');assert.equal(env.state().screen,'people');
 node('againFromPeople').send('click');assert.equal(env.state().g.layers,0);assert.equal(starts,2);
});
