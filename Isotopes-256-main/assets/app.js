(function(){'use strict';
const $=id=>document.getElementById(id);
const {makeGame,NUC,LIMIT,GOAL}=window.IsotopeCore;
const engine=makeGame();let state=engine.view(),screen='splash1';
const ESC=document.createElement('span');const board=$('board');
const mapStrip=window.NuclideMap.createMap($('nuclideStrip'));
const mapBig=window.NuclideMap.createMap($('nuclideMapBig'),{detail:true});
function updateMapDetail(cell){if(!cell)return; $('mapDetailName').textContent=cell.name+'-'+cell.a;}
function setMapModeButtons(mode){$('mapOverviewBtn').classList.toggle('active',mode==='overview');$('mapCurrentBtn').classList.toggle('active',mode==='current');}
mapBig.onSelect(updateMapDetail);
let lastMapValue=1;let lastAnnounced=1;let decayAnimating=false;let animationSeq=0;
function escapeText(text){ESC.textContent=String(text);return ESC.innerHTML;}
function symbolSrc(value){return window.ISOTOPE_INLINE_SYMBOLS?.[value]||'assets/symbol-'+value+'.png';}
 // Warm every pictogram during the branded introduction. These are IMAGE files,
 // not font glyphs; without a preload the first D tile waits for a network fetch.
 // Loading and decoding run asynchronously and never delay input or gameplay.
const PRELOADED_TILE_IMAGES=new Map();
function warmTileImages(){
 for(const value of [1,2,4,8,16,32,64,128,256]){
  if(PRELOADED_TILE_IMAGES.has(value))continue;
  const img=new Image();img.decoding='async';
  if('fetchPriority' in img)img.fetchPriority='low';
  PRELOADED_TILE_IMAGES.set(value,img);
  img.src=symbolSrc(value);
  if(typeof img.decode==='function')img.decode().catch(()=>{});
 }
}
setTimeout(warmTileImages,350);
// A late Roboto download only changes canvas labels; never block the game for it.
if(document.fonts?.ready){document.fonts.ready.then(()=>{
 mapStrip.redraw();if(!$('mapOverlay').hidden)mapBig.redraw();
}).catch(()=>{});}

function show(id){
 screen=id;
 for(const scene of document.querySelectorAll('.scene'))scene.classList.toggle('active',scene.id===id);
 // Mobile WebKit can retain a hidden scene's overflow-scroll position.
 // On every return to an information screen, expose its heading again.
 const target=$(id);
 if(target){
  target.scrollTop=0;
  const panel=target.querySelector('.iso-panel');
  if(panel){
   panel.scrollTop=0;
   requestAnimationFrame(()=>{
    if(screen===id && target.classList.contains('active'))panel.scrollTop=0;
   });
  }
 }
 document.documentElement.classList.toggle('isotope-playing',id==='game');
 if(id!=='game'){closeModals();clearTimeout(toastTimer);$('toast').classList.remove('show');}
}
let toastTimer=0;function toast(text){clearTimeout(toastTimer);$('toast').textContent=text;$('toast').classList.add('show');toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2200);}
const splashes=['splash1','splash4'],splashMs=[3900,4100];let timer=0,splashIndex=0;
function playSplash(i){clearTimeout(timer);splashIndex=i;show(splashes[i]);timer=setTimeout(advanceSplash,splashMs[i]);}
function advanceSplash(){clearTimeout(timer);if(splashIndex>=splashes.length-1)show('intro');else playSplash(splashIndex+1);}
for(const id of splashes){$(id).addEventListener('click',e=>{if(e.target.closest('[data-skip-all]'))return;advanceSplash();});}
for(const el of document.querySelectorAll('[data-skip-all]'))el.addEventListener('click',e=>{e.stopPropagation();clearTimeout(timer);show('intro');});
// Just like the SiPM Tetris information screens: the whole intro page is a Next button.
// Explicit buttons keep their own actions; dragging/scrolling never advances the page.
$('intro').addEventListener('click',e=>{
  if(screen!=='intro'||e.target.closest('button,a,input,select,textarea,[role=button]'))return;
  start();
});

function start(){clearTimeout(timer);origin=null;board.classList.remove('iso-board-decaying','iso-decay-splitting');window.IsotopeMetrics?.start();animationSeq++;decayAnimating=false;board.setAttribute('aria-busy','false');clearTimeout(pendingEnd);state=engine.reset();lastAnnounced=state.maxTile;lastMapValue=state.maxTile;mapStrip.setValue(lastMapValue,{animate:false});show('game');knownTiles.clear();cellKeys.fill(null);render();updateMapDetail(window.NuclideMap.cellAt(window.NuclideMap.coord(state.maxTile).z,window.NuclideMap.coord(state.maxTile).n));requestAnimationFrame(()=>mapStrip.redraw());board.focus({preventScroll:true});}
$('startBtn').onclick = start;
if ($('againBtn')) $('againBtn').onclick = start;
const againDubna = $('againDubnaBtn') || $('againDubnaBTn');
if (againDubna) againDubna.onclick = start;
if ($('aboutDubnaBtn')) $('aboutDubnaBtn').onclick = () => show('dubna');
if ($('backResultBtn')) $('backResultBtn').onclick = () => show('result');$('helpBtn').onclick=()=>{if(decayAnimating)return;$('helpOverlay').hidden=false;};
$('openMapBtn').onclick=()=>{if(decayAnimating)return;$('mapOverlay').hidden=false;mapBig.setValue(state.maxTile,{animate:false});mapBig.showOverview();setMapModeButtons('overview');const here=window.NuclideMap.coord(state.maxTile);mapBig.selectAt(here.z,here.n);};
$('mapOverviewBtn').onclick=()=>{mapBig.showOverview();setMapModeButtons('overview');};
$('mapCurrentBtn').onclick=()=>{mapBig.focusCurrent();setMapModeButtons('current');const here=window.NuclideMap.coord(state.maxTile);mapBig.selectAt(here.z,here.n);};
$('mapZoomInBtn').onclick=()=>{mapBig.zoomBy(1.22);setMapModeButtons('manual');};
$('mapZoomOutBtn').onclick=()=>{mapBig.zoomBy(1/1.22);setMapModeButtons('manual');};
$('closeMapBtn').onclick=()=>{$('mapOverlay').hidden=true;board.focus({preventScroll:true});};$('closeHelpBtn').onclick=()=>{$('helpOverlay').hidden=true;board.focus({preventScroll:true});};
$('restartBtn').onclick=()=>{if(decayAnimating)return;$('restartOverlay').hidden=false;};$('cancelRestartBtn').onclick=()=>{$('restartOverlay').hidden=true;board.focus({preventScroll:true});};
$('confirmRestartBtn').onclick=()=>{closeModals();start();};
for(const id of ['helpOverlay','restartOverlay','mapOverlay'])$(id).addEventListener('click',e=>{if(e.target===$(id))$(id).hidden=true;});
function closeModals(){$('helpOverlay').hidden=true;$('restartOverlay').hidden=true;$('mapOverlay').hidden=true;}
function canMove(){return !decayAnimating&&screen==='game'&&$('helpOverlay').hidden&&$('restartOverlay').hidden&&$('mapOverlay').hidden&&state.status==='playing';}
// Keep the grid cells stable so unchanged images and animations survive a move.
const knownTiles=new Set();
const cells=state.board.map(()=>{
 const el=document.createElement('div');el.className='iso-cell';board.append(el);return el;
});
const cellKeys=cells.map(()=>null);
function turnsText(n){return n+' '+(n%10===1&&n%100!==11?'ход':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'хода':'ходов');}
function renderBoard(tiles,options={}){
 const alive=new Set();
 tiles.forEach((tile,i)=>{
  const focus=options.focus===i,born=options.born?.includes(i)||false;
  const key=tile?[tile.id,tile.age,focus,born].join(':'):'empty';
  if(tile)alive.add(tile.id);
  if(cellKeys[i]===key)return;
  cellKeys[i]=key;
  const el=cells[i];
  if(!tile){el.replaceChildren();el.setAttribute('aria-label','Пустая клетка');return;}
  const {value,age,id}=tile,details=NUC[value],remain=Math.max(0,LIMIT-age);
  const label='Альфа-распад через '+turnsText(remain);
  const alpha=value===8?'<span class="tile-alpha-marker" title="'+label+'" aria-label="'+label+'">α <small>'+remain+'</small></span>':'';
  const classes='iso-tile'+(value===8&&remain<=3?' decaying':'')+(focus?' iso-decay-focus':'')+(born?' iso-he-born':'');
  const style=knownTiles.has(id)||options.skipPop?' style="animation:none"':'';
  el.setAttribute('aria-label',details.name+'-'+value);
  el.innerHTML='<div class="'+classes+'" data-value="'+value+'"'+style+'><span class="tile-mass">A '+value+'</span>'+alpha+'<img class="tile-symbol-img" src="'+symbolSrc(value)+'" alt=""><span class="tile-name">'+escapeText(details.name)+'</span><span class="tile-comp">'+details.p+'p · '+details.n+'n</span></div>';
 });
 knownTiles.clear();for(const id of alive)knownTiles.add(id);
}
function render(){
 $('scoreText').textContent=state.score.toLocaleString('ru-RU');
 $('movesText').textContent=state.turns;
 renderBoard(state.board);
 const current=NUC[state.maxTile];
 const mapPosition=window.NuclideMap.coord(state.maxTile);
 if(lastMapValue!==state.maxTile){lastMapValue=state.maxTile;mapStrip.setValue(lastMapValue,{animate:state.turns>0});}
 if($('mapOverlay').hidden){updateMapDetail(window.NuclideMap.cellAt(mapPosition.z,mapPosition.n));}
 const discovery=state.maxTile>lastAnnounced?state.maxTile:0;
 if(discovery)lastAnnounced=state.maxTile;
 const status=$('statusBox');status.classList.remove('warning','celebrate');
 const decays=state.events.filter(e=>e.type==='decay').length;
 const shortest=Math.min(Infinity,...state.board.filter(t=>t&&t.value===8).map(t=>Math.max(0,LIMIT-t.age)));
 if(state.status==='won')$('statusText').textContent='Ты достиг дубния-256!';
 else if(state.status==='lost')$('statusText').textContent='Поле заполнено: ходов больше нет';
 else if(decays)$('statusText').textContent='⁸Be → 2 × ⁴He · альфа-распад';
 else if(state.events.some(e=>e.type==='delayed-decay'))$('statusText').textContent='Распад ⁸Be отложен: нет места для гелия';
 else if(discovery){$('statusText').textContent='Новый изотоп: '+current.name;status.classList.add('celebrate');}
 else if(shortest<=3){$('statusText').textContent='Бериллий-8: до распада '+turnsText(shortest)+'.';status.classList.add('warning');}
 else $('statusText').textContent='Объединяй одинаковые ядра';
}
function haptic(kind){try{const h=window.Telegram?.WebApp?.HapticFeedback;if(kind==='success')h?.notificationOccurred?.('success');else h?.impactOccurred?.('light');}catch(_){}}
let pendingEnd=0;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function makeAlphaTrail(from,to){
 const startCell=board.children[from],endCell=board.children[to];
 if(!startCell||!endCell)return;
 const a=startCell.getBoundingClientRect(),b=endCell.getBoundingClientRect(),rect=board.getBoundingClientRect();
 const layer=document.createElement('div');layer.className='iso-decay-visual';
 layer.style.setProperty('--alpha-x',(a.left+a.width/2-rect.left)+'px');
 layer.style.setProperty('--alpha-y',(a.top+a.height/2-rect.top)+'px');
 layer.style.setProperty('--alpha-dx',((b.left+b.width/2)-(a.left+a.width/2))+'px');
 layer.style.setProperty('--alpha-dy',((b.top+b.height/2)-(a.top+a.height/2))+'px');
 layer.innerHTML='<span class="iso-alpha-stay">α</span><span class="iso-alpha-fly">α</span>';
 board.append(layer);return layer;
}
async function animateDecays(events,token){
 decayAnimating=true;
 board.setAttribute('aria-busy','true');
 board.classList.add('iso-board-decaying');
 for(const event of events){
  if(token!==animationSeq||screen!=='game')break;
  renderBoard(event.before,{skipPop:true,focus:event.at});
  $('statusText').textContent='Бериллий-8: нестабильное ядро';
  await pause(560);
  if(token!==animationSeq||screen!=='game')break;
  const trail=makeAlphaTrail(event.at,event.to);
  $('statusText').textContent='⁸Be → 2 × ⁴He · альфа-распад';
  board.classList.add('iso-decay-splitting');
  await pause(900);
  if(token!==animationSeq||screen!=='game')break;
  trail?.remove();board.classList.remove('iso-decay-splitting');
  renderBoard(event.after,{skipPop:true,born:[event.at,event.to]});
  await pause(650);
 }
 if(token!==animationSeq)return;
 board.classList.remove('iso-board-decaying','iso-decay-splitting');
 decayAnimating=false;board.setAttribute('aria-busy','false');
 renderBoard(state.board,{skipPop:true});
}
async function move(direction){if(!canMove())return;
 const result=engine.move(direction);if(!result.changed)return;
 const token=++animationSeq;
 state=result;render();
 if(result.merges)haptic('tap');
 const decays=result.events.filter(e=>e.type==='decay');
 if(decays.length&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){haptic('tap');await animateDecays(decays,token);if(token!==animationSeq)return;}
 if(state.status!=='playing'){
   clearTimeout(pendingEnd);pendingEnd=setTimeout(()=>{if(token===animationSeq)finish();},state.status==='won'?850:650);
 }
}
function finish(){const won=state.status==='won';
 $('resultTitle').textContent=won?'Добро пожаловать в Дубну!':'Эксперимент завершен';
 $('resultCopy').textContent=won?'Ты достиг элемента №105 — дубния-256. Цель игры выполнена!':'До дубния пока не удалось добраться. Попробуй еще раз!';
 const top=NUC[state.maxTile];$('resultTile').dataset.value=String(state.maxTile);$('resultTile').innerHTML='<img src="'+symbolSrc(state.maxTile)+'" alt="">';$('resultTileName').textContent=top.name;
 $('resultTile').classList.toggle('winner',won);$('finalScore').textContent=state.score.toLocaleString('ru-RU');$('finalTurns').textContent=state.turns;
 $('finalLevels').textContent=Object.keys(NUC).filter(v=>Number(v)<=state.maxTile).length+' / 9';show('result');if(won)haptic('success');
}
for(const btn of document.querySelectorAll('[data-direction]'))btn.addEventListener('click',()=>move(btn.dataset.direction));
let origin=null;board.addEventListener('pointerdown',e=>{if(origin||!canMove())return;if(e.pointerType==='mouse'&&e.button!==0)return;origin={x:e.clientX,y:e.clientY,id:e.pointerId};try{board.setPointerCapture(e.pointerId);}catch(_){}});
board.addEventListener('pointerup',e=>{if(!origin||origin.id!==e.pointerId)return;const dx=e.clientX-origin.x,dy=e.clientY-origin.y;origin=null;
  if(Math.max(Math.abs(dx),Math.abs(dy))<24)return;
  move(Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up'));
});
for(const event of ['pointercancel','lostpointercapture'])board.addEventListener(event,e=>{if(origin?.id===e.pointerId)origin=null;});
document.addEventListener('visibilitychange',()=>{if(document.hidden)origin=null;});
window.addEventListener('blur',()=>{origin=null;});
board.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});
let lastTouchEnd=0;document.addEventListener('touchend',e=>{if(screen!=='game'||!e.target.closest('#board'))return;const now=Date.now();if(now-lastTouchEnd<340)e.preventDefault();lastTouchEnd=now;},{passive:false});
document.addEventListener('dblclick',e=>{if(screen==='game')e.preventDefault();});
document.addEventListener('keydown',e=>{if(e.code==='Escape'){closeModals();return;}if(!canMove())return;const directions={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',KeyA:'left',KeyD:'right',KeyW:'up',KeyS:'down'};
 if(directions[e.code]){e.preventDefault();move(directions[e.code]);}});
playSplash(0);
})();
