(function(root){'use strict';
const SYMBOLS=[null,'H','He','Li','Be','B','C','N','O','F','Ne','Na','Mg','Al','Si','P','S','Cl','Ar','K','Ca','Sc','Ti','V','Cr','Mn','Fe','Co','Ni','Cu','Zn','Ga','Ge','As','Se','Br','Kr','Rb','Sr','Y','Zr','Nb','Mo','Tc','Ru','Rh','Pd','Ag','Cd','In','Sn','Sb','Te','I','Xe','Cs','Ba','La','Ce','Pr','Nd','Pm','Sm','Eu','Gd','Tb','Dy','Ho','Er','Tm','Yb','Lu','Hf','Ta','W','Re','Os','Ir','Pt','Au','Hg','Tl','Pb','Bi','Po','At','Rn','Fr','Ra','Ac','Th','Pa','U','Np','Pu','Am','Cm','Bk','Cf','Es','Fm','Md','No','Lr','Rf','Db','Sg','Bh','Hs','Mt','Ds','Rg','Cn','Nh','Fl','Mc','Lv','Ts','Og'];
const ELEMENT_NAMES_RU=[null,'Водород','Гелий','Литий','Бериллий','Бор','Углерод','Азот','Кислород','Фтор','Неон','Натрий','Магний','Алюминий','Кремний','Фосфор','Сера','Хлор','Аргон','Калий','Кальций','Скандий','Титан','Ванадий','Хром','Марганец','Железо','Кобальт','Никель','Медь','Цинк','Галлий','Германий','Мышьяк','Селен','Бром','Криптон','Рубидий','Стронций','Иттрий','Цирконий','Ниобий','Молибден','Технеций','Рутений','Родий','Палладий','Серебро','Кадмий','Индий','Олово','Сурьма','Теллур','Иод','Ксенон','Цезий','Барий','Лантан','Церий','Празеодим','Неодим','Прометий','Самарий','Европий','Гадолиний','Тербий','Диспрозий','Гольмий','Эрбий','Тулий','Иттербий','Лютеций','Гафний','Тантал','Вольфрам','Рений','Осмий','Иридий','Платина','Золото','Ртуть','Таллий','Свинец','Висмут','Полоний','Астат','Радон','Франций','Радий','Актиний','Торий','Протактиний','Уран','Нептуний','Плутоний','Америций','Кюрий','Берклий','Калифорний','Эйнштейний','Фермий','Менделевий','Нобелий','Лоуренсий','Резерфордий','Дубний','Сиборгий','Борий','Хассий','Мейтнерий','Дармштадтий','Рентгений','Коперниций','Нихоний','Флеровий','Московий','Ливерморий','Теннессин','Оганесон'];
const ACTIVE_COLOR={1:'#4977a0',2:'#2a989f',4:'#348ec4',8:'#3376b5',16:'#3e9b8c',32:'#646caa',64:'#7e6dab',128:'#8062a1',256:'#76539f'};
const POS={1:[1,0],2:[1,1],4:[2,2],8:[4,4],16:[8,8],32:[16,16],64:[30,34],128:[54,74],256:[105,151]};
const VALUE_BY_COORD = new Map(Object.entries(POS).map(([v,[z,n]])=>[`${z},${n}`,Number(v)]));
// Ground-state chart positions from a dated offline snapshot, not an invented occupancy band.
function coord(v){const pair=POS[v]||POS[1];return {z:pair[0],n:pair[1]};}
function elementSymbol(z){return SYMBOLS[z]||'?';}
function elementName(z){return ELEMENT_NAMES_RU[z]||'Элемент';}
const RECORDS=root.ISOTOPES_NUCLIDE_DATA?.cells||[];
const CELLS=[];const CELL_MAP=new Map();
// Spatial row index: only visible Z rows are traversed on each animation frame.
const ROWS=Array.from({length:119},()=>[]);
for(const [z,n,mode] of RECORDS){
 const entry={z,n,a:z+n,mode,symbol:elementSymbol(z),name:elementName(z)};
 CELLS.push(entry);CELL_MAP.set(z+','+n,entry);
 if(z>=0&&z<ROWS.length)ROWS[z].push(entry);
}
for(const row of ROWS)row.sort((a,b)=>a.n-b.n);
const EXTENTS={minZ:1,maxZ:118,minN:0,maxN:Math.max(...CELLS.map(c=>c.n))};
function cellAt(z,n){return CELL_MAP.get(`${z},${n}`)||null;}
function gameValueAt(z,n){return VALUE_BY_COORD.get(`${z},${n}`)||null;}
const MODE_COLORS=Object.freeze({
 stable:{fill:'#6c95be',stroke:'#4c749d'},
 alpha:{fill:'#d9a56e',stroke:'#ad7846'},
 betaPlus:{fill:'#c4b3da',stroke:'#9078b2'},
 other:{fill:'#d7d8dd',stroke:'#9eaab8'},
 betaMinus:{fill:'#a9cbe3',stroke:'#86aecf'}
});
function colorForMode(mode){return MODE_COLORS[mode]||MODE_COLORS.betaMinus;}
function createMap(canvas,{detail=false}={}){
 const ctx=canvas.getContext('2d');
 const state={value:1,current:coord(1),source:coord(1),dest:coord(1),start:0,duration:detail?780:1220,travel:false,raf:0,
   view:{mode:detail?'overview':'focus',centerN:coord(1).n,centerZ:coord(1).z,cell:detail?5:15,manual:false},
   selected:cellAt(coord(1).z,coord(1).n), onSelect:null, dragging:false, dragMoved:false, dragStart:null};
 function ease(t){return t*t*(3-2*t);} function mix(a,b,p){return a+(b-a)*p;}
 function getFullCellSize(W,H){return Math.max(.5,Math.min((W-28)/(EXTENTS.maxN-EXTENTS.minN+1),(H-28)/(EXTENTS.maxZ-EXTENTS.minZ+1)));}
 function fitOverview(W,H){
   const cell=getFullCellSize(W,H);
   return {centerN:(EXTENTS.minN+EXTENTS.maxN)/2,centerZ:(EXTENTS.minZ+EXTENTS.maxZ)/2,cell};
 }
 function focusForValue(value,W,H){
   const base=coord(value);
   let cell=Math.min(Math.max(12,Math.min(W/14,H/10)),24);
   if(!detail) cell=Math.min(Math.max(11,Math.min(W/16,H/8)),18);
   const edgeShiftN=Math.min(Math.max(0,5-base.n),W/cell*.23);
   const edgeShiftZ=Math.min(Math.max(0,5-base.z),H/cell*.23);
   return {centerN:base.n+edgeShiftN,centerZ:base.z+edgeShiftZ,cell};
 }
 function setCanvasSize(){
   const cssW=Math.max(20,canvas.clientWidth),cssH=Math.max(20,canvas.clientHeight),dpr=Math.min(root.devicePixelRatio||1,2);
   const pw=Math.round(cssW*dpr),ph=Math.round(cssH*dpr);
   if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
   ctx.setTransform(dpr,0,0,dpr,0,0);
   return {W:cssW,H:cssH};
 }
 function motion(now){if(!state.travel)return {center:state.current,zoom:1};
   const raw=Math.max(0,Math.min(1,(now-state.start)/state.duration)),p=ease(raw);
   const center={z:mix(state.source.z,state.dest.z,p),n:mix(state.source.n,state.dest.n,p)};
   const zoom=detail?1:1-0.63*Math.sin(Math.PI*raw);
   if(raw>=1){state.travel=false;state.current=state.dest;return {center:state.current,zoom:1};}
   return {center,zoom};
 }
 function effectiveView(now,W,H){
   if(!detail){
     const motionState=motion(now);const focus=focusForValue(state.value,W,H);
     return {centerN:motionState.center.n,centerZ:motionState.center.z,cell:focus.cell*(motionState.zoom||1),overview:false};
   }
   return {...state.view,overview:state.view.mode==='overview'};
 }
 function drawCell(cell,px,py,size,labelMode){
   const gameVal=gameValueAt(cell.z,cell.n);const active=gameVal===state.value;const discovered=gameVal && gameVal<state.value;const styles=colorForMode(cell.mode);
   if(size<3){
     // At overview scale an outline is sub-pixel noise, so draw just one solid pixel-like mark.
     ctx.fillStyle=styles.fill;ctx.fillRect(px+.08,py+.08,Math.max(.65,size-.16),Math.max(.65,size-.16));
   }else{
     ctx.fillStyle=styles.fill;ctx.fillRect(px+.65,py+.65,Math.max(1,size-1.3),Math.max(1,size-1.3));
     ctx.strokeStyle=styles.stroke;ctx.lineWidth=.55;ctx.strokeRect(px+.65,py+.65,Math.max(1,size-1.3),Math.max(1,size-1.3));
   }
   if(discovered){ctx.fillStyle='rgba(37,95,162,.72)';ctx.fillRect(px+1.2,py+1.2,Math.max(1,size-2.4),Math.max(1,size-2.4));}
   if(gameVal){
     if(active){ctx.fillStyle=ACTIVE_COLOR[gameVal]||'#1c5797';ctx.fillRect(px+1.1,py+1.1,Math.max(1,size-2.2),Math.max(1,size-2.2));}
     ctx.strokeStyle=active?(gameVal===256?'#eac878':'#f0d293'):'rgba(240,210,147,.95)';ctx.lineWidth=active?1.8:1.15;ctx.strokeRect(px+0.2,py+0.2,Math.max(1,size-.4),Math.max(1,size-.4));
   }
   if(detail && state.selected && state.selected.z===cell.z && state.selected.n===cell.n){ctx.strokeStyle='#0f4f85';ctx.lineWidth=2.2;ctx.strokeRect(px-0.4,py-0.4,size+.8,size+.8);}
   if(labelMode==='symbol'){ctx.fillStyle=active?'#fff8e8':'#163f66';ctx.font=`700 ${Math.max(6,Math.min(size*.44,13))}px Roboto, Arial`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(cell.symbol,px+size/2,py+size/2+0.5);}
   else if(labelMode==='full'){
     const mass=String(cell.a), sym=cell.symbol;
     ctx.fillStyle=active?'#fff8e8':'#163f66';ctx.textAlign='center';ctx.textBaseline='middle';
     ctx.font=`700 ${Math.max(6,Math.min(size*.22,9))}px Roboto, Arial`;
     ctx.fillText(mass,px+size*.34,py+size*.26);
     ctx.font=`700 ${Math.max(7,Math.min(size*.34,13))}px Roboto, Arial`;
     ctx.fillText(sym,px+size*.54,py+size*.56);
   }
 }
 function draw(now=performance.now()){
   if(!canvas.clientWidth||!canvas.clientHeight){state.raf=0;state.travel=false;state.current=state.dest;return;}
   const {W,H}=setCanvasSize();ctx.clearRect(0,0,W,H);
   ctx.fillStyle='#f4f9fc';ctx.fillRect(0,0,W,H);
   ctx.save();ctx.strokeStyle='rgba(41,95,143,.055)';ctx.lineWidth=.7;
   for(let k=-H;k<W+H;k+=17){ctx.beginPath();ctx.moveTo(k,0);ctx.lineTo(k+H,H);ctx.stroke();}ctx.restore();
   const view=effectiveView(now,W,H);const cell=view.cell;const originX=W*.5-(view.centerN+0.5)*cell,originY=H*.5+(view.centerZ-0.5)*cell;
   const x=n=>originX+n*cell; const y=z=>originY-z*cell;
   const nMin=Math.max(EXTENTS.minN,Math.floor((-originX)/cell)-1),nMax=Math.min(EXTENTS.maxN,Math.ceil((W-originX)/cell)+1);
   const zMax=Math.min(EXTENTS.maxZ,Math.ceil(originY/cell)+1),zMin=Math.max(EXTENTS.minZ,Math.floor((originY-H)/cell)-1);
   // Blank grid cells are unreadable below 4px and cost tens of thousands of canvas calls.
   if(cell>=4){
     ctx.lineWidth=.5;
     for(let z=zMin;z<=zMax;z++)for(let n=nMin;n<=nMax;n++){
       const px=x(n),py=y(z);ctx.fillStyle='rgba(255,255,255,.3)';ctx.fillRect(px+.5,py+.5,Math.max(1,cell-1),Math.max(1,cell-1));ctx.strokeStyle='rgba(37,79,114,.08)';ctx.strokeRect(px+.5,py+.5,Math.max(1,cell-1),Math.max(1,cell-1));
     }
   }
   const labelMode=detail?(cell>=18?'full':cell>=10?'symbol':'none'):(cell>=14?'symbol':'none');
   for(let z=zMin;z<=zMax;z++){
     const row=ROWS[z]||[];
     for(const entry of row){
       if(entry.n<nMin)continue;
       if(entry.n>nMax)break;
       drawCell(entry,x(entry.n),y(entry.z),cell,labelMode);
     }
   }
   if(detail && view.overview){
     function endpoint(z,n,sym,toLeft){
       const px=x(n),py=y(z),tx=Math.max(2,Math.min(W-29,px+(toLeft?-30:5))),ty=Math.max(2,Math.min(H-34,py-13));
       ctx.fillStyle='rgba(250,253,255,.96)';ctx.strokeStyle='#c5d3e1';ctx.lineWidth=.65;
       ctx.fillRect(tx,ty,26,14);ctx.strokeRect(tx+.35,ty+.35,25.3,13.3);
       ctx.fillStyle='#1d5687';ctx.font='700 10px Roboto,Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(sym,tx+13,ty+7);
     }
     endpoint(1,0,'H',false);endpoint(118,176,'Og',true);
   }
   if(detail){
     ctx.fillStyle='rgba(255,255,255,.86)';ctx.fillRect(0,H-16,W,16);
     ctx.font='700 10px Roboto, Arial';ctx.fillStyle='#3e6b92';ctx.textBaseline='middle';ctx.textAlign='left';ctx.fillText('Z ↑',7,H-8);ctx.textAlign='right';ctx.fillText('N →',W-7,H-8);
   }
   if(state.travel)state.raf=requestAnimationFrame(draw);else state.raf=0;
 }
 function clampView(){
   const {W,H}=setCanvasSize();const minCell=getFullCellSize(W,H),maxCell=48;
   state.view.cell=Math.max(minCell,Math.min(maxCell,state.view.cell));
   // Allow centering edge nuclides while preventing arbitrary empty-space wandering.
   const nMargin=W/state.view.cell*.45,zMargin=H/state.view.cell*.45;
   state.view.centerN=Math.max(EXTENTS.minN-nMargin,Math.min(EXTENTS.maxN+nMargin,state.view.centerN));
   state.view.centerZ=Math.max(EXTENTS.minZ-zMargin,Math.min(EXTENTS.maxZ+zMargin,state.view.centerZ));
 }
 function redraw(){if(!state.travel && !state.raf)state.raf=requestAnimationFrame(draw);}
 function setValue(v,{animate=true}={}){
   if(!POS[v])return;state.value=v;state.dest=coord(v);
   if(!animate){state.travel=false;state.current=state.dest;state.source=state.dest;cancelAnimationFrame(state.raf);
     if(detail && state.view.mode==='focus' && !state.view.manual){const {W,H}=setCanvasSize();state.view={...focusForValue(v,W,H),mode:'focus',manual:false};}
     state.raf=0;redraw();return;
   }
   state.source={...state.current};state.start=performance.now();state.travel=true;cancelAnimationFrame(state.raf);draw(state.start);
 }
 function showOverview(){if(!detail)return;const {W,H}=setCanvasSize();state.view={...fitOverview(W,H),mode:'overview',manual:false};redraw();}
 function focusCurrent(){if(!detail)return;const {W,H}=setCanvasSize();state.view={...focusForValue(state.value,W,H),mode:'focus',manual:false};redraw();}
 function promoteToManual(){if(!detail)return;state.view={...state.view,mode:'manual',manual:true};}
 function zoomAt(factor,clientX,clientY){if(!detail)return;
   const rect=canvas.getBoundingClientRect(),{W,H}=setCanvasSize();
   const anchorX=clientX==null?W/2:clientX-rect.left,anchorY=clientY==null?H/2:clientY-rect.top;
   promoteToManual();const oldCell=state.view.cell;
   const whereN=state.view.centerN+(anchorX-W/2)/oldCell;
   const whereZ=state.view.centerZ-(anchorY-H/2)/oldCell;
   state.view.cell=oldCell*factor;clampView();
   state.view.centerN=whereN-(anchorX-W/2)/state.view.cell;
   state.view.centerZ=whereZ+(anchorY-H/2)/state.view.cell;
   clampView();redraw();
 }
 function zoomBy(factor){zoomAt(factor,null,null);}
 function panBy(dx,dy){if(!detail)return;promoteToManual();state.view.centerN-=dx/state.view.cell;state.view.centerZ+=dy/state.view.cell;clampView();redraw();}
 function screenToNuclide(clientX,clientY){ const rect=canvas.getBoundingClientRect(); const xScreen=clientX-rect.left,yScreen=clientY-rect.top; const {W,H}=setCanvasSize(); const view=effectiveView(performance.now(),W,H); const cell=view.cell; const originX=W*.5-(view.centerN+0.5)*cell,originY=H*.5+(view.centerZ-0.5)*cell; const n=Math.floor((xScreen-originX)/cell); const z=Math.ceil((originY-yScreen)/cell); return {z,n,cell}; }
 function selectAt(z,n){ const cell=cellAt(z,n); if(!cell) return null; state.selected=cell; if(typeof state.onSelect==='function') state.onSelect(cell); redraw(); return cell; }
 if(detail){
   canvas.style.touchAction='none';
   const pointers=new Map();let prevPinch=null,hadGesture=false,dragMoved=false;
   const getPinch=()=>{const pts=[...pointers.values()];if(pts.length<2)return null;
     return {x:(pts[0].x+pts[1].x)/2,y:(pts[0].y+pts[1].y)/2,
       distance:Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y)};};
   canvas.addEventListener('pointerdown',e=>{
     if(e.pointerType==='mouse' && e.button!==0)return;
     pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
     if(pointers.size===1){hadGesture=false;dragMoved=false;}
     if(pointers.size>=2){hadGesture=true;prevPinch=getPinch();}
     try{canvas.setPointerCapture(e.pointerId);}catch(_){}
   });
   canvas.addEventListener('pointermove',e=>{
     const prev=pointers.get(e.pointerId);if(!prev)return;
     pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
     if(pointers.size>=2){const next=getPinch();if(prevPinch && next){
       const deltaX=next.x-prevPinch.x,deltaY=next.y-prevPinch.y;
       if(Math.abs(deltaX)+Math.abs(deltaY)>.5)panBy(deltaX,deltaY);
       if(prevPinch.distance>1 && next.distance>1)zoomAt(next.distance/prevPinch.distance,next.x,next.y);
     }prevPinch=next;hadGesture=true;return;}
     const dx=e.clientX-prev.x,dy=e.clientY-prev.y;
     if(Math.abs(dx)+Math.abs(dy)>1){panBy(dx,dy);dragMoved=true;}
   });
   function endPointer(e){
     const exists=pointers.has(e.pointerId);if(!exists)return;
     if(pointers.size===1 && !hadGesture && !dragMoved){const hit=screenToNuclide(e.clientX,e.clientY);selectAt(hit.z,hit.n);}
     pointers.delete(e.pointerId);prevPinch=pointers.size>=2?getPinch():null;
     if(pointers.size===0){hadGesture=false;dragMoved=false;}
     else hadGesture=true;
   }
   canvas.addEventListener('pointerup',endPointer);
   canvas.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);prevPinch=null;hadGesture=true;});
   canvas.addEventListener('wheel',e=>{e.preventDefault();zoomAt(e.deltaY<0?1.16:1/1.16,e.clientX,e.clientY);},{passive:false});
 }
 root.addEventListener('resize',()=>{if(detail && !state.view.manual){if(state.view.mode==='overview')state.view=Object.assign(state.view,fitOverview(canvas.clientWidth,canvas.clientHeight));else state.view=Object.assign(state.view,focusForValue(state.value,canvas.clientWidth,canvas.clientHeight));}redraw();},{passive:true});
 if(detail)state.view={...fitOverview(canvas.clientWidth,canvas.clientHeight),mode:'overview',manual:false};draw();
 return {setValue,redraw,coord,canvas,showOverview,focusCurrent,zoomBy,panBy,selectAt,onSelect(fn){state.onSelect=fn;},getSelected(){return state.selected;},getView(){return {...state.view};},cellAt,elementSymbol,elementName};
}
root.NuclideMap={createMap,coord,POS,CELLS,cellAt,elementSymbol,elementName};
})(window);
