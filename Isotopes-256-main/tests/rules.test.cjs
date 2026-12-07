const {test}=require('node:test');
const assert=require('node:assert/strict');
const {makeGame,LIMIT}=require('../assets/game-core.js');
const grid=()=>Array(16).fill(null);
test('a tile merges once per move; a new Be starts at age zero',()=>{
 const g=makeGame(()=>0),board=grid();board.splice(0,4,4,4,4,4);g.testingSet(board);
 const s=g.move('left');assert.equal(s.score,16);assert.equal(s.turns,1);assert.deepEqual(s.board.slice(0,2).map(t=>[t.value,t.age]),[[8,0],[8,0]]);
});
test('a blocked swipe does not age Be or produce a tile',()=>{
 const g=makeGame(()=>0),b=grid();b[0]={value:8,age:15};g.testingSet(b);
 const s=g.move('left');assert.equal(s.changed,false);assert.equal(s.turns,0);assert.equal(s.board[0].age,15);assert.equal(s.board.filter(Boolean).length,1);
});
test('Be decays on the 16th successful turn; the left wall sends helium right',()=>{
 const g=makeGame(()=>0),b=grid();b[1]={value:8,age:LIMIT-1};g.testingSet(b);
 const event=g.move('left').events.find(e=>e.type==='decay');assert.equal(event.at,0);assert.equal(event.to,1);assert.deepEqual(event.after.slice(0,2).map(t=>t.value),[4,4]);
});
test('right wall, upward displacement, fallback and blocked decay conserve mass',()=>{
 for(const [at,blocked,expected] of [[3,[],2],[5,[4],4],[5,[0,4,2,6],1],[5,[0,4,2,6,1],null]]){
  const g=makeGame(()=>0),b=grid();b[at]=8;for(const i of blocked)b[i]=1;g.testingSet(b);
  assert.equal(g.internal.decay(g.view().board[at]),expected!==null);
  const s=g.view();assert.equal(s.board.reduce((sum,t)=>sum+(t?.value||0),0),8+blocked.length);
  if(expected!==null){assert.equal(s.board[at].value,4);assert.equal(s.board[expected].value,4);}else assert.equal(s.board[at].value,8);
 }
});
test('reaching Db ends the game without spawning; reset clears the score',()=>{
 const g=makeGame(()=>0),b=grid();b[0]=b[1]=128;g.testingSet(b);let s=g.move('left');assert.equal(s.status,'won');assert.equal(s.maxTile,256);assert.equal(s.board.filter(Boolean).length,1);assert.equal(g.move('right').changed,false);s=g.reset();assert.equal(s.turns,0);assert.equal(s.score,0);
});
