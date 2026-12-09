import {MODES, modeById, isTeamMode, describeSize, humanCapacity} from './modes.mjs?v=20261207-shield';
import {modeLabel, modeBlurb, modeTag} from './mode-labels.mjs?v=20261207-shield';
import {catalogView} from './catalog-view.mjs?v=20261207-grounded';
import {fieldGuide} from './field-guide.mjs';
import {T,world,plane,opponent,updateSurfaces,preloadFighter} from './scene.mjs?v=20261207-stall';
import {clamp,ground,models,availableLevel,maxHP,perks,flightVelocity,engineOutput,damageBankBias} from './sim.mjs?v=20261207-stall';
import {makeCockpit} from './cockpit.mjs?v=20261207-stall';
import {FlightTimeline} from './timeline.mjs';
import {setupChart} from './chart.mjs?v=20261207-stall';
import {Pilot} from './pilot.mjs?v=20261207-stall';
import {hiveSystem,energyStyle,loadouts,activeLoadout,locksOn,patternText,roles,weaponNotes} from './weapons.mjs?v=20261207-shield';
import {cloakVisible,combatSystem,shieldCapacity} from './combat.mjs';
import {FlightLoad,edgeMotionBlur} from './immersion.mjs?v=20261207-stall';
import {crashEffects} from './effects.mjs?v=20261207-shield';
import {SOUND_SPEED,XP_PER_LEVEL,MAX_LEVEL,horizontalHeading,legacyLevel,wrapAngle} from './aircraft.mjs';
import {airspaceTime,environmentAt} from './environment.mjs';
import {avionics,opticNames} from './avionics.mjs';
import {sensorViews} from './sensors.mjs';
import {faultDisplay,showLoadout,showPerformance,showCatalogData,sketch} from './instruments.mjs?v=20261207-stall';
import {FlightAudio} from './flight-audio.mjs?v=20261207-stall';
import {condensation} from './condensation.mjs';
import {decoyVisual,defenseDisplay} from './decoys.mjs?v=20261207-stall';
import {setThrust} from './finish.mjs';
import {flightRecords} from './records.mjs?v=20261207-stall';
import {connect, clearFlightResume} from './net.mjs?v=20261207-stall';
import {t, englishText, feedText, pilotName, rankedPilot} from './language.mjs?v=20261207-stall';
import {setupManual, refreshManual} from './manual.mjs?v=20261207-stall';
import {turnInput, pitchInput, speedInput, mergeAxis, relativeAxis, invertAxis} from './controls.mjs';
import {startRoll, rollStep, visualBank, swipeRoll} from './roll.mjs?v=20261207-shield';
import {trafficMarkers} from './traffic.mjs';
import {hudText, closedText, modeCountdownText, formatCountdown} from './rounds.mjs';
import {apiUrl} from './backend.mjs';
import {canopyOverlay} from './canopy.mjs';
import {combatVisuals} from './combat-visuals.mjs?v=20261207-shield';
import {phaseAppearance,cloakSweep,updateCloakCurrent,updateRingShield} from './cloak-current.mjs';
import {releaseFighterVisual,updateFighterVisual,warmFighter} from './fighter-meshes.mjs?v=20261207-cover';
import {belowSurface,inWater} from './water-flight.mjs';
import {seaSurfaceHeight} from './water-impact.mjs';
import {missileMesh} from './missile-visuals.mjs';
const $=id=>document.getElementById(id);
const beamMarks=Array.from({length:loadouts[14][1].beamTargets},()=>{
 const mark=document.createElement('i');mark.className='beam-mark';mark.hidden=true;
 $('hud').append(mark);return mark;
});
setupManual();
let w;try{w=world($('view'))}catch(e){$('note').textContent=t('浏览器未能启用 WebGL，请开启硬件加速后刷新');throw e}
const {scene,camera,renderer}=w,keys=new Set(),drawn=new Map(),traffic=trafficMarkers(T,$('labels')),traces=new Map(),vec=new T.Vector3(),q=new T.Quaternion(),eu=new T.Euler(0,0,0,'YXZ');
// Warm the current tier and the next one while the hangar is still on screen,
// so the first spawn and the first promotion do not wait on a download.
function warmAircraft(level=1){
 for(const tier of [level,level+1])if(tier>=1&&tier<=MAX_LEVEL)preloadFighter(tier);
}
setTimeout(()=>warmAircraft(1),1200);
let chasePull=0,chaseHeading=null,displayBank=null,displayLevel=null;

let secondaryRequest=0,secondaryHeld=false;
let round=null,roundSeenAt=0,roundLeft=0;
let net=null,state=null,id='',busy=false,playing=false,first=false,weapon=0,mouseFire=false,looking=false,sequence=0,fireTap=false,lastHits=0,lookYaw=0,lookPitch=0,freeMouse=false,wasDead=false,snapAt=0,oldHealth=0,oldTier=0,alertUntil=0,prev=performance.now(),clock=0;
const callsign=$('name');
callsign.value||=localStorage.getItem('cape-name')||t('飞行员')+Math.floor(100+Math.random()*900);
window.RodSpaceAccounts?.bindNameInput(callsign);
window.RodSpaceAccounts?.setActiveGame('cape-fighter');
$('guide').onclick=$('help').onclick=()=>{releaseMouse();reset();$('manual').showModal()};$('closeGuide').onclick=()=>$('manual').close();
$('manual').addEventListener('click',event=>{
 if(event.target!==$('manual'))return;
 const rect=$('manual').getBoundingClientRect();
 if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)$('manual').close();
});
function button(parent,label,fn){let b=document.createElement('button');b.textContent=label;b.onclick=fn;$(parent).append(b);return b}
let wb=[],armedLevel=-1;
function mount(level){
 if(armedLevel===level)return;armedLevel=level;$('weapons').replaceChildren();
 const kit=loadouts[level];wb=kit.map((g,i)=>{
  const slot=button('weapons','',()=>select(i));
  const label=document.createElement('span');label.className='ammoLabel';
  label.textContent=(i+1)+' '+t(g.label,g.en);slot.append(label);return slot;
 });select(Math.min(weapon,kit.length-1))
}
function select(i){if(!wb[i])return;weapon=i;wb.forEach((b,j)=>b.classList.toggle('active',i===j))}
function cycleWeapon(direction=1){if(wb.length>1&&direction)select((weapon+direction+wb.length)%wb.length)}
mount(1);
const showCatalogModel=catalogView(document.querySelector('.catalogPlate'),$('lobby'));
let catalogTier=1;
function showCatalog(){
 const [bio,enBio,play,enPlay]=fieldGuide[catalogTier];
 $('catalogNumber').textContent=catalogTier+'/'+MAX_LEVEL;
 $('catalogName').textContent=t(models[catalogTier].name);
 $('catalogBio').textContent=t(bio,enBio);$('catalogPlay').textContent=t(play,enPlay);
 $('catalogPhoto').src='models/catalog/'+catalogTier+'.webp';
 showCatalogModel(catalogTier);
 $('catalogPhoto').alt=t(models[catalogTier].name)+t('与 1.75 米人形对照',' beside a 1.75 m figure');
 if($('catalogData').open)showCatalogData(catalogTier);
}
for(const [button,step] of [['prevPlane',-1],['nextPlane',1]])$(button).onclick=()=>{
 catalogTier=(catalogTier-1+step+MAX_LEVEL)%MAX_LEVEL+1;showCatalog();
 openAircraft.value=catalogTier;describeOpenAircraft();
};
$('catalogData').ontoggle=()=>{if($('catalogData').open)showCatalogData(catalogTier)};
showCatalog();
const inspect=$('inspectModel'),openAircraft=$('openAircraft'),openHangar=$('openHangar');
const modelOption=(model,level)=>t(level+' 级','Tier '+level)+' · '+t(model.name);
models.forEach((model,level)=>{
 inspect.add(new Option(modelOption(model,level),level));
 openAircraft.add(new Option(modelOption(model,level),level));
});
inspect.onchange=()=>showLoadout(Number(inspect.value),state?.planes.find(p=>p.id===id)?.level);inspect.onchange();
const preferredTier=localStorage.getItem('cape-open-tier');
const priorTier=localStorage.getItem('cape-open-aircraft');
openAircraft.value=preferredTier!==null?availableLevel(Number(preferredTier)):priorTier!==null?legacyLevel(Number(priorTier)):1;
function describeOpenAircraft(){
 const level=Number(openAircraft.value),aircraft=models[level];
 const current=availableLevel(state?.planes.find(p=>p.id===id)?.level??Number(localStorage.getItem('cape-open-tier')));
 showPerformance($('openSpecs'),level,current);
 $('openCompare').textContent=current!==level?t('差值对比 ','Compared with ')+t(models[availableLevel(current)].name):'';
 $('openAircraftRole').textContent=t(aircraft.role)+' · '+t(aircraft.handling)
 const [bio,enBio,play,enPlay]=fieldGuide[level];$('openGuide').textContent=t(bio,enBio)+' '+t(play,enPlay);
 const payload=loadouts[level][1],special=weaponNotes[payload?.detail??payload?.flight]??patternText[payload?.pattern],system=combatSystem(level);
 const details=[];
 if(level===18)details.push(t(...patternText[hiveSystem.pattern]));
 if(special)details.push(t(...special));
 if(system)details.push((system.passive?t('被动 · ','Passive · '):'Shift · ')+t(...system.label)+'　'+t(...system.detail));
 if(aircraft.amphibious)details.push(t('常驻两栖 · 压低机头入水，抬头出水','Amphibious · Pitch down to submerge and up to surface'));
 $('openAircraftSpecial').textContent=details.join(' · ');
 $('openAircraftSpecial').hidden=!details.length;
}
openAircraft.onchange=describeOpenAircraft;
describeOpenAircraft();
const instruments=faultDisplay(),sounds=new FlightAudio(),volume=$('volume');
volume.value=localStorage.getItem('cape-volume')??'48';
function setVolume(){sounds.setVolume(Number(volume.value)/100);$('volumeValue').textContent=volume.value+'%'}
setVolume();volume.oninput=()=>{setVolume();localStorage.setItem('cape-volume',volume.value)};
document.addEventListener('visibilitychange',()=>sounds.setVolume(Number(volume.value)/100));
const effects=crashEffects(scene),specialEffects=combatVisuals(scene),records=flightRecords(()=>{reset();releaseMouse()});
const crackedGlass=canopyOverlay($('canopyBreak'));
let canopySeatUntil=0,lastWaterIgnition=0;
const flares=decoyVisual(scene),defense=defenseDisplay(requestDecoy),vapor=condensation();
let reloadRequest=0,decoyRequest=0,skillRequest=0,focusAim=false;
const controlsCanvas=$('view'),capture=$('capture');
const timeline=new FlightTimeline(),pilot=new Pilot();
const chart=setupChart(()=>{reset();releaseMouse()});
const sensitivity=$('sensitivity');
let mouseScale=Number(localStorage.getItem('cape-sensitivity')??1);
sensitivity.value=Number.isFinite(mouseScale)?clamp(mouseScale,.25,2.5):1;
function applySensitivity(){mouseScale=Number(sensitivity.value);$('sensValue').textContent=mouseScale.toFixed(2)+'×'}
applySensitivity();sensitivity.oninput=()=>{applySensitivity();localStorage.setItem('cape-sensitivity',String(mouseScale))};
const invertY=$('invertY');
invertY.checked=localStorage.getItem('cape-invert-y')==='true';
invertY.onchange=()=>localStorage.setItem('cape-invert-y',String(invertY.checked));
const inputDevice=$('inputDevice');
inputDevice.value=localStorage.getItem('cape-input-device')==='trackpad'?'trackpad':'mouse';
inputDevice.onchange=()=>{localStorage.setItem('cape-input-device',inputDevice.value);centerStick()};
const shake=$('shake'),storedShake=localStorage.getItem('cape-shake');
shake.value=storedShake??(matchMedia('(prefers-reduced-motion: reduce)').matches?'0':'65');
let shakeStrength;
function applyShake(){shakeStrength=Number(shake.value)/100;$('shakeValue').textContent=shake.value+'%'}
applyShake();shake.oninput=()=>{applyShake();localStorage.setItem('cape-shake',shake.value)};
const captured=()=>document.pointerLockElement===controlsCanvas||freeMouse;
const loadFeel=new FlightLoad(),renderFlight=edgeMotionBlur(),protectedTarget=new T.Vector2(),protectedAim=new T.Vector2();
const gEffect=$('gEffect'),motionBlur=$('motionBlur');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
gEffect.value=localStorage.getItem('cape-load-vision')??(reducedMotion?'0':'65');
$('gValue').textContent=gEffect.value+'%';
gEffect.oninput=()=>{$('gValue').textContent=gEffect.value+'%';localStorage.setItem('cape-load-vision',gEffect.value)};
motionBlur.checked=(localStorage.getItem('cape-edge-blur')??String(!reducedMotion))==='true';
motionBlur.onchange=()=>localStorage.setItem('cape-edge-blur',motionBlur.checked);
const visionButton=$('nightVision'),airConditions=$('airConditions'),sensors=sensorViews(scene,$('sensorScope'));
const weatherLabels={clear:'晴朗',cloudy:'多云',rain:'降雨',storm:'海上雷暴',denseFog:'沿岸浓雾'};
let selectedOptic='',rollManeuver=null;
const stickMarker=$('mouseStick'),stickDot=stickMarker.firstElementChild;
const stickTravel=110,stickDeadZone=.055;
let stickX=0,stickY=0,padTouched=0,rollSwipe=null,lastSwipeRoll=-Infinity,touchStickPointer=null;
function stickAxis(position){
 const amount=Math.max(0,(Math.abs(position)-stickDeadZone)/(1-stickDeadZone));
 return Math.sign(position)*amount*(.4+.6*amount);
}
function updateStickDot(){
 stickDot.hidden=Math.abs(stickX)<=stickDeadZone&&Math.abs(stickY)<=stickDeadZone;
 stickDot.style.transform='translate('+(stickX*54)+'px, '+(stickY*54)+'px)';
}
function centerStick(){stickX=stickY=0;rollSwipe=null;updateStickDot()}
function endTouchStick(pointerId){
 if(touchStickPointer===null||(pointerId!==undefined&&pointerId!==touchStickPointer))return;
 const active=touchStickPointer;touchStickPointer=null;stickX=stickY=0;rollSwipe=null;
 stickMarker.classList.remove('touch-stick');stickMarker.hidden=true;updateStickDot();
 try{if(controlsCanvas.hasPointerCapture(active))controlsCanvas.releasePointerCapture(active)}catch{}
}
function moveTouchStick(e){
 const radius=stickTravel/2;
 const dx=(e.clientX-Number(stickMarker.dataset.originX))/radius,dy=(e.clientY-Number(stickMarker.dataset.originY))/radius;
 const length=Math.hypot(dx,dy),scale=length>1?1/length:1;
 stickX=clamp(dx*scale,-1,1);stickY=clamp(dy*scale,-1,1);padTouched=performance.now();updateStickDot();
}
controlsCanvas.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='touch'||!matchMedia('(pointer:coarse)').matches||!playing||wasDead||$('manual').open||$('chart').open||$('records').open||openHangar.open||touchStickPointer!==null)return;
 e.preventDefault();touchStickPointer=e.pointerId;
 const rect=controlsCanvas.getBoundingClientRect();
 stickMarker.dataset.originX=String(e.clientX);stickMarker.dataset.originY=String(e.clientY);
 stickMarker.style.left=(e.clientX-rect.left)+'px';stickMarker.style.top=(e.clientY-rect.top)+'px';
 stickMarker.classList.add('touch-stick');stickMarker.hidden=false;
 try{controlsCanvas.setPointerCapture(e.pointerId)}catch{}
 moveTouchStick(e);
},{passive:false});
controlsCanvas.addEventListener('pointermove',e=>{if(e.pointerId===touchStickPointer){e.preventDefault();moveTouchStick(e)}},{passive:false});
controlsCanvas.addEventListener('pointerup',e=>endTouchStick(e.pointerId));
controlsCanvas.addEventListener('pointercancel',e=>endTouchStick(e.pointerId));
controlsCanvas.addEventListener('lostpointercapture',e=>endTouchStick(e.pointerId));
// Trackpad gestures are relative, so the command eases back to neutral once
// the player stops swiping. Mouse sticks hold the commanded angle instead.
function decayTrackpad(dt){
 if(inputDevice.value!=='trackpad'||rollManeuver||touchStickPointer!==null)return;
 const idle=(performance.now()-padTouched)/1000;
 if(idle<.12)return;
 const rate=1-Math.exp(-dt*6);
 stickX-=stickX*rate;stickY-=stickY*rate;
 if(Math.abs(stickX)<.004)stickX=0;if(Math.abs(stickY)<.004)stickY=0;
 updateStickDot();
}
// A full 360° roll. The maneuver itself lives in roll.mjs so it can be tested
// without a browser; this just keeps it in sync with the live pose.
function beginRoll(direction){
 const pose=pilot.pose;
 if(!pose||pose.dead||wasDead)return;
 if(rollManeuver)return;
 rollManeuver=startRoll({base:pose.bank,direction,rate:models[pose.level].rollRate});
 stickX=0;updateStickDot();
}
function advanceRoll(dt){
 const pose=pilot.pose;
 const step=rollStep(rollManeuver,dt,models[pose.level].rollRate);
 rollManeuver=step.maneuver;
 pose.bank=pilot.bank=wrapAngle(step.bank);
}
const opticsFor=level=>avionics[level]?.modes??[];
function opticLabel(optic){
 const type=t(...opticNames[optic.type]);
 return optic.type==='thermal'?type+' · '+t(optic.palette==='black'?'黑热':'白热'):type;
}
function updateVision(level=-1){
 const modes=opticsFor(level),active=modes.find(optic=>optic.type===selectedOptic);
 if(!active)selectedOptic='';
 visionButton.hidden=!modes.length;
 const pressed=String(Boolean(active)),label=modes.length?opticLabel(active??modes[0])+' N':'';
 if(visionButton.getAttribute('aria-pressed')!==pressed)visionButton.setAttribute('aria-pressed',pressed);
 if(visionButton.textContent!==label)visionButton.textContent=label;
 const title=modes.map(opticLabel).join(' / ');
 if(visionButton.title!==title)visionButton.title=title;
 if(document.body.dataset.optic!==selectedOptic)document.body.dataset.optic=selectedOptic;
}
function toggleVision(){
 const me=state?.planes.find(p=>p.id===id);
 if(!me||me.dead)return;
 const modes=opticsFor(me.level);
 const next=modes[modes.findIndex(optic=>optic.type===selectedOptic)+1];
 selectedOptic=next?.type??'';
 updateVision(me.level);
}
visionButton.onclick=toggleVision;
function updateAirConditions(conditions){
 const text=airspaceTime(conditions.minutes)+' · '+t(weatherLabels[conditions.mode])+(conditions.moonless>.85?' · '+t('无月深夜','Moonless night'):'');
 if(airConditions.textContent!==text)airConditions.textContent=text;
}
// Key mapping lives in controls.mjs so it can be checked without a browser.
const keyed=code=>keys.has(code);
function view(){first=!first;focusAim=false;document.body.classList.toggle('in-seat',first);lookYaw=lookPitch=0}
function aimFocus(){if(first&&!wasDead&&pilot.pose?.level>=18)focusAim=!focusAim}
$('touchView').onclick=view;
$('aimFocus').onclick=aimFocus;
$('cloakAbility').onclick=()=>{const skill=$('cloakAbility');if(!skill.hidden&&!skill.disabled){skillRequest++;skill.disabled=true}};
function input(){return {rolling:!!rollManeuver,bank:pilot.bank??0,pitchTarget:pilot.pitch??0,turn:turnInput(keyed),throttle:speedInput(keyed),fire:mouseFire||fireTap||keys.has('TouchFire'),weapon,secondary:secondaryRequest,secondaryHeld,reload:reloadRequest,decoy:decoyRequest,skill:skillRequest}}
function requestDecoy(){
 if(!net||$('defenseStatus').hidden||$('deployDecoy').disabled)return;
 decoyRequest++;$('deployDecoy').disabled=true
}
function reset(){
 keys.clear();secondaryHeld=mouseFire=looking=fireTap=false;endTouchStick();centerStick();
 if(rollManeuver&&pilot.pose)pilot.bank=pilot.pose.bank;
 rollManeuver=null;
}
let captureTimer;
function updateCapture(){
 clearTimeout(captureTimer);
 capture.hidden=!playing||captured()||matchMedia('(pointer:coarse)').matches;
 if(!capture.hidden)captureTimer=setTimeout(()=>{capture.hidden=true},5000);
}
function releaseMouse(){if(document.pointerLockElement===controlsCanvas)document.exitPointerLock();freeMouse=false;centerStick();updateCapture()}
async function takeMouse(){
 if(!playing||captured()||$('manual').open||$('chart').open||$('records').open||openHangar.open)return;
 try{if(!controlsCanvas.requestPointerLock)throw Error();await controlsCanvas.requestPointerLock()}
 catch{freeMouse=true;showMessage('窗口内鼠标操纵 · Esc 释放 · 方向键辅助');alertUntil=performance.now()+3500}updateCapture()
}
capture.onclick=takeMouse;
document.addEventListener('pointerlockchange',()=>{const held=secondaryHeld&&document.pointerLockElement===controlsCanvas;reset();secondaryHeld=held;freeMouse=false;updateCapture()});
document.addEventListener('pointerlockerror',()=>{if(playing&&!document.pointerLockElement){freeMouse=true;updateCapture()}});
addEventListener('blur',()=>{reset();releaseMouse()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){reset();releaseMouse()}});
document.addEventListener('mouseout',e=>{if(freeMouse&&!e.relatedTarget)centerStick()});
addEventListener('keydown',e=>{
 if(!playing||$('manual').open||$('chart').open||$('records').open||openHangar.open)return;
 if(e.code==='Escape'){releaseMouse();reset();return}
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
 keys.add(e.code);if(e.repeat)return;if(e.code==='Space')return;
 if(e.code==='KeyE'){e.preventDefault();return}
 if(e.code==='KeyQ'){e.preventDefault();return}
 if(e.code==='KeyZ'){beginRoll(1);return}
 if(e.code==='KeyX'){beginRoll(-1);return}
 if(e.code==='KeyN'){toggleVision();return}
 if(e.code==='KeyF'){e.preventDefault();requestDecoy();return}
 if(e.code==='KeyR'){if(!e.ctrlKey&&!e.metaKey)reloadRequest++;return}
 if(e.code==='ShiftLeft'||e.code==='ShiftRight'){if(!e.repeat&&!$('cloakAbility').hidden)$('cloakAbility').click();return}
 if(e.code==='KeyK'){if(activeFlight?.mode==='open')chooseAircraft();return}
 if(e.code==='KeyT'){aimFocus();return}
 if(e.code==='KeyB'){records.toggle();return}if(e.code==='KeyM'){chart.toggle(true);return}if(e.code==='KeyV')view();if(/^Digit[12]$/.test(e.code))select(Number(e.code.slice(-1))-1);
});
addEventListener('keyup',e=>keys.delete(e.code));
function secondaryClick(e){
 e.preventDefault();
 if(!playing||wasDead||$('manual').open||$('chart').open||$('records').open||openHangar.open)return;
 if(wb[1])secondaryRequest=Math.max(Date.now(),secondaryRequest+1);
 else{showMessage('本机仅装机炮','Cannon only');alertUntil=performance.now()+1200}
 if(!captured())takeMouse();
}
let secondaryDownAt=-Infinity;
function secondaryContext(e){
 e.preventDefault();
 if(!secondaryHeld&&performance.now()-secondaryDownAt>750)secondaryClick(e);
}
controlsCanvas.oncontextmenu=capture.oncontextmenu=secondaryContext;
function secondaryDown(e){
 if(e.button!==2&&!(e.button===0&&e.ctrlKey))return false;
 secondaryHeld=true;secondaryDownAt=performance.now();secondaryClick(e);return true;
}
capture.onmousedown=secondaryDown;
controlsCanvas.onmousedown=e=>{
 if(!playing||$('manual').open||$('chart').open||$('records').open||openHangar.open)return;
 if(secondaryDown(e))return;
 if(e.button===1)e.preventDefault();
 if(!captured()){takeMouse();return}
 if(e.button===0){mouseFire=true;fireTap=true}
 if(e.button===1){looking=true;centerStick()}
};
addEventListener('mousemove',e=>{
 if(!playing||wasDead||!captured()||$('manual').open||$('chart').open||$('records').open||openHangar.open)return;
 const horizontal=e.movementX*mouseScale,vertical=e.movementY*mouseScale;
 if(looking||keys.has('Space')){
  lookYaw=wrapAngle(lookYaw-horizontal*.005);
  lookPitch=clamp(lookPitch-vertical*.005*(invertY.checked?-1:1),-1.1,1.05);
 }else if(!rollManeuver&&performance.now()-lastSwipeRoll>650){
  const now=performance.now(),gesture=swipeRoll(rollSwipe,e.movementX,e.movementY,now);
  rollSwipe=gesture.state;
  if(gesture.direction){lastSwipeRoll=now;beginRoll(gesture.direction);return;}
  if(inputDevice.value==='trackpad'){stickY=clamp(stickY+vertical*.0045,-1,1);padTouched=now;}
  else stickY=clamp(stickY+vertical/stickTravel,-1,1);
  updateStickDot();
 }else if(inputDevice.value==='trackpad'){
  // Relative swipe: build up a command that recenters on its own, so a short
  // swipe is a brief bank instead of leaving the stick pinned to one side.
  if(!rollManeuver)stickX=relativeAxis(stickX,horizontal*.0045);
  stickY=clamp(stickY+vertical*.0045,-1,1);
  padTouched=performance.now();
  updateStickDot();
 }else{
  if(!rollManeuver)stickX=clamp(stickX+horizontal/stickTravel,-1,1);
  stickY=clamp(stickY+vertical/stickTravel,-1,1);
  updateStickDot();
 }
});
addEventListener('mouseup',e=>{if(secondaryHeld&&(e.button===2||e.button===0)){secondaryHeld=false;secondaryDownAt=performance.now()}if(e.button===0)mouseFire=false;if(e.button===1)looking=false});
controlsCanvas.addEventListener('wheel',e=>{if(playing){e.preventDefault();cycleWeapon(Math.sign(e.deltaY))}},{passive:false});
document.querySelectorAll('[data-key]').forEach(b=>{b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.key)};b.onpointerup=b.onpointercancel=()=>keys.delete(b.dataset.key)});
document.querySelectorAll('[data-roll]').forEach(b=>{b.onpointerdown=e=>{e.preventDefault();beginRoll(Number(b.dataset.roll))}});
const hangarPrompt=['',''];
let selectedMode='elim',myTeam=null;
const zones={duel:'单挑空域',public:'公共空域',open:'开放空域',practice:'训练场'};
// The HUD zone line names the mode the pilot is actually flying.
const zoneFor=mode=>mode==='public'?modeLabel(selectedMode,t):t(zones[mode]??'');
const openingNotes={duel:'正在进入单挑房间…',public:'正在连接公共空域…',open:'正在启动单机开放模式…',practice:'正在进入训练场…'};
let flightRun=0,retryTimer,retryCount=0,pendingEntry,resumeOnRestore,activeFlight;
let noteText=hangarPrompt,messageText=[''];
function showNote(zh,en){noteText=[zh,en];$('note').textContent=t(zh,en)}

function updateRoundHud(){
 const el=$('roundState');
 const live=round&&activeFlight?.mode==='public';
 $('hud').classList.toggle('public-round-hud',!!live);
 if(!live){el.hidden=true;return}
 const left=Math.max(0,round.msLeft-(performance.now()-roundSeenAt));
 const text=hudText(round,left,t);
 if(el.textContent!==text)el.textContent=text;
 el.hidden=false;
 el.dataset.phase=round.phase;
}
function showMessage(zh,en){messageText=[zh,en];$('msg').textContent=t(zh,en)}
function stopEntry(){
 flightRun++;
 clearTimeout(retryTimer);retryTimer=undefined;
 pendingEntry?.abort();pendingEntry=undefined;
}
function disableEntry(disabled){$('join').disabled=$('openMode').disabled=$('solo').disabled=disabled}
function cancelPendingEntry(){
 if(playing||(!pendingEntry&&retryTimer===undefined))return;
 stopEntry();
 busy=false;
 disableEntry(false);
 showNote(...hangarPrompt);
}
function end(note,translation){
 stopEntry();$('showMap').hidden=false;$('copyDuel').hidden=true;
 if(openHangar.open)openHangar.close();
 crackedGlass.reset();canopySeatUntil=0;
 records.end();loadFeel.reset();effects.reset();specialEffects.reset();flares.reset();vapor.reset();defense(null,0);w.resetWater();sounds.reset();instruments(null);
 updateVision();sensors.clear();
 $('trackBox').hidden=true;net?.stop();net=null;state=null;timeline.reset();playing=false;busy=false;
 reset();releaseMouse();first=false;focusAim=false;document.body.classList.remove('in-seat');camera.fov=57;camera.updateProjectionMatrix();
 $('hud').hidden=true;$('lobby').hidden=false;showNote(note,translation);disableEntry(false);
 for(const obj of drawn.values()){releaseFighterVisual(obj);scene.remove(obj)}
 for(const obj of traces.values())scene.remove(obj);
 creditedKills=null;noticeUntil=0;killLines=[];killQueue=[];$('killNotice').hidden=true;drawn.clear();traces.clear();wingTags.clear();traffic.clear();delete $('feed').dataset.seq;$('feed').replaceChildren()
}
function showConnectionError(message,retry){
 end(message+(retry?'，正在尝试重连…':''),englishText(message)+(retry?' Reconnecting…':''))
}
async function launch(mode,automatic=false,aircraft=1,localBots=false){
 if(busy||(automatic&&document.activeElement===callsign))return;
 const run=++flightRun;
 clearTimeout(retryTimer);retryTimer=undefined;
 const entry=new AbortController();pendingEntry=entry;
 busy=true;
 if(!automatic){retryCount=0;callsign.blur();sounds.unlock()}
 const practice=mode==='practice',open=mode==='open',zone=zones[mode];
 disableEntry(true);showNote(openingNotes[mode]);
 const name=callsign.value.trim()||t('飞行员');
 oldHealth=oldTier=lastWaterIgnition=0;pilot.pose=null;chaseHeading=null;displayBank=displayLevel=null;round=null;chasePull=lookYaw=lookPitch=sequence=lastHits=secondaryRequest=decoyRequest=reloadRequest=skillRequest=0;wasDead=false;mount(1);select(0);
 function disconnected(message,allowRetry=true){
  if(run!==flightRun)return;
  const retry=!localBots&&allowRetry&&(mode==='public'||mode==='duel')&&document.activeElement!==callsign&&!message.includes('已满')&&!message.includes('请刷新')&&retryCount<3;
  showConnectionError(message,retry);
  if(retry)retryTimer=setTimeout(()=>{retryTimer=undefined;launch(mode,true,aircraft)},850*++retryCount)
 }
 try{
  const connection=await connect({name,mode:mode==='public'?selectedMode:'elim',base:chart.start(),practice,localBots,open,aircraft,signal:entry.signal,onMode:(chosen,team)=>{selectedMode=chosen;myTeam=team},
  onReady:(pid,resumed)=>{
   if(run!==flightRun)return;
   localStorage.setItem('cape-name',name);

   id=pid;retryCount=0;records.start(name,zone,pid,resumed);playing=true;activeFlight={mode,aircraft,localBots};updateCapture();
   $('hud').hidden=false;$('lobby').hidden=true;$('zone').textContent=zoneFor(mode);$('switchAircraft').hidden=!open;
   // Team modes are more fun with a friend, so the invite link is offered there.
   $('copyDuel').hidden=!(mode==='public'&&!localBots&&isTeamMode(modeById(selectedMode)));
   alertUntil=performance.now()+4500;
   if(resumed)showMessage('已重连，继续上次飞行','Reconnected · Flight resumed');
   else showMessage('快速左右滑动翻滚 · WASD 转向','Quick horizontal swipe to roll · WASD to steer · E/Q speed')
  },onState:s=>{
   if(run!==flightRun)return;
   if(s.round){if(mode==='public'&&selectedMode==='elim'&&s.round.result?.eliminated?.includes(id)){clearFlightResume();end('已淘汰 · 返回机库','Eliminated · Returned to hangar');return;}applyRound(s.round);delete s.round}
   sync(s);
  },onRound:r=>{if(run===flightRun)applyRound(r)},
  onReject:(message,state)=>{
   if(run!==flightRun||!state)return;
   showMessage(closedText(state,t),closedText(state,englishText));
   // The lobby note is what stays visible after the failed launch.
   showNote(t('本轮已关闭','Round closed'),closedText(state,englishText));
  },onError:disconnected});
  if(run===flightRun)net=connection;else connection.stop()
 }catch(error){disconnected(error.message||'暂时连不上公共空域')}
 finally{if(pendingEntry===entry)pendingEntry=undefined}
}
$('exit').onclick=()=>end('已返回机库');// The lobby carries a small build tag so it is obvious which copy of the game
// is running when several folders exist on the same machine.
fetch(apiUrl('/api/status')).then(r=>r.json()).then(s=>{
 if(!s?.build)return;
 const el=$('buildStamp');
 if(el)el.textContent=s.build;
}).catch(()=>{});

// ---------- mode picker ----------
// The Join button opens a dimmed picker instead of going straight into the
// shared airspace, so the pilot chooses how they want to be scored first.
const modeDialog=$('modeDialog'),modeList=$('modeList'),modeNote=$('modeNote');
let modeSchedule=null,modeScheduleSeenAt=0,modeScheduleTimer;
function updateModeSchedule(){
 if(!modeDialog.open||choosingOpponent)return;
 if(!modeSchedule){modeNote.textContent=t('正在读取比赛时间…','Checking match schedule…');return}
 const left=Math.max(0,modeSchedule.msLeft-(performance.now()-modeScheduleSeenAt));
 modeNote.textContent=modeList.querySelector('[data-schedule]')?t('选择模式查看比赛时间','Match times are shown by mode.'):modeCountdownText(modeSchedule,left,t);
 for(const card of modeList.querySelectorAll('[data-schedule]')){const schedule=JSON.parse(card.dataset.schedule);let label=card.querySelector('.modeSchedule');if(!label){label=document.createElement('small');label.className='modeSchedule';card.append(label);}label.textContent=t(schedule.phase==='joining'?'开始倒计时':'下一轮加入',schedule.phase==='joining'?'Starts in':'Next join in')+' '+formatCountdown(Math.max(0,schedule.msLeft-(performance.now()-modeScheduleSeenAt)));}
}
async function loadModeSchedule(){
 modeSchedule=null;updateModeSchedule();
 try{
  const response=await fetch(apiUrl('/api/status'),{cache:'no-store'});
  if(!response.ok)throw Error('status unavailable');
  const status=await response.json();
  if(!status?.round||!Number.isFinite(status.round.msLeft))throw Error('round unavailable');
  modeSchedule=status.round;modeScheduleSeenAt=performance.now();
 for(const mode of status.modes||[]){const card=modeList.querySelector('[data-mode="'+mode.id+'"]');if(card&&mode.round){card.dataset.schedule=JSON.stringify(mode.round);}}updateModeSchedule();
 }catch{
  if(modeDialog.open)modeNote.textContent=t('比赛时间暂不可用','Match schedule unavailable');
 }
}
let choosingOpponent=false;
function renderModes(){
 choosingOpponent=false;
 $('modeTitle').textContent=t('选择游戏模式','Choose a game mode');
 modeDialog.querySelector('.modeLead').textContent=t('所有模式共用同一片空域，选择计分方式。','Choose how you want to compete.');
 $('closeMode').textContent=t('返回','Close');
 modeList.replaceChildren(...MODES.map(mode=>{
  const card=document.createElement('button');
  card.type='button';card.className='modeCard';card.dataset.mode=mode.id;
  card.setAttribute('role','listitem');
  const name=document.createElement('b');name.textContent=modeLabel(mode.id,t);
  const tag=document.createElement('i');tag.textContent=modeTag(mode.id,t);
  const blurb=document.createElement('span');blurb.textContent=modeBlurb(mode.id,t);
  card.append(name,tag,blurb);
  card.onclick=()=>chooseMode(mode.id);
  return card;
 }));
 updateModeSchedule();
}
function chooseMode(modeId){
 selectedMode=modeId;choosingOpponent=true;
 $('modeTitle').textContent=modeLabel(modeId,t);
 modeDialog.querySelector('.modeLead').textContent=t('选择对手','Choose your opponents.');
 $('closeMode').textContent=t('返回','Back');
 modeNote.textContent='';
 modeList.replaceChildren(...[
  [false,t('在线','Online'),t('与其他玩家同场竞技','Join the shared online match.')],
  [true,t('人机','Bots'),t('与 AI 进行本地比赛','Play locally against AI.')]
 ].map(([local,title,description])=>{
  const card=document.createElement('button');card.type='button';card.className='modeCard';
  const name=document.createElement('b');name.textContent=title;
  const blurb=document.createElement('span');blurb.textContent=description;card.append(name,blurb);
  card.onclick=()=>{choosingMode=true;modeDialog.close();launch('public',false,1,local);};
  return card;
 }));
}
// A card click closes the dialog and launches in the same gesture. The close
// handler must not then overwrite the note the launch is showing.
let choosingMode=false;
$('join').onclick=()=>{
 if(playing)return;
 cancelPendingEntry();
 renderModes();
 modeDialog.showModal();
 loadModeSchedule();
 clearInterval(modeScheduleTimer);
 modeScheduleTimer=setInterval(updateModeSchedule,1000);
};
$('closeMode').onclick=()=>choosingOpponent?renderModes():modeDialog.close();
modeDialog.addEventListener('close',()=>{clearInterval(modeScheduleTimer);if(choosingMode){choosingMode=false;return}if(!playing)showNote(...hangarPrompt)});
document.addEventListener('cape-languagechange',()=>{
 if(modeDialog.open){if(choosingOpponent)chooseMode(selectedMode);else renderModes();}
});
$('solo').onclick=()=>launch('practice');
$('copyDuel').onclick=async()=>{
 const url=new URL(location.href);url.searchParams.set('mode',selectedMode);
 try{await navigator.clipboard.writeText(url.href);showMessage('邀请链接已复制','Invite link copied');alertUntil=performance.now()+1400}
 catch{window.prompt(t('复制邀请链接','Copy invite link'),url.href)}
};
// An invitation link carries the mode, so opening it lands on the same choice.
const invitedMode=new URL(location.href).searchParams.get('mode');
if(invitedMode&&MODES.some(m=>m.id===invitedMode))selectedMode=invitedMode;
function updateAircraftPicker(){
 $('joinOpen').textContent=playing?t('换用所选机型','Switch aircraft'):t('开始单机飞行','Start solo flight');
 $('openModeHint').textContent=playing?t('换机保留本局战绩。','Switching keeps your current scores.'):t('独自自由飞行，无其他飞机。飞行中按 K 换机。','Fly alone with no other aircraft. Press K to change aircraft.');
}
function chooseAircraft(){
 if(openHangar.open)return;
 if(playing){
  const me=state?.planes.find(p=>p.id===id);
  if(!net?.changeAircraft||!me)return;
  reset();releaseMouse();net.pause(true);openAircraft.value=me.level;describeOpenAircraft();
 }else cancelPendingEntry();
 updateAircraftPicker();openHangar.showModal();
}
$('openMode').onclick=$('switchAircraft').onclick=chooseAircraft;
$('closeOpen').onclick=()=>openHangar.close();
openHangar.addEventListener('close',()=>net?.pause?.(false));
$('joinOpen').onclick=()=>{
 const level=Number(openAircraft.value);localStorage.setItem('cape-open-tier',level);openHangar.close();
 if(!playing){launch('open',false,level);return}
 if(net?.changeAircraft?.(level)){
  activeFlight.aircraft=level;select(0);focusAim=false;reset();
  showMessage('已换机 · '+t(models[level].name),'Aircraft switched · '+englishText(models[level].name));alertUntil=performance.now()+2100;
 }
};
callsign.addEventListener('focus',cancelPendingEntry);
callsign.addEventListener('input',()=>{
 cancelPendingEntry();
 // Persist as you type, not on join: typing a callsign and reloading the page
 // should still find it there.
 const typed=callsign.value.trim();
 if(typed)localStorage.setItem('cape-name',typed);
 else localStorage.removeItem('cape-name');
});
callsign.addEventListener('blur',()=>{
 const typed=callsign.value.trim();
 if(typed&&typed!==localStorage.getItem('cape-name'))localStorage.setItem('cape-name',typed);
});
function enableSound(){if(playing&&sounds.ctx?.state!=='running')sounds.unlock()}
addEventListener('pointerup',enableSound);addEventListener('keydown',enableSound);
addEventListener('pagehide',()=>{
 resumeOnRestore=playing?activeFlight:undefined;
 if(!playing)cancelPendingEntry();
 else stopEntry();
 net?.stop();
});
addEventListener('pageshow',event=>{
 const flight=resumeOnRestore;resumeOnRestore=undefined;
 if(!event.persisted||!flight)return;
 end(...hangarPrompt);
 launch(flight.mode,true,flight.aircraft,flight.localBots);
});
setInterval(()=>{
 if(!playing||!net)return;
 net.send({...input(),seq:++sequence});fireTap=false
},50);
// Round state arrives on the join ack and then with each snapshot. The remaining
// time is counted locally from the moment it arrived, so the HUD keeps ticking
// smoothly between packets instead of jumping once per second.
function applyRound(next){
 if(!next)return;
 const changed=!round||round.phase!==next.phase||round.round!==next.round;
 round=next;roundSeenAt=performance.now();
 if(changed&&next.result){const winners=next.result.winners.map(p=>p.name).join(', ');showMessage(winners?'获胜：'+winners:'平局',winners?'Winner: '+winners:'Draw');alertUntil=performance.now()+8000;}
 else if(changed&&next.reset)showMessage('新的一轮开始','New round');
 else if(changed&&next.phase==='joining'&&playing)showMessage('加入窗口已开放 · 本轮可以加入', hudText(next,next.msLeft,t));
 updateRoundHud();
}
// One line describing who is flying: seats taken in this mode, how many are AI,
// and the team score when there are sides.
function onlineText(s,humans){
 if(activeFlight?.mode==='open')return t('单机','Solo');
 const total=s.planes.length;
 const mode=activeFlight?.mode==='public'?modeById(s.mode??selectedMode):null;
 if(mode&&isTeamMode(mode)){
  const red=s.planes.filter(p=>p.team==='red').length,blue=s.planes.filter(p=>p.team==='blue').length;
  const score=s.teams?`　${s.teams.red} : ${s.teams.blue}`:'';
  return `${humans} ${t('玩家',humans===1?'player':'players')} · ${red} v ${blue}${score}`;
 }
 return humans+' '+t('玩家',humans===1?'player':'players')+'　'+(total-humans)+' AI';
}
function sync(s){timeline.push(s);state=s;snapAt=performance.now();let me=s.planes.find(p=>p.id===id);if(!me)return;
 if(me.dead&&activeFlight?.mode==='public'&&selectedMode==='elim'){clearFlightResume();end('已淘汰 · 返回机库','Eliminated · Returned to hangar');return;}
 const conditions=environmentAt(s.t);
 updateAirConditions(conditions);updateVision(me.level);
 visionButton.disabled=Boolean(me.dead);
 const system=combatSystem(me.level),capacity=shieldCapacity(me.level,maxHP(me)),cloakButton=$('cloakAbility');
 $('shieldLevel').hidden=(!(me.shield>0)&&me.level!==17&&!(me.level===13&&me.rainDrive))||!!me.dead;
 $('shieldLevel').textContent=me.level===13&&me.rainDrive?(me.waterReady>s.t?t('水盾重聚','Water shield forming')+' '+(me.waterReady-s.t).toFixed(1)+' s':t('水盾就绪','Water shield ready')):me.level===17?t('虚化','Phase')+' '+(me.phaseCharges??5)+'/5':capacity?t('护盾','Shield')+' '+Math.ceil(me.shield??0)+' / '+capacity:'';
 $('interference').textContent=me.spawnShield>0?t('出生保护','Spawn shield')+' · '+Math.ceil(me.spawnShield)+' s · '+t('武器停用','Weapons disabled'):me.blackout?t('操纵断电','Controls offline')+' · '+Math.max(0,me.blackout.until-s.t).toFixed(1)+' s':me.phaseJump?t('相位传送','Phase jump')+' · '+Math.max(0,me.phaseJump.at-s.t).toFixed(1)+' s':me.dragged?t('引力场减速','Gravity slowdown'):me.jammedUntil>s.t?t('火控受干扰','Fire control jammed'):'';
 cloakButton.hidden=!system||system.passive||!!me.dead;cloakButton.disabled=!!me.blackout||me.chargeArmed||me.skillReady>s.t;
 const maneuver=$('maneuverRead');
 const activeSeconds=Math.max(0,me.skillUntil-s.t);
 const justUsed=system&&me.skillReady>s.t&&me.skillReady-system.cooldown+.85>s.t;
 const emptySweep=me.level===14&&me.sweepEmptyAt!=null&&s.t-me.sweepEmptyAt<.85&&!justUsed;
 maneuver.hidden=!system||!!me.dead||!(activeSeconds||justUsed||emptySweep);
 if(!maneuver.hidden){
  maneuver.textContent=emptySweep?t('附近无可扫击目标','No sweep contact in range'):
   t(...system.label)+(activeSeconds?' · '+activeSeconds.toFixed(1)+' s':' · '+t('已执行','Activated'));
 }
 if(system){
  const active=Math.max(0,me.skillUntil-s.t),remaining=Math.max(0,me.skillReady-s.t);
  cloakButton.title=t(...system.detail);
  cloakButton.textContent=t(...system.label)+(me.chargeArmed?t(' · 右键放电',' · RMB discharge'):active>0?' · '+active.toFixed(1)+' s':remaining>0?' · '+Math.ceil(remaining)+' s':' · Shift');
 }
 defense(me,s.t);flares.observe(s.decoyEvents,s.t,me);
 effects.observe(s.planes,me,drawn);w.observeWater(s,me);
 loadFeel.sample(me,s.t,!!rollManeuver);
 const crossedMach=sounds.update(s,me,instruments(me),first&&!me.dead,conditions,loadFeel);
 if(crossedMach)effects.motion.strike(first?.18:.32,1);
 chart.update(me);records.update(me,s.planes);mount(me.level);
 const hudSlot=me.quickUntil>s.t||me.quickCharge?1:weapon;
 const kit=activeLoadout(me,s.t),current=kit[hudSlot];
 const lock=Math.round(me.lock*100)+'%';
 const aimState=me.activeSlot===hudSlot&&me.target?(me.lock>=1?t('已锁定'):t('捕获 '+lock,'Acquiring '+lock)):t('搜索前方目标');
 const profile=weaponNotes[current.detail??current.flight]??patternText[current.pattern];
 let sightStatus=current.assist?t('炮瞄辅助')+' · '+aimState:locksOn(current)?t(roles[current.kind],current.kind==='emitter'?'Lock-on energy weapon':undefined)+' · '+aimState:t('准星微调','Lead assist');
 $('sightStatus').title=profile?t(...profile):'';
 if(current.kind==='signature'){
  const active=(s.devices??[]).filter(d=>d.owner===id&&d.kind===current.pattern);
  sightStatus=t(current.label,current.en);
  if(current.pattern==='lance'&&me.quickCharge){
   const pct=Math.min(100,Math.max(0,Math.round((1-(me.chargeUntil-s.t)/current.charge)*100)));
   sightStatus+=' · '+pct+'% · '+t('松开发射','Release to fire');
  }else if(current.pattern==='orb'&&active.length)sightStatus+=' · '+t('雷球在途','Orb in flight');
  else if(current.pattern==='hive'&&active.length){
   const drones=active.reduce((count,d)=>count+(d.units??0),0);
   const attacking=active.reduce((count,d)=>count+(d.mode==='attack'||d.mode==='spool'?1:0),0);
   sightStatus+=' · '+t('护航','Escort')+' '+(drones-attacking)+' · '+t('出击','Attacking')+' '+attacking;
  }
  else if(active.length)sightStatus+=' · '+t('已展开','Deployed')+' ×'+active.length+' · '+Math.max(0,Math.max(...active.map(d=>d.until))-s.t).toFixed(1)+' s';
  else if(me.specialReady>s.t)sightStatus+=' · '+(me.specialReady-s.t).toFixed(1)+' s';
  else sightStatus+=' · '+t('就绪','Ready');
  if(current.beamTargets&&hudSlot===me.activeSlot)sightStatus+=' · '+t('标记','Marked')+' '+(me.beamContacts?.length??0)+'/'+current.beamTargets;
 }
 if(kit[1]?.pattern==='cross'&&hudSlot===0)sightStatus+=' · '+t('四翼标记','Wing marks')+' '+(me.beamContacts?.length??0)+'/4';
 if(current.ripple)sightStatus+=' · '+t('挂架','Racks')+' '+(me.rackHalf?1:me.specialReady>s.t?0:2)+'/2';
 if(current.kind==='surface'){
  const active=s.shots.filter(shot=>shot.owner===id&&shot.stage);
  const floats=active.filter(shot=>shot.stage==='float').length;
  sightStatus=t('无需锁定','No lock needed')+' · '+t('水面待机','Afloat')+' '+floats+'/'+current.maxDeployed;
  if(active.length>floats)sightStatus+=' · '+t('投放中','Dropping')+' '+(active.length-floats);
  else if(me.floatReady>s.t)sightStatus+=' · '+t('装填','Reload')+' '+(me.floatReady-s.t).toFixed(1)+' s';
 }
 if(hudSlot===0&&loadouts[me.level][1]?.kind==='guided'&&me.missileSight){
  const seeker=me.missileSight;
  sightStatus=t('导弹','Missile')+' · '+(seeker.lock>=1?t('已锁定 · 右键发射','Locked · RMB to fire'):seeker.target?t('捕获','Acquiring')+' '+Math.round(seeker.lock*100)+'%':t('搜索前方目标'));
 }
 if(me.level===18&&current.pattern!=='hive'){
  const count=(s.devices??[]).reduce((n,d)=>n+(d.owner===id&&d.kind==='hive'?d.units:0),0);
  sightStatus+=' · '+t('蜂群','Swarm')+' '+count;
 }
 $('sightStatus').textContent=inWater(me)&&current.pattern!=='tide'?t('火控暂挂','Weapons on hold'):sightStatus;

 const respawned=wasDead&&!me.dead;
 if(!pilot.pose){oldTier=me.level;lastHits=me.hits??0}
 if(me.dead&&!wasDead){
  centerStick();rollManeuver=null;selectedOptic='';updateVision(me.level);
  if(first&&me.wreck?.canopy){crackedGlass.shatter(me.wreck.canopy);canopySeatUntil=performance.now()+420}
 }
 if(!pilot.pose||respawned||activeFlight?.mode==='open'&&me.level!==oldTier)pilot.reset(me);wasDead=!!me.dead;
 if(me.hits>lastHits){$('hitMark').animate([{opacity:1},{opacity:.85,offset:.42},{opacity:0}],{duration:360})}lastHits=me.hits??0;
 const model=models[me.level].name;
 $('model').textContent=t(model);$('tier').textContent=t('机型','Tier')+' '+String(me.level).padStart(2,'0')+' / '+MAX_LEVEL;
 const health=100*Math.max(me.hp,0)/maxHP(me),throttle=Math.round(((me.power??0)+1)*50);
 $('health').style.width=health+'%';
 $('damageRead').textContent='DMG '+Math.round(100-clamp(health,0,100))+'%';sketch($('hullPlan'),me);
 for(const [i,g] of kit.entries()){
  const code=g.kind==='gun'?'GUN':g.kind==='guided'?'MSL':'SPW';
  const gun=g.kind==='gun',capacity=gun?g.capacity:g.ripple?2:1;
  const readyAt=gun?me.reloadAt?.[i]:g.kind==='surface'?me.floatReady:me.specialReady;
  const left=Math.max(0,(readyAt??0)-s.t);
  const rounds=gun?(me.ammo?.[i]??null):g.ripple&&me.rackHalf?1:left?0:capacity;
  const duration=gun?g.reload:g.delay;
  const reloading=left>0&&(gun||rounds===0);
  wb[i].firstElementChild.dataset.readout=g.supply==='continuous'?code+' ∞':g.supply==='capacitor'?t('能量','PWR')+' '+Math.round(100*rounds/capacity)+'%':code+' '+(rounds??'—')+'/'+capacity;
  wb[i].firstElementChild.dataset.reload=reloading?t('装填','Reload')+' '+left.toFixed(1)+' s':'';
  wb[i].classList.toggle('loading',reloading);
  wb[i].style.setProperty('--ammo',(g.supply==='continuous'?100:100*clamp(rounds/capacity,0,1))+'%');
  wb[i].style.setProperty('--ready',100*clamp(1-left/duration,0,1)+'%');
  wb[i].classList.toggle('active',i===hudSlot);
 }
 $('stats').textContent=t('油门','Throttle')+' '+throttle+'%　'+t('耐久','Hull')+' '+Math.ceil(health)+'%';
 $('flightHud').hidden=!!me.dead;
 const floor=ground(me.x,me.z),clearance=me.y-Math.max(0,floor),low=clearance<250;
 const underwater=me.y<0,vy=flightVelocity(me)[1];
 $('speedTitle').textContent=t('速度','SPEED')+' · km/h';
 $('flightSpeed').textContent=Math.round(me.speed*3.6);
 $('machRead').textContent=me.level>=6?'M '+(me.speed/SOUND_SPEED).toFixed(2):'';
 $('heightTitle').textContent=(underwater?t('深度','DEPTH'):low?(floor<0?t('距水面','SEA CLR'):t('距地','AGL')):t('海拔','ALT'))+' · m';
 $('flightHeight').textContent=Math.round(underwater?-me.y:low?clearance:me.y);
 $('verticalRead').textContent=(vy>1?'↑ ':vy< -1?'↓ ':'')+Math.round(Math.abs(vy))+' m/s';
 const course=(360-horizontalHeading(me)*180/Math.PI)%360;
 Array.from($('compass').children).forEach((el,i)=>el.textContent=String((Math.round(course)+(i-1)*10+360)%360).padStart(3,'0')+'°');
 $('stallWarn').hidden=!(me.stall>.20||engineOutput(me)===0);
 $('stallWarn').textContent=me.stall>.62?t('失速下坠','STALL · SINKING'):engineOutput(me)===0?t('发动机关闭','ENGINE OFF'):t('低速失升力','LOW LIFT');
 const charging=!!me.quickCharge&&current.pattern==='lance'&&!me.dead;
 $('chargeArc').hidden=!charging;
 if(charging)$('chargeArc').style.setProperty('--charged',clamp(1-(me.chargeUntil-s.t)/current.charge,0,1)*360+'deg');
 const matchRules=activeFlight?.mode==='public'?modeById(selectedMode):null;
 const maxTier=me.level>=(matchRules?.maxLevel??matchRules?.flatLevel??MAX_LEVEL);
 const kills=t('击落')+' '+me.kills;
 $('progress').textContent=activeFlight?.mode==='open'||matchRules?.singleLife||!models[me.level]?.tiers?kills:kills+'　·　'+(maxTier?t('最高机型','Top tier'):t('换机经验','XP')+' '+me.progress+' / '+XP_PER_LEVEL);
 const humans=s.planes.filter(a=>!a.bot).length;
 $('online').textContent=onlineText(s,humans);
 updateKillNotice(me);
 const launched=s.combatEvents?.findLast(e=>e.kind==='water-ignition'&&e.owner===id&&s.t-e.t<.65);
 const newWaterLaunch=launched&&launched.id>lastWaterIgnition;
 if(newWaterLaunch)lastWaterIgnition=launched.id;
 if(me.dead){
  const reason={fuel:'油箱爆炸',pilot:'座舱击穿 · 驾驶员阵亡',collision:'空中相撞',obstacle:t('撞击地物','Obstacle impact')}[me.wreck?.cause];
  let status=reason||(me.wreck?.stage==='impact'?(me.wreck.surface==='water'?'已落水':'已坠毁'):'机体失控');
  const attacker=me.wreck?.attacker;
  if(attacker?.pilot){
   status=rankedPilot({...attacker.pilot,level:attacker.level})+' · '+t(models[attacker.level].name)+' · '+t(attacker.label,attacker.en)+(reason?' · '+t(reason):'');
  }else if(me.wreck?.other)status=t('空中相撞','Midair collision')+' · '+pilotName(me.wreck.other);
  const seconds=Math.ceil(me.dead);
  const penalty='';
  const penaltyEn='';
  if(activeFlight?.mode==='public'&&selectedMode==='elim')showMessage('已淘汰 · 等待下一轮','Eliminated · Waiting for next round');
  else showMessage(status+penalty+'　'+seconds+' 秒后重返空域',englishText(status)+penaltyEn+' · Respawn in '+seconds+' s');
  alertUntil=performance.now()+150
 }else if(respawned||me.level>oldTier&&activeFlight?.mode!=='open'){
  const gained=me.level-oldTier;
  const message=respawned?'重返空域':gained>1?'连升 '+gained+' 级':'换装完成';
  const translation=!respawned&&gained>1?'Promoted '+gained+' tiers':englishText(message);
  showMessage(message+'　'+model,translation+' · '+englishText(model));alertUntil=performance.now()+2800;
  // Preload the tier after the one just reached.
  if(activeFlight?.mode!=='open')warmAircraft(me.level+1);
 }else if(crossedMach){
  const speed='M '+(me.speed/SOUND_SPEED).toFixed(2);
  showMessage('突破音速　'+speed,'Supersonic · '+speed);alertUntil=performance.now()+1900
 }else if(newWaterLaunch){
  showMessage('浮航导弹已出水追踪','Floating interceptor launched');
  alertUntil=performance.now()+1650;
 }else if(performance.now()>alertUntil)showMessage('');
 $('flash').style.opacity=me.hp<oldHealth?'.65':'0';oldHealth=me.hp;oldTier=me.level;
 if($('feed').dataset.seq!==String(s.feed[0]?.[0]))renderFeed(s.feed)
}
let creditedKills=null,noticeUntil=0,killLines=[],killQueue=[];
function updateKillNotice(me){
 const box=$('killNotice');
 if(creditedKills!==null&&me.kills>creditedKills){
  const fresh=(me.recentKills??[]).filter(hit=>hit.count>creditedKills);
  killQueue.push(...(fresh.length?fresh:[{count:me.kills}]));
 }
 creditedKills=me.kills;
 if(performance.now()>=noticeUntil&&killQueue.length){
  killLines=killQueue.splice(0,3);noticeUntil=performance.now()+2000;
 }
 box.hidden=performance.now()>=noticeUntil;
 if(box.hidden)return;
 box.firstElementChild.textContent=t('确认击落','Target down')+(killLines.length>1?' ×'+killLines.length:'')+' · '+killLines.map(k=>[k.victim&&(k.attacker?rankedPilot(k.attacker)+' → ':'')+rankedPilot(k.victim),k.source?.label&&t(k.source.label,k.source.en)].filter(Boolean).join(' / ')).join('，');
 box.lastElementChild.textContent=killLines.flatMap(k=>[k.xp?'+'+k.xp+' XP':'',perks[k.perk]?t('随机强化','Bonus')+' · '+t(...perks[k.perk]):'']).filter(Boolean).join('　');
}
const feedExpiry=new Map();
let feedTimer;
function renderFeed(feed){
 const panel=$('feed'),now=performance.now();
 if(!panel.dataset.seq)feedExpiry.clear();
 panel.dataset.seq=String(feed[0]?.[0]);
 clearTimeout(feedTimer);
 const liveIds=new Set(feed.map(entry=>entry[0]));
 for(const id of feedExpiry.keys())if(!liveIds.has(id))feedExpiry.delete(id);
 const rows=[];
 let next=Infinity;
 for(const entry of feed){
  const id=entry[0];
  const age=Number.isFinite(entry[4])?Math.max(0,(state.t-entry[4])*1000):0;
  const expiry=feedExpiry.get(id)??now+5000-age;
  feedExpiry.set(id,expiry);
  const text=feedText(entry);
  if(!text||expiry<=now)continue;
  const row=document.createElement('div');row.textContent=text;rows.push(row);
  next=Math.min(next,expiry);
 }
 panel.replaceChildren(...rows);
 if(rows.length)feedTimer=setTimeout(()=>renderFeed(state?.feed??[]),Math.ceil(next-now));
}

document.addEventListener('cape-languagechange',()=>{
 showNote(...noteText);showMessage(...messageText);
 $('zone').textContent=zoneFor(activeFlight?.mode);
 if(state){updateAirConditions(environmentAt(state.t));updateVision(state.planes.find(p=>p.id===id)?.level)}
 models.forEach((model,level)=>{inspect.options[level-1].textContent=modelOption(model,level);openAircraft.options[level-1].textContent=modelOption(model,level)});
 showCatalog();describeOpenAircraft();updateAircraftPicker();
 const level=armedLevel;armedLevel=-1;mount(level);inspect.onchange();
 chart.refreshLanguage();records.refreshLanguage();sounds.quietVoice();
 refreshManual();
 renderFeed(state?.feed??[])
});
const gunStreak=new T.CylinderGeometry(.19,.035,9,6).rotateX(Math.PI/2);
const streakTint=[],tipColor=new T.Color(0xfff2a4),tailColor=new T.Color(0xb54a18),mixColor=new T.Color();
for(let i=0;i<gunStreak.attributes.position.count;i++){
 const t=gunStreak.attributes.position.getZ(i)/9+.5;mixColor.copy(tailColor).lerp(tipColor,t);
 streakTint.push(mixColor.r,mixColor.g,mixColor.b)
}
gunStreak.setAttribute('color',new T.Float32BufferAttribute(streakTint,3));
const streakMat=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
const ringStreak=new T.TorusGeometry(1.7,.064,5,24);
const ringMat=new T.MeshBasicMaterial({color:0xffd998,transparent:true,opacity:.61,blending:T.AdditiveBlending,depthWrite:false});
const energyBolt=new T.SphereGeometry(1,9,6),energyTracers=new Map();
function energyProjectile(s){
 const style=energyStyle[s.energy];
 if(!energyTracers.has(s.energy))energyTracers.set(s.energy,[
  new T.MeshBasicMaterial({color:style.core,toneMapped:false}),
  new T.MeshBasicMaterial({color:style.color,transparent:true,opacity:.53,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}),
 ]);
 const m=new T.Group(),guided=s.kind==='guided';
 const width=style.width*(guided?2.3:1),length=guided?style.length*.47+2:style.length;
 for(const [i,mat] of energyTracers.get(s.energy).entries()){
  const shell=new T.Mesh(energyBolt,mat);
  shell.scale.set(width*(i?2:.78),width*(i?2:.78),length*(i?.77:.51));
  shell.position.z=-length*.26;m.add(shell);
 }
 return m
}
function projectile(s){
 if(s.ring)return new T.Mesh(ringStreak,ringMat);
 if(energyStyle[s.energy])return energyProjectile(s);
 if(s.kind==='gun')return new T.Mesh(gunStreak,streakMat);
 return missileMesh(s);
}
const wingTags=new Map(),wingColor=(d,me)=>d.owner===me.id?'#72eeff':'#ff9679';
function wingMarkers(me,now){
 const seen=new Set(),layer=$('labels'),w=layer.clientWidth/2,h=layer.clientHeight/2;
 for(const d of state.devices??[]){
  if(d.kind!=='wingpair'||d.owner!==me.id)continue;
  seen.add(d.id);let tag=wingTags.get(d.id);
  if(!tag){tag=document.createElement('span');tag.className='strikeTag';wingTags.set(d.id,tag);layer.append(tag)}
  const pos=specialEffects.devicePosition(d.id)??d;
  vec.set(pos.x,pos.y,pos.z).applyMatrix4(camera.matrixWorldInverse);
  const depth=-vec.z;let x=vec.x*camera.projectionMatrix.elements[0]*w,y=-vec.y*camera.projectionMatrix.elements[5]*h;
  const inside=depth>camera.near&&Math.abs(x)<depth*(w-18)&&Math.abs(y)<depth*(h-18);
  if(inside){x/=depth;y/=depth}else{
   if(Math.abs(x)+Math.abs(y)<.001)y=1;
   const scale=Math.max(Math.abs(x)/Math.max(1,w-28),Math.abs(y)/Math.max(1,h-42));x/=scale;y/=scale;
  }
  tag.textContent=(d.slot?'◆ R':'◆ L')+(inside?'':' ▸');
  tag.style.color=wingColor(d,me);tag.style.left=(x+w)+'px';tag.style.top=(y+h)+'px';
  tag.style.transform='translate(-50%,-50%)'+(inside?'':' rotate('+Math.atan2(y,x)+'rad)');
 }
 for(const [key,mark] of wingTags)if(!seen.has(key)){mark.remove();wingTags.delete(key)}
}
function radar(me){
 const c=$('radar').getContext('2d');
 c.clearRect(0,0,130,130);c.save();c.translate(65,65);c.strokeStyle='#a9d4c558';
 c.strokeRect(-63,-63,126,126);
 c.beginPath();c.moveTo(-47,-63);c.lineTo(0,0);c.lineTo(47,-63);c.stroke();
 c.beginPath();c.arc(0,0,38,0,Math.PI*2);c.stroke();
 c.beginPath();c.moveTo(0,-60);c.lineTo(0,60);c.moveTo(-60,0);c.lineTo(60,0);c.stroke();
 c.fillStyle='white';c.fillRect(-2,-3,4,6);
 const heading=horizontalHeading(me),sin=Math.sin(heading),cos=Math.cos(heading);
 function mark(p,color,size){
  const x=(p.x-me.x)/45,z=(p.z-me.z)/45,rx=x*cos-z*sin,rz=x*sin+z*cos;
  if(Math.max(Math.abs(rx),Math.abs(rz))<61){c.fillStyle=color;c.fillRect(rx-size/2,rz-size/2,size,size)}
 }
 for(const p of state.planes){
  if(p.id===id||p.dead||!cloakVisible(p,Math.hypot(p.x-me.x,p.y-me.y,p.z-me.z)))continue;
  mark(p,p.bot?'#ffbe79':'#ff755e',4);
 }
 for(const s of state.shots){
  if(s.owner===id&&s.flight==='surface'&&(s.stage==='float'||s.lit))mark(s,s.lit?'#fff7c0':'#70d9e8',s.lit?4:3);
 }
 for(const d of state.devices??[])if(d.kind==='wingpair'&&d.owner===me.id){
  const pos=specialEffects.devicePosition(d.id)??d,x=(pos.x-me.x)/45,z=(pos.z-me.z)/45;
  let rx=x*cos-z*sin,rz=x*sin+z*cos;const scale=Math.max(1,Math.abs(rx)/59,Math.abs(rz)/59);
  rx/=scale;rz/=scale;c.strokeStyle=wingColor(d,me);c.beginPath();c.moveTo(rx,rz-3.5);
  c.lineTo(rx+3.5,rz);c.lineTo(rx,rz+3.5);c.lineTo(rx-3.5,rz);c.closePath();c.stroke();
 }
 c.restore()
}
function frame(now){requestAnimationFrame(frame);if(playing&&round)updateRoundHud();const elapsed=Math.max(0,(now-prev)/1000);let dt=Math.min(elapsed,.1);prev=now;if(playing)w.budget(elapsed);clock+=dt;
 if(!playing||!state)return;

 let me=state.planes.find(p=>p.id===id);if(!me)return;const age=clamp((now-snapAt)/1000,0,.15);let live=new Set();timeline.advance(dt);
 const worldTime=state.t+age,conditions=environmentAt(worldTime);
 const optic=me.dead?null:opticsFor(me.level).find(mode=>mode.type===selectedOptic);
 if(canopySeatUntil&&now>=canopySeatUntil+70){crackedGlass.reset();canopySeatUntil=0}
 const model=models[me.level];
 const touchSteering=touchStickPointer!==null;
 const pointerActive=(captured()||touchSteering)&&!looking&&!me.dead;
 const useStick=(pointerActive&&inputDevice.value==='mouse')||touchSteering;
 stickMarker.hidden=!useStick;
 // WASD flies the aircraft; arrows stay as a secondary scheme. Turn input uses
 // the same pitch sign convention that ArrowUp/ArrowDown already relied on.
 const keyRoll=turnInput(keyed);
 const keyPitch=pitchInput(keyed);
 const roll=touchSteering?mergeAxis(keyRoll,stickAxis(stickX)):keyRoll;
 const pitch=mergeAxis(keyPitch,pointerActive?invertAxis(stickAxis(stickY),invertY.checked):0);
 decayTrackpad(dt);
 if(rollManeuver&&!me.dead){advanceRoll(dt);pilot.steer(null,pitch*dt*model.pitchRate)}
 else pilot.steer(roll,pitch*dt*model.pitchRate,model.rollRate,dt);
 // Exposed for debugging and for the flight tests; read-only by convention.
 window.capeDebug={pose:pilot.pose,bank:pilot.bank,turn:roll,pitch,rolling:!!rollManeuver,level:me.level};
 const ownPose=pilot.frame(me,input(),age,dt);
 const specialBank=!!(rollManeuver||me.reversal||ownPose.reversal||me.dead);
 if(displayLevel!==me.level){displayBank=null;displayLevel=me.level;}
 displayBank=visualBank(displayBank,ownPose.bank,dt,specialBank);
 const canopyDeath=first&&me.dead&&now<canopySeatUntil;
 const seated=first&&(!me.dead||canopyDeath);
 for(let p of state.planes){
  live.add(p.id);let m=drawn.get(p.id);
  const frameLevel=p.wreck?.level??p.level;
  if(!m||m.userData.level!==frameLevel){
   if(m){phaseAppearance(m,false);cloakSweep(m,0);releaseFighterVisual(m);scene.remove(m)}
   m=p.id===id?plane(frameLevel,0):opponent(frameLevel,1+p.id.charCodeAt(p.id.length-1)%3);m.userData.level=frameLevel;m.position.set(p.x,p.y,p.z);drawn.set(p.id,m);scene.add(m)
  }
  const pose=p.id===id&&!me.dead?ownPose:timeline.pose(p);
 m.position.set(pose.x,pose.y,pose.z);m.quaternion.setFromEuler(eu.set(pose.pitch,pose.yaw,p.id===id&&!me.dead?displayBank:pose.bank,'YXZ'));m.visible=!p.dead||!p.wreck?.burst&&p.wreck?.stage!=='breakup'&&!(p.wreck?.stage==='impact'&&p.wreck.surface==='land');
 const propellerStep=dt*(p.dead?3:(31+p.power*14)*engineOutput(p));
 if(m.userData.prop)m.userData.prop.rotation.z+=propellerStep;
 if(p.id!==id&&!cloakVisible(p,Math.hypot(p.x-me.x,p.y-me.y,p.z-me.z)))m.visible=false;
 updateFighterVisual(m,camera.position.distanceToSquared(m.position),p.id===id&&seated,propellerStep,p.wreck?.cause==='pilot');
 const skill=p.skillUntil>worldTime?combatSystem(frameLevel)?.kind:null,ownSeat=p.id===id&&seated;
 if(frameLevel===17)phaseAppearance(m,!p.dead&&!ownSeat&&p.phaseFlashUntil>worldTime);
 if(frameLevel===18){
  const progress=skill==='cloak'&&!ownSeat?clamp(1-(p.skillUntil-worldTime-combatSystem(18).duration)/.16,0,1):0;
  if(progress>0)renderer.localClippingEnabled=true;
  cloakSweep(m,progress);
 }
 updateCloakCurrent(m,frameLevel,m.visible&&skill==='cloak'&&!p.dead&&!ownSeat,clock);
 updateRingShield(m,m.visible&&(p.spawnShield>0||skill==='shield'&&p.shield>0)&&!p.dead&&!ownSeat,clock);
 for(const glass of m.userData.canopies)glass.visible=p.wreck?.cause!=='pilot'&&(p.id!==id||!seated);
 if(!first||p.id!==id||p.dead)updateSurfaces(m,p,pose,dt);
 setThrust(m,(p.power+1)*engineOutput(p)-1,!p.dead&&engineOutput(p)>0&&!belowSurface(pose),clock,conditions.moonless,skill,p.speed)}
 for(let [pid,m] of drawn)if(!live.has(pid)){cloakSweep(m,0);releaseFighterVisual(m);scene.remove(m);drawn.delete(pid);traffic.remove(pid)}
 let own=drawn.get(id);
 const modelLoad=$('modelLoad'),loadState=own.userData.modelLoadState;
 modelLoad.hidden=seated||me.dead||loadState==='ready';
 if(!modelLoad.hidden){
  const msg=loadState==='retry'?t('模型下载失败，正在重试','Model download failed. Retrying…'):t('正在载入战机模型…','Loading aircraft model…');
  if(modelLoad.textContent!==msg)modelLoad.textContent=msg;
 }
 if(seated&&!own.userData.cockpit){let pit=makeCockpit(own.userData.level);own.add(pit.group);own.userData.cockpit=pit}
 if(!me.dead&&shakeStrength){
  const vibration=loadFeel.buffet*Math.sin(clock*49)*.012;
  const impact=effects.motion.shock*effects.motion.side*Math.exp(-effects.motion.age*5)*.032;
  own.rotateZ((vibration+impact)*shakeStrength);
 }
 const pit=own.userData.cockpit;if(pit)pit.group.visible=seated;
 if(own.userData.prop)own.userData.prop.visible=!seated;
 own.userData.exterior.forEach(m=>m.visible=!seated);
 if(seated&&pit.lastRefresh!==state.t){pit.display({...me,level:own.userData.level,bank:displayBank,pitch:ownPose.pitch});pit.lastRefresh=state.t}
 if(!looking&&!keys.has('Space')){const settle=Math.exp(-dt*12);lookYaw*=settle;lookPitch*=settle}
 const aiming=seated&&own.userData.level>=18&&!me.dead,aimButton=$('aimFocus');
 aimButton.hidden=!aiming;aimButton.setAttribute('aria-pressed',String(aiming&&focusAim));
 const velocity=flightVelocity(ownPose),airspeed=Math.hypot(...velocity);
 const inFlight=!me.dead&&!inWater(me);
 const cruise=T.MathUtils.smoothstep(airspeed,model.speed*.86,model.topSpeed);
 const absolutePace=Math.log1p(Math.max(0,airspeed-60)/200)/Math.log1p((models[17].topSpeed-60)/200);
 const speedPull=inFlight?.46*cruise+.54*clamp(absolutePace,0,1):0;
 chasePull+=(speedPull-chasePull)*(-Math.expm1(-dt*3.5));
 const heading=horizontalHeading(ownPose);
 chaseHeading=chaseHeading===null||me.dead?heading:wrapAngle(chaseHeading+clamp(wrapAngle(heading-chaseHeading),-4.8*dt,4.8*dt));
 const motionScale=reducedMotion?.22:1;
 const surge=inFlight?loadFeel.acceleration*motionScale:0;
 const lensMotion=chasePull*motionScale;
 const fov=aiming&&focusAim?57:seated?(aiming?82:73)+lensMotion*(aiming?8:16)+surge*1.6:58+lensMotion*26+surge*3;
 if(Math.abs(camera.fov-fov)>.02){camera.fov+=(fov-camera.fov)*Math.min(1,dt*17);camera.updateProjectionMatrix()}
 if(me.dead&&!canopyDeath){
  q.setFromAxisAngle(vec.set(0,1,0),me.yaw);camera.position.copy(vec.set(0,12,30).applyQuaternion(q).add(own.position));
  camera.position.y=Math.max(camera.position.y,4);camera.up.set(0,1,0);camera.lookAt(own.position)
 }else if(first){
  vec.copy(pit.eye);camera.position.copy(vec.applyQuaternion(own.quaternion).add(own.position));
  q.setFromEuler(eu.set(lookPitch-.065,lookYaw,0,'YXZ'));camera.quaternion.copy(own.quaternion).multiply(q)
 }else{
  // Hold a level horizon and ease the heading change as the aircraft passes through vertical.
  const pitch=clamp(Math.asin(Math.sin(ownPose.pitch))+lookPitch,-1.23,1.23);
  q.setFromEuler(eu.set(pitch,chaseHeading+lookYaw,0,'YXZ'));
  camera.position.copy(vec.set(0,11.8+lensMotion*.8,24.5+lensMotion*2.7+surge*1.6).applyQuaternion(q).add(own.position));
  const seabed=ground(camera.position.x,camera.position.z);
  if(inWater(me)&&own.position.y<0)camera.position.y=Math.min(camera.position.y,own.position.y*.55);
  const cameraFloor=inWater(me)?seabed:Math.max(0,seabed);
  camera.position.y=Math.max(camera.position.y,cameraFloor+1.2);
  camera.up.set(0,1,0);
  camera.lookAt(vec.set(0,-.7,-37).applyQuaternion(q).add(own.position))
 }
 effects.motion.apply(camera,Math.min(elapsed,.5),shakeStrength,seated);
 camera.updateMatrixWorld();
 vec.set(0,0,-300).applyQuaternion(own.quaternion).add(own.position).project(camera);$('reticle').hidden=me.dead||vec.z>1||Math.abs(lookYaw)>.35||Math.abs(lookPitch)>.3;$('reticle').style.left=(vec.x+1)*50+'%';$('reticle').style.top=(1-vec.y)*50+'%';
 protectedAim.set((vec.x+1)*.5,(vec.y+1)*.5);
 $('hitMark').style.left=$('reticle').style.left;$('hitMark').style.top=$('reticle').style.top;
 const pathCue=$('pathCue');
 pathCue.hidden=!seated||me.level<6||me.dead||Math.abs(lookYaw)>.35||Math.abs(lookPitch)>.3;
 if(!pathCue.hidden){
  vec.fromArray(flightVelocity(ownPose)).normalize().multiplyScalar(700).add(own.position).project(camera);
  pathCue.hidden=vec.z<0||vec.z>1||Math.abs(vec.x)>.95||Math.abs(vec.y)>.9;
  pathCue.style.left=(vec.x+1)*50+'%';pathCue.style.top=(1-vec.y)*50+'%';
 }
 const hudSlot=me.quickUntil>worldTime||me.quickCharge?1:weapon;
 const passive=hudSlot===0&&me.missileSight?.target?me.missileSight:null;
 const track=passive??me;
 const target=(passive||me.activeSlot===hudSlot)&&track.target&&drawn.get(track.target),bracket=$('trackBox');
 const hudWeapon=activeLoadout(me,worldTime)[hudSlot],guided=!!passive||hudWeapon?.kind==='guided';
 bracket.classList.toggle('seeking',guided&&track.lock<1);
 if(guided)bracket.style.setProperty('--acquire',1+(1-track.lock)*.65);
 bracket.hidden=true;
 if(target&&!me.dead){vec.copy(target.position).project(camera);
  if(vec.z>0&&vec.z<1&&Math.abs(vec.x)<1&&Math.abs(vec.y)<1){bracket.hidden=false;bracket.classList.toggle('locked',track.lock>=1);bracket.style.left=(vec.x+1)*50+'%';bracket.style.top=(1-vec.y)*50+'%';const enemy=state.planes.find(p=>p.id===track.target);
   let label=track.lock>=1?t('锁定'):Math.ceil(track.lock*100)+'%';
   if(passive)label=t('导弹','MSL')+' · '+label;
   if(enemy&&me.level>=6){
    const dx=enemy.x-me.x,dy=enemy.y-me.y,dz=enemy.z-me.z,r=Math.hypot(dx,dy,dz)||1;
    const va=flightVelocity(me),vb=flightVelocity(enemy);
    const closing=((va[0]-vb[0])*dx+(va[1]-vb[1])*dy+(va[2]-vb[2])*dz)/r;
    label+=' · '+Math.round(r)+' m '+(closing>5?'↘':closing< -5?'↗':'');
   }
   bracket.firstElementChild.textContent=label}
 }
 const beacon=$('phaseMarker'),jump=me.phaseJump;
 beacon.hidden=!jump||!!me.dead;
 if(!beacon.hidden){
  vec.set(jump.x,jump.y,jump.z).applyMatrix4(camera.matrixWorldInverse);
  const behind=vec.z>=0;
  if(behind)vec.z=-Math.max(1,Math.abs(vec.z));
  vec.applyMatrix4(camera.projectionMatrix);
  if(behind&&Math.abs(vec.x)+Math.abs(vec.y)<.01)vec.y=-1;
  const edge=Math.max(Math.abs(vec.x)/.84,Math.abs(vec.y)/.72,.001);
  const scale=behind||edge>1?1/edge:1;
  beacon.style.left=(vec.x*scale+1)*50+'%';beacon.style.top=(1-vec.y*scale)*50+'%';
  beacon.textContent='◇ '+t('传送落点','Warp point');
 }
 const contactIds=!me.dead&&(loadouts[me.level][1]?.pattern==='cross'||(hudSlot===me.activeSlot&&loadouts[me.level][hudSlot]?.beamTargets))?me.beamContacts:null;
 for(const [i,mark] of beamMarks.entries()){
  const contact=contactIds&&drawn.get(contactIds[i]);
  mark.hidden=true;
  if(!contact?.visible)continue;
  vec.copy(contact.position).project(camera);
  if(vec.z<0||vec.z>=1||Math.abs(vec.x)>1||Math.abs(vec.y)>1)continue;
  mark.hidden=false;mark.style.left=(vec.x+1)*50+'%';mark.style.top=(1-vec.y)*50+'%';
 }
 const shots=new Set();
 for(const s of state.shots){
  if(s.kind==='gun'&&s.tracer===false)continue;
  shots.add(s.id);let m=traces.get(s.id);
  if(!m){m=projectile(s);scene.add(m);traces.set(s.id,m)}
  const [vx,vy,vz]=s.v;
  m.position.set(s.x+vx*age,s.y+vy*age,s.z+vz*age);
  if(s.stage==='float'){
   m.position.y=seaSurfaceHeight(m.position.x,m.position.z,worldTime,conditions)+s.y;
   if(Math.hypot(vx,vz)>.01)m.userData.heading=Math.atan2(vx,vz);
   m.rotation.set(.067*Math.sin(worldTime*2+s.id),m.userData.heading??0,.09*Math.sin(worldTime*1.6+s.id),'YXZ');
  }else if(Math.hypot(vx,vy,vz)>.01)m.lookAt(vec.set(m.position.x+vx,m.position.y+vy,m.position.z+vz));
  if(m.userData.motor)m.userData.motor.visible=Boolean(s.lit);
  if(m.userData.floats){
   m.userData.floats.visible=s.stage==='float';
   m.userData.marker.visible=Math.sin(worldTime*6+s.id)>-.3;
  }
 }
 for(const [k,m] of traces)if(!shots.has(k)){scene.remove(m);traces.delete(k)}
 effects.update(state.planes,state.shots,drawn,dt,camera,conditions,optic,state.combatEvents,worldTime);vapor.update(state.planes,drawn,camera,seated?id:null,clock,dt,optic?1:conditions.nightLight,conditions);flares.frame(worldTime,conditions);radar(me);
 specialEffects.frame(state.combatEvents,worldTime,state.devices,drawn,state.planes,me.id);
 w.skimWater(state.planes,drawn,camera.position,clock,state.shots);
 const diveView=!me.dead&&inWater(me)&&belowSurface(ownPose)?own.position:null;
 w.updateLandscape(camera.position,clock,worldTime,conditions,optic,diveView);
 wingMarkers(me,worldTime);
 traffic.update(state.planes,me,drawn,camera,.96/w.scene.fog.density,conditions.moonless>.85&&!optic);
 sensors.update(state.planes,me,drawn,camera,optic,conditions);
 protectedTarget.set(-2,-2);
 if(target){vec.copy(target.position).project(camera);if(vec.z>=-1&&vec.z<=1)protectedTarget.set((vec.x+1)*.5,(vec.y+1)*.5)}
 const speedEffect=inFlight?clamp(.46*cruise+.54*absolutePace,0,1):0;
 const blur=motionBlur.checked&&inFlight;
 renderFlight(renderer,scene,camera,blur?Math.max(loadFeel.proximity,speedEffect):0,protectedTarget,velocity,
  me.dead?0:loadFeel.strain*Number(gEffect.value)/100,blur?speedEffect:0,speedEffect*shakeStrength,now*.001,protectedAim)}
requestAnimationFrame(frame);
