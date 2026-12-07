
(()=>{'use strict';
const W=12,H=18,CHUNK=6,TARGET=30,CS=24;
const SHAPES=[[[1,1,1,1]],[[1,1],[1,1]],[[0,1,0],[1,1,1]],[[0,1,1],[1,1,0]],[[1,1,0],[0,1,1]],[[1,0,0],[1,1,1]],[[0,0,1],[1,1,1]]];
const COLORS=['#2475a7','#437fae','#3a91b5','#4a80bb','#2e6a9c','#688dbb','#579cb8'];
const $=id=>document.getElementById(id),canvas=$('board'),ctx=canvas.getContext('2d'),scanvas=$('scanCanvas'),scanctx=scanvas.getContext('2d');
let board=[],built=[],piece=null,bag=[],nextId=null,running=false,paused=false,finished=false,screen='splash1',seed=1,tick=0,fallAccum=0,measureAccum=0,scanTime=0,frames=0,rate=0,sigAmps=[],pulseCount=0,justDropped=false,activePointer=null,dragStartX=0,dragLastX=0,dragStartY=0,dragStartTime=0,dragMoved=false,guideTimer=0,guideCount=0,missesBefore=0,tutorialElapsed=0,tutorialIndex=0,softDropActive=false,holdTimer=null;
const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
function poisson(lambda){if(lambda<=0)return 0;let k=0,p=1,L=Math.exp(-lambda);do{k++;p*=rand()}while(p>L);return k-1}
function stopFieldHold(){
 if(holdTimer!==null){clearTimeout(holdTimer);holdTimer=null;}
 softDropActive=false;
}
let animationFrame=0, scanTimer=0;
function cancelLoop(){
 cancelAnimationFrame(animationFrame); clearTimeout(scanTimer);
 animationFrame=scanTimer=0;
}
function scheduleLoop(){
 if(document.hidden || animationFrame || scanTimer)return;
 if(screen==='game' && running && !paused) animationFrame=requestAnimationFrame(animate);
 else if(screen==='final' && $('participantOverlay').hidden)
   scanTimer=setTimeout(()=>{scanTimer=0;animationFrame=requestAnimationFrame(animate)},185);
}
function cancelInput(){
 stopFieldHold();activePointer=null;clearInterval(softTimer);softTimer=null;
}
function show(name){
 cancelLoop();cancelInput();
 if(name!=='game')stopFieldHold();
 if(name!=='final'){
  if(participantTimer!==null){clearTimeout(participantTimer);participantTimer=null;}
  $('participantOverlay').hidden=true;
 }
 screen=name;
 for(const e of document.querySelectorAll('.scene'))e.classList.toggle('active',e.id===name);
 // Only active play needs mobile browser double-tap zoom suppression.
 document.documentElement.classList.toggle('sipm-playing',name==='game');
 scheduleLoop();
}
function bagTake(){if(!bag.length){bag=[0,1,2,3,4,5,6];for(let i=6;i>0;i--){let j=Math.floor(rand()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]]}}return bag.pop()}
function emptyBoard(){return Array.from({length:H},()=>Array(W).fill(null))}
const GUIDE_A={
 start:'Начинаем эксперимент. Заполняй секции внимательно.',
 firstRows:'Первые ряды задают качество всей сборки.',
 good:'Уверенно идешь. Матрица получается плотной.',
 gap:'Есть пустота — попробуй дальше ее компенсировать.',
 recover:'Вот, уже лучше. Матрица выравнивается.',
 first:'Первые две секции готовы. Уже можно оценивать локальный отклик.',
 several:'Хороший темп. Секция за секцией — именно так и собирается результат.',
 nearly:'Почти без пустот — очень сильная сборка.',
 nearFinish:'Осталось немного — не теряй точность.',
 finish:'Отличная сборка. Такая матрица дала бы сильный отклик.'
};
// Brief controls tutorial in the first 30 seconds of active play.
// These are instructional prompts, not quotations or replacements for GUIDE_A.
const TUTORIAL_HINTS=[
 {at:3600, text:'Коснись поля — фигура повернется.'},
 {at:12000,text:'Зажми поле — фигура будет падать быстрее.'},
 {at:21300,text:'Проведи вниз — фигура сразу установится.'}
];
function reset(){stopFieldHold();tutorialElapsed=0;tutorialIndex=0;activePointer=null;finalStats=null;seed=Date.now()>>>0;board=emptyBoard();built=[];bag=[];piece=null;nextId=bagTake();running=true;paused=false;finished=false;fallAccum=measureAccum=0;rate=0;sigAmps=[];pulseCount=0;justDropped=false;tick=performance.now();$('measureLesson').textContent='Сначала собери шесть рядов: это две секции по 6 × 6 клеток.';$('guideSays').textContent=GUIDE_A.start;guideTimer=0;guideCount=0;missesBefore=0;$('pauseBtn').textContent='Ⅱ';$('pauseBtn').setAttribute('aria-label','Пауза');$('shareBtn').textContent='Поделиться результатом';$('pausedOverlay').classList.remove('show');spawn();updateStats();draw();drawScope()}
function collide(x,y,shape){for(let r=0;r<shape.length;r++)for(let c=0;c<shape[r].length;c++)if(shape[r][c]){let cx=x+c,cy=y+r;if(cx<0||cx>=W||cy>=H||(cy>=0&&board[cy][cx]!==null))return true}return false}
function spawn(){let id=nextId;nextId=bagTake();let shape=SHAPES[id].map(a=>a.slice());piece={type:id,shape,x:Math.floor((W-shape[0].length)/2),y:-1};drawNext();if(collide(piece.x,piece.y,piece.shape))finish(false)}
function move(dx,dy){if(!running||paused||!piece)return false;if(!collide(piece.x+dx,piece.y+dy,piece.shape)){piece.x+=dx;piece.y+=dy;draw();return true}if(dy>0)lock();return false}
function toSide(direction){if(!running||paused||!piece)return;for(let i=0;i<W+2;i++)if(!move(direction,0))break}
function rotate(){if(!running||paused||!piece)return;let a=piece.shape;let rotated=a[0].map((_,c)=>a.map(row=>row[c]).reverse());for(const dx of [0,-1,1,-2,2,-3,3])if(!collide(piece.x+dx,piece.y,rotated)){piece.shape=rotated;piece.x+=dx;draw();return}}
function hardDrop(){if(!running||paused||!piece)return;while(!collide(piece.x,piece.y+1,piece.shape))piece.y++;lock()}
// Determine whether *any* future tetromino can still occupy an empty cell
// in the six bottom rows. A fixed block may leave reachable gaps below the
// dashed boundary; such gaps must remain editable, even after pieces settle
// in the seventh row. Search actual piece positions, moves and wall-kick turns,
// not just the height of the pile or the existence of a narrow pixel path.
const SEARCH_ROTATIONS=SHAPES.map(base=>{
 const rotations=[base];
 for(let i=1;i<4;i++){
  const prev=rotations[i-1];
  rotations.push(prev[0].map((_,col)=>prev.map(row=>row[col]).reverse()));
 }
 return rotations;
});
function anyFutureModuleCanEnterBottom(){
 const start=H-CHUNK;
 // A clear straight drop proves reachability without searching turns or kicks.
 for(const shape of SHAPES){
  const x=Math.floor((W-shape[0].length)/2);
  for(let y=-1;!collide(x,y,shape);y++)if(y+shape.length-1>=start)return true;
 }
 for(const rotations of SEARCH_ROTATIONS){
  const queue=[],seen=new Set();
  const enqueue=(x,y,r)=>{
   const key=x+','+y+','+r;
   if(seen.has(key)||collide(x,y,rotations[r]))return false;
   seen.add(key);queue.push([x,y,r]);return true;
  };
  const first=rotations[0];
  enqueue(Math.floor((W-first[0].length)/2),-1,0);
  for(let at=0;at<queue.length;at++){
   const [x,y,r]=queue[at],current=rotations[r];
   for(let sy=0;sy<current.length;sy++)for(let sx=0;sx<current[sy].length;sx++){
    if(current[sy][sx] && y+sy>=start && y+sy<H)return true;
   }
   enqueue(x-1,y,r);
   enqueue(x+1,y,r);
   enqueue(x,y+1,r);
   const nextRotation=(r+1)%4;
   for(const dx of [0,-1,1,-2,2,-3,3]){
    if(enqueue(x+dx,y,nextRotation))break;
   }
  }
 }
 return false;
}
function bottomBlockIsClosed(){
 const bottom=board.slice(H-CHUNK);
 // Never save an untouched section just because the rest of the board is blocked.
 if(!bottom.some(row=>row.some(cell=>cell!==null)))return false;
 // Fully packed section is always ready; otherwise check actual reachability.
 if(bottom.every(row=>row.every(cell=>cell!==null)))return true;
 return !anyFutureModuleCanEnterBottom();
}
function lock(){
 if(!piece||!running)return;
 let overflow=false;
 for(let r=0;r<piece.shape.length;r++)for(let c=0;c<piece.shape[r].length;c++)if(piece.shape[r][c]){
  let y=piece.y+r;
  if(y<0)overflow=true;else board[y][piece.x+c]=piece.type;
 }
 piece=null;
 if(overflow){finish(false);return}
 // Freeze only if the lower section cannot accept any part of a new piece.
 // In particular, a piece touching the seventh row does NOT trigger a scroll.
 while(bottomBlockIsClosed()){
  built.push(...board.splice(H-CHUNK,CHUNK));
  board.unshift(...Array.from({length:CHUNK},()=>Array(W).fill(null)));
  const miss=built.slice(-CHUNK).flat().filter(v=>v===null).length;
  const blockNo=built.length/CHUNK;
  $('measureLesson').textContent=miss?`Пара секций №${blockNo}. Пустых клеток: ${miss}.`:`Пара секций №${blockNo} собрана без пропусков.`;
  if(blockNo===1){sayGuide([GUIDE_A.first],true);}
  else if(built.length>=TARGET-CHUNK){sayGuide([GUIDE_A.nearFinish],true);}
  else if(miss===0){sayGuide([GUIDE_A.nearly],true);}
  else if(missesBefore>miss+3){sayGuide([GUIDE_A.recover],true);}
  else if(miss>=14){sayGuide([GUIDE_A.gap],true);}
  else {sayGuide([GUIDE_A.several],true);}
  missesBefore=miss;
  if(built.length>=TARGET){finish(true);return}
 }
 spawn();updateStats();draw();
}
function sayGuide(phrases,priority=false){
 // Give all three control hints a full display window at the start of play.
 if(!running||paused || tutorialElapsed<30000 || guideCount>=8)return;
 // A minimum interval even for milestone lines keeps speech occasional.
 if(guideTimer<(priority?10500:24500))return;
 const phrase=phrases[Math.floor(rand()*phrases.length)];
 if(phrase===$('guideSays').textContent)return;
 $('guideSays').textContent=phrase;guideTimer=0;guideCount++;
}
// The objective is always the BOTTOM 30 rows (12 columns × 30 = 360).
// In a longer build the additional rows above the target NEVER add to score.
// Keep future (not yet reached) cells separate from gaps in reached rows.
function targetStats(s){
 const target=s.map.slice(-TARGET);
 let installed=0,gaps=0,future=0;
 for(const row of target)for(const cell of row){
  if(cell.status==='future')future++;
  else if(cell.value===null)gaps++;
  else installed++;
 }
 const outside=s.map.slice(0,Math.max(0,s.rows-TARGET));
 let above=0;
 for(const row of outside)for(const cell of row)if(cell.value!==null)above++;
 const area=W*TARGET;
 return {map:target,rows:TARGET,installed,gaps,future,empty:area-installed,
  above,area,pct:100*installed/area};
}
function getQuality(){const q=targetStats(collectSnapshot());return{cells:q.area,good:q.installed,missing:q.empty,pct:q.pct}}
let cachedInstalled=0;
function updateStats(){
 const snapshot=collectSnapshot(), q=targetStats(snapshot);
 cachedInstalled=q.installed;
 $('progressText').textContent=`${built.length} / ${TARGET}`;$('fillText').textContent=built.length&&q.area?`${q.pct.toFixed(1).replace('.',',')}%`:'—';$('moduleCount').textContent=cachedInstalled;drawSectionMini(snapshot,q);
}
function draw(){ctx.clearRect(0,0,288,432);ctx.fillStyle='#eff7fd';ctx.fillRect(0,0,288,432);for(let y=0;y<H;y++)for(let x=0;x<W;x++)cell(x,y,board[y][x],1);if(piece){let gy=piece.y;while(!collide(piece.x,gy+1,piece.shape))gy++;for(let r=0;r<piece.shape.length;r++)for(let c=0;c<piece.shape[r].length;c++)if(piece.shape[r][c]){cell(piece.x+c,gy+r,piece.type,.19);cell(piece.x+c,piece.y+r,piece.type,1)}}// Module geometry: two six-cell columns, live rows grouped in sixes.
 ctx.setLineDash([]);ctx.strokeStyle='#82afd0';ctx.lineWidth=2.1;
 ctx.beginPath();ctx.moveTo(6*CS,0);ctx.lineTo(6*CS,H*CS);ctx.stroke();
 ctx.strokeStyle='#aac9df';ctx.lineWidth=1.35;
 for(let r=CHUNK;r<H;r+=CHUNK){if(r===H-CHUNK)continue;ctx.beginPath();ctx.moveTo(0,r*CS+.5);ctx.lineTo(W*CS,r*CS+.5);ctx.stroke()}
 ctx.strokeStyle='#1760a7';ctx.lineWidth=1.7;ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(0,(H-CHUNK)*CS+.5);ctx.lineTo(W*CS,(H-CHUNK)*CS+.5);ctx.stroke();ctx.setLineDash([])}
function cell(x,y,type,alpha){if(y<0||y>=H)return;let px=x*CS,py=y*CS;ctx.globalAlpha=alpha;ctx.strokeStyle='#d6e7f2';ctx.lineWidth=.65;ctx.fillStyle=type===null?'#f3f9fe':COLORS[type];ctx.fillRect(px+1,py+1,CS-2,CS-2);ctx.strokeRect(px+.5,py+.5,CS-1,CS-1);if(type!==null){ctx.strokeStyle='#ffffff58';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(px+4,py+18);ctx.lineTo(px+18,py+4);ctx.moveTo(px+13,py+19);ctx.lineTo(px+19,py+13);ctx.stroke()}ctx.globalAlpha=1}
function drawNext(){const c=$('nextCanvas'),nc=c.getContext('2d');nc.clearRect(0,0,c.width,c.height);let sh=SHAPES[nextId],sz=12;const ox=(c.width-sh[0].length*sz)/2,oy=(c.height-sh.length*sz)/2;for(let r=0;r<sh.length;r++)for(let x=0;x<sh[r].length;x++)if(sh[r][x]){nc.fillStyle=COLORS[nextId];nc.fillRect(ox+x*sz+1,oy+r*sz+1,sz-2,sz-2);nc.strokeStyle='#ffffff88';nc.strokeRect(ox+x*sz+1,oy+r*sz+1,sz-2,sz-2)}}
function drawSectionMini(snap,q){
 const c=$('sectionsMini');
 if(!c)return;
 const g=c.getContext('2d');
 const w=c.width,h=c.height;
 g.clearRect(0,0,w,h);
 const pad=4,gap=4,cols=2,rows=5;
 const cellW=(w-pad*2-gap)/cols;
 const cellH=(h-pad*2-gap*(rows-1))/rows;
 const builtBands=Math.min(rows,Math.floor(snap.frozenRows/CHUNK));
 const ratios=[];
 for(let band=0;band<rows;band++){
  const start=q.rows-(band+1)*CHUNK;
  const end=start+CHUNK;
  for(let side=0;side<cols;side++){
   let filled=0;
   for(let y=Math.max(0,start);y<Math.min(q.rows,end);y++){
    for(let x=side*CHUNK;x<side*CHUNK+CHUNK;x++) if(q.map[y][x].value!==null) filled++;
   }
   ratios.push(filled/36);
  }
 }
 function roundRect(x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}
 function hatch(x,y,w,h,stroke,step,alpha){g.save();roundRect(x,y,w,h,3);g.clip();g.strokeStyle=stroke;g.lineWidth=1.05;g.globalAlpha=alpha;for(let i=-h;i<w+h;i+=step){g.beginPath();g.moveTo(x+i,y+h);g.lineTo(x+i+h,y);g.stroke();}g.restore();g.globalAlpha=1;}
 for(let topRow=0;topRow<rows;topRow++){
  const bandFromBottom=rows-1-topRow;
  for(let side=0;side<cols;side++){
   const idx=bandFromBottom*2+side;
   const x=pad+side*(cellW+gap),y=pad+topRow*(cellH+gap);
   roundRect(x,y,cellW,cellH,4);
   g.fillStyle='#f3f7fb';g.fill();
   const ratio=ratios[idx]||0;
   const fixed=bandFromBottom < builtBands;
   const current=!fixed && ratio>0;
   if(fixed){
    g.fillStyle='#5a8fbb';roundRect(x+1,y+1,cellW-2,cellH-2,3);g.fill();
    hatch(x+1,y+1,cellW-2,cellH-2,'#d8edf9',5,.42);
   }else if(current){
    g.fillStyle='#dbeaf4';roundRect(x+1,y+1,cellW-2,cellH-2,3);g.fill();
    const fillH=(cellH-2)*Math.max(.12,Math.min(1,ratio));
    roundRect(x+1,y+cellH-1-fillH,cellW-2,fillH,3);g.fillStyle='#93bed7';g.fill();
    hatch(x+1,y+1,cellW-2,cellH-2,'#7aa8c9',6,.28);
   }
   g.strokeStyle=fixed?'#2f6f9f':current?'#6e9fc0':'#bfd3e2';
   g.lineWidth=1.2;roundRect(x,y,cellW,cellH,4);g.stroke();
  }
 }
}

// A simplified weak-flash model. Each installed element is exposed to the same light fluence.
function measurement(){const proportion=cachedInstalled/(TARGET*W);const expected=22*proportion;rate=Math.round(poisson(expected*.75)/.75);$('rateText').textContent=String(rate);pulseCount=poisson(7*proportion);sigAmps=[];if(pulseCount>0){const a=Math.min(13,pulseCount);for(let i=0;i<a;i++)sigAmps.push({t:56+rand()*44,a:.78+rand()*.3})}drawScope()}
function drawScope(){const p=$('scopeTrace'),parts=[];let maxV=0;let result=[];for(let x=0;x<=650;x+=3){let v=0;for(const pulse of sigAmps){let dt=x-pulse.t;if(dt>0)v+=pulse.a*(1-Math.exp(-dt/3.1))*Math.exp(-dt/35)}v+=.018*Math.sin(x*.18+frames*.1)+.012*Math.sin(x*.73);maxV=Math.max(maxV,v);result.push([x,v])}let scale=Math.max(1.65,maxV*1.16);for(const [x,v] of result)parts.push(`${x===0?'M':'L'}${x} ${(91-70*v/scale).toFixed(2)}`);p.setAttribute('d',parts.join(' '));$('scopePeak').textContent=pulseCount+' имп.';$('scopeStatus').textContent=pulseCount?'● Сигнал':'○ Ожидание'}
// Final view: combine frozen macroblocks with EVERY installed cell from
// the unfinished live field. Previous versions silently discarded this field.
// A newly falling piece is excluded because it has not yet been installed.
let finalStats=null;
let participantTimer=null;
function collectSnapshot(){
 const firstLive=board.findIndex(row=>row.some(v=>v!==null));
 const occupiedLiveRows=firstLive<0?0:H-firstLive;
 const usedHeight=built.length+occupiedLiveRows;
 const rows=Math.max(TARGET,Math.ceil(usedHeight/CHUNK)*CHUNK);
 const map=Array.from({length:rows},()=>Array.from({length:W},()=>({status:'future',value:null})));
 const builtBlocks=built.length/CHUNK;
 for(let b=0;b<builtBlocks;b++)for(let r=0;r<CHUNK;r++){
  const vy=rows-(b+1)*CHUNK+r;
  for(let x=0;x<W;x++)map[vy][x]={status:'fixed',value:built[b*CHUNK+r][x]};
 }
 if(firstLive>=0){
  const offset=rows-built.length-H;
  for(let y=firstLive;y<H;y++){
   const vy=offset+y;
   if(vy<0||vy>=rows)continue;
   for(let x=0;x<W;x++)map[vy][x]={status:'working',value:board[y][x]};
  }
 }
 let installed=0,blankReached=0,fixed=0,working=0;
 for(const row of map)for(const item of row){
  if(item.status==='future')continue;
  if(item.value===null)blankReached++;
  else{installed++;if(item.status==='fixed')fixed++;else working++}
 }
 return {map,rows,installed,blankReached,fixed,working,frozenRows:built.length,builtBlocks};
}
function scanDraw(t){
 const c=scanctx,el=scanvas;
 const snap=finalStats;
 if(!snap)return;
 const w=Math.max(235,el.clientWidth||340),h=Math.max(120,el.clientHeight||230);
 const dpr=Math.min(2,window.devicePixelRatio||1),bw=Math.round(w*dpr),bh=Math.round(h*dpr);
 if(el.width!==bw||el.height!==bh){el.width=bw;el.height=bh;}
 c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
 c.fillStyle='#f8fbfe';c.fillRect(0,0,w,h);
 c.font='600 11px Roboto,Arial,sans-serif';c.textBaseline='alphabetic';c.fillStyle='#315d7e';
 const left=11,top=27,usableH=h-45,desiredWidth=Math.min(126,w*.34);
 const unit=Math.min(desiredWidth/W,usableH/snap.rows),mw=W*unit,mh=snap.rows*unit;
 const y0=top+Math.max(0,usableH-mh)*.44;
 const gx=left+mw+Math.max(14,w*.035),gr=w-12,gw=Math.max(40,gr-gx);
 c.fillText('Секции',left,16);c.fillText('Отклик',gx,16);
 const totalBlocks=snap.rows/CHUNK;
 // Empty future sections are grey; installed modules in the live area are
 // pencil-cyan, while modules in frozen rows are blue. White means a gap.
 for(let m=0;m<totalBlocks;m++)for(let side=0;side<2;side++){
  const mx=left+side*6*unit,my=y0+m*CHUNK*unit;
  const status=snap.map[m*CHUNK][side*6].status;
  c.fillStyle=status==='future'?'#f1f4f7':status==='fixed'?'#ecf6fc':'#f4fbff';
  c.fillRect(mx,my,6*unit,6*unit);
  if(status==='future'){
   c.strokeStyle='#d3dce4';c.lineWidth=.6;
   for(let k=0;k<6;k+=2){c.beginPath();c.moveTo(mx+k*unit,my+6*unit);c.lineTo(mx+6*unit,my+k*unit);c.stroke()}
  }
 }
 for(let y=0;y<snap.rows;y++)for(let x=0;x<W;x++){
  const item=snap.map[y][x];if(item.status==='future')continue;
  const px=left+x*unit,py=y0+y*unit;
  c.fillStyle=item.value===null?'#fff':item.status==='fixed'?'#487fae':'#4ba2c7';
  c.fillRect(px+.28,py+.28,Math.max(.45,unit-.56),Math.max(.45,unit-.56));
  if(item.value!==null && unit>4){
   c.strokeStyle='#d6eefb';c.lineWidth=.4;c.beginPath();c.moveTo(px+1.4,py+unit-1.4);c.lineTo(px+unit-1.4,py+1.4);c.stroke();
  }
 }
 c.strokeStyle='#245e92';c.lineWidth=1.55;
 for(let r=0;r<=totalBlocks;r++){const yy=y0+r*CHUNK*unit;c.beginPath();c.moveTo(left,yy);c.lineTo(left+mw,yy);c.stroke()}
 for(let x=0;x<=2;x++){const xx=left+x*6*unit;c.beginPath();c.moveTo(xx,y0);c.lineTo(xx,y0+mh);c.stroke()}
 c.fillStyle='#60798c';c.font='10px Roboto,Arial,sans-serif';
 c.fillText(`2 × ${totalBlocks} · 6 × 6`,left,Math.min(h-2,y0+mh+12));
 const xMin=gx+3,xMax=gr-2,plotW=xMax-xMin;
 c.strokeStyle='#d5e5f0';c.lineWidth=.7;
 for(let r=0;r<=totalBlocks;r++){const yy=y0+r*CHUNK*unit;c.beginPath();c.moveTo(xMin,yy);c.lineTo(xMax,yy);c.stroke()}
 c.setLineDash([3,4]);c.strokeStyle='#749bb7';c.beginPath();c.moveTo(xMax,y0);c.lineTo(xMax,y0+mh);c.stroke();c.setLineDash([]);
 c.fillStyle='#63839b';c.font='10px Roboto,Arial,sans-serif';c.textAlign='right';c.fillText('100%',xMax,Math.min(h-3,y0+mh+12));c.textAlign='left';
 // The same cells that appear on the map also determine the response curve.
 // The curve is a conceptual expected response at constant light fluence.
 const active=[];
 for(let y=0;y<snap.rows;y++){
  const row=snap.map[y],status=row[0].status;
  if(status==='future')continue;
  const n=row.filter(v=>v.value!==null).length;
  active.push({x:xMin+plotW*n/W,y:y0+(y+.5)*unit,status,viewRow:y});
 }
 for(const status of ['fixed','working']){
  c.strokeStyle=status==='fixed'?'#0055bb':'#2e94bd';c.lineWidth=2.1;c.lineJoin='round';c.lineCap='round';
  c.setLineDash(status==='working'?[4,3]:[]);c.beginPath();let started=false;
  for(const p of active){if(p.status!==status){started=false;continue}if(!started){c.moveTo(p.x,p.y);started=true}else c.lineTo(p.x,p.y)}c.stroke();
 }
 c.setLineDash([]);
 if(active.length){
  const rowNo=Math.floor(Math.max(0,t)/185)%active.length,p=active[rowNo],yy=p.y-unit/2;
  c.fillStyle='rgba(42,144,201,.19)';c.fillRect(left,yy,mw,unit);
  c.strokeStyle='#2e8dbb';c.lineWidth=.8;c.strokeRect(left,yy,mw,unit);
  c.fillStyle='#0055bb';c.beginPath();c.arc(p.x,p.y,Math.max(2,unit*.32),0,Math.PI*2);c.fill();
 }
}

// A distinct personal score is based ONLY on the fixed target (12 × 30).
// The laboratory plot remains accessible behind this presentation.
function participantAssessment(q,completed){
 const pct=q.pct;
 const reachedGoal=completed&&built.length>=TARGET;
 if(!reachedGoal){
  return {grade:'Цель пока не достигнута',message:'Сборка остановилась до завершения 30 целевых рядов. Установленные элементы учтены; попробуй собрать всю матрицу.'};
 }
 if(pct===100)return {grade:'Без единого пропуска!',message:'Все 360 клеток заняты. Ты собрал матрицу с максимальной чувствительной площадью в этой игровой модели.'};
 if(pct>=90)return {grade:'Отличная сборка',message:'Матрица заполнена очень плотно. Небольшое число пропусков почти не уменьшает ее чувствительную площадь.'};
 if(pct>=75)return {grade:'Хороший результат',message:'Большая часть чувствительной области собрана. Если уменьшить число пропусков, расчетный средний отклик станет сильнее.'};
 if(pct>=60)return {grade:'Матрица собрана',message:'Все целевые секции собраны, но пропуски заметно уменьшают чувствительную площадь. Результат можно улучшить.'};
 return {grade:'Попробуй плотнее',message:'Все целевые ряды пройдены, однако свободных клеток осталось много. Следующая сборка может дать более высокий отклик.'};
}
function prepareParticipantAssessment(q,completed){
 const assessment=participantAssessment(q,completed);
 $('participantPercent').innerHTML=q.pct.toFixed(1).replace('.',',')+'<span>%</span>';
 $('participantGrade').textContent=assessment.grade;
 $('participantCount').textContent=q.installed+' из 360 целевых клеток';
 $('participantTarget').textContent=completed&&built.length>=TARGET?'Цель достигнута: 30 из 30 рядов':'Цель: 30 рядов, сборка прервана';
 $('participantMessage').textContent=assessment.message;
 $('participantMeterFill').style.width='0%';
 $('participantOverlay').hidden=true;
}
function scheduleParticipantAssessment(q,completed){
 if(participantTimer!==null)clearTimeout(participantTimer);
 prepareParticipantAssessment(q,completed);
 participantTimer=setTimeout(()=>{
  participantTimer=null;
  if(screen!=='final')return;
  $('participantOverlay').hidden=false;cancelLoop();
  requestAnimationFrame(()=>$('participantMeterFill').style.width=q.pct.toFixed(2)+'%');
  $('participantViewMap').focus({preventScroll:true});
 },2800);
}

function finish(completed){
 if(finished)return;
 stopFieldHold();
 finished=true;running=false;paused=false;
 // Freeze the *visual snapshot* of the actual installed field before changing
 // scenes. An unfinished six-row section remains visible and counted.
 const snap=collectSnapshot();
 const q=targetStats(snap),ideal=q.area,activePct=q.pct;
 finalStats=q;
 const perfect=completed&&built.length>=TARGET&&built.every(row=>row.every(v=>v!==null));
 $('resultTitle').textContent=perfect?'Матрица без пропусков':completed?'Матрица собрана':'Сборка остановлена';
 $('finalFill').textContent=activePct.toFixed(1).replace('.',',')+'%';
 $('finalMissing').textContent=String(q.empty);
 const extra=q.above?` · клеток выше цели: ${q.above} (вне зачета)`:'';
 $('scanSummary').textContent=`Готово секций: ${Math.min(10,2*snap.builtBlocks)} из 10 · установлено ${q.installed} из ${ideal} клеток${extra}`;
 $('finalConclusion').textContent=(completed&&!perfect&&q.pct>=90)?GUIDE_A.finish+' При равномерном освещении ожидается более сильный средний отклик.':perfect?
  'Все 10 секций собраны без пропусков. При равномерном освещении ожидается равномерный отклик.':
  completed?'На карте показаны целевые 30 рядов: синие клетки — установленные элементы, белые — пропуски.':
  q.installed?'Темно-синим показаны элементы завершенных секций, голубым — элементы текущей части матрицы. К серым секциям ты еще не перешел.':
  'Матрица еще не собрана. Клетки выше целевого 30-го ряда не влияют на итоговый процент.';
 show('final');scanTime=0;scanDraw(0);scheduleParticipantAssessment(q,completed);
}
function start(){clearTimeout(splashTimer);reset();show('game');window.SipmMetrics?.start();}
function setPause(value){
 if(!running||finished)return;
 if(value){cancelInput();cancelLoop();}
 paused=value;
 $('pausedOverlay').classList.toggle('show',paused);
 $('helpScience').hidden=true;
 $('pauseTitle').textContent='Пауза';
 $('pauseText').textContent='Сборка и измерения приостановлены.';
 $('pauseBtn').textContent=paused?'▶':'Ⅱ';
 $('pauseBtn').setAttribute('aria-label',paused?'Продолжить игру':'Пауза');
 tick=performance.now();scheduleLoop();
}
function suspend(){
 if(screen==='game' && running && !paused)setPause(true);
 cancelLoop();
}
document.addEventListener('visibilitychange',()=>document.hidden?suspend():scheduleLoop());
window.addEventListener('pagehide',suspend);
window.addEventListener('pageshow',scheduleLoop);
document.addEventListener('sipm:suspend',suspend);
function showHelp(){
 if(!running)return;
 cancelInput();cancelLoop();
 paused=true;
 $('pausedOverlay').classList.add('show');
 $('pauseTitle').textContent='Как играть';
 $('pauseText').textContent='Коснись поля, чтобы повернуть фигуру. Удерживай палец, чтобы ускорить падение. Веди влево или вправо, чтобы переместить фигуру. Проведи вниз, чтобы сразу ее установить. Цель — заполнить 30 рядов (360 клеток) как можно плотнее.';
 $('helpScience').hidden=false;
 $('pauseBtn').textContent='▶';$('pauseBtn').setAttribute('aria-label','Продолжить игру');
}
function animate(time){animationFrame=0;let dt=Math.min(80,Math.max(0,time-tick));tick=time;frames++;if(screen==='game'&&running&&!paused){
 fallAccum+=dt;measureAccum+=dt;guideTimer+=dt;tutorialElapsed+=dt;
 if(tutorialIndex<TUTORIAL_HINTS.length && tutorialElapsed>=TUTORIAL_HINTS[tutorialIndex].at){
  $('guideSays').textContent=TUTORIAL_HINTS[tutorialIndex].text;
  guideTimer=0;tutorialIndex++;
 }
 if(guideTimer>26000){
  const density=built.length ? built.reduce((n,row)=>n+row.filter(v=>v!==null).length,0)/(built.length*W) : 0;
  const lines=built.length>=TARGET-CHUNK?[GUIDE_A.nearFinish]:
      !built.length?[GUIDE_A.firstRows]:
      density>=.94?[GUIDE_A.nearly,GUIDE_A.good]:
      density>=.78?[GUIDE_A.good,GUIDE_A.several]:
      [GUIDE_A.firstRows,GUIDE_A.several];
  sayGuide(lines);
  }let fallDelay=Math.max(390,760-built.length*7);
 // Gentle soft drop while a finger is held on the playfield (3× gravity).
 // Downward swipe still means immediate hard drop.
 if(softDropActive)fallDelay=Math.max(125,fallDelay/3);
 if(fallAccum>=fallDelay){fallAccum-=fallDelay;move(0,1)}if(measureAccum>=750){measureAccum-=750;measurement()}}if(screen==='final'){scanTime+=185;scanDraw(scanTime)}scheduleLoop()}
const SPLASHES=['splash1','splash4'];
const SPLASH_MS=[3900,4100];
let splashIndex=0,splashTimer=null;
function advanceSplash(){
 clearTimeout(splashTimer);splashIndex++;
 if(splashIndex>=SPLASHES.length){show('intro');return}
 playSplash(splashIndex);
}
function playSplash(index){splashIndex=index;show(SPLASHES[index]);splashTimer=setTimeout(advanceSplash,SPLASH_MS[index]);}
for(const id of SPLASHES){const node=$(id);node.addEventListener('click',e=>{if(e.target.closest('[data-skip-all]'))return;advanceSplash()})}
for(const btn of document.querySelectorAll('[data-skip-all]'))btn.addEventListener('click',e=>{e.stopPropagation();clearTimeout(splashTimer);show('intro')});

function anywhere(sceneName,action){$(sceneName).addEventListener('click',e=>{if(e.target.closest('button,a,input,textarea,select'))return;action()});}
anywhere('intro',start);
anywhere('final',()=>show('people'));

$('participantViewMap').addEventListener('click',()=>{$('participantOverlay').hidden=true;scheduleLoop();});
$('participantToPeople').addEventListener('click',()=>show('people'));
$('participantOverlay').addEventListener('click',e=>{if(e.target===$('participantOverlay')){$('participantOverlay').hidden=true;scheduleLoop();}});
$('introNext').addEventListener('click',start);$('toPeopleBtn').addEventListener('click',()=>show('people'));$('againFromPeople').addEventListener('click',start);$('pauseBtn').addEventListener('click',()=>setPause(!paused));$('resumeBtn').addEventListener('click',()=>setPause(false));$('helpBtn').addEventListener('click',showHelp);$('rotateBtn').addEventListener('click',rotate);$('hardBtn').addEventListener('click',hardDrop);
// Soft drop on press and hold. Ignore the synthetic click after pointer input.
let softTimer=null;const soft=$('softBtn');soft.addEventListener('pointerdown',e=>{e.preventDefault();if(soft.setPointerCapture)soft.setPointerCapture(e.pointerId);if(!running||paused)return;move(0,1);clearInterval(softTimer);softTimer=setInterval(()=>move(0,1),75)});for(const kind of ['pointerup','pointercancel','lostpointercapture'])soft.addEventListener(kind,()=>{clearInterval(softTimer);softTimer=null});
// Relative cell-by-cell drag: a new drag continues from the current piece position.
// On-screen actions: tap = rotate; horizontal drag = move; down swipe = hard drop;
// stationary hold (after 320 ms) = gentle soft drop until release.
const HOLD_DELAY_MS=320;
canvas.addEventListener('pointerdown',e=>{
 if(!running||paused||activePointer!==null)return;
 activePointer=e.pointerId;dragStartX=e.clientX;dragLastX=e.clientX;dragStartY=e.clientY;
 dragStartTime=performance.now();dragMoved=false;stopFieldHold();
 canvas.setPointerCapture(e.pointerId);
 holdTimer=setTimeout(()=>{
  holdTimer=null;
  if(screen==='game' && running && !paused && activePointer===e.pointerId && !dragMoved){
   softDropActive=true;
  }
 },HOLD_DELAY_MS);
 e.preventDefault();
});
canvas.addEventListener('pointermove',e=>{
 if(activePointer!==e.pointerId||!running||paused)return;
 const cellPx=canvas.getBoundingClientRect().width/W;
 let delta=e.clientX-dragLastX;
 let stepPx=Math.max(6,cellPx*.65);
 let n=Math.trunc(delta/stepPx);
 if(n!==0){dragMoved=true;for(let i=0;i<Math.min(Math.abs(n),W);i++)move(Math.sign(n),0);dragLastX+=n*stepPx}
 if(Math.abs(e.clientY-dragStartY)>16)dragMoved=true;
 if(dragMoved && holdTimer!==null){clearTimeout(holdTimer);holdTimer=null;}
 e.preventDefault();
});
canvas.addEventListener('pointerup',e=>{
 if(activePointer!==e.pointerId)return;
 const dx=e.clientX-dragStartX,dy=e.clientY-dragStartY,elapsed=performance.now()-dragStartTime;
 const wasHolding=softDropActive;
 activePointer=null;stopFieldHold();
 if(!running||paused)return;
 const velocity=Math.abs(dx)/Math.max(1,elapsed);
 if(dy>52&&Math.abs(dy)>Math.abs(dx)*1.1){hardDrop()}
 else if(Math.abs(dx)>38&&velocity>.6){toSide(Math.sign(dx))}
 else if(!wasHolding&&!dragMoved&&Math.abs(dx)<13&&Math.abs(dy)<13){rotate()}
 e.preventDefault();
});
for(const name of ['pointercancel','lostpointercapture']){
 canvas.addEventListener(name,e=>{
  // Release can trigger lostpointercapture after pointerup; only cancel current hold.
  if(activePointer===e.pointerId){activePointer=null;stopFieldHold();}
 });
}
// iOS Safari / Telegram webview: protect rapid rotations from double-tap zoom.
// Native pointer handling above still rotates on both taps.
let lastBoardTouchEnd=0;
canvas.addEventListener('touchend',e=>{
 if(screen!=='game'||e.changedTouches.length!==1)return;
 const now=performance.now();
 if(now-lastBoardTouchEnd<390)e.preventDefault();
 lastBoardTouchEnd=now;
},{passive:false});
canvas.addEventListener('dblclick',e=>e.preventDefault());
for(const name of ['gesturestart','gesturechange']){
 document.getElementById('game').addEventListener(name,e=>{
  if(screen==='game')e.preventDefault();
 },{passive:false});
}
$('shareBtn').addEventListener('click',async()=>{const q=finalStats;if(!q)return;const message=`В SiPM Tetris ИЯФиТ заполнено ${q.installed} из 360 клеток (нижние 30 рядов) — ${q.pct.toFixed(1).replace('.',',')}%.`;if(navigator.share){try{await navigator.share({title:'SiPM · научная игра ИЯФиТ',text:message,url:location.protocol.startsWith('http')?location.origin+location.pathname:undefined});return}catch(e){if(e.name==='AbortError')return;}}if(navigator.clipboard){try{await navigator.clipboard.writeText(message);$('shareBtn').textContent='Результат скопирован';return}catch(e){}}alert(message)});
document.addEventListener('keydown',e=>{if(screen!=='game'||(e.code!=='Escape'&&(paused||e.target.closest?.('button,a,input,textarea,select'))))return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code))e.preventDefault();if(e.code==='ArrowLeft')move(-1,0);if(e.code==='ArrowRight')move(1,0);if(e.code==='ArrowUp')rotate();if(e.code==='ArrowDown')move(0,1);if(e.code==='Space'&&!e.repeat)hardDrop();if(e.code==='Escape')setPause(!paused)});
// Intentionally exported solely for local functional testing, not for game interaction.
window.__sipmTest={start,move,rotate,hardDrop,toSide,finish,snapshot:()=>collectSnapshot(),state:()=>({screen,running,paused,finished,softDropActive,tutorialElapsed,tutorialIndex,x:piece?.x,y:piece?.y,width:piece?.shape[0]?.length,built:built.length,quality:getQuality(),board:board.map(r=>r.slice())}),force:({type=1,x=4,y=0}={})=>{if(!running)return;piece={type,shape:SHAPES[type].map(r=>r.slice()),x,y};draw()}};
board=emptyBoard();draw();drawScope();tick=performance.now();playSplash(0);
})();

