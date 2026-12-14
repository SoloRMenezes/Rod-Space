const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const ctx={window:{},performance:{now:()=>1000},Math};
vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../tennis.js'),'utf8'),ctx);
function game(){return new ctx.window.TennisGame({getContext:()=>({})});}
function rally(g,{isServe=false,bounces=0}={}){
  g.mode='pvp';g.phase='rally';g.ball.active=true;
  Object.assign(g.ball,{x:0,y:-9,z:1,vx:0,vy:-12,vz:-1,lastHitter:2,bouncesOnTargetSide:bounces,isServe});
  Object.assign(g.players[1],{x:0,y:-10,pendingSwing:{power:.9,angle:0,spin:0,hand:'forehand'},swingBufferTimer:.16});
}
test('receiver cannot volley an unbounced serve but can return it after the bounce',()=>{
  const g=game();rally(g,{isServe:true});
  assert.equal(g._tryHitBall(1),false);
  assert.equal(g.ball.lastHitter,2);
  g.ball.bouncesOnTargetSide=1;
  assert.equal(g._tryHitBall(1),true);
});
test('rally volleys remain allowed and a stroke is consumed once',()=>{
  const g=game();rally(g);
  assert.equal(g._tryHitBall(1),true);
  assert.equal(g._tryHitBall(1),false);
});
test('expired swing cannot connect a frame late',()=>{
  const g=game();rally(g);g.players[1].swingBufferTimer=.001;
  g._updatePlayers(.02);
  assert.equal(g.ball.lastHitter,2);
  assert.equal(g.players[1].pendingSwing,null);
});
test('new point clears buffered swings and movement',()=>{
  const g=game();rally(g);g.players[1].vx=5;g.players[1].moveInput=1;
  g._setupServe();assert.equal(g.players[1].pendingSwing,null);assert.equal(g.players[1].vx,0);assert.equal(g.players[1].moveInput,0);
});
test('fast rally integrates consistently at 30, 60 and 120 fps',()=>{
  function simulate(fps){const g=game();rally(g);g.autoFootwork=false;g.players[1].pendingSwing=null;Object.assign(g.ball,{y:-8,z:3,vx:1,vy:16,vz:3});for(let i=0;i<fps*.5;i++)g.update(1/fps);return g.ball;}
  const reference=simulate(120);
  for(const fps of [30,60]){const b=simulate(fps);for(const key of ['x','y','z','vx','vy','vz'])assert.ok(Math.abs(b[key]-reference[key])<.025,`${fps}fps ${key}: ${b[key]} vs ${reference[key]}`);}
});
test('double faults award exactly one point and match victory stays final',()=>{
  const g=game();g.startNewMatch();g._registerServeFault(1,'FAULT');assert.equal(g.score.faults,1);g._setupServe();g._registerServeFault(1,'FAULT');assert.equal(g.score.p2Points,1);
  g.targetGames=1;g.phase='rally';g.score.p1Points=3;g._awardPoint(1,'WINNER');assert.equal(g.phase,'match_over');g.update(5);assert.equal(g.phase,'match_over');assert.equal(g.score.winner,1);
});

test('both servers land normal serves in the correct diagonal box on every surface',()=>{
 for(const slot of [1,2])for(const surface of ['hard','clay','grass','neon'])for(const power of [.55,.8,1,1.3]){
  const g=game();g.mode='pvp';g.startNewMatch();g.score.server=slot;g._setupServe();g.setSurface(surface);g.handleInputSwing(slot,{power,angle:0,spin:.3});
  for(let i=0;i<240&&g.phase==='rally'&&g.ball.bouncesOnTargetSide===0;i++)g.update(1/120);
  assert.equal(g.ball.bouncesOnTargetSide,1,`${slot}/${surface}/${power}`);assert.equal(g.score.faults,0);
  assert.ok(Math.abs(g.ball.y)<=6.48);assert.ok(g.ball.x*(slot===1?-1:1)>=-.2);
 }
});
test('physics catches fast net contacts and limits catch-up after a stall',()=>{
 const g=game();rally(g);g.players[1].pendingSwing=null;Object.assign(g.ball,{y:-.1,z:.5,vy:40});g.update(1/30);
 assert.equal(g.phase,'point_over');assert.equal(g.score.p1Points,1);
 const a=game(),b=game();rally(a);rally(b);a.players[1].pendingSwing=b.players[1].pendingSwing=null;
 a.update(30);b.update(.1);assert.equal(a.ball.y,b.ball.y);assert.equal(a.ball.z,b.ball.z);
});
test('an assisted player and CPU can sustain a real rally without bypassing hit rules',()=>{
 const g=game();g.startNewMatch();g.handleInputSwing(1,{power:.9});
 for(let i=0;i<120*12;i++){
  const p=g.players[1],b=g.ball;
  if(g.phase==='rally'&&b.lastHitter===2&&Math.abs(b.x-p.x)<2.1&&Math.abs(b.y-p.y)<1.9&&b.z<2.8)g.handleInputSwing(1,{power:.85,angle:.1,spin:.2});
  g.update(1/120);
 }
 assert.ok(g.score.bestRally>=10,`best rally ${g.score.bestRally}`);
});
