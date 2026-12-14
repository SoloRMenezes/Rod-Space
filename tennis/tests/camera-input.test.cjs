const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function runtime(){
 let now=1000;const nodes=new Map();
 const drawing=new Proxy({},{get:(_,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop(){}}):key==='measureText'?()=>({width:10}):()=>{}});
 function node(id){if(!nodes.has(id))nodes.set(id,{textContent:'',hidden:false,disabled:false,clientWidth:640,clientHeight:480,width:640,height:480,videoWidth:640,videoHeight:480,open:false,lastElementChild:{textContent:''},classList:{toggle(){},add(){},remove(){}},addEventListener(){},showModal(){this.open=true;},close(){this.open=false;},getContext:()=>drawing});return nodes.get(id);}
 const context={window:{addEventListener(){}},document:{baseURI:'http://localhost/tennis/camera.html',getElementById:node,querySelector:node,addEventListener(){},hidden:false},location:{search:'?mode=practice'},URL,URLSearchParams,performance:{now:()=>now},Math,requestAnimationFrame:()=>1,cancelAnimationFrame(){},navigator:{},console};
 vm.createContext(context);vm.runInContext(fs.readFileSync(path.join(__dirname,'../tennis.js'),'utf8'),context);
 let source=fs.readFileSync(path.join(__dirname,'../camera-controller.js'),'utf8');
 source=source.replace('  if (mode === "match") {\n    document.getElementById("scoreName1")','  window.hooks={game,slots,processPoses,updatePose,startGame,canSwing};\n  if (mode === "match") {\n    document.getElementById("scoreName1")');
 vm.runInContext(source,context);return {h:context.window.hooks,setNow:t=>{now=t;}};
}
function pose(x=0){const points=Array.from({length:33},()=>({x:.5,y:.5,visibility:1}));Object.assign(points[11],{x:.6,y:.4});Object.assign(points[12],{x:.4,y:.4});Object.assign(points[15],{x:.55-x*.2,y:.6});Object.assign(points[16],{x:.45,y:.6});return points;}
function ready(r){for(let i=0;i<22;i++)r.h.processPoses({landmarks:[pose()]},1000+i*42);assert.equal(r.h.slots[1].present,true);r.h.startGame();}
test('camera swing reaches the engine buffer before the ball enters racket reach',()=>{
 const r=runtime();ready(r);const g=r.h.game;g.phase='rally';g.ball.active=true;Object.assign(g.ball,{lastHitter:2,x:g.players[1].x,y:g.players[1].y+3.4,z:1,isServe:false,bouncesOnTargetSide:1});
 for(let i=0;i<5;i++)r.h.processPoses({landmarks:[pose(i*.12)]},2000+i*42);
 assert.ok(g.players[1].pendingSwing,'camera must pass early swing to the engine');
 assert.ok(g.players[1].swingBufferTimer>0);
});
test('lost camera freezes rally, clears pending hits, and reacquisition cannot swing',()=>{
 const r=runtime();ready(r);const g=r.h.game;g.phase='rally';g.ball.active=true;g.ball.lastHitter=2;
 g.players[1].pendingSwing={power:1};g.players[1].swingBufferTimer=.15;
 r.h.processPoses({landmarks:[]},3000);assert.equal(r.h.slots[1].present,false);assert.equal(g.players[1].pendingSwing,null);
 const position=g.ball.y;g.update(.1);assert.equal(g.ball.y,position);
 r.h.processPoses({landmarks:[pose(2)]},3100);assert.equal(g.players[1].pendingSwing,null);assert.equal(r.h.slots[1].swingFrames,0);
});
