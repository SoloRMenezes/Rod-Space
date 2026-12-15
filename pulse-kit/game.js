import { palmCenter, HandAim, HandStrikeDetector } from './hand-input.js';
import { createStudio } from './studio.js?v=2';
const $ = (id) => document.getElementById(id);
const app = $('app'), canvas = $('stage'), ctx = canvas.getContext('2d');
const video = $('camera');
const studio = createStudio($('studio'));
const preview = $('preview'), previewCtx = preview.getContext('2d');
preview.width=480;preview.height=360;
let surfaceTargets = [];
const intro = $('intro'), game = $('game');
const startCameraButton = $('startCamera'), startKeyboardButton = $('startKeyboard');
const startError = $('startError'), status = $('cameraStatus');
const feedback = $('feedback'), beatLabel = $('beatLabel'), beatRail = $('beatRail');
const pads = [...document.querySelectorAll('.pad')];
const PAD = ['kick','snare','tomLow','tomHigh','hat'];
const PATTERN = ['kick','hat','snare','hat','kick','hat','snare','hat'];
const drumSamples = new Map();
let samplesReady, sampleOutput;
let audio, stream, landmarker, lastInference = 0, lastVideoTime = -1;
let active = false, cameraOn = false, freeJam = true, score = 0, streak = 0;
let beatStart = 0, beatIndex = 0, countInUntil = 0, lastBeat = -1, lastTickBeat = null, railCycle = 0;
let width = 0, height = 0, dpr = 1, hitFlash = new Map(), particles = [];
let smoothed = new Map(), previousTips = new Map(), hitCooldown = new Map(), hands = [];
const wristDetector = new HandStrikeDetector();
const handAim = new HandAim();
let camMessage = 'Keyboard ready · keys 1–5 hit drums · Space switches mode';

const urls = {
  vision: '../tennis/vendor/vision_bundle.mjs',
  wasm: '../tennis/vendor/wasm',
  model: 'assets/hand_landmarker.task'
};

function resize() {
  const rect = app.getBoundingClientRect();
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = rect.width; height = rect.height;
  canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  studio.resize(width,height);
  surfaceTargets=studio.targets();
  for(const p of surfaceTargets){const el=document.querySelector(`[data-pad="${p.name}"]`);Object.assign(el.style,{left:`${p.x-p.rx}px`,top:`${p.y-p.ry}px`,width:`${p.rx*2}px`,height:`${p.ry*2}px`});}
}
window.addEventListener('resize', resize); resize();

function ensureAudio() {
  if (!audio) {
    audio = new (window.AudioContext || window.webkitAudioContext)({latencyHint:'interactive'});
    const compressor=audio.createDynamicsCompressor();
    compressor.threshold.value=-8;compressor.knee.value=6;compressor.ratio.value=5;
    compressor.attack.value=.003;compressor.release.value=.15;
    sampleOutput=audio.createGain();sampleOutput.gain.value=.8;
    sampleOutput.connect(compressor);compressor.connect(audio.destination);
    samplesReady=Promise.allSettled(PAD.map(async name=>{
      const response=await fetch(`assets/drums/${name}.wav`);
      if(!response.ok)throw Error(`Drum sample unavailable: ${name}`);
      drumSamples.set(name,await audio.decodeAudioData(await response.arrayBuffer()));
    })).then(results=>{results.forEach((result,i)=>{if(result.status==='rejected')console.warn(`Using synthesized fallback for ${PAD[i]}`,result.reason);});});
  }
  if (audio.state === 'suspended') audio.resume();
}
function noiseBuffer(duration) {
  const buffer = audio.createBuffer(1, Math.max(1, Math.floor(audio.sampleRate * duration)), audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i=0;i<data.length;i++) data[i] = Math.random()*2-1;
  return buffer;
}
function tone(freq, endFreq, duration, type='sine', gain=.7) {
  const now=audio.currentTime, osc=audio.createOscillator(), amp=audio.createGain();
  osc.type=type; osc.frequency.setValueAtTime(freq,now); osc.frequency.exponentialRampToValueAtTime(Math.max(20,endFreq),now+duration);
  amp.gain.setValueAtTime(gain,now); amp.gain.exponentialRampToValueAtTime(.001,now+duration);
  osc.connect(amp); amp.connect(audio.destination); osc.start(now); osc.stop(now+duration+.01);
}
function playSound(name) {
  ensureAudio();
  const buffer=drumSamples.get(name);
  if(buffer){
    const source=audio.createBufferSource(),gain=audio.createGain();
    source.buffer=buffer;
    gain.gain.value=({kick:1,snare:.85,tomLow:.9,tomHigh:.9,hat:.48})[name]||.8;
    source.connect(gain);gain.connect(sampleOutput);
    source.onended=()=>{source.disconnect();gain.disconnect();};
    source.start();return;
  }
  if (name==='kick') tone(150,42,.22,'sine',.95);
  else if (name==='snare') {
    tone(190,110,.11,'triangle',.24);
    const src=audio.createBufferSource(), filter=audio.createBiquadFilter(), amp=audio.createGain(), now=audio.currentTime;
    src.buffer=noiseBuffer(.19); filter.type='highpass'; filter.frequency.value=900;
    amp.gain.setValueAtTime(.58,now); amp.gain.exponentialRampToValueAtTime(.001,now+.17);
    src.connect(filter);filter.connect(amp);amp.connect(audio.destination);src.start(now);
  } else if (name==='tomLow') tone(130,66,.3,'sine',.78);
  else if (name==='tomHigh') tone(220,120,.2,'sine',.68);
  else {
    const src=audio.createBufferSource(), filter=audio.createBiquadFilter(), amp=audio.createGain(), now=audio.currentTime;
    src.buffer=noiseBuffer(.12);filter.type='highpass';filter.frequency.value=6500;
    amp.gain.setValueAtTime(.44,now);amp.gain.exponentialRampToValueAtTime(.001,now+.1);
    src.connect(filter);filter.connect(amp);amp.connect(audio.destination);src.start(now);
  }
}
function padCenter(name) {
  return surfaceTargets.find(p=>p.name===name) || {x:0,y:0,rx:1,ry:1};
}
function showFeedback(text, cls='') { feedback.textContent=text; feedback.className=cls; }
function flash(name, color) {
  const p=padCenter(name); hitFlash.set(name,performance.now()+145);
  for(let i=0;i<9;i++) particles.push({x:p.x,y:p.y,vx:(Math.random()-.5)*190,vy:(Math.random()-.7)*190,life:.42,color});
}
function metronomeTick(accent) {
  if(!audio) return;
  const now=audio.currentTime, osc=audio.createOscillator(), amp=audio.createGain();
  osc.type='sine'; osc.frequency.setValueAtTime(accent?1320:990,now);
  amp.gain.setValueAtTime(accent?.16:.1,now); amp.gain.exponentialRampToValueAtTime(.001,now+.05);
  osc.connect(amp); amp.connect(audio.destination); osc.start(now); osc.stop(now+.06);
}
function resetRailMarks() {
  [...beatRail.children].forEach(el=>el.classList.remove('done','missed'));
}
function markRail(step, result) {
  const node=beatRail.children[((step%8)+8)%8];
  if(node){node.classList.remove('done','missed');node.classList.add(result);}
}
function resolveBeatMiss(beat, now) {
  const step=((beat%8)+8)%8;
  lastBeat=beat;
  if(railCycle!==Math.floor(beat/8)){railCycle=Math.floor(beat/8);resetRailMarks();}
  markRail(step,'missed');
  streak=0;$('combo').textContent='0';
  showFeedback(`${PAD_LABEL(PATTERN[step])} missed`,'miss');
}
function hit(name, source='keyboard') {
  if(!active) return;
  playSound(name); studio.hit(name); flash(name, getComputedStyle(document.querySelector(`[data-pad="${name}"]`)).getPropertyValue('--pad-color').trim() || '#e6b866');
  if(freeJam) {
    score += 10; streak++;
    $('score').textContent=score; $('combo').textContent=streak;
    showFeedback(source==='camera'?'Nice hit':'', 'good');
    return;
  }
  const now=performance.now();
  if(countInUntil && now<countInUntil) { showFeedback('Count in…'); return; }
  const beatMs=60000/96, elapsed=now-beatStart, nearest=Math.round(elapsed/beatMs);
  if(nearest<0 || now<beatStart) { showFeedback('Count in…'); return; }
  if(nearest<=lastBeat && now<=beatStart+nearest*beatMs+175) { showFeedback('Already hit — wait for the next pulse','good'); return; }
  const delta=Math.abs(elapsed-nearest*beatMs), step=nearest%8;
  if(nearest>lastBeat+1) {
    // Presses that skip past a beat resolve the skipped beats as missed first.
    while(lastBeat+1<nearest) resolveBeatMiss(lastBeat+1, now);
  }
  // The metronome keeps running, so flag any older unresolved beat as missed before judging this one.
  while(lastBeat+1<nearest || (lastBeat+1===nearest && delta>=175)) resolveBeatMiss(lastBeat+1, now);
  if(nearest>lastBeat && delta<175 && PATTERN[step]===name) {
    lastBeat=nearest; if(railCycle!==Math.floor(nearest/8)){railCycle=Math.floor(nearest/8);resetRailMarks();}
    const perfect=delta<70; score+=perfect?100:60;streak++;
    markRail(step,'done');
    $('score').textContent=score;$('combo').textContent=streak;
    showFeedback(perfect?'PERFECT':'GOOD',perfect?'perfect':'good');
    $('announce').textContent=`${perfect?'Perfect':'Good'} ${PAD_LABEL(name)}`;
  } else {
    streak=0;$('combo').textContent=0;
    showFeedback(delta>=175?'Off the beat':PATTERN[step]===name?'Too early / late':'Wrong drum', 'miss');
  }
}
function setMode(nextFree) {
  freeJam=typeof nextFree==='boolean'?nextFree:!freeJam;
  $('modeToggle').textContent=freeJam?'Free jam':'Beat challenge';
  $('modeToggle').setAttribute('aria-pressed',String(!freeJam));
  score=0;streak=0;$('score').textContent='0';$('combo').textContent='0';lastBeat=-1;lastTickBeat=null;railCycle=0;
  beatStart=performance.now()+4*60000/96;countInUntil=beatStart;
  beatLabel.textContent=freeJam?'FREE JAM':'BEAT CHALLENGE';
  showFeedback(freeJam?'Ready when you are':'Listen for the count-in tick…');
  pads.forEach(el=>el.classList.remove('active-target'));
  renderRail();
  if(!freeJam) ensureAudio();
}
function renderRail() {
  beatRail.replaceChildren();
  for(let i=0;i<8;i++){const node=document.createElement('i');node.dataset.step=String(i);node.title=`Beat ${i+1}: ${PATTERN[i]}`;beatRail.append(node);}
  beatRail.style.opacity=freeJam?'.35':'1';
}
function updateBeat(now) {
  if(freeJam) return;
  const beatMs=60000/96, elapsed=now-beatStart, nearest=Math.round(elapsed/beatMs);
  if(elapsed<0) {
    const remaining=Math.min(4,Math.max(1,Math.ceil(-elapsed/beatMs)));
    beatLabel.textContent=`BEAT CHALLENGE · COUNT IN ${remaining}`;
    if(lastTickBeat!==-remaining){lastTickBeat=-remaining;metronomeTick(false);}
    [...beatRail.children].forEach(el=>el.classList.remove('active'));
    pads.forEach(el=>el.classList.remove('active-target'));
    showFeedback('Listen for the tick, then hit the glowing pad','');
    return;
  }
  if(lastTickBeat!==nearest){lastTickBeat=nearest;metronomeTick(nearest%4===0);}
  beatIndex=((nearest%8)+8)%8;
  beatLabel.textContent='BEAT CHALLENGE · 96 BPM';
  const cycle=Math.floor(elapsed/beatMs/8);
  if(cycle>railCycle && cycle>=0){railCycle=cycle;resetRailMarks();}
  [...beatRail.children].forEach((el,i)=>el.classList.toggle('active',i===beatIndex));
  pads.forEach(el=>el.classList.toggle('active-target',el.dataset.pad===PATTERN[beatIndex]));
  // A beat is missed once its hit window closes without a strike.
  let missed=false;
  while(lastBeat+1<nearest || (lastBeat+1===nearest && elapsed-nearest*beatMs>175)) {
    resolveBeatMiss(lastBeat+1, now); missed=true;
    if(lastBeat>nearest+1) break;
  }
  if(missed && !freeJam && lastBeat>=nearest) { /* feedback already set by resolveBeatMiss */ }
}
function PAD_LABEL(name){return ({kick:'Kick',snare:'Snare',tomLow:'Low tom',tomHigh:'High tom',hat:'Hi-hat'})[name]||name;}

pads.forEach(el=>el.addEventListener('pointerdown',e=>{e.preventDefault();hit(el.dataset.pad,'tap');}));
$('modeToggle').addEventListener('click',()=>setMode());
startKeyboardButton.addEventListener('click',()=>startGame(false));
startCameraButton.addEventListener('click',()=>startGame(true));
$('backButton').addEventListener('click',exitGame);
window.addEventListener('keydown',e=>{
  if(e.repeat) return;
  if(e.key==='Escape'&&active){exitGame();return;}
  if(!active) return;
  const map={'1':'kick','2':'snare','3':'tomLow','4':'tomHigh','5':'hat'};
  if(map[e.key]){e.preventDefault();hit(map[e.key]);}
  if(e.code==='Space'){e.preventDefault();setMode();}
});

async function startGame(withCamera) {
  startError.hidden=true; startError.textContent=''; ensureAudio();
  startCameraButton.disabled=true;startKeyboardButton.disabled=true;
  const chosen=withCamera?startCameraButton:startKeyboardButton,label=chosen.textContent;
  chosen.textContent='Loading drum sounds…';
  await samplesReady;
  chosen.textContent=label;startCameraButton.disabled=false;startKeyboardButton.disabled=false;
  active=true; cameraOn=false; intro.hidden=true;game.hidden=false;setMode(false);
  if(withCamera){handAim.reset();wristDetector.reset(); await startCamera();} else {camMessage='Keyboard ready · keys 1–5 hit drums · Space switches mode';status.textContent=camMessage;}
}
async function startCamera() {
  if(!navigator.mediaDevices?.getUserMedia) {cameraFailure('This browser does not support camera access. Keyboard play is ready.');return;}
  try {
    status.textContent='Requesting camera…';
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});
    video.srcObject=stream; await video.play(); cameraOn=true; preview.hidden=false;
    status.textContent='Loading hand tracking…';
    const vision=await import(urls.vision);
    const files=await vision.FilesetResolver.forVisionTasks(urls.wasm);
    const options=(delegate)=>({baseOptions:{modelAssetPath:urls.model,delegate},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.55,minHandPresenceConfidence:.5,minTrackingConfidence:.5});
    try { landmarker=await vision.HandLandmarker.createFromOptions(files,options('GPU')); }
    catch(gpuError){console.warn('GPU hand tracking unavailable, trying CPU',gpuError);landmarker=await vision.HandLandmarker.createFromOptions(files,options('CPU'));}
    status.textContent='Open hand or fist · swing your arm or flick your wrist down';camMessage=status.textContent;
  } catch(err) {
    if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}
    cameraOn=false; preview.hidden=true;video.srcObject=null;
    const msg=err?.name==='NotAllowedError'?'Camera permission was blocked. Keyboard play is ready.':`Camera tracking could not start. Keyboard play is ready.`;
    cameraFailure(msg);
  }
}
function cameraFailure(message){status.textContent=message;camMessage=message;showFeedback('Use keys 1–5 to play');}
function exitGame() {
  active=false; cameraOn=false;preview.hidden=true;studio.updateHands([]); landmarker?.close?.();landmarker=null;
  if(stream) stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;
  intro.hidden=false;game.hidden=true;smoothed.clear();previousTips.clear();hands=[];wristDetector.reset();
}

function infer(now) {
  if(!cameraOn||!landmarker||video.readyState<2||now-lastInference<40||video.currentTime===lastVideoTime)return;
  lastInference=now;lastVideoTime=video.currentTime;
  try {
    const result=landmarker.detectForVideo(video,now);const next=[];
    (result.landmarks||[]).forEach((points,index)=>{
      const key=result.handednesses?.[index]?.[0]?.categoryName||String(index);
      const prior=smoothed.get(key);const smooth=points.map((p,i)=>prior?{x:prior[i].x*.65+p.x*.35,y:prior[i].y*.65+p.y*.35,z:(prior[i].z||0)*.65+(p.z||0)*.35}:{...p});
      smoothed.set(key,smooth);next.push({key,points:smooth,worldX:handAim.update(key,smooth)});
    });
    hands=next;
    studio.updateHands(hands);
    const present=new Set(next.map(h=>h.key));
    for(const key of previousTips.keys())if(!present.has(key))previousTips.delete(key);
    detectHits(now);
  } catch(e) { console.warn('Hand tracking frame failed',e); }
}
function landmarkXY(p) {
  return {x:(1-p.x)*width,y:p.y*height};
}
function detectHits(now) {
  for(const hand of hands){
    if(!wristDetector.update(hand.key,hand.points,now))continue;
    const x=hand.worldX;
    const index=Math.max(0,Math.min(4,Math.round(x/1.8+2)));
    const target=PAD[index];
    studio.strikeHand(hand.key,target);
    hit(target,'camera');
  }
}
function drawPreview() {
  if(!cameraOn||video.readyState<2)return;
  const w=preview.width,h=preview.height;
  previewCtx.save();previewCtx.translate(w,0);previewCtx.scale(-1,1);
  previewCtx.drawImage(video,0,0,w,h);previewCtx.restore();
  for(const hand of hands){
    const color=hand===hands[0]?'#79e5ee':'#f3bb70';
    previewCtx.strokeStyle=color;previewCtx.fillStyle=color;previewCtx.lineWidth=4;
    const links=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]];
    for(const indices of links){previewCtx.beginPath();indices.forEach((index,i)=>{const p=hand.points[index],x=(1-p.x)*w,y=p.y*h;i?previewCtx.lineTo(x,y):previewCtx.moveTo(x,y);});previewCtx.stroke();}
    const palm=palmCenter(hand.points);
    previewCtx.beginPath();previewCtx.arc((1-palm.x)*w,palm.y*h,8,0,Math.PI*2);previewCtx.fill();
  }
}
function draw(now) {
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
  studio.render(now);
  drawPreview();
  particles=particles.filter(p=>p.life>0);
  for(const p of particles){const dt=1/60;p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;ctx.globalAlpha=Math.max(0,p.life/.42);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,2.4,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;
  for(const [name,until] of hitFlash){if(until<now)hitFlash.delete(name);}
  pads.forEach(el=>el.classList.toggle('hit',hitFlash.has(el.dataset.pad)));
  if(active){infer(now);updateBeat(now);}
  requestAnimationFrame(draw);
}
renderRail();requestAnimationFrame(draw);
