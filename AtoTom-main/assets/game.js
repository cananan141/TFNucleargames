
/* AtoTom v0.23 — stable needle atlas, one tap = one laser pulse, complete results.
   Gameplay deliberately simplified for arcadey field-evaporation; one specimen only. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const field=$('stageCanvas'),ctx=field.getContext('2d',{alpha:false}),result=$('resultCanvas'),rctx=result.getContext('2d');
const SW=941,SH=1672,DURATION=120,LAYERS=25,MAX_ACTIVE=180,RECEIVER_HALF=137,TIP_X=458,CHARGE_MAX=7,RECHARGE_SECONDS=5,FINAL_FLIGHT_GRACE=5.6;
const KIND={Fe:{name:'Fe',mass:55.845,color:'#6ab6ec',outline:'#2674b3',trailColor:'#5a9ed2',ion:'ionFe'},Ni:{name:'Ni',mass:58.6934,color:'#ac85d7',outline:'#7951a7',trailColor:'#9e7bc6',ion:'ionNi'},Cr:{name:'Cr',mass:51.9961,color:'#65c7a9',outline:'#278d78',trailColor:'#62b3a3',ion:'ionCr'}};
const rand=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const images={};
function loadFieldArt(){
 if(images.bg)return;
for(const [key,url] of Object.entries({
  bg:'paper_v08.jpg', needleAtlas:'needle_atlas.webp', laser:'laser_approved.png', carriage:'carriage_approved.png', rail:'rail_fixed.png',
  ionFe:'ion_fe_colored.png',ionNi:'ion_ni_colored.png',ionCr:'ion_cr_colored.png',detector:'detector_approved.png'
})){
 const img=new Image();img.decoding='async';img.src='assets/'+url;images[key]=img;
}
}
// Pre-rendered shaded atoms: every point is a physical pencil-style sphere,
// not a flat pixel or generic circle. Sprites are reused for performance.
const spheres={};
for(const [k,col] of Object.entries({Fe:['#f7fbff','#a8d4eb','#5a91b9'],Ni:['#fdfaff','#c7b5d9','#917cab'],Cr:['#f7fff9','#a5d8c7','#5b9a90']})){
 const c=document.createElement('canvas');c.width=36;c.height=36;const q=c.getContext('2d');
 const a=q.createRadialGradient(11,9,1,17,18,16);
 a.addColorStop(0,'#fff');a.addColorStop(.13,col[0]);a.addColorStop(.63,col[1]);a.addColorStop(1,col[2]);
 q.beginPath();q.arc(18,18,15.2,0,Math.PI*2);q.fillStyle=a;q.fill();q.strokeStyle=col[2];q.lineWidth=1.25;q.stroke();
 q.strokeStyle='rgba(17,80,151,.24)';q.lineWidth=.63;
 for(let n=0;n<7;n++){q.beginPath();q.moveTo(9+n*2.1,24);q.lineTo(13+n*2.1,28);q.stroke();}
 q.beginPath();q.ellipse(12,10.5,5.8,3.6,-.65,0,Math.PI*2);q.fillStyle='rgba(255,255,255,.52)';q.fill();
 spheres[k]=c;
}
// A restrained pencil-outline follows the existing textured sprite.
// Radius-based width keeps each atom legible at the tiny 3D-map scale,
// without turning the large flying ions into hard UI icons.
function ionOutline(q,k,x,y,r){
 q.save();
 q.strokeStyle=KIND[k].outline;
 q.globalAlpha=r<9?.83:.86;
 q.lineWidth=r<9?.95:Math.min(2.25,Math.max(1.05,r*.086));
 q.beginPath();q.arc(x,y,r*.925,0,Math.PI*2);q.stroke();
 q.restore();
}
function ball(q,k,x,y,r){
 const s=images[KIND[k].ion];
 if(s&&s.complete&&s.naturalWidth)q.drawImage(s,x-r,y-r,r*2,r*2);
 else q.drawImage(spheres[k],x-r,y-r,r*2,r*2);
 ionOutline(q,k,x,y,r);
}
// Each captured ion belongs to the physical specimen layer that produced it.
// The first slice is at the bottom tip of the inverted needle; later slices
// fill the model upwards into deeper material (not over the whole height).
const RECON_SLICES=LAYERS;
function getAtomPoint(rec,cx,top,mult=1){
 const p=pointForAtom(rec);
 // Compact projection of the SAME stored 3D sites shown in the rotating result.
 // Slices accumulate bottom to top as material evaporates.
 return {x:cx+(p.x*.88-p.z*.29)*66*mult,
         y:top+(1.15-p.y)/2.30*198*mult+p.z*10*mult,
         r:Math.max(3.7,(5.0+p.z*.35))*mult};
}

// Virtual non-uniform Fe-Ni-Cr specimen. A fixed 3D site is assigned to each
// potential ion before the experiment: Fe matrix, two Ni-enriched precipitate
// regions and one elongated Cr-enriched zone. This is an EDUCATIONAL example,
// not a reconstruction of measurements from a real material.
const sampleNormal=()=>Math.sqrt(-2*Math.log(Math.max(1e-9,Math.random())))*Math.cos(Math.PI*2*Math.random());
function makeSpecimen(){
 const variation={
   niA:rand(-.035,.035),niB:rand(-.035,.035),cr:rand(-.035,.035),
   angle:rand(-.25,.25)
 };
 const out=[];
 for(let layer=0;layer<LAYERS;layer++){
  const t=(layer+.5)/LAYERS;
  const wa=Math.exp(-Math.pow((t-.34)/.16,2));
  const wb=Math.exp(-Math.pow((t-.79)/.14,2));
  const wc=Math.exp(-Math.pow((t-.60)/.24,2));
  const weights={Fe:.63,Ni:.055+.77*wa+.70*wb,Cr:.04+.48*wc};
  const total=weights.Fe+weights.Ni+weights.Cr;
  const layerSites=[];
  for(let j=0;j<17;j++){
   const roll=rand(0,total);
   const kind=roll<weights.Fe?'Fe':roll<weights.Fe+weights.Ni?'Ni':'Cr';
   let x,z;
   const allowed=.155+.81*t;
   if(kind==='Ni'&&Math.random()<.88&&t>.17){
    // Two Ni-rich clusters at different depths. Their fixed coordinates mean
    // that rotation reveals the same regions from every viewing angle.
    const second=Math.random()<wb/(wa+wb+.00001);
    x=(second?.10:-.23)+(second?variation.niB:variation.niA)+sampleNormal()*(second?.110:.108);
    z=(second?.10:.23)+sampleNormal()*.105;
   }else if(kind==='Cr'&&Math.random()<.87&&t>.25){
    // An elongated, off-axis Cr-enriched region.
    x=.40+variation.cr+sampleNormal()*.10;
    z=-.25+sampleNormal()*.10;
   }else{
    // Fe forms the matrix, with a few dispersed Ni/Cr atoms.
    for(let trial=0;trial<12;trial++){
     const angle=rand(0,Math.PI*2),r=Math.sqrt(Math.random())*allowed*.96;
     x=Math.cos(angle)*r;z=Math.sin(angle)*r;
     // Matrix sites can exist around clusters but rarely in their dense cores.
     const nearA=wa>.17&&Math.hypot(x+.23,z-.23)<.19;
     const nearB=wb>.17&&Math.hypot(x-.10,z-.10)<.16;
     const nearCr=wc>.17&&Math.hypot(x-.40,z+.25)<.19;
     if(!(nearA||nearB||nearCr)||Math.random()<.13)break;
    }
   }
   // Preserve the conical shape of the specimen at each layer.
   const rad=Math.hypot(x,z);
   if(rad>allowed){const f=allowed/(rad||1);x*=f;z*=f;}
   const rot=variation.angle,rx=x*Math.cos(rot)-z*Math.sin(rot),rz=x*Math.sin(rot)+z*Math.cos(rot);
   layerSites.push({kind,pos:{x:rx,y:(t-.5)*2.30+rand(-.03,.03),z:rz}});
  }
  out.push(layerSites);
 }
 return out;
}

// The 25 approved pencil drawings form a compact image atlas. The initial
// composition and all following drawings come from the supplied 5x5 sheet.
// Each step uses the approved six progressive retreat poses, with stable upper pixels.
const NEEDLE_TIPS=[254,252,250,248,246,244,239,234,230,225,220,218,215,213,211,208,203,198,192,187,182,178,174,170,165,162];
const ATLAS_W=255,ATLAS_H=263,ATLAS_DRAW_X=271,ATLAS_DRAW_Y=125,ATLAS_DRAW_W=340,ATLAS_DRAW_H=360;
function tip(){
 const stage=clamp(g.layers,0,LAYERS);
 return ATLAS_DRAW_Y+NEEDLE_TIPS[stage]*ATLAS_DRAW_H/ATLAS_H;
}
const splashIds=['splash1','splash2'];const splashNext={splash1:'splash2',splash2:'intro'};
let screen='game',timer=null,raf=0,last=0,prevDraw=0,g=null,modal=null,paused=false,pointer=null,fireHold=false,keys=new Set();
function layoutStage(){const host=document.querySelector('.stage-host'),stage=document.querySelector('.art-stage');if(!host||!stage||screen!=='game')return;const available=Math.min(host.clientWidth,520,host.clientHeight*SW/SH);if(available>0){stage.style.width=available+'px';stage.style.height=(available*SH/SW)+'px';}}
function resizeViewport(){const visual=window.visualViewport;const h=Math.min(window.innerHeight||Infinity,visual?.height||Infinity);if(Number.isFinite(h)&&h>250)document.documentElement.style.setProperty('--view-h',Math.round(h)+'px');requestAnimationFrame(layoutStage);}
window.addEventListener('resize',resizeViewport,{passive:true});window.visualViewport?.addEventListener('resize',resizeViewport,{passive:true});
field.addEventListener('dblclick',e=>e.preventDefault());
function show(id){
 clearTimeout(timer);cancelAnimationFrame(raf);raf=0;last=0;prevDraw=0;
 document.querySelectorAll('.scene').forEach(x=>x.classList.toggle('active',x.id===id));
 screen=id;keys.clear();pointer=null;fireHold=false;
 if(id==='splash2'||id==='intro'||id==='game')loadFieldArt();
 if(id==='game'){layoutStage();start();requestAnimationFrame(layoutStage)}
 if(id==='result')drawResult();
 if(splashIds.includes(id)){const duration=id==='splash1'?3900:id==='splash2'?4400:4100;timer=setTimeout(()=>show(splashNext[id]),duration);}
}
$('toPeopleBtn').addEventListener('click',()=>show('people'));
$('againFromPeople').addEventListener('click',()=>show('game'));
function start(){window.AtoTomMetrics?.start();g={elapsed:0,caught:0,generated:0,missed:0,layers:0,charges:CHARGE_MAX,recharge:0,aperture:TIP_X,ions:[],sparks:[],ripples:[],pulse:0,cooldown:0,chargeWarning:0,chargeText:'',finishing:false,grace:FINAL_FLIGHT_GRACE,census:{Fe:0,Ni:0,Cr:0},registrations:[],specimen:makeSpecimen()};paused=false;modal=null;$('overlay').hidden=true;fireHold=false;draw();raf=requestAnimationFrame(loop);}
function warnCharge(){
 if(!g||g.finishing)return;
 g.chargeWarning=1.55;
 const remain=RECHARGE_SECONDS-g.recharge;
 g.chargeText=`ЛАЗЕР РАЗРЯЖЕН · ${Math.max(.1,remain).toFixed(1).replace('.',',')} С`;
}
function shoot(){
 if(screen!=='game'||!g||paused||modal||g.finishing||g.layers>=LAYERS)return false;
 if(g.charges<1){warnCharge();return false;}
 if(g.cooldown>0)return false;
 if(g.ions.length+17>MAX_ACTIVE){
  g.chargeWarning=1.55;g.chargeText='ДОЖДИСЬ РЕГИСТРАЦИИ ИОНОВ';return false;
 }
 const originY=tip(),laserX=g.aperture;
 g.charges--;g.cooldown=.32;g.pulse=.29;g.layers++;
 // Rising density: 9–11, 12–14, then 15–17 ions per pulse.
 const count=g.layers<=5?Math.floor(rand(9,12)):
   g.layers<=15?Math.floor(rand(12,15)):Math.floor(rand(15,18));
 // One species occupies a coherent landing band, letting the moving detector
 // register several nearly simultaneous ions without teleporting across the screen.
 const orientation=laserX<TIP_X-38?1:laserX>TIP_X+38?-1:0;
 const centers={};
 for(const key of ['Cr','Fe','Ni']){
  const side=orientation||((Math.random()<.5)?-1:1);
  const spread=key==='Cr'?[80,180]:key==='Fe'?[145,265]:[205,370];
  centers[key]=clamp(TIP_X+side*rand(...spread),108,833);
 }
 for(let j=0;j<count;j++){
  const site=g.specimen[g.layers-1][j];
  const k=site.kind;
  // Mass determines the order Cr < Fe < Ni; the time gaps are arcade-amplified.
  // Wider within-type variation makes individual arrivals less predictable.
  const nominal=k==='Cr'?1.02:k==='Fe'?2.15:3.48;
  const duration=nominal*rand(.86,1.14);
  // Wider, sometimes asymmetric spread within each species packet.
  const deviation=(Math.random()<.20?rand(-205,205):rand(-137,137));
  const landX=clamp(centers[k]+deviation,92,849);
  const stagger=rand(0,.24)+(j/count)*.10;
  g.ions.push({kind:k,layer:g.layers-1,slot:j,count,age:-stagger,
    fromX:TIP_X+rand(-6,6),fromY:originY,landX,
    curX:TIP_X,curY:originY,
    duration,curve:rand(-34,34),radius:26.5,speed:k,atomPos:site.pos});
  g.generated++;
 }
 for(let j=0;j<13;j++)g.sparks.push({x:TIP_X+rand(-6,6),y:originY+rand(-2,3),vx:rand(-80,80),vy:rand(-70,60),life:rand(.16,.38),max:.38,color:Math.random()<.7?'#279fe0':'#965bbf'});
 return true;
}
function collect(ion){
 g.ripples.push({offset:ion.curX-g.aperture,y:1276,age:0,max:.64,color:KIND[ion.kind].color});
 g.caught++;
  g.census[ion.kind]++;g.registrations.push({kind:ion.kind,layer:ion.layer,slot:ion.slot,count:ion.count,landX:ion.landX,pos:ion.atomPos});
 for(let j=0;j<8;j++)g.sparks.push({x:ion.curX,y:1276,vx:rand(-90,90),vy:rand(-80,25),life:rand(.14,.4),max:.4,color:KIND[ion.kind].color});
}
function miss(){g.missed++;}
function update(dt){if(!g)return;
 g.elapsed+=dt;
 g.cooldown=Math.max(0,g.cooldown-dt);
 g.pulse=Math.max(0,g.pulse-dt);g.chargeWarning=Math.max(0,g.chargeWarning-dt);
 // A single 5-second clock replenishes one rhombus, up to seven.
 if(g.charges<CHARGE_MAX&&!g.finishing){
  g.recharge+=dt;
  while(g.recharge>=RECHARGE_SECONDS&&g.charges<CHARGE_MAX){g.charges++;g.recharge-=RECHARGE_SECONDS;}
  if(g.charges===CHARGE_MAX)g.recharge=0;
 }
 const slide=860*dt;
 if(keys.has('ArrowLeft')||keys.has('KeyA'))g.aperture-=slide;
 if(keys.has('ArrowRight')||keys.has('KeyD'))g.aperture+=slide;
 g.aperture=clamp(g.aperture,179,762);
 // Laser only fires on a deliberate tap/click or a fresh Space keydown.
 for(let i=g.ions.length-1;i>=0;i--){
  const v=g.ions[i];v.age+=dt;if(v.age<0)continue;
  const q=clamp(v.age/v.duration,0,1),fast=q*q*(2-q);
  v.curY=v.fromY+(1276-v.fromY)*fast;
  v.curX=v.fromX+(v.landX-v.fromX)*Math.pow(q,.84)+v.curve*Math.sin(q*Math.PI);
  if(q>=1){if(Math.abs(v.curX-g.aperture)<=RECEIVER_HALF)collect(v);else miss();g.ions.splice(i,1);}
 }
 for(let i=g.sparks.length-1;i>=0;i--){const p=g.sparks[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;if(p.life<=0)g.sparks.splice(i,1);}
 for(let i=g.ripples.length-1;i>=0;i--){g.ripples[i].age+=dt;if(g.ripples[i].age>g.ripples[i].max)g.ripples.splice(i,1);}
 if(!g.finishing&&(g.elapsed>=DURATION||g.layers>=LAYERS)){
  g.finishing=true;g.grace=FINAL_FLIGHT_GRACE;
 }
 if(g.finishing){
  g.grace-=dt;
  if(g.grace<=0&&g.ions.length){
    // Every generated ion must be either registered or missed in the results.
    g.missed+=g.ions.length;
    g.ions.length=0;
  }
  if(g.ions.length===0)end();
 }
}
function loop(timestamp){if(screen!=='game')return;if(!last)last=timestamp;const dt=Math.min((timestamp-last)/1000,.048);last=timestamp;const mainArtReady=images.bg.complete&&images.bg.naturalWidth>0&&images.needleAtlas.complete&&images.needleAtlas.naturalWidth>0&&images.laser.complete&&images.laser.naturalWidth>0;if(mainArtReady&&!paused&&!modal)update(dt);if(screen==='game'&&timestamp-prevDraw>=33){draw();prevDraw=timestamp;}if(screen==='game')raf=requestAnimationFrame(loop);}
function F(x,y,font,color,text,align='left'){ctx.font=font;ctx.textAlign=align;ctx.textBaseline='alphabetic';ctx.fillStyle=color;ctx.fillText(String(text),x,y)}
function rect(x,y,w,h,fill){ctx.fillStyle=fill;ctx.fillRect(x,y,w,h)}
function cbezier(x1,y1,x2,y2,x3,y3,color,width=1){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.quadraticCurveTo(x2,y2,x3,y3);ctx.stroke();}
function roundRectStroke(x,y,w,h,r,fill,stroke,sw){ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=sw||2;ctx.stroke();}}
// The source paper texture contains a legacy score panel baked into its top
// 130 pixels. Keep the outer paper frame and replace that obsolete drawing with
// untouched hatching sampled from a blank area of the SAME original image.
// Cache only a 174px cap, so rendering remains fast on mobile Telegram.
let cleanPaperTop=null,cleanPaperSource=null;
function drawBg(){
 const bg=images.bg;
 if(!bg.complete||!bg.naturalWidth){
  ctx.fillStyle='#fbfdff';ctx.fillRect(0,0,SW,SH);return;
 }
 if(cleanPaperSource!==bg){
  cleanPaperSource=bg;cleanPaperTop=null;
  try{
   const cap=document.createElement('canvas');
   cap.width=SW;cap.height=174;
   const p=cap.getContext('2d');
   // The old paper image also contains the TOP CORNERS of its retired
   // scoreboard and outer frame. Copy only clean paper, including both edges.
   // Copy 941 pixels to 941 pixels: never stretch the paper or its fine pencil hatching.
   p.drawImage(bg,0,620,SW,174,0,0,SW,174);
   // Blend into the undisturbed lower field, restoring its original side
   // border gradually below the new live scoreboard.
   p.globalCompositeOperation='destination-in';
   const fade=p.createLinearGradient(0,128,0,174);
   fade.addColorStop(0,'rgba(0,0,0,1)');
   fade.addColorStop(1,'rgba(0,0,0,0)');
   p.fillStyle=fade;
   p.fillRect(0,0,SW,174);
   p.globalCompositeOperation='source-over';
   cleanPaperTop=cap;
  }catch(error){cleanPaperTop=null;}
 }
 ctx.drawImage(bg,0,0,SW,SH);
 if(cleanPaperTop)ctx.drawImage(cleanPaperTop,0,0);
}
function laserPanel(){
 // Seven hand-drawn rhombi are the ONLY energy indicator (no overheat bar).
 roundRectStroke(18,311,268,91,17,'rgba(255,255,255,.96)','#75a6d4',2.6);
 F(49,346,'bold 26px Arial','#183e63','ЛАЗЕР');
 for(let i=0;i<CHARGE_MAX;i++){
  const x=50+i*30,y=360;
  ctx.save();
  ctx.beginPath();ctx.moveTo(x+9,y);ctx.lineTo(x+27,y);ctx.quadraticCurveTo(x+30,y+1,x+29,y+5);
  ctx.lineTo(x+20,y+21);ctx.quadraticCurveTo(x+18,y+23,x+15,y+23);
  ctx.lineTo(x,y+23);ctx.quadraticCurveTo(x-2,y+21,x,y+18);ctx.lineTo(x+8,y+2);ctx.closePath();
  ctx.fillStyle=i<g.charges?'#1275d6':'#d9ebfa';ctx.fill();
  if(i===g.charges&&g.charges<CHARGE_MAX){
    ctx.save();ctx.clip();ctx.fillStyle='#479ee9';const height=23*clamp(g.recharge/RECHARGE_SECONDS,0,1);
    ctx.fillRect(x-2,y+23-height,33,height);ctx.restore();
  }
  ctx.lineWidth=1.2;ctx.strokeStyle='#a7cbea';ctx.stroke();
  ctx.strokeStyle='rgba(255,255,255,.29)';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(x+7,y+17);ctx.lineTo(x+13,y+5);ctx.stroke();
  ctx.restore();
 }
}
function hud(){
 // Keep the paper background continuous behind the rounded score panel (as in v0.28).
 // Do not paint an opaque full-width strip: it creates a visible horizontal seam.
 roundRectStroke(13,9,909,119,28,'#ffffff','#145cae',3.2);
 ctx.save();ctx.strokeStyle='#c1d8ec';ctx.lineWidth=1.9;
 for(const x of [316,619]){ctx.beginPath();ctx.moveTo(x,31);ctx.lineTo(x,111);ctx.stroke();}
 ctx.restore();
 const data=[
  {x:40,label:'ИОНЫ',value:g.caught.toLocaleString('ru-RU')},
  {x:346,label:'СЛОЙ',value:`${g.layers}/${LAYERS}`},
  {x:650,label:'ВРЕМЯ',value:(()=>{const s=Math.max(0,Math.ceil(DURATION-g.elapsed));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')})()}
 ];
 for(const item of data){
  F(item.x,48,'bold 24px Arial','#1c4267',item.label);
  F(item.x,102,'bold 46px Arial','#0862bb',item.value);
 }
 laserPanel();reconstructionPanel();
}
function drawCube(x,y,w,h){
 ctx.save();ctx.strokeStyle='rgba(59,107,166,.32)';ctx.lineWidth=1.35;
 const D=24,U=22;
 ctx.beginPath();ctx.moveTo(x,y+U);ctx.lineTo(x+w-D,y+U);ctx.lineTo(x+w,y);ctx.lineTo(x+D,y);
 ctx.lineTo(x,y+U);ctx.lineTo(x,y+h);ctx.lineTo(x+w-D,y+h);
 ctx.lineTo(x+w,y+h-U);ctx.lineTo(x+w,y);ctx.moveTo(x+w-D,y+U);ctx.lineTo(x+w-D,y+h);
 ctx.moveTo(x,y+h);ctx.lineTo(x+D,y+h-U);ctx.lineTo(x+w,y+h-U);
 ctx.stroke();
 for(let i=1;i<4;i++){const t=i/4;ctx.beginPath();ctx.moveTo(x,y+U+t*(h-U));ctx.lineTo(x+w-D,y+U+t*(h-U));ctx.strokeStyle='rgba(87,153,215,.10)';ctx.stroke();}
 ctx.restore();
}
function drawCloud(q,opts){
 const {cx,top,maxCount,mult=1}=opts;
 const atoms=g.registrations.slice(0,maxCount);
 // Back-to-front sorting by depth, while each atom stays assigned to its own layer.
 const ordered=atoms.map(rec=>({rec,p:getAtomPoint(rec,cx,top,mult)}))
   .sort((a,b)=>a.p.y-b.p.y);
 for(const a of ordered)ball(q,a.rec.kind,a.p.x,a.p.y,a.p.r);
}
function reconstructionPanel(){
 // Extended vertically, matching the approved third-reference atom reconstruction.
 roundRectStroke(620,171,301,520,18,'#ffffff','#78a8d6',2.6);
 F(647,213,'bold 26px Arial','#173c62','РЕКОНСТРУКЦИЯ');
 const percent=g.generated?Math.min(100,Math.round(g.caught/g.generated*100)):0;
 F(649,262,'bold 43px Arial','#0861b8',`${percent}%`);
 drawCube(661,270,225,242);

 drawCloud(ctx,{cx:769,top:283,maxCount:g.caught,mult:1});
 // Progress and element census.
 roundRectStroke(649,521,241,18,8,'#eff7ff','#84b5db',1.5);
 roundRectStroke(650,522,239*percent/100,16,7,'#72a6e5',null,0);
 ctx.strokeStyle='#d4e6f5';ctx.lineWidth=1.25;
 ctx.beginPath();ctx.moveTo(648,555);ctx.lineTo(894,555);ctx.stroke();
 const census=g.census;
 for(const [i,k] of ['Fe','Ni','Cr'].entries()){
  const y=590+i*42;
  ball(ctx,k,669,y-7,13);
  F(695,y,'italic 25px Arial','#1d4e7d',k);
  F(880,y,'italic 25px Arial','#1d4e7d',census[k].toLocaleString('ru-RU'),'right');
  if(i<2){ctx.strokeStyle='#e0ecf7';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(648,y+12);ctx.lineTo(893,y+12);ctx.stroke();}
 }
}
function needle(){
 const img=images.needleAtlas;
 if(img && img.complete && img.naturalWidth){
  const stage=clamp(g.layers,0,LAYERS);
  const col=stage%5;
  const row=Math.floor(stage/5);
  ctx.drawImage(img,col*ATLAS_W,row*ATLAS_H,ATLAS_W,ATLAS_H,
    ATLAS_DRAW_X,ATLAS_DRAW_Y,ATLAS_DRAW_W,ATLAS_DRAW_H);
 }
}
function guideTrajectories(){
 // Intentionally empty: the approved background has uniform diagonal pencil hatching.
 // No static fans, trajectory guides or beams may originate at the specimen.
}
function shot(){
 // There is NO permanent guide beam; only a short laser pulse is visible.
 if(g.pulse<=0)return;
 const tipY=tip(),x0=g.aperture,x1=TIP_X,y0=1358;
 const strength=clamp(g.pulse/.18,0,1);
 ctx.save();ctx.globalAlpha=strength;ctx.lineCap='round';
 const grad=ctx.createLinearGradient(x0,y0,x1,tipY);
 grad.addColorStop(0,'#6dc9f7');grad.addColorStop(.58,'#c1eaff');grad.addColorStop(1,'#80a4eb');
 ctx.shadowColor='#75c8fa';ctx.shadowBlur=19;ctx.strokeStyle=grad;ctx.lineWidth=13;
 ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,tipY);ctx.stroke();
 ctx.shadowBlur=8;ctx.lineWidth=5;ctx.strokeStyle='#4aaaf0';ctx.stroke();
 ctx.shadowBlur=0;ctx.lineWidth=2.7;ctx.strokeStyle='#ffffff';ctx.stroke();
 const glow=ctx.createRadialGradient(x1,tipY,1,x1,tipY,42);
 glow.addColorStop(0,'rgba(255,255,255,1)');glow.addColorStop(.12,'rgba(198,239,255,.98)');
 glow.addColorStop(.45,'rgba(145,188,243,.25)');glow.addColorStop(1,'rgba(96,167,236,0)');
 ctx.fillStyle=glow;ctx.beginPath();ctx.arc(x1,tipY,42,0,Math.PI*2);ctx.fill();
 ctx.restore();
}
function movingIons(){
 // Each moving ion uses the exact pencil sphere texture from the approved specimen.
 // The trail is a broad, transient stroke following the ion's actual path,
 // not a permanent fan, guide line, or beam originating from the specimen.
 for(const v of g.ions){
  if(v.age<0)continue;
  const k=KIND[v.kind],trackColor=k.trailColor||k.color,q=clamp(v.age/v.duration,0,1);
  const travel=v.kind==='Cr'?182:v.kind==='Fe'?171:160;
  const pts=[{x:v.curX,y:v.curY}];
  let walked=0,previous=pts[0];
  // Sample the SAME parametric trajectory used by update(), backward from the head.
  for(let s=1;s<=39;s++){
   const oldQ=Math.max(0,q-s*.014);
   const smooth=oldQ*oldQ*(2-oldQ);
   const p={x:v.fromX+(v.landX-v.fromX)*Math.pow(oldQ,.84)+v.curve*Math.sin(oldQ*Math.PI),
            y:v.fromY+(1276-v.fromY)*smooth};
   const dx=previous.x-p.x,dy=previous.y-p.y,d=Math.hypot(dx,dy);
   if(d>.01){
    if(walked+d>travel){const f=(travel-walked)/d;pts.push({x:previous.x-dx*f,y:previous.y-dy*f});break;}
    pts.push(p);walked+=d;previous=p;
   }
   if(oldQ===0||walked>=travel)break;
  }
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  const n=pts.length;
  if(n>1){
   // Translucent wide pastel wash, brighter and wider towards the ion.
   for(let i=n-1;i>0;i--){
    const intensity=1-(i-1)/Math.max(1,n-1);
    const p=pts[i],h=pts[i-1];
    ctx.globalAlpha=.018+.075*intensity;
    ctx.strokeStyle=trackColor;ctx.lineWidth=6+19*intensity;
    ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(h.x,h.y);ctx.stroke();
   }
   // Colored pencil core — broad enough to read at phone scale.
   for(let i=n-1;i>0;i--){
    const intensity=1-(i-1)/Math.max(1,n-1);
    const p=pts[i],h=pts[i-1];
    ctx.globalAlpha=.03+.18*intensity;
    ctx.strokeStyle=trackColor;ctx.lineWidth=1.2+8.4*intensity;
    ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(h.x,h.y);ctx.stroke();
   }
   // Subtle parallel pencil fibers reinforce direction without a skinny 'wire'.
   for(const offset of [-4.2,4.2]){
    ctx.beginPath();
    for(let i=n-1;i>=0;i--){
     const p=pts[i],before=pts[Math.min(i+1,n-1)],after=pts[Math.max(i-1,0)];
     const dx=after.x-before.x,dy=after.y-before.y,len=Math.hypot(dx,dy)||1;
     const fade=1-i/Math.max(1,n-1);
     const x=p.x-dy/len*offset*fade,y=p.y+dx/len*offset*fade;
     if(i===n-1)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    ctx.globalAlpha=.10;ctx.strokeStyle=trackColor;ctx.lineWidth=1.1;ctx.stroke();
   }
  }
  ctx.globalAlpha=1;
  const sprite=images[k.ion];
  if(sprite&&sprite.complete&&sprite.naturalWidth){
    ctx.drawImage(sprite,v.curX-v.radius,v.curY-v.radius,2*v.radius,2*v.radius);
    ionOutline(ctx,v.kind,v.curX,v.curY,v.radius);
  }else ball(ctx,v.kind,v.curX,v.curY,v.radius);
  ctx.font='bold 25px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineWidth=1.7;ctx.strokeStyle='rgba(255,255,255,.68)';ctx.fillStyle='#244a79';
  ctx.strokeText('+',v.curX,v.curY+.5);ctx.fillText('+',v.curX,v.curY+.5);
  ctx.restore();
 }
}

function rail(){
 const r=images.rail;
 if(r.complete&&r.naturalWidth){ctx.drawImage(r,11,1454,919,88);}
 else{ctx.lineWidth=6;ctx.strokeStyle='#2b72ba';ctx.beginPath();ctx.moveTo(16,1540);ctx.lineTo(925,1540);ctx.stroke();}
}
function receiver(){
 const detector=images.detector,x=g.aperture,w=304,h=54,top=1249;
 // The approved image is already pencil-hatched and perspective-correct.
 if(detector.complete&&detector.naturalWidth){ctx.drawImage(detector,x-w/2,top,w,h);return;}
 // Strict fallback only if the image has not loaded.
 ctx.save();ctx.beginPath();ctx.moveTo(x-w*.45,top);ctx.lineTo(x+w*.45,top);
 ctx.lineTo(x+w*.50,top+h);ctx.lineTo(x-w*.50,top+h);ctx.closePath();
 ctx.fillStyle='rgba(174,223,253,.36)';ctx.fill();ctx.lineWidth=2.2;ctx.strokeStyle='#2590d9';ctx.setLineDash([7,5]);ctx.stroke();ctx.restore();
}
function rippleEffects(){
 if(!g.ripples.length)return;
 ctx.save();ctx.beginPath();ctx.rect(g.aperture-145,1249,290,54);ctx.clip();
 for(const r of g.ripples){
  const x=g.aperture+r.offset,k=r.age/r.max,base=6+38*k;
  ctx.globalAlpha=(1-k)*.83;
  for(let i=0;i<3;i++){
   ctx.beginPath();ctx.ellipse(x,1276,base+i*10,(base+i*10)*.27,0,0,Math.PI*2);
   ctx.strokeStyle=r.color;ctx.lineWidth=2.3-i*.3;ctx.stroke();
  }
  ctx.fillStyle='#eafaff';ctx.beginPath();ctx.arc(x,1276,2.8*(1-k),0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
}
function movingModule(){
 // Three physically separate assets: stationary rail, movable carriage, movable laser.
 const carriage=images.carriage, laser=images.laser;
 if(carriage.complete&&carriage.naturalWidth){
   ctx.drawImage(carriage,g.aperture-119,1466,238,77);
 }
 if(laser.complete&&laser.naturalWidth){
   ctx.drawImage(laser,g.aperture-165,1341,330,197);
 } else {
   roundRectStroke(g.aperture-112,1420,225,135,10,'#edf6ff','#1a538b',3);
 }
 ctx.fillStyle='#1274c9';
 for(const d of [-1,1]){
  const ax=g.aperture+d*233,ay=1448;if(ax<28||ax>916)continue;
  ctx.beginPath();ctx.moveTo(ax-d*28,ay-4);ctx.lineTo(ax+d*14,ay-4);ctx.lineTo(ax+d*14,ay-10);
  ctx.lineTo(ax+d*30,ay);ctx.lineTo(ax+d*14,ay+10);ctx.lineTo(ax+d*14,ay+4);ctx.lineTo(ax-d*28,ay+4);ctx.closePath();ctx.fill();
 }
}
function overlays(){
 for(const sp of g.sparks){ctx.save();ctx.globalAlpha=clamp(sp.life/sp.max,0,1);ctx.fillStyle=sp.color;ctx.beginPath();ctx.arc(sp.x,sp.y,2.15,0,Math.PI*2);ctx.fill();ctx.restore();}
 if(g.chargeWarning>0){
  ctx.save();ctx.globalAlpha=Math.min(1,g.chargeWarning/.16);
  const x=clamp(g.aperture,190,750);
  roundRectStroke(x-197,1560,394,47,12,'rgba(255,250,235,.97)','#d5a254',2.1);
  const warning=g.chargeText.startsWith('ЛАЗЕР РАЗРЯЖЕН') ? `ЛАЗЕР РАЗРЯЖЕН · ${Math.max(0,RECHARGE_SECONDS-g.recharge).toFixed(1).replace('.',',')} С` : g.chargeText;
  F(x,1592,'bold 22px Arial','#925421',warning,'center');
  ctx.restore();
 }
}
function draw(){if(!g)return;
 drawBg();needle();rail();shot();receiver();movingIons();rippleEffects();movingModule();hud();overlays();
 const tipText=g.finishing?'ДОЛОВИ ОСТАВШИЕСЯ ИОНЫ':g.layers===0?'КОСНИСЬ ЭКРАНА ДЛЯ АКТИВАЦИИ ЛАЗЕРНОГО ИСПАРЕНИЯ':'ПЕРЕМЕЩАЙ ПОЛЕ ДЕТЕКТОРА ДЛЯ РЕГИСТРАЦИИ ИОНОВ';
 const hint=$('controlSubText');if(hint.textContent!==tipText)hint.textContent=tipText;
}
let resultYaw=.55,resultPitch=-.27,resultDrag=null,resultLast=0;
function projectAtom(wx,wy,wz,w,h,yaw,pitch){
 const ca=Math.cos(yaw),sa=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 const xr=wx*ca-wz*sa,zr=wx*sa+wz*ca;
 const yr=wy*cp-zr*sp,depth=wy*sp+zr*cp;
 const perspective=1/(1+depth*.072);
 const scale=Math.min(w/3.45,h/2.95)*perspective;
 return {x:w*.5+xr*scale,y:h*.50-yr*scale,depth,scale};
}
function pointForAtom(a){
 if(a.pos)return a.pos;
 const t=a.layer/(LAYERS-1);
 // Annular radial sampling: measured layer index sets DEPTH, detector position
 // and event order suggest lateral placement. Missing ions leave true gaps.
 const angle=(a.slot+1)*2.3999632297+a.layer*.48+(a.landX-TIP_X)*.0014;
 const r=(.12+.78*t)*Math.sqrt((a.slot+.5)/Math.max(a.count,1));
 return {x:Math.cos(angle)*r,y:(t-.5)*2.34,z:Math.sin(angle)*r};
}
function drawResult3D(){
 if(!g)return;
 const w=result.width,h=result.height;
 rctx.clearRect(0,0,w,h);
 const projected=[];
 for(const a of g.registrations){const p=pointForAtom(a),q=projectAtom(p.x,p.y,p.z,w,h,resultYaw,resultPitch);projected.push({a,q});}
 // Thin 3D bounding cage and three axes, like scientific point-cloud viewers.
 rctx.save();rctx.strokeStyle='rgba(45,117,174,.19)';rctx.lineWidth=1.1;
 const corners=[];
 for(const y of [-1.19,1.19])for(const x of [-1.02,1.02])for(const z of [-1.02,1.02])corners.push(projectAtom(x,y,z,w,h,resultYaw,resultPitch));
 const edges=[[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[3,7],[4,5],[4,6],[5,7],[6,7]];
 for(const [i,j] of edges){rctx.beginPath();rctx.moveTo(corners[i].x,corners[i].y);rctx.lineTo(corners[j].x,corners[j].y);rctx.stroke();}
 rctx.restore();
 projected.sort((a,b)=>b.q.depth-a.q.depth);
 for(const {a,q} of projected){const rad=Math.max(3.35,4.9*(q.scale/(Math.min(w/3.45,h/2.95))));ball(rctx,a.kind,q.x,q.y,rad);}
 // Empty sample depth remains empty — the model is built only from collected events.
}
function resultLoop(t){if(screen!=='result')return;if(resultLast&&t-resultLast<32){raf=requestAnimationFrame(resultLoop);return;}const dt=Math.min(.050,(t-(resultLast||t))/1000);resultLast=t;
 if(!resultDrag)resultYaw+=dt*.21;
 drawResult3D();raf=requestAnimationFrame(resultLoop);
}
function drawResult(){
 if(!g)return;
 const all=g.generated,ratio=all?g.caught/all:0;
 const quality=g.layers>=LAYERS&&ratio>.72?'Полная реконструкция':ratio>.45?'Хороший эксперимент':'Частичная реконструкция';
 $('resultTitle').textContent=quality;$('resultPercent').textContent=Math.round(ratio*100)+'%';
 $('resultIons').textContent=g.caught.toLocaleString('ru-RU');
 $('resultMissed').textContent=g.missed.toLocaleString('ru-RU');
 resultYaw=.55;resultPitch=-.27;resultLast=0;resultDrag=null;
 drawResult3D();raf=requestAnimationFrame(resultLoop);
}
result.addEventListener('pointerdown',e=>{if(screen!=='result')return;
 if(!e.isPrimary||e.button!==0)return;resultDrag={id:e.pointerId,x:e.clientX,y:e.clientY};result.setPointerCapture?.(e.pointerId);e.preventDefault();});
result.addEventListener('pointermove',e=>{if(!resultDrag||resultDrag.id!==e.pointerId)return;
 const rect=result.getBoundingClientRect(),dx=e.clientX-resultDrag.x,dy=e.clientY-resultDrag.y;
 resultYaw+=dx/Math.max(1,rect.width)*5.1;
 resultPitch=clamp(resultPitch-dy/Math.max(1,rect.height)*3.2,-1.22,1.22);
 resultDrag.x=e.clientX;resultDrag.y=e.clientY;e.preventDefault();});
const releaseResult=e=>{if(resultDrag?.id===e.pointerId)resultDrag=null;};
result.addEventListener('pointerup',releaseResult);result.addEventListener('pointercancel',releaseResult);
function end(){if(screen!=='game')return;paused=true;show('result')}
function openModal(mode){if(screen!=='game')return;modal=mode;paused=true;pointer=null;keys.clear();fireHold=false;cancelAnimationFrame(raf);$('overlay').hidden=false;$('overlayTitle').textContent=mode==='help'?'Как играть':'Пауза';$('overlayMessage').textContent=mode==='help'?'Необходимо испарить 25 атомных слоев за 2 минуты. Таймер находится вверху справа.\n\nПри каждом лазерном импульсе с поверхности отрывается от 9 до 17 ионов. Лови ионы голубым полем детектора, двигающимся вместе с лазером. Скорость движения ионов зависит от их массы: атомы Cr — самые быстрые, Fe — средние, Ni — медленные.\n\nКасание игрового поля — импульс, движение по экрану — перемещение лазера и приемника детектора.':'Эксперимент приостановлен.';$('overlaySecondary').textContent=mode==='help'?'К паузе':'Правила';$('overlayPrimary').textContent='Продолжить';}
function closeModal(){if(!modal)return;modal=null;paused=false;$('overlay').hidden=true;last=0;raf=requestAnimationFrame(loop);}
$('pauseBtn').addEventListener('click',()=>modal?closeModal():openModal('pause'));$('helpBtn').addEventListener('click',()=>openModal('help'));$('overlayPrimary').addEventListener('click',closeModal);$('overlaySecondary').addEventListener('click',()=>openModal(modal==='help'?'pause':'help'));
function xPos(e){const r=field.getBoundingClientRect();return clamp((e.clientX-r.left)/r.width*SW,179,762)}
// Suppress WebKit's selection loupe/callout on the play surface only.
for(const type of ['touchstart','contextmenu','selectstart','dragstart']){
 field.addEventListener(type,event=>{if(event.cancelable)event.preventDefault();},{passive:false});
}
field.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0||screen!=='game'||paused||modal)return;if(pointer&&pointer.id!==e.pointerId)return;pointer={id:e.pointerId,x:e.clientX,y:e.clientY,origin:g.aperture,at:performance.now(),moved:0};field.setPointerCapture?.(e.pointerId);e.preventDefault();});
field.addEventListener('pointermove',e=>{if(!pointer||pointer.id!==e.pointerId||!g)return;pointer.moved=Math.max(pointer.moved,Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y));const r=field.getBoundingClientRect();g.aperture=clamp(pointer.origin+(e.clientX-pointer.x)/r.width*SW,179,762);e.preventDefault();});
function release(e){if(!pointer||pointer.id!==e.pointerId)return;if(screen==='game'&&!paused&&!modal&&e.type==='pointerup'&&pointer.moved<13&&performance.now()-pointer.at<340)shoot();pointer=null;e.preventDefault();}
field.addEventListener('pointerup',release);field.addEventListener('pointercancel',release);field.addEventListener('lostpointercapture',release);

window.addEventListener('keydown',e=>{if(screen!=='game'||(e.target.closest?.('button')&&e.code==='Space'))return;if(['Space','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.code==='Escape'||e.code==='KeyP'){if(modal)closeModal();else openModal('pause');return;}if(e.code==='Space'&&!e.repeat)shoot();keys.add(e.code);});window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();pointer=null;fireHold=false;if(screen==='game'&&!modal)openModal('pause')});window.addEventListener('pagehide',()=>{keys.clear();fireHold=false;});
$('beginAtotom').addEventListener('click',e=>{e.stopPropagation();show('game')});
// A tap on the reading area duplicates the visible action. A scroll, selection,
// button, link or drag on the reconstruction must keep its native behavior.
function pageTap(id, next) {
 const page=$(id);
 let tap=null;
 page.addEventListener('pointerdown', e=>{
  tap=e.isPrimary&&e.button===0&&!e.target.closest('a,button,canvas,header')
   ? {id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now()}:null;
 });
 page.addEventListener('pointermove', e=>{
  if(tap&&e.pointerId===tap.id&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>8)tap=null;
 });
 page.addEventListener('pointercancel',()=>{tap=null});
 page.addEventListener('click',e=>{
  const ok=tap&&performance.now()-tap.at<450&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<=8;
  tap=null;
  if(ok&&screen===id&&!e.target.closest('a,button,canvas,header')&&!window.getSelection?.()?.toString())show(next);
 });
}
pageTap('intro','game');
pageTap('result','people');
document.querySelectorAll('[data-at-splash]').forEach(el=>el.addEventListener('click',e=>{if(e.target.closest('[data-at-skip]'))return;show(splashNext[el.id]);}));
document.querySelectorAll('[data-at-skip]').forEach(el=>el.addEventListener('click',e=>{e.stopPropagation();show('intro')}));
document.addEventListener('visibilitychange',()=>{if(document.hidden&&screen==='game'&&!modal)openModal('pause')});
new ResizeObserver(layoutStage).observe(document.querySelector('.stage-host'));
resizeViewport();show('splash1');
})();
