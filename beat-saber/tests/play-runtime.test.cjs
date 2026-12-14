// Run the actual pose -> swipe -> target -> score path with synthetic camera landmarks.
// Three's real geometry is retained; only browser/device surfaces are stubbed.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
function runtime(mapApi,devices={}){
  let now=1000;
  const nodes=new Map(),drawing=new Proxy({},{get:(_,key)=>key==='measureText'?()=>({width:10}):()=>{}});
  function node(id){if(!nodes.has(id))nodes.set(id,{textContent:'',hidden:false,disabled:false,dataset:{},value:'',clientWidth:1280,clientHeight:720,videoWidth:640,videoHeight:480,width:640,height:480,open:false,addEventListener(){},setAttribute(){},getContext:()=>drawing,replaceChildren(){},querySelectorAll:()=>[],showModal(){this.open=true;},close(){this.open=false;},pause(){},play(){return Promise.resolve();}});return nodes.get(id);}
  const T={...require('../../assets/vendor/three-r128.min.js'),WebGLRenderer:class{setPixelRatio(){}setSize(){}render(){}}};
  const context={window:{THREE:T,BeatSaverMaps:mapApi},document:{baseURI:'http://localhost/beat-saber/play.html',hidden:false,querySelector:node,querySelectorAll:()=>[],addEventListener(){}},URL,devicePixelRatio:1,ResizeObserver:class{observe(){}},performance:{now:()=>now},requestAnimationFrame:()=>1,cancelAnimationFrame(){},clearInterval(){},navigator:{},AbortController,console};
  context.window.addEventListener=()=>{};
  context.window.isSecureContext=true;context.navigator.mediaDevices=devices.mediaDevices;context.window.makeLandmarker=devices.createLandmarker;
  context.window.setInterval=()=>1;
  const audioStarts=[];
  context.window.AudioContext=class {
    currentTime=10;
    resume(){return Promise.resolve();}
    createBufferSource(){return {connect(){},disconnect(){},stop(){},start:(at,offset)=>audioStarts.push({at,offset})};}
    createOscillator(){return {frequency:{},connect(){},start(){},stop(){}};}
    createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}};}
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root,'beat-saber/game-core.js'),'utf8'),context);
  let source=fs.readFileSync(path.join(root,'beat-saber/play.js'),'utf8');
  source=source.replace('  if(!setupStage())', '  window.hooks={state,processPose,newHand,makeTarget,makeMapTarget,animate,pauseGame,startSong,startCamera,resize,camera:()=>camera,stage,scene:()=>scene};\n  if(!setupStage())');
  if(devices.createLandmarker){const from=source.indexOf('  async function createLandmarker()'),to=source.indexOf('  function newHand()',from);source=source.slice(0,from)+'  async function createLandmarker(){return window.makeLandmarker();}\n'+source.slice(to);}
  vm.runInContext(source,context);
  const h=context.window.hooks;
  return {h,audioStarts,core:context.window.RhythmGameCore,node,setNow:t=>{now=t;}};
}
function pose(dx=0,dy=0){const points=Array.from({length:33},()=>({x:.5,y:.5,visibility:1}));Object.assign(points[11],{x:.6,y:.4});Object.assign(points[12],{x:.4,y:.4});Object.assign(points[13],{x:.66,y:.65});Object.assign(points[14],{x:.34,y:.65});Object.assign(points[15],{x:.65-dx*.2,y:.6-dy*.2});Object.assign(points[16],{x:.35,y:.6});return points;}
function calibrate(r){r.h.state.hands=[r.h.newHand(),r.h.newHand()];for(let i=0;i<22;i++)r.h.processPose({landmarks:[pose()]},i*42+1000);assert.ok(r.h.state.hands.every(h=>h.ready));}
test('actual 24Hz pose path cuts a reachable block with all eight arrow directions',()=>{
  for(const direction of ['up','down','left','right','up-left','up-right','down-left','down-right']){
    const r=runtime();calibrate(r);const s=r.h.state;s.running=true;s.startedAt=1000;
    r.h.makeMapTarget({hand:0,direction,kind:'arrow',time:0,lane:1,row:1});
    const target=s.targets[0];target.time=1.1;target.x=-1;target.y=2;
    const a=r.core.ANGLES[direction];
    for(let i=0;i<5;i++)r.h.processPose({landmarks:[pose(-Math.sin(a)*i*.11,Math.cos(a)*i*.11)]},2000+i*42);
    assert.ok(s.score>0,`${direction} score=${s.score}, feedback=${r.node('#feedback').textContent}`);
    assert.equal(s.misses,0,direction);
  }
});
test('practice scheduler uses song seconds even after a long browser session',()=>{
  const r=runtime(),s=r.h.state;s.running=true;s.startedAt=9876543;
  r.h.animate(s.startedAt+2000);
  assert.ok(s.targets.length>0);assert.ok(s.targets[0].time<10);
  r.h.animate(s.startedAt+s.targets[0].time*1000);
  assert.ok(Math.abs(s.targets[0].mesh.position.z-r.core.STRIKE_Z)<1e-8);
});
test('last practice note remains playable and missed notes count once',()=>{
  const r=runtime(),s=r.h.state;s.running=true;s.startedAt=1000;
  const due=r.core.practiceNoteTime(21,60/105);
  r.h.animate(1000+due*1000);assert.equal(s.running,true);assert.equal(s.targets.length,22);
  assert.equal(s.targets[21].scored,false);
  const before=s.misses;r.h.animate(1000+(due+.4)*1000);assert.equal(s.misses,before+1);
  r.h.animate(1000+(due+.5)*1000);assert.equal(s.misses,before+1);
});
test('reacquiring a hand after an occlusion does not slash from the stale position',()=>{
  const r=runtime();calibrate(r);const h=r.h.state.hands[0];
  r.h.processPose({landmarks:[]},2000);
  assert.equal(h.stroke.previous,null);
  r.h.processPose({landmarks:[pose(2,0)]},2100);
  assert.equal(h.stroke.latched,false);
});

function fakeStream(){let stopped=false;return {getTracks:()=>[{stop(){stopped=true;}}],isStopped:()=>stopped};}
test('paused song resumes the same audio offset without advancing while camera is off',async()=>{
 const r=runtime();calibrate(r);const s=r.h.state;
 s.stream=fakeStream();s.selectedMap={id:'fixture'};r.node('#mapDifficulty').value='Normal';s.loadedMapKey='fixture:Normal';s.loadedMap={audio:{duration:30},duration:30,chart:[],title:'Fixture'};
 r.setNow(1000);await r.h.startSong();assert.equal(s.running,true);
 r.setNow(8500);const stream=s.stream;await r.h.pauseGame();assert.equal(stream.isStopped(),true);assert.equal(s.pausedElapsed,7.5);
 r.setNow(500000);s.stream=fakeStream();await r.h.startSong();
 assert.equal(s.running,true);assert.equal(s.startedAt,492500);
 assert.ok(Math.abs(r.audioStarts.at(-1).offset-(7.5-(19/6+.85)))<1e-8);
});
test('a map download completing after pause cannot restart the camera or song',async()=>{
 let resolve;
 const r=runtime({load:()=>new Promise(done=>{resolve=done;})});calibrate(r);const s=r.h.state;
 s.stream=fakeStream();s.selectedMap={id:'pending'};r.node('#mapDifficulty').value='Normal';
 const pending=r.h.startSong();await Promise.resolve();await Promise.resolve();
 assert.equal(s.loadingMap,true);await r.h.pauseGame();resolve({chart:[],audio:{duration:30}});await pending;
 assert.equal(s.running,false);assert.equal(s.stream,null);assert.equal(s.loadedMap,null);
});

test('stale tracker initialization cannot stop a newly reconnected camera',async()=>{
 const pending=[],streams=[];
 const devices={mediaDevices:{getUserMedia:async()=>{let stopped=false;const track={stop(){stopped=true;},addEventListener(){}};const stream={getTracks:()=>[track],getVideoTracks:()=>[track],isStopped:()=>stopped};streams.push(stream);return stream;}},createLandmarker:()=>new Promise(done=>pending.push(done))};
 const r=runtime(null,devices),flush=()=>new Promise(setImmediate);
 const first=r.h.startCamera();await flush();assert.equal(pending.length,1);
 await r.h.pauseGame();const second=r.h.startCamera();await flush();assert.equal(pending.length,2);
 const current={close(){}};pending[1](current);await second;pending[0]({close(){}});await first;
 assert.equal(streams[0].isStopped(),true);assert.equal(streams[1].isStopped(),false);assert.equal(r.h.state.stream,streams[1]);assert.equal(r.h.state.landmarker,current);
});

test('recognized stroke keeps sweeping until contact, then consumes only one note',()=>{
 const r=runtime();calibrate(r);const s=r.h.state;s.running=true;s.startedAt=1000;
 for(const x of [1.5,2.4]){r.h.makeMapTarget({hand:0,direction:'right',kind:'arrow',time:0,lane:1,row:1});const target=s.targets.at(-1);target.time=1.6;target.x=x;target.y=2;}
 for(let i=0;i<22;i++)r.h.processPose({landmarks:[pose(i*.11,0)]},2000+i*42);
 assert.equal(s.hits,1);assert.equal(s.targets.filter(t=>t.scored).length,1);
});
test('old map success or failure cannot unlock a newer pending load',async()=>{
 for(const fail of [false,true]){
  const pending=[];
  const r=runtime({load:()=>new Promise((resolve,reject)=>pending.push({resolve,reject}))}),s=r.h.state;calibrate(r);
  s.stream=fakeStream();s.selectedMap={id:'fixture'};r.node('#mapDifficulty').value='Normal';
  const old=r.h.startSong();await new Promise(setImmediate);await r.h.pauseGame();
  s.stream=fakeStream();const current=r.h.startSong();await new Promise(setImmediate);
  assert.equal(pending.length,2);
  if(fail)pending[0].reject(new Error('old network failure'));else pending[0].resolve({chart:[],audio:{duration:30},duration:30});
  await old;assert.equal(s.loadingMap,true);assert.equal(r.node('#startButton').disabled,true);assert.equal(s.running,false);
  pending[1].resolve({chart:[],audio:{duration:30},duration:30});await current;assert.equal(s.loadingMap,false);assert.equal(s.running,true);
 }
});

test('portrait and landscape cameras keep all strike-plane lanes on screen',()=>{
 const T=require('../../assets/vendor/three-r128.min.js');
 const r=runtime(),canvas=r.node('#stage');
 for(const [width,height] of [[390,844],[844,390],[1280,720]]){
  canvas.clientWidth=width;canvas.clientHeight=height;r.h.resize();const camera=r.h.camera();camera.updateMatrixWorld();
  for(const x of [-2.6,2.6])for(const y of [.26,2.68]){const p=new T.Vector3(x,y,r.core.STRIKE_Z).project(camera);assert.ok(Math.abs(p.x)<.95,`${width}x${height}: x=${p.x}`);assert.ok(Math.abs(p.y)<.95,`${width}x${height}: y=${p.y}`);}
 }
});
