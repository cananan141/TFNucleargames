const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
function harness(source=path.join(__dirname,'../assets/game.js')) {
  let clock=0,id=0;const frames=new Map(),timers=new Map(),elements=new Map();
  class Target {
    constructor(name=''){this.id=name;this.hidden=name==='participantOverlay';this.style={setProperty(){}};this.listeners={};this.attrs={};this.width=288;this.height=432;this.clientWidth=288;this.clientHeight=432;this.textContent='';this.inert=false;const c=new Set();this.classList={add:x=>c.add(x),remove:x=>c.delete(x),contains:x=>c.has(x),toggle:(x,v)=>v?c.add(x):c.delete(x)};}
    addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
    dispatchEvent(e){e.target??=this;e.preventDefault??=()=>{};for(const fn of this.listeners[e.type]||[])fn(e);}
    getContext(){return new Proxy({},{get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)});}
    getBoundingClientRect(){return {width:288,height:432};}
    setAttribute(k,v){this.attrs[k]=v;}
    getAttribute(k){return this.attrs[k];}
    focus(){document.activeElement=this;}
    closest(){return null;}
    setPointerCapture(id){this.capture=id;}
    hasPointerCapture(id){return this.capture===id;}
    releasePointerCapture(){this.capture=null;}
    querySelectorAll(){return [];}
  }
  const get=id=>{if(!elements.has(id))elements.set(id,new Target(id));return elements.get(id);};
  const scenes=['splash1','splash2','splash4','intro','science','game','final','people'].map(get);
  const document=Object.assign(new Target(),{hidden:false,documentElement:new Target(),activeElement:null,getElementById:get,querySelectorAll:selector=>selector==='.scene'?scenes:[]});
  const window=Object.assign(new Target(),{innerHeight:844,devicePixelRatio:2,matchMedia:()=>({matches:false})});
  class Event {constructor(type,options={}){this.type=type;Object.assign(this,options);}}
  const context={window,document,performance:{now:()=>clock},console,Event,CustomEvent:Event,navigator:{},location:{protocol:'https:',href:'https://example.test'},
    setTimeout:(fn,delay)=>(timers.set(++id,{fn,at:clock+delay}),id),clearTimeout:id=>timers.delete(id),setInterval:()=>0,clearInterval(){},
    requestAnimationFrame:fn=>(frames.set(++id,fn),id),cancelAnimationFrame:id=>frames.delete(id)};
  let code=fs.readFileSync(source,'utf8');
  const expose=`globalThis.gameTest={start,move,rotate,hardDrop,toSide,finish,setPause,showHelp,show,collectSnapshot,targetStats,anyFutureModuleCanEnterBottom,bottomBlockIsClosed,bagTake,
    state:()=>({screen,paused,running,finished,x:piece?.x,y:piece?.y,softDropActive,built:built.length,shape:piece?.shape,quality:getQuality()}),
    setup:(grid=[],fixed=[])=>{board=grid.length?grid:emptyBoard();built=fixed;if(typeof invalidateSnapshot==='function')invalidateSnapshot();},
    force:(type,x,y)=>{piece={type,shape:SHAPES[type].map(r=>r.slice()),x,y};},
    mark:()=>{if(typeof invalidateSnapshot==='function')invalidateSnapshot();},
    close:()=>{if(typeof closeResultDialog==='function')closeResultDialog();}
  };`;
  code=code.replace(/\}\)\(\);\s*$/,expose+'})();');
  vm.runInNewContext(code,context);
  return {g:context.gameTest,window,document,get,frames,timers,
    step(ms=16){clock+=ms;const pending=[...frames];frames.clear();for(const [,fn]of pending)fn(clock);},
    timer(ms){clock+=ms;for(const [id,t]of [...timers])if(t.at<=clock){timers.delete(id);t.fn();}},
  };
}
const empty=()=>Array.from({length:18},()=>Array(12).fill(null));
const plain=x=>JSON.parse(JSON.stringify(x));
test('no perpetual RAF on intro; pause clears the loop; resume creates only one',()=>{
 const h=harness();h.g.show('intro');assert.equal(h.frames.size,0);h.g.start();assert.equal(h.frames.size,1);
 h.g.setPause(true);assert.equal(h.frames.size,0);h.g.setPause(false);h.g.setPause(false);assert.equal(h.frames.size,1);
});
test('backgrounding pauses the game and release of an old pointer cannot rotate on resume',()=>{
 const h=harness();h.g.start();h.get('board').dispatchEvent({type:'pointerdown',pointerId:1,clientX:100,clientY:100});h.timer(350);
 assert.equal(h.g.state().softDropActive,true);h.document.hidden=true;h.document.dispatchEvent({type:'visibilitychange'});
 assert.equal(h.g.state().paused,true);assert.equal(h.g.state().softDropActive,false);assert.equal(h.frames.size,0);
 h.document.hidden=false;h.g.setPause(false);const shape=plain(h.g.state().shape);h.get('board').dispatchEvent({type:'pointerup',pointerId:1,clientX:100,clientY:100});assert.deepEqual(plain(h.g.state().shape),shape);
});
test('help cancels an active hold, traps gameplay, and can resume',()=>{
 const h=harness();h.g.start();h.get('board').dispatchEvent({type:'pointerdown',pointerId:3,clientX:100,clientY:100});h.timer(350);h.g.showHelp();
 assert.equal(h.g.state().paused,true);assert.equal(h.g.state().softDropActive,false);const y=h.g.state().y;h.g.hardDrop();h.step(1000);assert.equal(h.g.state().y,y);h.g.setPause(false);assert.equal(h.g.state().running,true);
});
test('pointercancel clears the hold and a second pointer cannot steal the first',()=>{
 const h=harness();h.g.start();const b=h.get('board');b.dispatchEvent({type:'pointerdown',pointerId:1,clientX:100,clientY:100});b.dispatchEvent({type:'pointerdown',pointerId:2,clientX:100,clientY:100});
 b.dispatchEvent({type:'pointercancel',pointerId:2});h.timer(350);assert.equal(h.g.state().softDropActive,true);b.dispatchEvent({type:'pointercancel',pointerId:1});assert.equal(h.g.state().softDropActive,false);
});
test('score counts all installed target cells, including unfinished section, but never active piece',()=>{
 const h=harness();h.g.start();const grid=empty();grid[17][0]=0;grid[16][4]=1;h.g.setup(grid);
 const q=h.g.targetStats(h.g.collectSnapshot());assert.equal(q.installed,2);assert.equal(q.empty,358);assert.equal(q.future+q.gaps+q.installed,360);
 h.g.finish(false);assert.equal(h.get('finalFill').textContent,'0,6%');
});
test('cells above the 30-row target never inflate the score',()=>{
 const h=harness();h.g.start();const fixed=Array.from({length:30},()=>Array(12).fill(1));const grid=empty();grid[17][0]=1;h.g.setup(grid,fixed);
 const q=h.g.targetStats(h.g.collectSnapshot());assert.equal(q.installed,360);assert.equal(q.above,1);assert.equal(q.pct,100);
});
test('perfect completion uses its dedicated conclusion',()=>{
 const h=harness();h.g.start();h.g.setup(empty(),Array.from({length:30},()=>Array(12).fill(1)));h.g.finish(true);
 assert.match(h.get('finalConclusion').textContent,/Все 10 секций/);assert.equal(h.get('finalFill').textContent,'100,0%');
});
test('top out retains installed cells, is idempotent, and restart clears old result',()=>{
 const h=harness();h.g.start();const grid=empty();grid[1][4]=1;h.g.setup(grid);h.g.force(1,4,-1);h.g.hardDrop();
 assert.equal(h.g.state().finished,true);const result=h.get('finalFill').textContent;h.g.finish(true);assert.equal(h.get('finalFill').textContent,result);
 h.g.start();assert.equal(h.g.state().finished,false);assert.equal(h.g.state().built,0);assert.equal(h.g.state().quality.good,0);assert.equal(h.get('participantOverlay').hidden,true);
});
test('untouched and reachable bottom sections do not freeze; a full section does',()=>{
 const h=harness();h.g.start();assert.equal(h.g.bottomBlockIsClosed(),false);const grid=empty();grid[17][5]=1;h.g.setup(grid);assert.equal(h.g.bottomBlockIsClosed(),false);
 for(let y=12;y<18;y++)grid[y].fill(1);h.g.setup(grid);assert.equal(h.g.bottomBlockIsClosed(),true);
});
test('each complete bag contains seven distinct figures',()=>{
 const h=harness();h.g.start(); // reset consumes two pieces; consume rest of the initial bag first.
 for(let i=0;i<5;i++)h.g.bagTake();for(let i=0;i<50;i++){const bag=Array.from({length:7},()=>h.g.bagTake());assert.equal(new Set(bag).size,7);}
});
test('ordinary text controls retain Space; intro arrow keys are not swallowed',()=>{
 const h=harness();let prevented=false;h.g.show('intro');h.document.dispatchEvent({type:'keydown',code:'ArrowDown',target:{closest:()=>null},preventDefault:()=>prevented=true});assert.equal(prevented,false);
 h.g.start();h.document.dispatchEvent({type:'keydown',code:'Space',target:{closest:()=>({})},preventDefault:()=>prevented=true});assert.equal(prevented,false);
});
