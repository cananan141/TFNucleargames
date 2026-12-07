const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const core=require('../assets/game-core.js');
test('stable cells, first start, canceled gesture and independent modal controls',()=>{
 const nodes=new Map(),events=new Map();let writes=0,starts=0;
 function el(){const handlers={};return {handlers,children:[],hidden:true,style:{},classList:{toggle(){},add(){},remove(){},contains(){return true}},setAttribute(){},focus(){},querySelector(){return null},append(x){this.children.push(x)},replaceChildren(){writes++},set innerHTML(x){this.html=x;writes++},get innerHTML(){return this.html||this.textContent||''},addEventListener(k,fn){handlers[k]=fn}}}
 const get=id=>{if(!nodes.has(id))nodes.set(id,el());return nodes.get(id)};
 const map={onSelect(){},setValue(){},redraw(){},showOverview(){}};
 const window={IsotopeCore:{...core,makeGame:()=>core.makeGame(()=>0)},NuclideMap:{createMap:()=>map,coord:()=>({z:1,n:0}),cellAt:()=>null},IsotopeMetrics:{start(){starts++}},addEventListener(){}};
 const document={documentElement:el(),getElementById:get,createElement:el,querySelectorAll:()=>[],addEventListener:(k,f)=>events.set(k,f)};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/app.js'),'utf8'),{window,document,clearTimeout(){},setTimeout(){return 1},requestAnimationFrame(){}});
 assert.equal(starts,0);get('startBtn').onclick();assert.equal(starts,1);
 const board=get('board'),cells=[...board.children];assert.equal(cells.length,16);
 board.handlers.pointerdown({pointerId:1,clientX:0,clientY:0});board.handlers.pointercancel({pointerId:1});board.handlers.pointerup({pointerId:1,clientX:80,clientY:0});assert.equal(get('movesText').textContent,0);
 get('helpBtn').onclick();events.get('keydown')({code:'ArrowRight'});assert.equal(get('movesText').textContent,0);get('closeHelpBtn').onclick();
 writes=0;events.get('keydown')({code:'ArrowRight',preventDefault(){}});assert.equal(get('movesText').textContent,1);assert.ok(writes<16);assert.deepEqual(board.children,cells);
});
