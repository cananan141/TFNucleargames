/* Изотопы 256 — deterministic, framework-free engine (browser + Node). */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.IsotopeCore=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const SIZE=4,LIMIT=16,GOAL=256;
const NUC={
  1:{symbol:'H',name:'Водород',p:1,n:0},
  2:{symbol:'D',name:'Дейтерий',p:1,n:1},
  4:{symbol:'He',name:'Гелий',p:2,n:2},
  8:{symbol:'Be',name:'Бериллий',p:4,n:4},
  16:{symbol:'O',name:'Кислород',p:8,n:8},
  32:{symbol:'S',name:'Сера',p:16,n:16},
  64:{symbol:'Zn',name:'Цинк',p:30,n:34},
  128:{symbol:'Xe',name:'Ксенон',p:54,n:74},
  256:{symbol:'Db',name:'Дубний',p:105,n:151}
};
// Traversal order never depends on the contents of the board.
const LINES=Object.fromEntries(['left','right','up','down'].map(dir=>[dir,
 Array.from({length:SIZE},(_,line)=>Array.from({length:SIZE},(_,i)=>{
  const pos=(dir==='right'||dir==='down')?SIZE-1-i:i;
  return dir==='left'||dir==='right'?line*SIZE+pos:pos*SIZE+line;
 }))]));
function makeGame(random=Math.random){
 let id=0, board=Array(SIZE*SIZE).fill(null),score=0,turns=0,maxTile=1,status='playing',events=[];
 const idx=(r,c)=>r*SIZE+c;
 const next=(value,age=0)=>({id:++id,value,age});
 const rand=()=>Math.max(0,Math.min(0.999999999999,+random()||0));
 const view=()=>({board:board.map(t=>t?{...t}:null),score,turns,maxTile,status,events:events.map(e=>({...e}))});
 function spawn(){const empty=[];for(let i=0;i<board.length;i++)if(board[i]===null)empty.push(i);if(!empty.length)return false;
  const i=empty[Math.floor(rand()*empty.length)],value=rand()<.9?1:2;board[i]=next(value);maxTile=Math.max(maxTile,value);events.push({type:'spawn',at:i,value});return true;}
 function reset(){id=0;board=Array(SIZE*SIZE).fill(null);score=0;turns=0;maxTile=1;status='playing';events=[];spawn();spawn();return view();}
 function locate(tile){return board.findIndex(t=>t&&t.id===tile.id);}
 function possible(row,col){if(row<0||row>=SIZE||col<0||col>=SIZE)return false;
  if(board[idx(row,col)]===null)return true;
  for(let r=row-1;r>=0;r--)if(board[idx(r,col)]===null)return true;return false;
 }
 function insert(row,col,tile){if(!possible(row,col))return false;
  if(board[idx(row,col)]===null){board[idx(row,col)]=tile;return true;}
  let free=row-1;while(board[idx(free,col)]!==null)free--;
  for(let r=free;r<row;r++)board[idx(r,col)]=board[idx(r+1,col)];
  board[idx(row,col)]=tile;return true;
 }
 function decay(tile){const location=locate(tile);if(location<0)return false;
  const row=Math.floor(location/SIZE),col=location%SIZE;
  const dirs=col===0?[1]:col===SIZE-1?[-1]:rand()<.5?[-1,1]:[1,-1];
  const destinations=dirs.map(dc=>[row,col+dc]);destinations.push([row-1,col]);
  for(const [r,c] of destinations){
   if(!possible(r,c))continue;
   const before=board.map(t=>t?{...t}:null);
   board[location]=next(4);
   insert(r,c,next(4));
   const after=board.map(t=>t?{...t}:null);
   events.push({type:'decay',at:location,to:idx(r,c),fallback:r===row-1,before,after});
   return true;
  }
  // All three routes blocked: do not delete matter; retry at the next successful move.
  events.push({type:'delayed-decay',at:location});return false;
 }
 function movable(){if(board.some(t=>t===null))return true;
  for(let r=0;r<SIZE;r++)for(let c=0;c<SIZE;c++){const v=board[idx(r,c)].value;
   if(c+1<SIZE&&board[idx(r,c+1)].value===v)return true;
   if(r+1<SIZE&&board[idx(r+1,c)].value===v)return true;
  }return false;}
 function move(direction){if(status!=='playing')return {changed:false,...view()};
  if(!['left','right','up','down'].includes(direction))throw Error('Unknown direction');
  events=[];let changed=false,merges=0;const newlyBornBe=new Set();
  for(let line=0;line<SIZE;line++){
   const positions=LINES[direction][line];
   const original=positions.map(i=>board[i]);const filled=original.filter(Boolean),result=[];
   for(let i=0;i<filled.length;i++){
    if(i+1<filled.length&&filled[i].value===filled[i+1].value){
     const value=filled[i].value*2;const merged=next(value);result.push(merged);if(value===8)newlyBornBe.add(merged.id);score+=value;maxTile=Math.max(maxTile,value);
     merges++;events.push({type:'merge',value});i++;
    }else result.push(filled[i]);
   }
   while(result.length<SIZE)result.push(null);
   for(let k=0;k<SIZE;k++){if(original[k]!==result[k])changed=true;board[positions[k]]=result[k];}
  }
  if(!changed){events=[];return {changed:false,merges:0,...view()};}
  turns++;
  if(maxTile>=GOAL){status='won';events.push({type:'win'});return {changed:true,merges,...view()};}
  // Newly created Be has age 0; every Be that survived a previous turn ages once.
  const toDecay=[];
  for(const tile of board){if(!tile||tile.value!==8)continue;
   const isNew=newlyBornBe.has(tile.id);
   if(!isNew)tile.age++;
   if(tile.age>=LIMIT)toDecay.push(tile);
  }
  // process each unstable nucleus at its current position, even if another decay shifts it
  for(const tile of toDecay)decay(tile);
  spawn();
  if(!movable()){status='lost';events.push({type:'lose'});}
  return {changed:true,merges,...view()};
 }
 function testingSet(matrix,options={}){
  if(!Array.isArray(matrix)||matrix.length!==SIZE*SIZE)throw Error('Expected 16 board cells');
  board=matrix.map(v=>v==null?null:typeof v==='number'?next(v):next(v.value,v.age||0));
  turns=options.turns||0;score=options.score||0;maxTile=Math.max(1,...board.filter(Boolean).map(t=>t.value));status=options.status||'playing';events=[];
  return view();
 }
 reset();
 return {move,reset,view,NUC,testingSet,internal:{possible,insert,decay,movable,spawn}};
}
return {makeGame,NUC,SIZE,LIMIT,GOAL};
});
