import {inWorld} from './world-bounds.js';
import {animationStep} from './actor-animation-budget.js';
import {mobileDevice,renderPixelRatio} from './device-quality.js';
import {tradeOffers,sellOffer} from './village-trade.js';
import {weaponProfile,createWeaponAction,attackDuration,weaponHits,bowCharge,rangedCooldown} from './weapon-combat.js';
import {fitSupportHand} from './weapon-grip.js';
import {createWeaponVfx} from './weapon-vfx.js';
import {bossKitFor,bossAttackAt,bossHits,makeBossWarning,clearBossWarning} from './boss-attacks.js';
import {frontierCamps,nearFrontierVillage} from './frontier-world.js';
import {campPatrolOffsets} from './goblin-camp.js';
import {loadAnimationAsset} from './compressed-animation.js';
document.documentElement.style.setProperty('--mist-image','url("'+new URL(import.meta.env.BASE_URL+'effects/mist.svg',document.baseURI).href+'")');
import {createShadowSchedule} from './shadow-schedule.js';
import {createAdaptiveResolution} from './adaptive-resolution.js';
import {redGolemAppearance} from './skeleton-golem.js';
import {makeSummoningCircle} from './summoning-circle.js';
import {MINING_PRESET,miningEntered} from './dungeon-mining-chamber.js';
import {UPPER_PRESET,upperChamberEntered} from './dungeon-upper-chamber.js';
import {DUNGEON_WALL_HEIGHT,DUNGEON_FOG_COLOR,DUNGEON_FOG_DENSITY} from './dungeon-atmosphere.js';
import {jailPursuitTarget} from './dungeon-jail.js';
import {findBlinkLanding} from './blink-landing.js';
import {hostileRadius,separationDistance} from './hostile-collision.js';
import {connectShard} from './shard.js';
import {peerAppearance} from './peer-appearance.js';
import {canUseEntrance,WORLD_ENTRANCES,entranceById,isPublicEntrance} from './world-entrances.js';
import {newWorldState,readWorldState,applyInstanceAction,dungeonLayout,floorState,enemyHP,chestState,mimicEnemy,remainingTime,floorComplete,dungeonStairs,dungeonGroundHeight,dungeonKeyId,stairActivated} from './instance-state.js';
import {createInteriorScene,makeMimic,addDungeonEntrances,preloadInstanceModels} from './instance-scene.js';
import {loadInBatches,yieldToBrowser} from './boot-assets.js';
import {createLoadingScreen} from './loading-screen.js';
import {createFpsCounter} from './fps-counter.js';
import {moveAcrossSurfaces,updateVertical,createGroundSmoother} from './terrain-motion.js';
import { createTouchControls } from './touch-controls.js';
import {pinchZoomDistance,approachZoom,preventSafariPinch,minTouchZoom} from './pinch-zoom.js';
import { readSlots,writeSlots,makeSlot,defaultAppearance,adjacentSlot } from './save-slots.js';
import { createSaveSelector } from './save-selector.js';
import {createVillageNpcs, targetVillager, routePosition, nextVillagerLine } from './village-npcs.js';
import { loadModel } from './character-library.js';
import {parseAdminCommand,isAdminShortcut} from './admin-commands.js';
import {createPositionRecovery} from './position-recovery.js';
import { mouseLockMode, canToggleMouseLock } from './mouse-lock-policy.js';
import { targetedCampCache } from './camp-interaction.js';
import {playerSpeed,runAnimationRate,flightVertical} from './movement-speed.js';
import {clampCameraPitch,orbitOffset,shoulderOffset,cameraShowsCharacter,createCameraFollow} from './camera-orbit.js';
import { ensureCharacterSkin } from './character-library.js';
import { goblinCamp, campCaches, createCampEffects } from './goblin-camp.js';
import { loadGoblinAssets } from './goblin-model.js';
import { outfitPath, isAdventurerOutfit, animationPath, headPath } from './kaykit-packs.js';
import { gameplayClip, animationPlayback } from './animation-options.js';
import * as THREE from 'three';
import { createSky } from './sky.js';
import { createGameMusic } from './game-music.js';
import { createUiSfx } from './ui-sfx.js';
import { createDashEffects } from './dash-fx.js';
import { turnTowards, dodgeDirection, facingForMovement } from './character-facing.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { makeWorld, height, surfaceHeight, basinRadius, lakeRadius, isSafe as worldSafe, ridgeRadius, roadRoutes } from './world.js';
import { Inventory, itemIcon, itemInfo } from './inventory.js';
import {treasuryGear} from './treasury-gear.js';
import { dungeonWeapons, loadWeapon, weaponObject } from './dungeon-weapons.js';
import { setHeldModel } from './held-model.js';
import { settings, bindSettings, showSettingsPage, settingsBack, brightnessExposure } from './settings.js';
import { bindTouchPress } from './touch-press.js';
import { t, preventOrphan } from './locale.js';
import { createGrimoire } from './grimoire.js';
import { createWorldMap } from './world-map.js';
import { createSpellEffects } from './spell-effects.js';
import {retinueAppearance} from './retinue-appearance.js';
import {createHostileShots} from './hostile-shots.js';
import {OUTPOST_PRESET,outpostEntered} from './dungeon-outpost.js';
import {RELIQUARY_PRESET,reliquaryEntered} from './dungeon-reliquary.js';
import {SHRINE_PRESET,shrineEntered,shrineRetreatSteering} from './dungeon-shrine.js';
import {SUPPLY_PRESET,supplyEntered,supplyReward} from './dungeon-supply.js';
import {ARCHIVE_PRESET,archiveEntered} from './dungeon-archive.js';
import {BARRACKS_PRESET,barracksEntered} from './dungeon-barracks.js';
import {RETINUE_PRESET,retinueEntered,rangedSteering} from './dungeon-retinue.js';
import {upperLocal} from './dungeon-upper-chamber.js';
import { spellCosts,spells,spellCooldowns } from './spell-catalog.js';
import {defaultSpellLoadout,normalizeSpellLoadout,equipSpell,equippedSpellKeys,spellSlotKeys} from './spell-loadout.js';
import { createCustomizer } from './customizer.js';
import { composeAppearance, outfits } from './appearance.js';
import { regionAt, regions, commonModels } from './encounters.js';

const $=id=>document.getElementById(id);
const loadingScreen=createLoadingScreen();
const gameMusic=createGameMusic();
const uiSfx=createUiSfx(()=>settings.sfx/100);
document.addEventListener('click',e=>{if(e.isTrusted && e.target.closest('button:not(:disabled)'))uiSfx.play();});
document.addEventListener('pointerdown',gameMusic.unlock,{capture:true});
document.addEventListener('keydown',gameMusic.unlock,{capture:true});
const scene=new THREE.Scene();
const weaponVfx=createWeaponVfx(scene),weaponAction=createWeaponAction();
let bowHold=null,bowRelease=0,weaponPoseId=null;
// The scene origin is fixed. Children retain their own transform updates.
scene.updateMatrix();scene.matrixAutoUpdate=false;
const dayHorizon=new THREE.Color(0xc3deea),nightHorizon=new THREE.Color(0x263957);
const warmLight=new THREE.Color(0xffc187),dayLight=new THREE.Color(0xffe6bc),moonLight=new THREE.Color(0x99b9ff);
const dayAmbient=new THREE.Color(0xd7edff),nightAmbient=new THREE.Color(0x9eb7e8);
const dayGround=new THREE.Color(0xb6a481),nightGround=new THREE.Color(0x555e7d);
scene.background=dayHorizon.clone();
scene.fog=new THREE.FogExp2(dayHorizon.clone(),.0026);
const camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.08,2200);
let renderer;
try {
  renderer=new THREE.WebGLRenderer({antialias:!mobileDevice,powerPreference:'default'});
} catch(error) {
  const status=document.getElementById('asset-loading-status');
  if(status)status.textContent='WebGL could not start. Close other tabs and retry.';
  const retry=document.getElementById('asset-loading-retry');
  if(retry){retry.hidden=false;retry.onclick=()=>location.reload();}
  throw error;
}
let graphicsLost=false,graphicsNotice;
renderer.domElement.addEventListener('webglcontextlost',event=>{
  event.preventDefault();graphicsLost=true;
  try {save(true);} catch(error){console.warn('Could not save after graphics loss',error);}
  if(!graphicsNotice){
    graphicsNotice=document.createElement('section');graphicsNotice.className='graphics-notice';
    const text=document.createElement('p');text.textContent='Graphics paused. Waiting for the browser to recover.';
    const retry=document.createElement('button');retry.type='button';retry.textContent='Reload game';
    retry.onclick=()=>location.reload();graphicsNotice.append(text,retry);document.body.append(graphicsNotice);
  }
  graphicsNotice.hidden=false;
});
renderer.domElement.addEventListener('webglcontextrestored',()=>{
  graphicsLost=false;
  renderer.setPixelRatio(Math.min(basePixelRatio,.65));
  renderer.shadowMap.enabled=false;renderer.shadowMap.needsUpdate=true;
  if(graphicsNotice)graphicsNotice.hidden=true;
});
const basePixelRatio=renderPixelRatio(devicePixelRatio,mobileDevice);
renderer.setPixelRatio(basePixelRatio);
const adaptiveResolution=createAdaptiveResolution(renderer,basePixelRatio);
renderer.setSize(innerWidth,innerHeight,false);
renderer.shadowMap.enabled=settings.shadows;
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
const shadowDue=createShadowSchedule();
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=brightnessExposure(settings.brightness);
$('viewport').append(renderer.domElement);
const ambient=new THREE.HemisphereLight(0xd7edff,0xb6a481,2.1);
scene.add(ambient);
const sun=new THREE.DirectionalLight(0xffe6bc,2.7);
sun.castShadow=true;
sun.shadow.mapSize.set(mobileDevice?512:2048,mobileDevice?512:2048);
Object.assign(sun.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:1,far:170});
sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias=.045;
scene.add(sun,sun.target);

const sunDirection=new THREE.Vector3(),lightDirection=new THREE.Vector3(),skyColor=new THREE.Color();
const sunsetHorizon=new THREE.Color(0xf2a36e);
const sky=createSky();
sky.renderOrder=-1000;sky.material.depthTest=false;
scene.add(sky);
const cycleSeconds=20*60;
let dayPhase=.25,wasNight=false;
function isNight() {return Math.sin(dayPhase*Math.PI*2)<-.08;}
function updateSky(focus) {
  const angle=dayPhase*Math.PI*2,altitude=Math.sin(angle);
  sunDirection.set(Math.cos(angle)*.95,altitude*.65,-.62).normalize();
  const day=THREE.MathUtils.smoothstep(altitude,-.16,.22);
  const sunset=THREE.MathUtils.smoothstep(altitude,-.3,.02);
  const fullDay=THREE.MathUtils.smoothstep(altitude,.02,.5);
  skyColor.copy(nightHorizon).lerp(sunsetHorizon,sunset).lerp(dayHorizon,fullDay);
  sky.material.uniforms.sunDir.value.copy(sunDirection);
  sky.material.uniforms.time.value=clock.elapsedTime;
  scene.fog.color.copy(skyColor);
  scene.background.copy(skyColor);
  ambient.intensity=.60+day*1.50;
  ambient.color.copy(nightAmbient).lerp(dayAmbient,day);
  ambient.groundColor.copy(nightGround).lerp(dayGround,day);
  if(altitude>=0) {
    lightDirection.copy(sunDirection);
    sun.color.copy(warmLight).lerp(dayLight,THREE.MathUtils.smoothstep(altitude,.05,.65));
    sun.intensity=2.7*THREE.MathUtils.smoothstep(altitude,-.05,.32);
  } else {
    lightDirection.copy(sunDirection).negate();
    sun.color.copy(moonLight);sun.intensity=.42*THREE.MathUtils.smoothstep(-altitude,-.05,.32);
  }
  sun.target.position.copy(focus);
  sun.position.copy(focus).addScaledVector(lightDirection,80);
}

const loader=new GLTFLoader();
const clock=new THREE.Clock();
let world, player, campEffects;
let harvested=new Set(),resourceHold=null;
const resourcePoint=new THREE.Vector3();
function nearbyResource(){
 if(!world||activeInstance)return null;
 aimRay.setFromCamera(mouseLocked||touchControls.aimLocked?new THREE.Vector2(0,0):cursorAim,camera);
 let nearest=null,best=Infinity;
 for(const r of world.resources||[]){
  const d=Math.hypot(r.x-position.x,r.z-position.z);
  if(harvested.has(r.id)||d>=2.6||d>=best)continue;
  resourcePoint.set(r.x,r.y,r.z);
  if(aimRay.ray.distanceToPoint(resourcePoint)>r.radius+.25)continue;
  nearest=r;best=d;
 }
 return nearest;
}
function showResources(){for(const r of world?.resources||[])r.root.visible=!harvested.has(r.id);}
function updateHarvest(dt){
 if(!resourceHold)return;
 const r=nearbyResource();
 if(!r||r.id!==resourceHold.id||paused||!playing||inventory.open||grimoire.open){resourceHold=null;return;}
 resourceHold.elapsed+=dt;
 if(resourceHold.elapsed<1.2)return;
 resourceHold=null;
 if(!inventory.canAdd({id:r.item,count:r.count})){toast('Inventory full.');return;}
 inventory.add({id:r.item,count:r.count});harvested.add(r.id);showResources();save(true);
 toast('Harvested stone.');
}
const encounterAssets={},eliteCooldowns=new Map();
let encounterTime=0,lastRegion=null,eliteTimer=2;
let playing=false, paused=false, ready=false, firstPerson=false;
const admin={open:false,flight:false,speed:22,frozen:false,fog:true};
let mouseLocked=false,unlockIntent=false,lockPending=false;
const nativeMouse=window.webkit?.messageHandlers?.vaelwynMouse;
function nativeMouseMessage(message) { nativeMouse?.postMessage(message); }
function setMouseLocked(locked) {
  mouseLocked=locked;
  if(locked)lockPending=false;
  $('aim-reticle').hidden=!locked;
  if(locked)lookPointer=null;
}
if(nativeMouse) {
  window.__vaelwynNativeMouse={
    state(locked) { setMouseLocked(locked); },
    admin() { toggleAdmin(); },
    escape() {
      const options={key:'Escape',code:'Escape',bubbles:true,cancelable:true};
      const unhandled=document.dispatchEvent(new KeyboardEvent('keydown',options));
      if(unhandled) {
        const dialog=[...document.querySelectorAll('dialog[open]')].at(-1);
        if(dialog && dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close();
      }
      document.dispatchEvent(new KeyboardEvent('keyup',options));
    },
    failed() { lockPending=false;toast('Mouse lock is unavailable.'); },
    move(dx,dy) { if(mouseLocked && playing && !paused && !inventory.open && !grimoire.open)look(dx,dy); }
  };
}

let entry=null,cameraPull=1,hudEntranceTimer;
let zoom=6.2,lastThirdZoom=6.2,touchZoomTarget=null;
let dashTime=0,shiftTime=0,dashX=0,dashZ=-1,dashCooldown=0,dashClip='Dodge_Forward';
const dashEffects=createDashEffects(scene,groundY);
let yaw=-.22,pitch=.1,vertical=0,jumpY=0,grounded=true;
let facingTarget=yaw+Math.PI;
function maxPlayerHealth(){return 100+inventory.stats().health;}
let health=100,mana=100,castTime=0,damageCooldown=0;
let barrierTime=0,lanternTime=0,selectedSpell=null,attackCooldown=0,attackTime=0;
const position=new THREE.Vector3(-1,0,23);
const positionRecovery=createPositionRecovery(canMove,groundY);
const keys=new Set();
const hostiles=[], effects=[],campRespawns=new Map();
let activeInstance=null,storedOverworld=[],mimicTemplate=null,exitGrace=0;
let localWorld,checkpoint=null,cellDrops={},shard=null,soloSnapshot=null,shardPeers=[],peerActors=new Map(),presenceAt=0,lastCombat=-Infinity,cellBusy=false;
try {const saved=JSON.parse(localStorage.getItem('rov-mini-world-v1')||'null');localWorld=readWorldState(saved?.world);checkpoint=saved?.checkpoint||null;cellDrops=saved?.drops||{};}catch{localWorld=newWorldState();}
let ownerId=localStorage.getItem('rov-mini-owner');if(!ownerId){ownerId=crypto.randomUUID?.()||String(Date.now());localStorage.setItem('rov-mini-owner',ownerId);}
function gameSafe(x,z){return activeInstance?activeInstance.entrance.kind==='house':worldSafe(x,z);}
function instanceActor(){return {id:shard?.uid||ownerId,name:slots.find(s=>s.id===activeSlot)?.name||'Player',classId:slots.find(s=>s.id===activeSlot)?.appearance?.classId};}
function instanceKey(){return activeInstance?activeInstance.entrance.id+':'+activeInstance.generation+':'+activeInstance.floor:'overworld';}
function persistWorld(){if(shard)return;try{localStorage.setItem('rov-mini-world-v1',JSON.stringify({world:localWorld,checkpoint,drops:cellDrops}));}catch{}}
function stashCellDrops(){cellDrops[instanceKey()]=droppedItems.map(d=>({stack:d.stack,x:d.x,z:d.z}));}
function swapDrops(){for(const d of droppedItems)scene.remove(d.sprite);droppedItems.length=0;for(const d of cellDrops[instanceKey()]||[])dropItem(d.stack,d.x,d.z,true);}
function resetCellMotion(){groundSmoother.reset();cancelWeaponAction();hostileShots.clear();vertical=jumpY=0;grounded=true;admin.flight=false;dashTime=0;dashEffects.clear();spellEffects.clear();for(const p of pulses){scene.remove(p.ring);p.ring.geometry.dispose();p.ring.material.dispose();}pulses.length=0;for(const e of effects){scene.remove(e.particles);e.material.dispose();e.geo.dispose();}effects.length=0;positionRecovery.reset(position);player.position.copy(position);}
function setOverworldVisible(visible){world.group.visible=visible;sky.visible=visible;ambient.visible=visible;sun.visible=visible;for(const n of villageNpcs)n.root.visible=visible;}
function sceneInstanceEnemies(){
 if(!activeInstance?.layout)return;
 const a=activeInstance,d=localWorld.dungeons[a.entrance.id],f=floorState(d,a.floor);
 const desired=[...a.layout.enemies.filter(e=>!e.encounter||f.encounters?.[e.encounter]),...a.layout.chests.filter(c=>chestState(f,c.id).status==='mimic').map(mimicEnemy)];
 for(const h of [...hostiles])if(h.instanceEnemy&&!desired.some(e=>e.id===h.instanceEnemy&&enemyHP(f,e)>0)){dissolve(h,0x9fffe8);hostiles.splice(hostiles.indexOf(h),1);}
 for(const e of desired){const hp=enemyHP(f,e);if(hp<=0)continue;let h=hostiles.find(h=>h.instanceEnemy===e.id);if(!h){
  const stats={...e,id:e.boss?e.id:undefined,asset:encounterAssets[e.model],actor:e.model==='mimic'&&mimicTemplate?{root:mimicTemplate.clone(true),animation:{stopAllAction(){},update(){}},clips:{}}:null};
  if(spawnHostile(e.x,e.z,e.model,stats,'goblins',true)){h=hostiles.at(-1);h.instanceEnemy=e.id;h.instanceBoss=!!e.miniBoss;h.bossModel=e.model;h.adminSpawn=false;h.alert=0;h.jailExit=e.jailExit;h.encounter=e.encounter;h.encounterLevel=e.level??0;h.role=e.role;
   if(e.model==='skeletonGolem')redGolemAppearance(h.actor.root);
   if(e.role){
    h.combatRoom=a.layout.rooms.find(r=>r.id===e.encounter);
    if(e.role==='mage'||e.role==='archer')h.shotCooldown=.4+h.phase/Math.PI*.8;
    if(e.model!=='boneMinionRed'&&e.model!=='skeletonGolem')retinueAppearance(h.actor.root,e.role);
    const gear={boss:'hammer_B',front:'sword_A',knife:'dagger_A',archer:'bow_A_withString',mage:'staff_B'}[e.role];
    if(e.gear||gear)setHeldModel(h.actor.root,e.gear||gear);
    h.coverExit=e.coverExit;h.retreatPoint=e.retreatPoint;
    h.root.rotation.y=e.angle||0;
   }
   if(e.jailExit)h.root.rotation.y=e.angle;h.label=e.label||(e.keyGates?.length?'Key bearer':undefined);
   if(e.keyGates?.length){
    h.keyBearer=true;
    const gate=a.layout.gates.find(g=>g.id===e.keyGates[0]);
    const marker=new THREE.Mesh(new THREE.OctahedronGeometry(.15),new THREE.MeshBasicMaterial({color:{bronze:0xb97844,silver:0xc2d0da,gold:0xf0c24e}[gate.lock]}));
    marker.position.y=e.height+.35;h.root.add(marker);
   }}
 }if(h)h.health=hp;}
 a.view.updateChests(f);
}
function instanceMutation(type,args={}){const a=activeInstance,action={type,entranceId:a.entrance.id,floor:a.floor,generation:a.generation,classId:instanceActor().classId,...args};if(shard)return shard.act(action,instanceActor().name);const result=applyInstanceAction(localWorld,action,instanceActor());persistWorld();return result;}
function collectDungeonKeys(result,h){
 if(result?.encounterCleared)toast('Chamber cleared.');
 for(const key of result?.keys||[]){
  if(!inventory.add(key))dropItem(key,h.root.position.x,h.root.position.z,true);
  toast('Found '+itemInfo(key.id).name+' from the key bearer.');
 }
 if(result?.keys?.length)save(true);
}
function hitHostile(h,amount){lastCombat=performance.now();if(h.instanceEnemy&&activeInstance){if(shard){if(h.pendingHit)return true;h.pendingHit=true;Promise.resolve(instanceMutation('damage',{enemyId:h.instanceEnemy,amount})).then(r=>{collectDungeonKeys(r,h);if(r.cleared)finishDungeon(r.reward);}).catch(e=>toast(e.message)).finally(()=>h.pendingHit=false);return true;}const r=instanceMutation('damage',{enemyId:h.instanceEnemy,amount});collectDungeonKeys(r,h);sceneInstanceEnemies();if(r.cleared)finishDungeon(r.reward);return hostiles.includes(h);}
 h.health=Math.max(0,h.health-amount);if(!h.health){dissolve(h,0x9fffe8);removeHostile(h,true);hostiles.splice(hostiles.indexOf(h),1);return false;}return true;}
async function loadCell(entrance,floor=1,restorePosition=null){
 const d=entrance.kind==='dungeon'?localWorld.dungeons[entrance.id]:null;
 const layout=d?dungeonLayout(entrance,d,floor):null;
 if(layout&&!shard&&!restorePosition&&!activeInstance){
  const f=floorState(d,floor);
  for(const r of layout.rooms)if(['numbered-room-6',RETINUE_PRESET].includes(r.presetId)&&f.encounters?.[r.id])
   applyInstanceAction(localWorld,{type:'resetArena',entranceId:entrance.id,floor,generation:d.generation,roomId:r.id},instanceActor());
 }
 const view=await createInteriorScene(entrance,layout,d?floorState(d,floor):null);
 if(layout&&!mimicTemplate)mimicTemplate=await makeMimic();
 if(!restorePosition)stashCellDrops();
 if(!activeInstance){storedOverworld=hostiles.splice(0);for(const h of storedOverworld){h.root.visible=false;h.bar.visible=false;}}
 else{for(const h of hostiles){clearBossWarning(h);scene.remove(h.root,h.bar);};hostiles.length=0;activeInstance.view.dispose();}
 activeInstance={entrance,floor,generation:d?.generation||0,layout,view,stairs:layout?dungeonStairs(layout):[]};scene.add(view.group);setOverworldVisible(false);
 const spawn=layout?dungeonStairs(layout)[0].spawn:entrance.interiorSpawn;
 position.set(spawn.x,groundY(spawn.x,spawn.z),spawn.z);yaw=spawn.yaw;
 if(restorePosition&&view.walkable(restorePosition.x,restorePosition.z)){position.set(restorePosition.x,groundY(restorePosition.x,restorePosition.z),restorePosition.z);yaw=restorePosition.yaw??yaw;}
 scene.background.set(entrance.kind==='dungeon'?DUNGEON_FOG_COLOR:0x171821);scene.fog.color.copy(scene.background);resetCellMotion();swapDrops();sceneInstanceEnemies();save(true);drawMap();
}
function leaveCell(){const a=activeInstance;if(!a)return;
 if(a.layout&&(!shard||deathTime!==null)){
  const f=floorState(localWorld.dungeons[a.entrance.id],a.floor);
  for(const r of a.layout.rooms)if(['numbered-room-6',RETINUE_PRESET].includes(r.presetId)&&f.encounters?.[r.id]){
   Promise.resolve(instanceMutation('resetArena',{roomId:r.id})).catch(()=>{});
  }
 }
 stashCellDrops();for(const h of hostiles){clearBossWarning(h);scene.remove(h.root,h.bar);};hostiles.length=0;a.view.dispose();activeInstance=null;setOverworldVisible(true);
 hostiles.push(...storedOverworld);storedOverworld=[];for(const h of hostiles)h.root.visible=true;
 const {x,z,yaw:angle}=a.entrance.exit;position.set(x,groundY(x,z),z);yaw=angle;resetCellMotion();
 const safe=positionRecovery.recover(position);if(safe)position.set(safe.x,safe.y,safe.z);
 exitGrace=performance.now()+3500;swapDrops();save(true);}
function cellTransition(task){if(entry)return;keys.clear();releaseMouse();touchControls.reset();$('hud').hidden=true;$('transition-fog').hidden=false;$('transition-fog').style.opacity=0;
 entry={kind:'cell',start:performance.now(),cover:.65,reveal:.85,task,loading:false,revealStart:null};}
function enterEntrance(e){if(entry||cellBusy)return;cellBusy=true;const action={type:'enter',entranceId:e.id};Promise.resolve().then(()=>shard?shard.act(action,instanceActor().name):applyInstanceAction(localWorld,action,instanceActor())).then(()=>{persistWorld();cellTransition(()=>loadCell(e));}).catch(err=>toast(err.message)).finally(()=>cellBusy=false);}
function finishDungeon(reward){if(entry)return;if(reward){if(!inventory.add(reward))dropItem(reward);save(true);}toast('Dungeon cleared! Entrance sealed.');cellTransition(async()=>leaveCell());}
let stairLatch=null;
function updateStairTraversal(){
 const a=activeInstance;
 if(!a?.layout||entry||cellBusy||paused||!playing||inventory.open||grimoire.open||admin.open||talkingNpc||deathTime!==null)return;
 const stair=a.stairs.find(s=>stairActivated(s,position.x,position.z));
 if(!stair){stairLatch=null;return;}
 if(stairLatch===stair)return;
 stairLatch=stair;
 if(stair.id==='exit'){
  cellTransition(()=>a.floor===1?leaveCell():loadCell(a.entrance,a.floor-1));
 }else{
  cellBusy=true;
  Promise.resolve().then(()=>instanceMutation('descend')).then(()=>cellTransition(()=>loadCell(a.entrance,a.floor+1)))
   .catch(err=>toast(err.message)).finally(()=>cellBusy=false);
 }
}
async function openUpperEncounter(roomId){
 const a=activeInstance;if(!a||a.openingUpper)return;
 a.openingUpper=true;
 try{
  const result=await instanceMutation('openEncounter',{roomId});
  if(activeInstance!==a)return;
  sceneInstanceEnemies();
  a.view.updateChests(floorState(localWorld.dungeons[a.entrance.id],a.floor));
  if(!result.already&&a.layout.rooms.find(r=>r.id===roomId)?.presetId===RELIQUARY_PRESET){
   const r=a.layout.rooms.find(r=>r.id===roomId);summoningCircle(r.x,r.z);toast('The reliquary mages summon the Bone Colossus!');
  }else if(!result.already&&a.layout.rooms.find(r=>r.id===roomId)?.presetId===OUTPOST_PRESET)toast('The outpost archers take aim!');
  else if(!result.already)toast(a.layout.rooms.find(r=>r.id===roomId)?.presetId===RETINUE_PRESET?'The Bone Warden rises. Doors locked!':a.layout.rooms.find(r=>r.id===roomId)?.presetId==='numbered-room-6'
   ?'The Bone King rises. Doors locked!':a.layout.rooms.find(r=>r.id===roomId)?.presetId===SHRINE_PRESET?'The shrine guardians emerge!':a.layout.rooms.find(r=>r.id===roomId)?.presetId===SUPPLY_PRESET?'The Supply Keeper awakens.':a.layout.rooms.find(r=>r.id===roomId)?.presetId===BARRACKS_PRESET?'The barracks stir.':a.layout.rooms.find(r=>r.id===roomId)?.presetId===ARCHIVE_PRESET?'The archive mages awaken.':'Skeletons! Clear the chamber.');
  save(true);
 }catch(err){toast(err.message);a.upperRetry=performance.now()+2000;}
 finally{a.openingUpper=false;}
}
function updateUpperEncounter(){
 const a=activeInstance;if(!a?.layout||a.openingUpper||performance.now()<(a.upperRetry||0))return;
 const f=floorState(localWorld.dungeons[a.entrance.id],a.floor);
 const room=a.layout.rooms.find(r=>!f.encounters?.[r.id]&&(
  r.presetId===UPPER_PRESET&&upperChamberEntered(r,position.x,position.z,position.y)||
  r.presetId===MINING_PRESET&&miningEntered(r,position.x,position.z)||
  r.presetId===OUTPOST_PRESET&&outpostEntered(r,position.x,position.z)||
  r.presetId===RELIQUARY_PRESET&&reliquaryEntered(r,position.x,position.z)||
  r.presetId===SHRINE_PRESET&&shrineEntered(r,position.x,position.z)||
  r.presetId===SUPPLY_PRESET&&supplyEntered(r,position.x,position.z)||
  r.presetId===ARCHIVE_PRESET&&archiveEntered(r,position.x,position.z)||
  r.presetId===BARRACKS_PRESET&&barracksEntered(r,position.x,position.z)||
  r.presetId===RETINUE_PRESET&&retinueEntered(r,position.x,position.z)||
  r.presetId==='numbered-room-6'&&Math.abs(position.x-r.x)<7.2&&Math.abs(position.z-r.z)<7.2));
 if(room)void openUpperEncounter(room.id);
}
function nearbyCellTarget(){if(!activeInstance)return WORLD_ENTRANCES.filter(e=>canUseEntrance(e,position)).sort((a,b)=>Math.hypot(position.x-a.entry.x,position.z-a.entry.z)-Math.hypot(position.x-b.entry.x,position.z-b.entry.z))[0];
 return activeInstance.view.targets.filter(t=>t.enabled!==false&&(t.type!=='openEncounter'||Math.abs(position.y-t.y)<2)&&Math.hypot(t.x-position.x,t.z-position.z)<2.6).sort((a,b)=>Math.hypot(a.x-position.x,a.z-position.z)-Math.hypot(b.x-position.x,b.z-position.z))[0];}
function interactCell(){if(cellBusy||!playing||paused||entry||inventory.open||grimoire.open||admin.open||talkingNpc||deathTime!==null)return false;const t=nearbyCellTarget();if(!t)return false;if(!activeInstance){enterEntrance(t);return true;}
 cellBusy=true;(async()=>{try {if(t.type==='exit'||t.type==='finish'){cellTransition(async()=>leaveCell());}
 else if(t.type==='claim'){const h=localWorld.interiors[activeInstance.entrance.interiorId];if(h?.ownerId===instanceActor().id){toast('You own this house.');}else{await instanceMutation('claim');toast('House claimed!');}}
 else if(t.type==='descend'){await instanceMutation('descend');const a=activeInstance;cellTransition(()=>loadCell(a.entrance,a.floor+1));}
 else if(t.type==='openEncounter'){await openUpperEncounter(t.id);}
 else if(t.type==='lock'){
  const a=activeInstance,g=a.layout.gates.find(g=>g.id===t.id);
  const keyId=dungeonKeyId(a.entrance.id,a.generation,a.floor,g.keyGroup||g.id);
  const key=inventory.findItem(g.lock+'Key',keyId);
  if(!key&&(g.keyGroup||!inventory.findItem('lockpick'))){toast(g.keyGroup?(g.treasureDoor?'Find the treasure room key.':g.jailDoor?'Find the key in a cell.':'Find the key in the entrance chamber.'):'Find the matching key in the previous room or bring a lockpick.');return true;}
  const result=await instanceMutation('unlock',{gateId:g.id,method:key?'key':'lockpick',keyId:key?keyId:undefined});
  if(result.encounterOpened){sceneInstanceEnemies();toast('Skeletons! Clear the chamber.');}
  if(!result.already){
   if(key)inventory.remove(key.id,1,keyId);
   else if(result.pickBroken)inventory.remove('lockpick',1);
   toast(result.opened?'Lock opened.':g.lock==='gold'?'The pick broke. This gold lock needs its key.':'The pick broke. The lock stayed shut.');
  }
  const d=localWorld.dungeons[a.entrance.id];a.view.updateChests(floorState(d,a.floor));save(true);
 }
 else if(t.type==='takeKey'){
  const a=activeInstance,keyId=dungeonKeyId(a.entrance.id,a.generation,a.floor,t.keyGroup||'entry');
  const key={id:'goldKey',count:1,keyId};
  if(!inventory.canAdd(key)){toast('Inventory full.');return true;}
  const result=await instanceMutation('takeKey',{keyId:t.id});
  for(const item of result.keys||[])inventory.add(item);
  const d=localWorld.dungeons[a.entrance.id];a.view.updateChests(floorState(d,a.floor));
  toast(t.label+' collected.');save(true);
 }
 else if(t.type==='chest'){const d=localWorld.dungeons[activeInstance.entrance.id],f=floorState(d,activeInstance.floor),status=chestState(f,t.id).status;if(status==='looted'){toast('Chest already looted.');return true;}
 if(t.classChest&&f.chests[t.id]?.claimers?.[instanceActor().id]){toast('You already claimed your weapon.');return true;}
 const loot=t.classChest?supplyReward(instanceActor().classId):t.loot;
 if(status!=='mimic'&&!(status==='sealed'&&t.mimic)&&!inventory.canAdd(loot)){toast('Inventory full.');return true;}
 const result=await instanceMutation('chest',{chestId:t.id});if(result.mimic){toast('A mimic!');}else if(!result.already){inventory.add(result.loot||loot);toast(t.classChest?'Class weapon collected.':'Loot collected.');}sceneInstanceEnemies();save(true);if(result.cleared)finishDungeon();}
 }catch(err){toast(err.message);}finally{cellBusy=false;}})();return true;}
let supplyClaimAt=0,supplyFullNotice=false;
function collectPartySupply(){
 const a=activeInstance,now=performance.now();
 if(!a?.layout||cellBusy||paused||entry||inventory.open||deathTime!==null||now<supplyClaimAt)return;
 supplyClaimAt=now+2000;
 const f=floorState(localWorld.dungeons[a.entrance.id],a.floor),id=instanceActor().id;
 const chest=a.layout.chests.find(c=>c.classChest&&f.chests[c.id]?.status==='personal'&&
  !f.chests[c.id].claimers?.[id]&&a.layout.rooms.some(r=>r.presetId===SUPPLY_PRESET&&supplyEntered(r,position.x,position.z)));
 if(!chest){supplyFullNotice=false;return;}
 const loot=supplyReward(instanceActor().classId);
 if(!inventory.canAdd(loot)){if(!supplyFullNotice)toast('Make room for your class weapon.');supplyFullNotice=true;return;}
 cellBusy=true;
 Promise.resolve().then(()=>instanceMutation('chest',{chestId:chest.id})).then(result=>{
  if(!result.already&&result.loot){inventory.add(result.loot);toast('Class weapon collected.');save(true);}
 }).catch(err=>toast(err.message)).finally(()=>cellBusy=false);
}
function peersHere(){const a=activeInstance,serverNow=shard?.serverNow?.()??Date.now();return shardPeers.filter(p=>serverNow-(typeof p.seenAt==='number'?p.seenAt:p.seenAt?.toMillis?.()||0)<12000&&p.cell===(a?.entrance.id||'')&&p.floor===(a?.floor||0)&&p.generation===(a?.generation||0));}
function inCombat(){return performance.now()-lastCombat<10000||hostiles.some(h=>h.alert>0&&Math.hypot(h.root.position.x-position.x,h.root.position.z-position.z)<12);}
function switchLocked(){return !!shard&&peersHere().some(p=>p.combat||inCombat());}
function updatePeers(dt){if(!shard)return;const now=performance.now(),a=activeInstance;if(now-presenceAt>100){presenceAt=now;shard.presence({name:instanceActor().name.slice(0,80),x:position.x,y:position.y,z:position.z,yaw:player.rotation.y,cell:a?.entrance.id||'',floor:a?.floor||0,generation:a?.generation||0,combat:inCombat()});}
 const peers=peersHere();for(const [uid,v] of peerActors)if(!peers.some(p=>p.uid===uid)){scene.remove(v.root);peerActors.delete(uid);}
 for(const p of peers){
  let v=peerActors.get(p.uid);
  if(!v){v=character(playerAssets.Mage,1.8);scene.add(v.root);v.root.position.set(p.x,p.y,p.z);peerActors.set(p.uid,v);}
  const appearance=peerAppearance(p.appearance),key=JSON.stringify(appearance);
  if(appearance&&v.appearanceKey!==key&&v.loadingKey!==key){
   v.loadingKey=key;
   const previous=v;
   ensureCharacterSkin(playerAssets,appearance).then(()=>{
    if(peerActors.get(p.uid)!==previous||previous.loadingKey!==key)return;
    const next=character(composeAppearance(playerAssets,appearance),1.8);
    next.animationChoices=appearance.animations;
    next.root.position.copy(previous.root.position);next.root.rotation.copy(previous.root.rotation);
    next.appearanceKey=key;scene.remove(previous.root);scene.add(next.root);peerActors.set(p.uid,next);
   }).catch(()=>{if(previous.loadingKey===key)previous.loadingKey=null;});
  }
  const t=new THREE.Vector3(p.x,p.y,p.z),moving=v.root.position.distanceTo(t)>.2;
  v.root.position.lerp(t,1-Math.exp(-dt*7));v.root.rotation.y=p.yaw;
  animateActor(v,moving?'Walking_A':'Idle',dt);
 }}

function onShardWorld(next){if(!shard)return;localWorld=next;if(activeInstance?.layout){const d=next.dungeons[activeInstance.entrance.id];if(!d||d.clearedAt||d.generation!==activeInstance.generation){if(!entry&&!cellBusy)finishDungeon();}else sceneInstanceEnemies();}}
async function setShard(create){if(activeInstance)throw Error('Return outdoors before joining a shard.');if(shard)throw Error('Leave your current shard first.');save(true);const c=await connectShard($('shard-code').value,create,onShardWorld,p=>shardPeers=p,e=>toast(e.message),()=>toast('Shard connection restored.'));soloSnapshot={world:localWorld,checkpoint,cellDrops};shard=c;localWorld=c.world;cellDrops={};checkpoint=null;for(const h of hostiles){clearBossWarning(h);scene.remove(h.root,h.bar);};hostiles.length=0;swapDrops();position.set(-1,groundY(-1,23),23);resetCellMotion();$('shard-code').value=c.code;$('shard-info').textContent='Connected. Share the invite code with up to 3 friends.';presenceAt=0;}
async function leaveShard(){if(!shard)return;if(activeInstance)leaveCell();const c=shard;await c.close();shard=null;shardPeers=[];for(const v of peerActors.values())scene.remove(v.root);peerActors.clear();for(const h of hostiles){clearBossWarning(h);scene.remove(h.root,h.bar);};hostiles.length=0;localWorld=soloSnapshot.world;checkpoint=soloSnapshot.checkpoint;cellDrops=soloSnapshot.cellDrops;soloSnapshot=null;position.set(checkpoint?.x??-1,groundY(checkpoint?.x??-1,checkpoint?.z??23),checkpoint?.z??23);resetCellMotion();swapDrops();save(true);$('shard-info').textContent='Solo world';}
function updateCellStatus(){
 const info=$('cell-status'),prompt=$('cell-prompt');info.hidden=!activeInstance;prompt.hidden=true;
 if(activeInstance){
  const a=activeInstance,h=localWorld.interiors[a.entrance.interiorId];
  info.textContent=a.entrance.name+(a.layout?' • Floor '+a.floor+'/'+a.entrance.floors:h?.ownerName?' • '+h.ownerName:'');
  if(a.layout&&!paused&&!inventory.open&&!grimoire.open){
   const t=nearbyCellTarget();
   if(t?.type==='lock'){
    const g=a.layout.gates.find(g=>g.id===t.id),keyId=dungeonKeyId(a.entrance.id,a.generation,a.floor,g.keyGroup||g.id);
    const hasKey=inventory.findItem(g.lock+'Key',keyId);
    const hint=hasKey?'Use key':g.keyGroup?(g.treasureDoor?'Find treasure room key':g.jailDoor?'Find the cell key':'Find the entrance key'):inventory.findItem('lockpick')?(g.lock==='gold'?'Pick breaks':'Use lockpick'):'Key or lockpick needed';
    prompt.textContent=(touchControls.enabled?'Tap':'Right click')+' · '+t.label+' · '+hint;prompt.hidden=false;
   }
   if(t?.type==='takeKey'){prompt.textContent=(touchControls.enabled?'Tap':'Right click')+' · Pick up '+(t.label||'key');prompt.hidden=false;}
  }
 }
}

const droppedItems=[],dropMaterials=new Map(),lootedCaches=new Set();
const healthBarGeometry=new THREE.PlaneGeometry(1,1);
const healthBarBack=new THREE.MeshBasicMaterial({color:0x302b2b,side:THREE.DoubleSide});
const healthBarFill=new THREE.MeshBasicMaterial({color:0xd77963,side:THREE.DoubleSide});
const tmp=new THREE.Vector3(), target=new THREE.Vector3(), dir=new THREE.Vector3();
const occlusionPosition=new THREE.Vector3(),worldOrigin=new THREE.Vector3();
const cameraFollow=createCameraFollow();
const rand=(()=>{let s=14281;return ()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};})();
let toastTimer;
function setLabel(el,key) { el.dataset.i18n=key;el.textContent=t(key); }
function toast(message) {
  $('toast').textContent=preventOrphan(t(message)); $('toast').classList.add('visible');
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),2700);
}
function character(asset, heightWanted) {
  const root=new THREE.Group(), model=clone(asset.scene);
  // Unused hand props must not shift the character's centre or scale.
  for(const name of ['Spellbook_open','1H_Wand','2H_Staff']) {
    const prop=model.getObjectByName(name);if(prop)prop.visible=false;
  }
  model.updateMatrixWorld(true);
  const box=new THREE.Box3();
  model.traverseVisible(o=>{if(o.isMesh)box.expandByObject(o,true);});
  model.traverse(o=>{if(o.isMesh && o.userData.includeInBounds)box.expandByObject(o,true);});
  const size=box.getSize(new THREE.Vector3()), center=box.getCenter(new THREE.Vector3());
  model.position.set(-center.x,-box.min.y,-center.z);
  root.add(model); root.scale.setScalar(heightWanted/size.y);
  model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  const animation=new THREE.AnimationMixer(model);
  const clips=Object.fromEntries(asset.animations.map(a=>[a.name,a]));
  return {root,animation,clips};
}
function animateActor(actor,name,dt) {
  const clipName=actor.animationChoices?gameplayClip(name,actor.animationChoices):name;
  if(actor.name!==name && actor.clipName===clipName)actor.name=name;
  if(actor.name!==name && actor.clips[clipName]) {
    const next=actor.animation.clipAction(actor.clips[clipName]);
    next.reset();
    const playback=actor.animationChoices?animationPlayback(name):'loop';
    if(name==='Melee_2H_Attack_Spin'||name==='Ranged_Magic_Shoot'||name==='Ranged_Bow_Release'||playback==='once'||playback==='hold' || actor.animationChoices && name==='Jump_Idle' && clipName!=='Jump_Idle') {
      next.setLoop(THREE.LoopOnce,1);next.clampWhenFinished=true;
    } else {
      next.setLoop(THREE.LoopRepeat,Infinity);next.clampWhenFinished=false;
    }
    const dodge=name.startsWith('Dodge_');
    const fade=(dodge || actor.name?.startsWith('Dodge_')) ? .055 : .18;
    next.setEffectiveTimeScale(name==='Melee_2H_Attack_Spin'?actor.clips[clipName].duration/1.05:dodge?actor.clips[clipName].duration/.19:actor.animationChoices && name==='Running_A'?runAnimationRate:1);
    next.fadeIn(fade).play();
    if(actor.action) actor.action.fadeOut(fade);
    actor.action=next; actor.name=name;actor.clipName=clipName;
  }
  actor.animation.update(dt);
}
let villageNpcs=[],villageTime=0,talkingNpc=null;
function updateVillageNpcs(dt) {
  villageTime+=dt;
  villageNpcs.forEach((npc,i)=>{
    if(npc===talkingNpc) {
      npc.root.rotation.y=turnTowards(npc.root.rotation.y,
        Math.atan2(position.x-npc.root.position.x,position.z-npc.root.position.z),dt,5);
      animateActor(npc.actor,'Idle',dt);return;
    }
    const route=routePosition(npc.def,villageTime,i*2.7);
    npc.root.position.set(route.x,groundY(route.x,route.z),route.z);
    npc.root.rotation.y=turnTowards(npc.root.rotation.y,route.angle,dt,5);
    // Distant residents retain their position without running a skeleton mixer.
    if(Math.hypot(position.x-route.x,position.z-route.z)<45)
      animateActor(npc.actor,route.moving?'Walking_A':'Idle',dt);
  });
}
function nearbyVillager() {
  if(!world)return null;
  camera.updateMatrixWorld();
  aimRay.setFromCamera(mouseLocked||touchControls.aimLocked?new THREE.Vector2(0,0):cursorAim,camera);
  if(activeInstance)return null;
  return targetVillager(villageNpcs,position,aimRay.ray,groundY);
}
function talkToVillager() {
  const npc=nearbyVillager();if(!npc)return false;
  talkingNpc=npc;keys.clear();touchControls.reset();releaseMouse();
  $('villager-name').textContent=npc.def.name;
  $('villager-role').textContent=npc.def.role;
  $('villager-trade').hidden=!tradeOffers(npc.def.id).length;
  $('trade-status').textContent='';
  renderTradeOffers();
  villagerText=nextVillagerLine(npc);
  villagerShown=0;$('villager-line').textContent='';
  $('villager-close').classList.remove('ready');
  $('villager-dialog').showModal();
  $('villager-close').focus({preventScroll:true});
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)finishVillagerText();
  else villagerTimer=setInterval(()=>{
    villagerShown=Math.min(villagerText.length,villagerShown+1);
    $('villager-line').textContent=villagerText.slice(0,villagerShown);
    if(villagerShown===villagerText.length)finishVillagerText();
  },24);
  return true;
}
$('villager-dialog').addEventListener('close',()=>{
  clearInterval(villagerTimer);villagerTimer=null;talkingNpc=null;keys.clear();if(firstPerson)requestMouse();
});
let villagerText='',villagerShown=0,villagerTimer=null;
function finishVillagerText(){
  clearInterval(villagerTimer);villagerTimer=null;villagerShown=villagerText.length;
  $('villager-line').textContent=villagerText;$('villager-close').classList.add('ready');
}
function advanceVillager(){
  if(villagerShown<villagerText.length)finishVillagerText();
  else $('villager-dialog').close();
}
let currentOffers=[];
function renderTradeOffers(){
 const select=$('trade-offer'),previous=select.value;
 const offers=tradeOffers(talkingNpc?.def.id);
 const ids=new Set([...inventory.state.hot,...inventory.state.bag].filter(Boolean).map(s=>s.id));
 for(const id of ids){const sale=sellOffer(id);if(sale&&talkingNpc?.def.id==='smith')offers.push(sale);}
 currentOffers=offers;
 select.replaceChildren(...offers.map((offer,i)=>new Option(offer.label,String(i))));
 if(offers[Number(previous)])select.value=previous;
}
$('trade-confirm').onclick=()=>{
 const offer=currentOffers[Number($('trade-offer').value)];if(!offer)return;
 const ok=inventory.exchange(offer.cost,offer.reward);
 $('trade-status').textContent=ok?'Trade complete.':'Not enough items or inventory space.';
 if(ok){renderTradeOffers();save(true);}
};
$('villager-close').onclick=advanceVillager;
$('villager-dialog').addEventListener('keydown',e=>{
  if(e.target.closest('#villager-trade')&&e.code!=='KeyE')return;
  if(['Space','Enter','KeyE'].includes(e.code)){
    e.preventDefault();e.stopPropagation();if(!e.repeat)advanceVillager();
  }
});
let playerActor,deathTime=null,castHeldKey=null;
function preparePlayerPose() {
  if(!playerActor || !player)return;
  groundSmoother.reset();
  const idle=playerActor.clips[gameplayClip('Idle',playerActor.animationChoices)]||playerActor.clips.Idle;
  if(idle) {
    playerActor.animation.stopAllAction();
    const action=playerActor.animation.clipAction(idle);
    action.reset().setEffectiveWeight(1).play();
    playerActor.action=action;playerActor.name='Idle';playerActor.clipName=gameplayClip('Idle',playerActor.animationChoices);
    playerActor.animation.update(0);
  }
  player.position.copy(position);
  player.updateMatrixWorld(true);
}
function spawnHostile(x,z,model,elite=null,region=regionAt(x,z),adminSpawn=false) {
  if(!region || !canMove(x,z) || (!activeInstance && gameSafe(x,z)) || (!adminSpawn && (gameSafe(x,z) || regionAt(x,z)!==region ||
    Math.hypot(x-position.x,z-position.z)<20)) ||
    (!activeInstance&&hostiles.some(h=>Math.hypot(h.root.position.x-x,h.root.position.z-z)<2.4)))return false;
  const stats=elite||commonModels[model],asset=elite?.asset||encounterAssets[model];
  if(!stats || (!asset&&!elite?.actor))return false;
  const actor=elite?.actor||character(asset,stats.height*(elite?1:.94+rand()*.12));
  if(elite?.tint && !elite.asset) {
    const tint=actor.root;
    tint.traverse(o=>{
      if(!o.isMesh)return;
      const colour=m=>{const copy=m.clone();copy.color?.multiply(new THREE.Color(elite.tint));return copy;};
      o.material=Array.isArray(o.material)?o.material.map(colour):colour(o.material);
    });
  }
  const root=new THREE.Group();root.add(actor.root);
  root.position.set(x,groundY(x,z),z);scene.add(root);
  const bar=new THREE.Group();
  const back=new THREE.Mesh(healthBarGeometry,healthBarBack);back.scale.set(elite?2:1,elite?.17:.11,1);
  const fill=new THREE.Mesh(healthBarGeometry,healthBarFill);fill.scale.set(elite?1.88:.94,elite?.1:.065,1);fill.position.z=.01;
  bar.add(back,fill);bar.visible=false;scene.add(bar);
  hostiles.push({actor,root,bar,fill,health:stats.hp,maxHealth:stats.hp,damage:stats.damage,
    speed:stats.speed,hitRadius:hostileRadius(stats.height),hitHeight:stats.height,elite:elite?.id,region,announced:false,origin:new THREE.Vector2(x,z),
    adminSpawn,alert:adminSpawn?9:0,wardWait:0,phase:rand()*6.28});
  return true;
}
function removeHostile(h,killed=false) {
  clearBossWarning(h);
  if(h.campSlot!==undefined)campRespawns.set(h.campSlot,encounterTime+120);
  if(killed && h.elite)eliteCooldowns.set(h.elite,encounterTime+1200);
}
function spawnPack(region) {
  if(!region || (regions[region].nightOnly && !isNight()))return;
  const sites=world.forestSites.filter(p=>regionAt(p.x,p.z)===region &&
    Math.hypot(p.x-position.x,p.z-position.z)>24 && Math.hypot(p.x-position.x,p.z-position.z)<65);
  if(!sites.length)return;
  for(let attempt=0;attempt<12;attempt++) {
    const site=sites[Math.floor(rand()*sites.length)];
    const size=region==='goblins'?7+Math.floor(rand()*4):3+Math.floor(rand()*4);
    let count=0;
    for(let i=0;i<80 && count<size && hostiles.length<32;i++) {
      const angle=rand()*Math.PI*2,r=1.5+rand()*8;
      const x=site.x+Math.cos(angle)*r,z=site.z+Math.sin(angle)*r;
      const types=regions[region].common,model=types[Math.floor(rand()*types.length)];
      if(spawnHostile(x,z,model,null,region))count++;
    }
    if(count)return;
  }
}
function spawnCampGoblins() {
  const {x,z}=goblinCamp;
  if(Math.hypot(position.x-x,position.z-z)<=75)for(const [slot,[dx,dz]] of [[-15,0],[-10,1],[0,-9],[2,8],[13,0],[0,15]].entries()) {
    if(hostiles.length>=32)break;
    if(hostiles.some(h=>h.campSlot===slot) || (campRespawns.get(slot)||0)>encounterTime)continue;
    if(spawnHostile(x+dx,z+dz,'goblin',null,'goblins'))hostiles.at(-1).campSlot=slot;
  }
  for(const c of frontierCamps){
    if(Math.hypot(position.x-c.x,position.z-c.z)>70)continue;
    for(let i=0;i<c.patrols&&hostiles.length<32;i++){
      const slot=c.id+':'+i,[dx,dz]=campPatrolOffsets[i];
      if(hostiles.some(h=>h.campSlot===slot)||(campRespawns.get(slot)||0)>encounterTime)continue;
      const model=i===1?'boneRogue':'goblin';
      if(spawnHostile(c.x+dx,c.z+dz,model,null,regionAt(c.x+dx,c.z+dz)))hostiles.at(-1).campSlot=slot;
    }
  }
}
function spawnElites() {
  for(const [region,data] of Object.entries(regions)) {
    if(data.nightOnly && !isNight())continue;
    for(const elite of data.elites) {
      if(hostiles.some(h=>h.elite===elite.id) || (eliteCooldowns.get(elite.id)||0)>encounterTime)continue;
      if(elite.id==='gulk') {
        if(Math.hypot(position.x-goblinCamp.x,position.z-goblinCamp.z)<65)
          spawnHostile(goblinCamp.x+5,goblinCamp.z+2,elite.model,elite,region);
        continue;
      }
      // Fixed lairs along each region's centre line.
      const [ux,uz]=region==='skeletons'?[0,-1]:region==='humanoids'?[1,0]:region==='goblins'?[-1,0]:[0,1];
      const tx=ux*elite.distance,tz=-5+uz*elite.distance;
      if(Math.hypot(tx-position.x,tz-position.z)>65)continue;
      const site=world.forestSites.filter(p=>regionAt(p.x,p.z)===region && canMove(p.x,p.z))
        .sort((a,b)=>Math.hypot(a.x-tx,a.z-tz)-Math.hypot(b.x-tx,b.z-tz))[0];
      if(!site || Math.hypot(site.x-tx,site.z-tz)>16)continue;
      spawnHostile(site.x,site.z,elite.model,elite,region);
    }
  }
}
function dissolve(h,color=0x9ce9d5) {
  clearBossWarning(h);
  const p=h.root.position.clone();
  scene.remove(h.root,h.bar);
  h.actor.animation.stopAllAction();
  const particles=new THREE.Group();
  particles.position.copy(p);scene.add(particles);
  const material=new THREE.MeshBasicMaterial({color,transparent:true,opacity:1});
  const geo=new THREE.OctahedronGeometry(.075);
  const pieces=[];
  for(let i=0;i<22;i++){
    const m=new THREE.Mesh(geo,material);
    m.position.set((rand()-.5)*.8,rand()*1.7,(rand()-.5)*.8);
    particles.add(m);pieces.push({m,v:new THREE.Vector3((rand()-.5)*1.8,.7+rand()*1.9,(rand()-.5)*1.8)});
  }
  effects.push({particles,pieces,material,geo,life:1});
}
let respawnTimer=0;
// Idle creatures avoid the ward. Pursuit can cross it, triggering dissolution.
function canPatrol(x,z) {
  return canMove(x,z) && !gameSafe(x,z);
}
let trapCooldown=0;
function updateDungeonTraps(dt){
 trapCooldown=Math.max(0,trapCooldown-dt);
 if(trapCooldown||position.y>.35||!activeInstance?.layout?.traps)return;
 if(activeInstance.layout.traps.some(t=>Math.hypot(position.x-t.x,position.z-t.z)<t.radius)){
  health=Math.max(0,health-8);trapCooldown=1.5;spellBurst(position,0xe36c42);
 }
}
function updateHostiles(dt) {
  const playerSafe=gameSafe(position.x,position.z);
  for(let i=hostiles.length-1;i>=0;i--){
    const h=hostiles[i], p=h.root.position;
    h.slowTime=Math.max(0,(h.slowTime||0)-dt);
    const distance=Math.hypot(position.x-p.x,position.z-p.z);
    const sameLevel=!h.encounter||Math.abs(position.y-p.y)<2;
    const canStep=(x,z)=>canPatrol(x,z)&&(!h.combatRoom||(()=>{
      const q=upperLocal(h.combatRoom,x,z);return [SHRINE_PRESET,RELIQUARY_PRESET].includes(h.combatRoom.presetId)?Math.abs(q.x)<5.9&&Math.abs(q.z)<8.7:h.combatRoom.presetId===SUPPLY_PRESET?Math.abs(q.x)<10.8&&Math.abs(q.z)<5.9:[BARRACKS_PRESET,ARCHIVE_PRESET].includes(h.combatRoom.presetId)?Math.abs(q.x)<8.7&&Math.abs(q.z)<8.7:Math.abs(q.x)<11.1&&Math.abs(q.z)<5.9;
    })())&&(!h.encounter||(h.encounterLevel?groundY(x,z)>=3.1:groundY(x,z)<.3));
    if(!sameLevel)h.alert=0;
    if(sameLevel && !playerSafe && distance<(h.jailExit?12:29))h.alert=9;
    if(!playerSafe) {
      h.wardWait=0;
      h.alert=Math.max(0,h.alert-dt);
    }
    let moving=false;
    const bossKit=bossKitFor(h);
    if(bossKit){
      h.stun=0;
      h.bossTimer=(h.bossTimer||0)+dt;
      if(sameLevel&&!playerSafe&&h.alert>0&&!h.bossWindup&&h.bossTimer>=2.8&&distance<11){
       const attack=bossAttackAt(bossKit,h.bossIndex||0,h.health/h.maxHealth);
       const range=attack.radius||attack.length||(attack.kind==='bolts'?12:0);
       if(distance<=range+1){
        h.attack=attack;h.bossWindup=attack.wind;h.bossTimer=0;
        h.attackYaw=Math.atan2(position.x-p.x,position.z-p.z);
        h.root.rotation.y=h.attackYaw;
        h.bossWarning=makeBossWarning(attack);h.root.add(h.bossWarning);
        h.bossIndex=(h.bossIndex||0)+1;
       }
      }
      if(h.bossWindup){
       h.bossWindup-=dt;
       if(h.bossWarning)h.bossWarning.material.opacity=.25+.22*(1-Math.max(0,h.bossWindup)/h.attack.wind);
       if(h.bossWindup<=0){
        h.bossWindup=0;const attack=h.attack;
        clearBossWarning(h);
        if(attack.kind==='lane')h.lunge={time:.35,yaw:h.attackYaw,speed:attack.length*.65/.35};
        if(attack.kind==='bolts'&&sameLevel&&!playerSafe){
         const yaw=h.attackYaw;
         for(let n=0;n<attack.count;n++){
          const a=yaw+(attack.count===1?0:(n/(attack.count-1)*2-1)*attack.spread);
          const target=new THREE.Vector3(p.x+Math.sin(a)*10,p.y,p.z+Math.cos(a)*10);
          hostileShots.fire('mage',p,target,h.damage*.65);
         }
        }else if(sameLevel&&!playerSafe&&bossHits(attack,position.x-p.x,position.z-p.z,h.attackYaw)&&damageCooldown<=0){
         if(barrierTime>0){barrierTime=0;spellBurst(position,0x93d9ff);}
         else health=Math.max(0,health-Math.max(1,(h.damage-inventory.stats().armor)*(spellEffects.inside('ward',position)?.5:1)));
         damageCooldown=.85;lastCombat=performance.now();
        }
        if(attack.kind!=='bolts')spellBurst(h.root.position,0xff7048);
       }
      }
    }
    const ranged=h.role==='mage'||h.role==='archer';
    if(ranged&&sameLevel&&!playerSafe&&h.alert>0&&!h.coverExit&&!(h.stun>0)&&(!h.retreatPoint||distance<3)){
      h.shotCooldown=Math.max(0,(h.shotCooldown||0)-dt);
      if(h.shotWindup>0){
       h.shotWindup-=dt;
       if(h.shotWindup<=0){
        hostileShots.fire(h.role,p,position,h.damage);
        h.shotWindup=0;h.shotCooldown=h.role==='mage'?2.5:2;
        h.shotRelease=.4;
       }
      }else if(distance<16&&h.shotCooldown<=0){
       h.shotWindup=.7;h.root.rotation.y=Math.atan2(position.x-p.x,position.z-p.z);
      }
    }
    h.shotRelease=Math.max(0,(h.shotRelease||0)-dt);
    if(ranged&&h.alert>0&&sameLevel&&!playerSafe){
      if(h.stun>0)h.stun=Math.max(0,h.stun-dt);
      else{
       let retreat=h.retreatPoint&&shrineRetreatSteering(p,h.retreatPoint);
       if(h.coverExit){retreat=shrineRetreatSteering(p,h.coverExit);if(!retreat)h.coverExit=null;}
       if(h.retreatPoint&&!retreat)h.retreatPoint=null;
       const v=retreat||rangedSteering(p,position,h.reverseStrafe?(h.phase<Math.PI?Math.PI:0):h.phase),step=dt*h.speed*(h.slowTime>0?.5:1)*(h.shotWindup?.35:1);
       const ox=p.x,oz=p.z;
       if(canStep(p.x+v.x*step,p.z))p.x+=v.x*step;
       if(canStep(p.x,p.z+v.z*step))p.z+=v.z*step;
       moving=p.x!==ox||p.z!==oz;
       h.blockedStrafe=moving?0:(h.blockedStrafe||0)+dt;
       if(h.blockedStrafe>.3){h.reverseStrafe=!h.reverseStrafe;h.blockedStrafe=0;}
       if(h.coverExit){h.coverBlocked=moving?0:(h.coverBlocked||0)+dt;if(h.coverBlocked>1.2)h.coverExit=null;}
       if(h.retreatPoint){h.retreatBlocked=moving?0:(h.retreatBlocked||0)+dt;if(h.retreatBlocked>1.2)h.retreatPoint=null;}
       h.root.rotation.y=Math.atan2(position.x-p.x,position.z-p.z);
      }
    } else if(h.lunge) {
      const t=Math.min(dt,h.lunge.time),step=t*h.lunge.speed;
      const dx=Math.sin(h.lunge.yaw),dz=Math.cos(h.lunge.yaw);
      // Sweep in short steps so a charge cannot cross walls.
      const count=Math.max(1,Math.ceil(step/.25));
      for(let j=0;j<count;j++){
       const x=p.x+dx*step/count,z=p.z+dz*step/count;
       if(!canStep(x,z)){h.lunge.time=0;break;}
       p.x=x;p.z=z;moving=true;
      }
      h.lunge.time-=dt;if(h.lunge.time<=0)h.lunge=null;
    } else if(h.bossWindup) {
      // Hold position while the ground attack is telegraphed.
    } else if(h.stun>0 && h.instanceEnemy!=='guardian'&&!h.instanceBoss) {
      h.stun=Math.max(0,h.stun-dt);
    } else if(h.alert>0 && distance>(playerSafe ? .05 : bossKit?2.1:1.5)) {
      if(h.coverExit&&Math.hypot(p.x-h.coverExit.x,p.z-h.coverExit.z)<.65)h.coverExit=null;
      const target=h.coverExit||jailPursuitTarget(h.jailExit,p,position);
      const targetDistance=Math.hypot(target.x-p.x,target.z-p.z);
      const dx=targetDistance?(target.x-p.x)/targetDistance:0,dz=targetDistance?(target.z-p.z)/targetDistance:0;
      const speed=h.speed*(h.slowTime>0?.5:1);
      const step=Math.min(targetDistance,dt*speed);
      const nx=p.x+dx*step,nz=p.z+dz*step;
      const oldX=p.x,oldZ=p.z;
      if(canStep(nx,p.z))p.x=nx;
      if(canStep(p.x,nz))p.z=nz;
      moving=p.x!==oldX || p.z!==oldZ;
      h.root.rotation.y=Math.atan2(dx,dz);
    } else if(h.jailExit) {
      // Prisoners wait in their cells until someone approaches.
    } else {
      const t=performance.now()*.00035+h.phase;
      const x=h.origin.x+Math.sin(t)*2,z=h.origin.y+Math.cos(t)*2;
      const d=Math.hypot(x-p.x,z-p.z);
      if(d>0) {
        const step=Math.min(d,dt*1.6);
        const nx=p.x+(x-p.x)/d*step,nz=p.z+(z-p.z)/d*step;
        const oldX=p.x,oldZ=p.z;
        if(canStep(nx,p.z))p.x=nx;
        if(canStep(p.x,nz))p.z=nz;
        moving=p.x!==oldX || p.z!==oldZ;
        if(moving)h.root.rotation.y=Math.atan2(p.x-oldX,p.z-oldZ);
      }
    }
    for(const other of hostiles) {
      if(other===h)continue;
      const dx=p.x-other.root.position.x,dz=p.z-other.root.position.z;
      const spacing=(h.hitRadius||.7)+(other.hitRadius||.7)+.12;
      const d=separationDistance(dx,dz,spacing);
      if(d<0)continue;
      const ux=d>.001?dx/d:Math.cos(h.phase),uz=d>.001?dz/d:Math.sin(h.phase);
      const step=Math.min((spacing-d)*.5,dt*2);
      if(canStep(p.x+ux*step,p.z))p.x+=ux*step;
      if(canStep(p.x,p.z+uz*step))p.z+=uz*step;
    }
    if(gameSafe(p.x,p.z)) {
      dissolve(h);removeHostile(h);hostiles.splice(i,1);
      if(distance<15) toast('The ward dissolved a hostile creature.');
      continue;
    }
    p.y=groundY(p.x,p.z);
    if(h.keyBearer&&distance<14&&!h.announced){h.announced=true;toast('Key bearer nearby.');}
    h.bar.visible=(h.health<h.maxHealth || !!h.elite) && distance<40;
    if(h.elite && distance<18 && !h.announced) {
      h.announced=true;
      const elite=regions[h.region].elites.find(e=>e.id===h.elite);
      if(elite||h.label)toast(h.label||elite.label);
    }
    h.bar.position.set(p.x,p.y+((h.instanceEnemy==='guardian'||h.instanceBoss||h.elite)?h.hitHeight+.35:2.15),p.z);h.bar.quaternion.copy(camera.quaternion);
    const fraction=h.health/h.maxHealth,half=h.elite?.94:.47;
    h.fill.scale.x=half*2*fraction;
    h.fill.position.x=-half+half*fraction;
    if(!bossKit&&!ranged&&!gameSafe(position.x,position.z) && sameLevel && distance<1.6 && !(h.stun>0) && damageCooldown<=0) {
      if(barrierTime>0) {
        barrierTime=0;spellBurst(position,0x93d9ff);toast('Barrier absorbed the hit.');
      } else health=Math.max(0,health-Math.max(1,(h.damage-inventory.stats().armor)*(spellEffects.inside('ward',position)?.5:1)));
      lastCombat=performance.now();damageCooldown=.85;
    }
    if(!h.instanceEnemy?.startsWith('mimic-')) {
      const animationDt=animationStep(h,dt,distance>45&&!h.alert&&!h.bossWindup&&!(h.shotWindup>0)&&!(h.shotRelease>0));
      if(animationDt)animateActor(h.actor,h.bossWindup?'Melee_2H_Attack_Spin':
      ranged&&h.shotWindup>0?(h.role==='mage'?'Ranged_Magic_Raise':'Ranged_Bow_Draw'):
      ranged&&h.shotRelease>0?(h.role==='mage'?'Ranged_Magic_Shoot':'Ranged_Bow_Release'):
      moving?'Walking_A':'Idle',animationDt);
    }
  }
  for(let i=effects.length-1;i>=0;i--){
    const e=effects[i];e.life-=dt*1.3;
    for(const {m,v} of e.pieces) m.position.addScaledVector(v,dt);
    e.material.opacity=Math.max(0,e.life);
    if(e.life<=0){scene.remove(e.particles);e.material.dispose();e.geo.dispose();effects.splice(i,1);}
  }
  if(activeInstance)return;
  encounterTime+=dt;
  const region=regionAt(position.x,position.z);
  if(region!==lastRegion) {
    lastRegion=region;
    if(region)toast(nearFrontierVillage(position.x,position.z)?'Brackenford':regions[region].label);
    respawnTimer=10;
  }
  respawnTimer+=dt;
  if(respawnTimer>=10) {
    respawnTimer=0;
    // Remove distant ordinary packs so nearby regions can populate.
    for(let i=hostiles.length-1;i>=0;i--) {
      const h=hostiles[i];
      if(Math.hypot(h.root.position.x-position.x,h.root.position.z-position.z)>110) {
        scene.remove(h.root,h.bar);h.actor.animation.stopAllAction();hostiles.splice(i,1);
      }
    }
    spawnCampGoblins();
    if(hostiles.length<28)spawnPack(region);
  }
  eliteTimer+=dt;
  if(eliteTimer>=2){eliteTimer=0;spawnElites();}
  
  wasNight=isNight();
}
function groundY(x,z) {
  if(activeInstance)return dungeonGroundHeight(activeInstance.layout,activeInstance.stairs,x,z);
  const y=surfaceHeight(x,z);
  return lakeRadius(x,z)<1.08?Math.max(y,1.4/2.1):y;
}
function canMove(x,z) {
  if(activeInstance)return activeInstance.view.walkable(x,z);
  return inWorld(x,z) && world.isClearAt(x,z);
}
function dropItem(stack,x=position.x-Math.sin(yaw)*1.5,z=position.z-Math.cos(yaw)*1.5,armed=false) {
  if(!itemInfo(stack.id) || !Number.isFinite(x) || !Number.isFinite(z))return;
  if(dungeonWeapons[stack.id]||treasuryGear[stack.id]){
    const holder=new THREE.Group();holder.position.set(x,groundY(x,z)+.85,z);scene.add(holder);
    const drop={stack:{...stack},x,z,sprite:holder,armed,phase:rand()*Math.PI*2};
    droppedItems.push(drop);
    loadWeapon(stack.id).then(model=>{
      if(!holder.parent)return;
      const pivot=new THREE.Group(),obj=weaponObject(model,1.5);
      pivot.add(obj);pivot.rotation.z=-.55;holder.add(pivot);
    }).catch(e=>console.warn('Weapon drop failed',e));
    return;
  }
  if(!dropMaterials.has(stack.id)) {
    const texture=new THREE.TextureLoader().load(itemIcon(stack.id));
    texture.magFilter=THREE.NearestFilter;texture.colorSpace=THREE.SRGBColorSpace;
    dropMaterials.set(stack.id,new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false}));
  }
  const sprite=new THREE.Sprite(dropMaterials.get(stack.id));
  sprite.scale.set(.9,.9,1);sprite.position.set(x,groundY(x,z)+.6,z);scene.add(sprite);
  droppedItems.push({stack:{...stack},x,z,sprite,armed,phase:rand()*Math.PI*2});
}
function applyEquipment(root) {
  if(!root)return;
  const model=currentWeapon()?.model||'';
  if(root===playerActor?.root && weaponPoseId!==model){cancelWeaponAction();weaponPoseId=model;}
  setHeldModel(root,model);
  const shield=treasuryGear[inventory.state.gear.offhand?.id];
  const twoHand=!!weaponProfile(currentWeapon()).twoHand;
  setHeldModel(root,root===playerActor?.root&&!twoHand&&shield?.kind==='shield'?shield.model:'','offhand');
  root.traverse(o=>{
    if(o.userData.cosmeticHidden){o.visible=false;return;}
    if(o.name==='Mage_Hat')o.visible=!!inventory.state.gear.head;
    if(o.name==='Mage_Cape')o.visible=!!inventory.state.gear.chest;
    if(o.name==='Spellbook')o.visible=inventory.state.gear.offhand?.id==='book';
    if(['Spellbook_open','1H_Wand','2H_Staff'].includes(o.name))o.visible=false;
  });
}
const inventory=new Inventory({onChange:()=>{
  health=Math.min(health,maxPlayerHealth());applyEquipment(playerActor?.root);applyEquipment(inventory.preview?.model);save();
},onDrop:stack=>dropItem(stack)});
let playerAssets;
let memorialRevision=0;
async function updateMemorial(appearance){
  if(!world||!playerAssets||!appearance)return;
  const revision=++memorialRevision;
  try {
    await ensureCharacterSkin(playerAssets,appearance);
    if(revision!==memorialRevision)return;
    const actor=character(composeAppearance(playerAssets,appearance),1.8);
    actor.animationChoices=appearance.animations;
    animateActor(actor,'Idle',.8);
    world.setMemorialFigure(actor.root);
  } catch(error){console.warn('Could not update memorial appearance.',error);}
}
function makePlayerActor(appearance) {
  const actor=character(composeAppearance(playerAssets,appearance),1.8);
  actor.animationChoices=appearance.animations;
  applyEquipment(actor.root);
  return actor;
}
const customizer=createCustomizer({
  makeActor:makePlayerActor,
  onApply(appearance) {
    if(!playerAssets || !player)return;
    player.remove(playerActor.root);
    playerActor=makePlayerActor(appearance);
    player.add(playerActor.root);
    preparePlayerPose();
    inventory.replacePreview(playerActor);
    applyEquipment(inventory.preview?.model);
  }
});
function updateDrops() {
  for(let i=droppedItems.length-1;i>=0;i--) {
    const d=droppedItems[i],distance=Math.hypot(position.x-d.x,position.z-d.z);
    d.sprite.position.set(d.x,groundY(d.x,d.z)+(dungeonWeapons[d.stack.id]||treasuryGear[d.stack.id]?.85:.6)+Math.sin(performance.now()*.003+d.phase)*.1,d.z);
    if(dungeonWeapons[d.stack.id]||treasuryGear[d.stack.id])d.sprite.rotation.y=performance.now()*.0006+d.phase;
    if(distance>2.7)d.armed=true;
    if(d.armed && distance<1 && inventory.canAdd(d.stack) && inventory.add(d.stack)) {
      scene.remove(d.sprite);droppedItems.splice(i,1);save();
      toast(t('Picked up {item}.').replace('{item}',t(itemInfo(d.stack.id).name)));
    }
  }
}
const playerMotionState={x:0,z:0,y:0,grounded:false};
const groundSmoother=createGroundSmoother();
const noObjectSurface=()=>-Infinity;
function clearPlayerAtHeight(x,z,y){
  return activeInstance?canMove(x,z):inWorld(x,z)&&world.isClearAtHeight(x,z,y);
}
function updatePlayer(dt) {
  let forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
  let side=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
  forward+=touchControls.vector.forward;side+=touchControls.vector.side;
  const length=Math.hypot(forward,side);
  if(length>1){forward/=length;side/=length;}
  const moving=!!(forward||side||dashTime>0);
  const swimming=!activeInstance&&lakeRadius(position.x,position.z)<.94;
  const shifting=keys.has('ShiftLeft')||keys.has('ShiftRight');
  shiftTime=shifting && !admin.flight?shiftTime+dt:0;
  const running=!admin.flight && (touchControls.running || shifting && shiftTime>.22);
  const speed=admin.flight ? admin.speed :
    playerSpeed({dashing:dashTime>0,running,swimming,bonus:inventory.stats().speed});
  const dashing=dashTime>0;
  dashTime=Math.max(0,dashTime-dt);
  dashCooldown=Math.max(0,dashCooldown-dt);
  const dx=(dashing?dashX:-Math.sin(yaw)*forward+Math.cos(yaw)*side)*speed*dt;
  const dz=(dashing?dashZ:-Math.cos(yaw)*forward-Math.sin(yaw)*side)*speed*dt;
  const oldX=position.x,oldZ=position.z,oldY=position.y;
  if(activeInstance)admin.flight=false;
  if(admin.flight) {
    if(inWorld(position.x+dx,position.z))position.x+=dx;
    if(inWorld(position.x,position.z+dz))position.z+=dz;
    const ground=groundY(position.x,position.z),rise=flightVertical(keys);
    position.y=Math.max(ground,position.y+rise*speed*dt);
    jumpY=position.y-ground;vertical=0;grounded=false;
    if(oldX!==position.x || oldZ!==position.z)positionRecovery.track({x:oldX,y:oldY,z:oldZ},position);
    else if(oldY!==position.y)positionRecovery.remember(position);
  } else {
    if(keys.has('Space') && grounded) {vertical=6.2;grounded=false;}
    playerMotionState.x=position.x;playerMotionState.z=position.z;
    playerMotionState.y=position.y;playerMotionState.grounded=grounded;
    const next=moveAcrossSurfaces(playerMotionState,dx,dz,clearPlayerAtHeight,groundY,
      activeInstance?noObjectSurface:world.objectSurfaceAt,playerMotionState);
    position.x=next.x;position.z=next.z;position.y=next.y;grounded=next.grounded;
    const ground=groundY(position.x,position.z);
    const floor=Math.max(ground,activeInstance?-Infinity:world.objectSurfaceAt(position.x,position.z,position.y+.025));
    let fall=updateVertical({y:position.y,velocity:vertical,grounded},floor,dt);
    if(fall.y>position.y&&!clearPlayerAtHeight(position.x,position.z,fall.y))
      fall={y:position.y,velocity:0,grounded:false};
    position.y=fall.y;vertical=fall.velocity;grounded=fall.grounded;
    jumpY=Math.max(0,position.y-ground);
    if(oldX!==position.x || oldZ!==position.z)positionRecovery.remember(position);
  }
  player.position.copy(position);
  player.position.y=groundSmoother.update(position.y,grounded,dt);
  // Keep the last actual travel direction, including when a wall blocks movement.
  const travelledX=position.x-oldX,travelledZ=position.z-oldZ;
  facingTarget=facingForMovement(facingTarget,yaw,(mouseLocked || touchControls.aimLocked) && !firstPerson,
    travelledX,travelledZ);
  const swing=weaponAction.current;
  if(swing)facingTarget=swing.yaw;
  else if(bowHold)facingTarget=bowHold.yaw;
  player.rotation.y=turnTowards(player.rotation.y,facingTarget,dt,dashing?12:9);
  attackTime=Math.max(0,attackTime-dt);
  const casting=castHeldKey && keys.has(castHeldKey)?'Spellcast_Hold':castTime>0?'Spellcast':null;
  const charge=bowHold?bowCharge((performance.now()-bowHold.start)/1000):0;
  let pose=swing?.attack.clip||(bowHold?'Ranged_Bow_Draw':bowRelease>0?'Ranged_Bow_Release':attackTime>0?'Ranged_Magic_Shoot':null);
  animateActor(playerActor,dashing?dashClip:pose||casting||(!grounded?'Jump_Idle':moving?(running?'Running_A':'Walking_A'):'Idle'),dt);
  // Scrub the actual clip to the combat clock so the contact frame matches damage.
  const clip=playerActor.clips[playerActor.clipName],action=playerActor.action;
  if(clip&&action&&(swing||bowHold||bowRelease>0)&&!dashing){
    action.paused=true;
    if(swing){
      const a=swing.attack,t=swing.time;
      const u=t<a.wind?.53*t/a.wind:t<a.wind+a.active?.53+.22*(t-a.wind)/a.active:
        .75+.25*Math.min(1,(t-a.wind-a.active)/a.recovery);
      action.time=clip.duration*u;
    }else if(bowHold)action.time=clip.duration*Math.max(.01,charge);
    else action.time=clip.duration*(1-bowRelease/.38);
    playerActor.animation.update(0);
  }else if(action)action.paused=false;
  fitSupportHand(playerActor.root,charge);
  weaponVfx.charge(bowHold?playerActor.root.getObjectByName('equipped-kaykit-model'):null,charge);
  bowRelease=Math.max(0,bowRelease-dt);

  dashEffects.update(dt,position,dashX,dashZ,dashing);
  player.visible=!firstPerson;

  if(activeInstance)return;
  const safe=gameSafe(position.x,position.z);
  const atBrackenford=nearFrontierVillage(position.x,position.z);
  if(atBrackenford&&!updatePlayer.atBrackenford)toast('Brackenford');
  updatePlayer.atBrackenford=atBrackenford;
  if(safe!==updatePlayer.lastSafe){
    if(updatePlayer.lastSafe!==undefined) toast(nearFrontierVillage(position.x,position.z)?'Entered Brackenford.':safe?'Entered the Hollowmere ward.':'Left the ward.');
    updatePlayer.lastSafe=safe;
  }
}
function updateCamera(dt) {
  if(paused)return;
  if(!playing) {
    cameraFollow.reset();
    camera.position.set(-15,20,45);
    camera.lookAt(0,4,-14);
    return;
  }
  const visualY=player?player.position.y-position.y:0;
  // Carry the camera with the player before smoothing the orbit itself.
  // World-space damping otherwise changes the follow lag with frame time.
  cameraFollow.update(camera.position,position.x,position.y+visualY,position.z);
  if(firstPerson){
    camera.position.copy(position);camera.position.y+=1.55+visualY;
    dir.set(-Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
    camera.lookAt(tmp.copy(camera.position).add(dir));
  } else {
    target.copy(position);
    target.y+=visualY;
    const locked=mouseLocked || touchControls.aimLocked;
    const orbit=locked?shoulderOffset(zoom,pitch,cameraPull):orbitOffset(zoom,pitch,cameraPull);
    target.x-=Math.sin(yaw)*orbit.ahead;target.z-=Math.cos(yaw)*orbit.ahead;target.y+=locked?1.65:1.7;
    tmp.set(Math.sin(yaw)*orbit.horizontal,orbit.height,Math.cos(yaw)*orbit.horizontal).add(position);
    tmp.y+=visualY;
    if(locked) {
      const shoulder=settings.leftShoulder?-.55:.55;
      const rightX=Math.cos(yaw)*shoulder,rightZ=-Math.sin(yaw)*shoulder;
      tmp.x+=rightX;tmp.z+=rightZ;
      target.x+=rightX;target.z+=rightZ;
    }
    if(activeInstance?.entrance.kind==='dungeon')tmp.y=Math.min(tmp.y,DUNGEON_WALL_HEIGHT-.8);
    if(activeInstance){const end=tmp.clone(),start=position.clone();start.y+=1.6;for(let i=1;i<=20;i++){const v=start.clone().lerp(end,i/20);if(!activeInstance.view.cameraClear(v.x,v.z)){tmp.copy(start).lerp(end,Math.max(0,(i-1)/20));break;}}}
    tmp.y=Math.max(tmp.y,groundY(tmp.x,tmp.z)+.6);
    if(entry || locked || activeInstance)camera.position.copy(tmp);
    else camera.position.lerp(tmp,1-Math.exp(-dt*14));
    camera.position.y=Math.max(camera.position.y,groundY(camera.position.x,camera.position.z)+.45);
    camera.lookAt(target);
  }
  if(player)player.visible=cameraShowsCharacter(camera.position,position,firstPerson);
}
function setZoom(value,fromTouch=false) {
  if(!fromTouch)touchZoomTarget=null;
  zoom=Math.max(0,Math.min(12,value));
  const wasFirstPerson=firstPerson;
  firstPerson=zoom<1.2;
  if(firstPerson && !wasFirstPerson && !touchControls.enabled)requestMouse();
  if(!firstPerson)lastThirdZoom=zoom;
  if(player)player.visible=!firstPerson;
}

const pulses=[];
const blinkDistance=15;
const cooldowns={};
const spellButtons=[...document.querySelectorAll('.abilities [data-spell]')];
let equippedSpells=defaultSpellLoadout();
function renderSpellLoadout(){
  for(const [i,button] of spellButtons.entries()){
    const id=equippedSpells[i],label=spells.find(s=>s[0]===id)[1],key=spellSlotKeys[i];
    button.dataset.spell=id;
    button.querySelector('use').setAttribute('href','#icon-'+id);
    button.querySelector('b').textContent=key;
    const caption=button.querySelector('[data-i18n]');
    caption.dataset.i18n=label;caption.textContent=t(label);
    button.title=t(label)+' ('+key+')';button.setAttribute('aria-label',button.title);
    button.classList.remove('selected-spell','on-cooldown','active');
    button.setAttribute('aria-pressed','false');button.disabled=false;
  }
}
function equipFromGrimoire(id,slot){
  equippedSpells=equipSpell(equippedSpells,id,slot);
  selectedSpell=null;renderSpellLoadout();selectSpell(id);
  grimoire.close();save(true);
}
const grimoire=createGrimoire(spellCosts,()=>equippedSpells,equipFromGrimoire,()=>{keys.clear();releaseMouse();});
const spellEffects=createSpellEffects(scene,{groundY,canMove,getHostiles:()=>hostiles,
  onWeaponImpact(p,kind){weaponVfx.impact(p,kind);},
  hit(h,damage){
    const i=hostiles.indexOf(h);if(i<0)return;
    hitHostile(h,damage);
  },
  heal(amount){health=Math.min(maxPlayerHealth(),health+amount*(activeInstance?.layout&&inCombat()?.5:1));}
});
spellEffects.setPlayerGetter(()=>position);
const hostileShots=createHostileShots(scene,{canMove,groundY,getPlayer:()=>position,onHit(damage,point){
 if(gameSafe(position.x,position.z)||damageCooldown>0)return;
 if(barrierTime>0){barrierTime=0;spellBurst(point,0x93d9ff);}
 else{health=Math.max(0,health-Math.max(1,(damage-inventory.stats().armor)*(spellEffects.inside('ward',position)?.5:1)));spellBurst(point,0xffa050);}
 damageCooldown=.85;lastCombat=performance.now();
}});
const barrierMesh=new THREE.Mesh(
  new THREE.SphereGeometry(1.05,20,14),
  new THREE.MeshBasicMaterial({color:0x83ceff,wireframe:true,transparent:true,opacity:.27,depthWrite:false})
);
const lanternLight=new THREE.PointLight(0xffdf8d,0,24,2);
const lanternOrb=new THREE.Mesh(new THREE.OctahedronGeometry(.18),
  new THREE.MeshBasicMaterial({color:0xffe6a3}));
barrierMesh.visible=lanternOrb.visible=false;
scene.add(barrierMesh,lanternLight,lanternOrb);
function summoningCircle(x,z){
 const point=new THREE.Vector3(x,groundY(x,z)+.04,z);
 spellBurst(point,0x89dcff);
 const circle=makeSummoningCircle();circle.position.copy(point);scene.add(circle);
 const start=performance.now();
 function animateSummon(){
  const t=Math.min(1,(performance.now()-start)/1400);
  circle.position.y=point.y+t*2.6;
  circle.scale.setScalar(1+t*.35);
  circle.children[0].material.opacity=.8*(1-t);
  if(t<1)requestAnimationFrame(animateSummon);
  else{scene.remove(circle);circle.traverse(o=>{if(o.isMesh)o.geometry.dispose();});circle.children[0].material.dispose();}
 }
 requestAnimationFrame(animateSummon);
}
function spellBurst(at,color) {
  const particles=new THREE.Group(), material=new THREE.MeshBasicMaterial({color,transparent:true});
  const geo=new THREE.OctahedronGeometry(.065), pieces=[];
  particles.position.copy(at);scene.add(particles);
  for(let i=0;i<18;i++) {
    const m=new THREE.Mesh(geo,material);
    m.position.set((rand()-.5)*.8,rand()*1.5,(rand()-.5)*.8);
    particles.add(m);pieces.push({m,v:new THREE.Vector3((rand()-.5)*1.5,1+rand()*2,(rand()-.5)*1.5)});
  }
  effects.push({particles,pieces,material,geo,life:1});
}
function pulse() {
  for(let i=hostiles.length-1;i>=0;i--) {
    const h=hostiles[i];
    const dx=h.root.position.x-position.x,dz=h.root.position.z-position.z,d=Math.hypot(dx,dz);
    if(d<9) {
      if(!hitHostile(h,25))continue;
      if(h.instanceEnemy==='guardian'||h.instanceBoss)continue;
      h.stun=.38;h.alert=0;
      const ux=d>.01?dx/d:-Math.sin(yaw),uz=d>.01?dz/d:-Math.cos(yaw);
      const p=h.root.position;
      for(let step=0;step<4;step++) {
        const x=p.x+ux*.23,z=p.z+uz*.23;
        if(!canMove(x,z))break;
        p.x=x;p.z=z;
      }
    }
  }
  const ring=new THREE.Mesh(new THREE.TorusGeometry(1,.035,6,64),
    new THREE.MeshBasicMaterial({color:0x9fffe8,transparent:true,opacity:.85,depthWrite:false}));
  ring.rotation.x=Math.PI/2;ring.position.copy(position);ring.position.y+=.8;
  scene.add(ring);pulses.push({ring,life:.65});
}
const aimRay=new THREE.Raycaster(),cursorAim=new THREE.Vector2();
const aimDirection=new THREE.Vector3();
function getBlinkAim() {
  if(firstPerson) {
    return {
      direction:aimDirection.set(-Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)),
      distance:blinkDistance
    };
  }
  camera.updateMatrixWorld();
  aimRay.setFromCamera(mouseLocked || touchControls.aimLocked ? new THREE.Vector2(0,0) : cursorAim,camera);
  const floor=activeInstance?.view.floor||world.floor;floor.updateWorldMatrix(true,true);
  const hit=aimRay.intersectObject(floor,true)[0];
  if(hit) {
    // Aim at the point under the cursor, measured from the player's feet.
    aimDirection.copy(hit.point).sub(position);
    const distance=aimDirection.length();
    if(distance<.3)return null;
    return {direction:aimDirection.multiplyScalar(1/distance),distance};
  }
  return {direction:aimDirection.copy(aimRay.ray.direction),distance:blinkDistance};
}
// Use the camera ray directly so aiming at the sky can move Blink upward.
function getBlinkTravelDirection(){
  if(firstPerson)return aimDirection.set(-Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
  camera.updateMatrixWorld();
  aimRay.setFromCamera(mouseLocked || touchControls.aimLocked ? new THREE.Vector2(0,0) : cursorAim,camera);
  return aimDirection.copy(aimRay.ray.direction);
}
function castSpell(name) {
  if(!playing || paused || deathTime!==null || castTime>0 || cooldowns[name]>0 || !Object.hasOwn(spellCosts,name))return;
  if(name==='heal' && health>=maxPlayerHealth()){toast('Health is already full.');return;}
  if(mana<spellCosts[name]){toast('Not enough mana.');return;}
  mana-=spellCosts[name];castTime=name==='blink' ? .3 : .65;
  cooldowns[name]=spellCooldowns[name];
  spellEffects.castVisual(name,position);
  if(['fireball','frost','wind'].includes(name)){
    const aim=getBlinkAim();
    if(aim){
      if(name==='wind')spellEffects.wind(position,aim.direction);
      else spellEffects.projectile(name,position,aim.direction);
    }
  }
  if(name==='grove'||name==='ward')spellEffects.zone(name,position);
  if(name==='pulse')pulse();
  if(name==='heal') {
    health=Math.min(maxPlayerHealth(),health+(activeInstance?.layout&&inCombat()?15:30));spellBurst(position,0x8fffa8);
  }
  if(name==='blink') {
    spellBurst(position,0xa9a5ff);
    const direction=getBlinkTravelDirection();
    {
      const landing=findBlinkLanding(position,direction,blinkDistance,{
        groundAt:(x,z)=>inWorld(x,z)||activeInstance?groundY(x,z):NaN,
        surfaceAt:(x,z,ceiling)=>activeInstance?-Infinity:world.objectSurfaceAt(x,z,ceiling),
        clearAt:(x,z,y)=>activeInstance?y>=0&&y+1.8<=(activeInstance.entrance.kind==='dungeon'?DUNGEON_WALL_HEIGHT:3.15)&&activeInstance.view.walkable(x,z):world.isClearAtHeight(x,z,y)
      });
      if(landing){
        position.set(landing.x,landing.y,landing.z);
        const floor=Math.max(groundY(position.x,position.z),activeInstance?-Infinity:
          world.objectSurfaceAt(position.x,position.z,position.y+.025));
        jumpY=Math.max(0,position.y-groundY(position.x,position.z));
        grounded=position.y<=floor+.025;vertical=0;
        player.position.copy(position);spellBurst(position,0xa9a5ff);
      }
    }
  }
  if(name==='barrier') {barrierTime=8;spellBurst(position,0x83ceff);}
  if(name==='lantern') {lanternTime=25;spellBurst(position,0xffdf8d);}
  return true;
}
function updatePulse(dt) {
  for(const name of Object.keys(cooldowns))cooldowns[name]=Math.max(0,cooldowns[name]-dt);
  spellEffects.update(dt);hostileShots.update(dt);
  attackCooldown=Math.max(0,attackCooldown-dt);
  weaponAction.update(dt,performance.now()/1000,resolveWeaponImpact);
  weaponVfx.update(dt,weaponAction.current,position);
  if(bowHold&&!canWorldAction())bowHold=null;
  updateBowHud();
  castTime=Math.max(0,castTime-dt);
  barrierTime=Math.max(0,barrierTime-dt);
  lanternTime=Math.max(0,lanternTime-dt);
  barrierMesh.visible=barrierTime>0 && !firstPerson;
  barrierMesh.position.copy(position);barrierMesh.position.y+=.9;
  barrierMesh.rotation.y+=dt*.5;
  lanternOrb.visible=lanternTime>0 && !firstPerson;
  lanternLight.intensity=lanternTime>0?32:0;
  lanternOrb.position.copy(position).add(new THREE.Vector3(Math.cos(yaw)*.65,1.65,-Math.sin(yaw)*.65));
  lanternOrb.position.y+=Math.sin(performance.now()*.003)*.08;
  lanternLight.position.copy(lanternOrb.position);
  for(let i=pulses.length-1;i>=0;i--){
    const p=pulses[i];p.life-=dt;
    const t=1-Math.max(0,p.life)/.65;
    const r=p.ring; const scale=.3+t*9;
    r.scale.set(scale,scale,1);r.material.opacity=.85*(1-t);
    if(p.life<=0){scene.remove(r);r.geometry.dispose();r.material.dispose();pulses.splice(i,1);}
  }
}
const worldMap=createWorldMap();
function drawMap(){if(activeInstance){worldMap.invalidate();const ctx=$('map').getContext('2d'),n=180,scale=5;ctx.fillStyle='#192d26';ctx.fillRect(0,0,n,n);ctx.save();ctx.translate(n/2,n/2);ctx.rotate(-yaw);ctx.translate(-position.x*scale,-position.z*scale);ctx.fillStyle='#bba982';if(activeInstance.view.mapFloors){for(const f of activeInstance.view.mapFloors)ctx.fillRect((f.x-f.w/2)*scale,(f.z-f.d/2)*scale,f.w*scale+.1,f.d*scale+.1);}else for(const tile of activeInstance.view.tiles||[]){const [x,z]=tile.split(',').map(Number);ctx.fillRect((x*2.6-1.3)*scale,(z*2.6-1.3)*scale,2.6*scale+.1,2.6*scale+.1);}ctx.fillStyle='#dd827b';for(const h of hostiles){ctx.beginPath();ctx.arc(h.root.position.x*scale,h.root.position.z*scale,2.5,0,Math.PI*2);ctx.fill();}ctx.restore();ctx.fillStyle='#f5e1a8';ctx.beginPath();ctx.moveTo(n/2,n/2-7);ctx.lineTo(n/2-5,n/2+5);ctx.lineTo(n/2+5,n/2+5);ctx.closePath();ctx.fill();return;}worldMap.draw({x:position.x,z:position.z,yaw},hostiles);}
function drawMapBase(){drawMap();}
let mapWasLocked=false;
function openWorldMap(){
  if(activeInstance||!playing || paused || inventory.open || grimoire.open || admin.open || talkingNpc)return;
  mapWasLocked=mouseLocked || lockPending;
  keys.clear();touchControls.reset();releaseMouse();drawMap();worldMap.show();
}
$('open-world-map').addEventListener('click',openWorldMap);
worldMap.dialog.addEventListener('close',()=>{keys.clear();if(firstPerson || mapWasLocked)requestMouse();mapWasLocked=false;});
const slots=readSlots(localStorage,customizer.appearance);
let activeSlot=null,switchingSave=false;
function save(force=false) {
  if(!ready || switchingSave || !activeSlot || (!playing && !force))return;
  const slot=slots.find(s=>s.id===activeSlot);if(!slot)return;
  slot.appearance=customizer.appearance;
  checkpoint={x:position.x,z:position.z,y:grounded&&!admin.flight?position.y:undefined,lastSafe:positionRecovery.snapshot(),yaw,facing:player?.rotation.y,facingTarget,dayPhase,lootedCaches:[...lootedCaches],instance:activeInstance?{entranceId:activeInstance.entrance.id,floor:activeInstance.floor,generation:activeInstance.generation}:null};stashCellDrops();persistWorld();
  slot.journey={health,mana,equippedSpells:[...equippedSpells],inventory:inventory.state,harvested:[...harvested]};
  slot.updatedAt=Date.now();
  if(!writeSlots(localStorage,slots))toast('Could not save your journey.');
}
function restore(s) {
  try {
    if(!s || !Number.isFinite(s.x) || !Number.isFinite(s.z) || !inWorld(s.x,s.z))return false;
    groundSmoother.reset();
    position.set(s.x,groundY(s.x,s.z),s.z);
    positionRecovery.reset(s.lastSafe);
    if(Number.isFinite(s.y)&&isSupportedPosition(s.x,s.z,s.y))position.y=s.y;
    else {
      const recovered=positionRecovery.recover(position);
      if(recovered)position.set(recovered.x,recovered.y,recovered.z);
    }
    yaw=Number.isFinite(s.yaw)?s.yaw:yaw;
    facingTarget=Number.isFinite(s.facingTarget)?s.facingTarget:
      Number.isFinite(s.facing)?s.facing:yaw+Math.PI;
    player.rotation.y=Number.isFinite(s.facing)?s.facing:facingTarget;
    if(Number.isFinite(s.dayPhase) && s.dayPhase>=0 && s.dayPhase<1)dayPhase=s.dayPhase;
    health=Number.isFinite(s.health)?Math.max(1,Math.min(100,s.health)):100;
    mana=Number.isFinite(s.mana)?Math.max(0,Math.min(100,s.mana)):100;
    equippedSpells=normalizeSpellLoadout(s.equippedSpells);renderSpellLoadout();
    inventory.restore(s.inventory);
    health=Number.isFinite(s.health)?Math.max(1,Math.min(maxPlayerHealth(),s.health)):100;
    if(Array.isArray(s.lootedCaches))for(const id of s.lootedCaches)
      if(campCaches.some(c=>c.id===id))lootedCaches.add(id);
    if(Array.isArray(s.drops))for(const d of s.drops) {
      if(d?.stack && itemInfo(d.stack.id) && Number.isInteger(d.stack.count) && d.stack.count>0 &&
        d.stack.count<=(itemInfo(d.stack.id).stack||1) && Number.isFinite(d.x) && Number.isFinite(d.z) && inWorld(d.x,d.z))
        dropItem(d.stack,d.x,d.z,true);
    }
    return true;
  } catch {return false;}
}
function resetJourney() {
  groundSmoother.reset();
  lootedCaches.clear();
  position.set(-1,groundY(-1,23),23);positionRecovery.reset(position);yaw=-.22;facingTarget=yaw+Math.PI;player.rotation.y=facingTarget;pitch=.1;health=mana=100;
  dayPhase=.25;wasNight=false;respawnTimer=0;lastRegion=null;eliteTimer=2;
  selectedSpell=null;attackCooldown=0;attackTime=0;
  spellEffects.clear();for(const name of Object.keys(cooldowns))delete cooldowns[name];
  for(const button of spellButtons){button.classList.remove('selected-spell');button.setAttribute('aria-pressed','false');}
  barrierTime=lanternTime=castTime=0;deathTime=null;castHeldKey=null;
  jumpY=vertical=0;grounded=true;dashTime=0;dashEffects.clear();player.position.copy(position);save();
}
let pauseCharacterRevision=0,pauseCharacterBusy=false;
function refreshPauseCharacter(){
  const slot=slots.find(s=>s.id===activeSlot),revision=++pauseCharacterRevision;
  $('pause-character-name').textContent=slot?.name||'';
  $('pause-character-class').textContent=slot?.appearance.classId||'';
  const img=$('pause-character-image');img.hidden=true;
  const disabled=pauseCharacterBusy||switchLocked()||slots.length<2;
  $('pause-character-prev').disabled=disabled;$('pause-character-next').disabled=disabled;
  if(slot)customizer.thumbnail(slot.appearance).then(url=>{
    if(revision===pauseCharacterRevision&&url){img.src=url;img.hidden=false;}
  }).catch(()=>{});
}
async function browsePauseCharacter(delta){
  if(pauseCharacterBusy||switchLocked()||slots.length<2)return;
  const next=adjacentSlot(slots,activeSlot,delta);
  pauseCharacterBusy=true;refreshPauseCharacter();
  $('pause-character-status').textContent='Loading…';
  try{await activateSlot(next.id,{stayPaused:true});$('pause-character-status').textContent='';}
  catch(error){$('pause-character-status').textContent=error.message;}
  finally{pauseCharacterBusy=false;refreshPauseCharacter();}
}
$('pause-character-prev').onclick=()=>browsePauseCharacter(-1);
$('pause-character-next').onclick=()=>browsePauseCharacter(1);
function showPauseMain() {
  $('pause-main').hidden=false;$('settings-panel').hidden=true;$('pause-character').hidden=false;refreshPauseCharacter();
  $('pause-screen').setAttribute('aria-labelledby','pause-title');$('pause-screen').focus();
}
function pause() {
  if(!playing || paused || entry?.kind==='cell')return;
  touchControls.reset();cancelWeaponAction();
  if(admin.open){admin.open=false;adminDialog.hidden=true;$('admin-command-form').hidden=true;keys.clear();}
  if(entry)finishEntry(false);
  if(inventory.open)inventory.hide();
  grimoire.close();
  releaseMouse();
  paused=true;keys.clear();dashTime=shiftTime=dashCooldown=0;dashEffects.clear();save();$('hud').hidden=true;
  $('pause-screen').hidden=false;showPauseMain();
}
function resume() {
  if(!paused||pauseCharacterBusy)return;
  paused=false;$('pause-screen').hidden=true;$('hud').hidden=false;
  if(firstPerson)requestMouse();
}
function isSupportedPosition(x,z,y) {
  if(activeInstance)return canMove(x,z)&&Math.abs(y-groundY(x,z))<.04;
  const support=Math.max(groundY(x,z),world.objectSurfaceAt(x,z,y+.025));
  return Math.abs(y-support)<.04&&world.isClearAtHeight(x,z,y);
}
function quitToMenu() {
  if(pauseCharacterBusy)return;
  if(!canMove(position.x,position.z)&&!isSupportedPosition(position.x,position.z,position.y))recoverStuckPosition(false);
  save();paused=false;playing=false;keys.clear();admin.flight=false;admin.frozen=false;admin.fog=true;
  jumpY=vertical=0;grounded=true;position.y=groundY(position.x,position.z);
  $('pause-screen').hidden=true;$('hud').hidden=true;$('menu').hidden=false;
  setLabel($('play'),'Play');player.visible=false;
}
function start() {
  if(!ready)return;
  playing=true;paused=false;$('pause-screen').hidden=true;$('menu').hidden=true;$('hud').hidden=true;
  const orbit=orbitOffset(zoom,pitch,cameraPull);
  camera.position.copy(position).add(new THREE.Vector3(Math.sin(yaw)*orbit.horizontal,orbit.height,Math.cos(yaw)*orbit.horizontal));
  player.visible=!firstPerson;
}
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
function beginEntry() {
  if(!ready || entry || playing)return;
  preparePlayerPose();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  entry={start:performance.now(),cover:reduced ? .18 : .95,reveal:reduced ? .18 : 1.35,switched:false,reduced};
  clearTimeout(hudEntranceTimer);$('hud').classList.remove('hud-enter');
  $('menu').classList.add('leaving');$('transition-fog').hidden=false;
  $('transition-fog').style.opacity=0;
}
function finishEntry(animate=true) {
  entry=null;cameraPull=1;camera.fov=settings.fov;camera.updateProjectionMatrix();
  $('transition-fog').hidden=true;$('transition-fog').style.opacity=0;
  $('menu').classList.remove('leaving');$('menu').style.removeProperty('--title-opacity');
  $('menu').style.removeProperty('--menu-fog');
  $('hud').hidden=false;
  if(animate) {
    $('hud').classList.add('hud-enter');
    clearTimeout(hudEntranceTimer);
    hudEntranceTimer=setTimeout(()=>$('hud').classList.remove('hud-enter'),1000);
  }
}
function updateEntry(now) {
  if(!entry)return;
  if(entry.kind==='cell'){const e=entry,p=(now-e.start)/1000/e.cover;if(p<1){$('transition-fog').style.opacity=ease(p);return;}if(!e.loading){e.loading=true;$('transition-fog').style.opacity=1;Promise.resolve().then(e.task).catch(err=>toast(err.message)).finally(()=>{e.revealStart=performance.now();});}if(e.revealStart!==null){const r=(now-e.revealStart)/1000/e.reveal;$('transition-fog').style.opacity=1-ease(r);if(r>=1){finishEntry(false);if(firstPerson)requestMouse();}}return;}
  const elapsed=(now-entry.start)/1000;
  if(elapsed<entry.cover) {
    const p=ease(elapsed/entry.cover);
    $('transition-fog').style.opacity=p;
    $('menu').style.setProperty('--menu-fog',1-p);
    $('menu').style.setProperty('--title-opacity',1-ease((p-.2)/.8));
    return;
  }
  if(!entry.switched) {
    entry.switched=true;cameraPull=entry.reduced?1:1.55;
    start();
  }
  const p=Math.min(1,(elapsed-entry.cover)/entry.reveal);
  $('transition-fog').style.opacity=1-ease(p/.75);
  cameraPull=1+(entry.reduced?0:.55)*(1-ease(p));
  camera.fov=settings.fov+(cameraPull-1)*25;camera.updateProjectionMatrix();
  if(p>=1)finishEntry();
}
$('resume').addEventListener('click',resume);
$('quit-menu').addEventListener('click',quitToMenu);
document.querySelectorAll('[data-rod-space-quit]').forEach(control=>{
  control.addEventListener('click',()=>{
    if(playing)save(true);
    releaseMouse();
    if(control.tagName!=='A')location.assign(new URL('../index.html',location.href));
  });
});
let titleSettingsOpen=false;
function openSettings(fromTitle=false) {
  titleSettingsOpen=fromTitle;
  if(fromTitle)$('menu').inert=true;
  $('pause-main').hidden=true;$('settings-panel').hidden=false;$('pause-character').hidden=true;
  $('pause-screen').hidden=false;
  $('pause-screen').setAttribute('aria-labelledby','settings-title');
  showSettingsPage();
}
function closeSettings() {
  if(settingsBack())return;
  if(titleSettingsOpen) {
    titleSettingsOpen=false;
    $('menu').inert=false;
    $('pause-screen').hidden=true;
    $('menu-settings').focus();
  } else showPauseMain();
}
$('open-settings').addEventListener('click',()=>openSettings());
$('menu-settings').addEventListener('click',()=>openSettings(true));
$('settings-back').addEventListener('click',closeSettings);
let shadowsEnabled=renderer.shadowMap.enabled;
bindSettings(()=>{
  gameMusic.setVolume(settings.music/100);
  renderer.toneMappingExposure=brightnessExposure(settings.brightness);
  camera.fov=settings.fov;camera.updateProjectionMatrix();
  renderer.shadowMap.enabled=settings.shadows;
  if(settings.shadows)renderer.shadowMap.needsUpdate=true;
  if(shadowsEnabled!==settings.shadows) {
    shadowsEnabled=settings.shadows;
    scene.traverse(o=>{if(o.material)for(const m of (Array.isArray(o.material)?o.material:[o.material]))m.needsUpdate=true;});
  }
  inventory.render();
  for(const button of spellButtons) {
    const label=t(button.querySelector('[data-i18n]').dataset.i18n);
    button.title=label+' ('+button.querySelector('b').textContent+')';
    button.setAttribute('aria-label',button.title);
  }
});
function openInventory() {
  if(!playing || paused || inventory.open || !playerActor)return;
  touchControls.reset();
  keys.clear();releaseMouse();$('hud').hidden=true;inventory.show(mobileDevice?null:playerActor);
  if(mobileDevice) {
    customizer.thumbnail(customizer.appearance).then(url=>{
      if(!url||!inventory.open)return;
      const img=document.createElement('img');img.className='mobile-inventory-portrait';
      img.alt='Character';img.src=url;$('skin-preview').replaceChildren(img);
    }).catch(error=>console.warn('Character portrait unavailable',error));
  }
  applyEquipment(inventory.preview?.model);
}
function closeInventory() {
  if(!inventory.open)return;
  if(mobileDevice)$('skin-preview').replaceChildren();
  inventory.hide();keys.clear();
  if(playing && !paused)$('hud').hidden=false;
  if(firstPerson)requestMouse();
}
async function activateSlot(id,{stayPaused=false}={}) {
  const slot=slots.find(s=>s.id===id);if(!slot)throw Error('Save not found');
  const switching=!!activeSlot||playing;await ensureCharacterSkin(playerAssets,slot.appearance);
  if(switchLocked())throw Error('Cannot switch characters while in combat with another player.');
  if(switching)save(true);switchingSave=true;
  try {
    activeSlot=id;const personal=slot.journey||{};
    if(!switching){
      const initial=checkpoint||personal;
      resetJourney();
      if(Number.isFinite(initial.x)&&Number.isFinite(initial.z)){
        restore({...initial,inventory:null});if(initial.instance){const e=entranceById(initial.instance.entranceId),d=localWorld.dungeons[e?.id];if(e&&(e.kind==='house'||d&&!d.clearedAt&&d.generation===initial.instance.generation)){await loadCell(e,initial.instance.floor,initial);}else if(e){position.set(e.exit.x,groundY(e.exit.x,e.exit.z),e.exit.z);}}
      }
      if(checkpoint&&!activeInstance)swapDrops();else if(initial.drops&&!activeInstance)stashCellDrops();
    }
    harvested=new Set(Array.isArray(personal.harvested)?personal.harvested.filter(id=>typeof id==='string'):[]);showResources();resourceHold=null;
    health=Number.isFinite(personal.health)?Math.max(1,personal.health):100;mana=Number.isFinite(personal.mana)?Math.max(0,personal.mana):100;
    equippedSpells=normalizeSpellLoadout(personal.equippedSpells);renderSpellLoadout();inventory.reset();if(personal.inventory)inventory.restore(personal.inventory);
    health=Math.min(maxPlayerHealth(),health);
    updateMemorial(slot.appearance);
    try{localStorage.setItem('vaelwyn-memorial-appearance',JSON.stringify(slot.appearance));}catch{}
    customizer.setAppearance(slot.appearance);player.remove(playerActor.root);playerActor=makePlayerActor(slot.appearance);player.add(playerActor.root);applyEquipment(playerActor.root);preparePlayerPose();inventory.replacePreview(playerActor);player.position.copy(position);
  } finally {switchingSave=false;}
  save(true);if(stayPaused)return;if(playing)resume();else beginEntry();
}
function editSlot(id) {
  if(switchLocked()){toast('Cannot switch characters during combat.');return;}
  const slot=slots.find(s=>s.id===id);if(!slot)return;
  customizer.openFor(slot.appearance,{
    name:slot.name,
    onApply(appearance,name) {
      slot.name=name;slot.appearance=appearance;slot.updatedAt=Date.now();
      if(!writeSlots(localStorage,slots))toast('Could not save your journey.');
      saveSelector.show();
    },
    onCancel(){saveSelector.show();}
  });
}
const saveSelector=createSaveSelector({
  getSlots:()=>slots,thumbnail:appearance=>customizer.thumbnail(appearance),
  onPlay:activateSlot,
  onNew(name) {
    if(switchLocked()){toast('Cannot switch characters during combat.');return;}
    customizer.openFor(defaultAppearance(),{
      onApply(appearance) {
        const id=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
        slots.push(makeSlot(name,appearance,id));
        if(!writeSlots(localStorage,slots))toast('Could not save your journey.');
        saveSelector.show();
      },
      onCancel(){saveSelector.show();}
    });
  },
  onEdit:editSlot,
  onDelete(id) {
    const index=slots.findIndex(s=>s.id===id);
    if(index>=0){slots.splice(index,1);if(activeSlot===id)activeSlot=null;writeSlots(localStorage,slots);}
  }
});
$('play').addEventListener('click',()=>saveSelector.show());

$('shard-menu').addEventListener('click',()=>$('shard-dialog').showModal());
$('shard-close').addEventListener('click',()=>$('shard-dialog').close());
for(const [id,fn] of [['shard-create',()=>setShard(true)],['shard-join',()=>setShard(false)],['shard-leave',leaveShard]])$(id).addEventListener('click',async()=>{const buttons=$('shard-dialog').querySelectorAll('button');buttons.forEach(b=>b.disabled=true);try{await fn();}catch(e){$('shard-info').textContent=e.message;}finally{buttons.forEach(b=>b.disabled=false);}});
function selectSpell(name) {
  selectedSpell=selectedSpell===name?null:name;
  for(const button of spellButtons) {
    const selected=button.dataset.spell===selectedSpell;
    button.classList.toggle('selected-spell',selected);
    button.setAttribute('aria-pressed',String(selected));
  }
}
spellButtons.forEach(button=>{
  button.setAttribute('aria-pressed','false');
  bindTouchPress(button,()=>selectSpell(button.dataset.spell));
});
$('close-inventory').addEventListener('click',closeInventory);
function nearbyCampCache() {
  if(activeInstance||!world)return null;
  camera.updateMatrixWorld();
  aimRay.setFromCamera(mouseLocked||touchControls.aimLocked?new THREE.Vector2(0,0):cursorAim,camera);
  return targetedCampCache(campCaches,lootedCaches,position,aimRay.ray,groundY);
}
function searchCampCache() {
  const cache=nearbyCampCache();
  if(!cache)return false;
  const stack=cache.loot;
  if(inventory.canAdd(stack)&&inventory.add({...stack})) {
    lootedCaches.add(cache.id);
    toast('Found '+itemInfo(stack.id).name+(stack.count>1?' ×'+stack.count:'')+'.');
    save();
  } else toast('Inventory full.');
  return true;
}
const adminDialog=$('admin-panel');
const adminInput=$('admin-command'),adminForm=$('admin-command-form');
const adminCommands=['fly','unstuck','speed','time','freeze','fog','spawn','clear','heal'];
for(const name of adminCommands){
  const button=document.createElement('button');button.type='button';button.textContent='/'+name;button.dataset.command=name;
  button.onclick=()=>{
    const hour=(dayPhase*24+6)%24;
    const value=name==='speed'?admin.speed:name==='time'?Math.round(hour*10)/10:null;
    adminInput.value='/'+name+(value!==null?' '+value:name==='spawn'?' ':'');
    adminInput.focus();adminInput.setSelectionRange(adminInput.value.length,adminInput.value.length);
  };
  $('admin-list').append(button);
}
function refreshAdmin(){
  for(const [name,active] of Object.entries({fly:admin.flight,freeze:admin.frozen,fog:admin.fog}))
    $('admin-list').querySelector('[data-command="'+name+'"]').setAttribute('aria-pressed',String(active));
}
function toggleAdmin() {
  if(admin.open) {
    admin.open=false;adminDialog.hidden=true;adminForm.hidden=true;keys.clear();syncMouseMode();
    if(firstPerson)requestMouse();
  } else if(playing && !paused && !entry && !inventory.open && !grimoire.open) {
    admin.open=true;keys.clear();releaseMouse();syncMouseMode();
    refreshAdmin();adminDialog.hidden=false;adminForm.hidden=false;adminInput.value='/';
    adminInput.focus({preventScroll:true});adminInput.setSelectionRange(1,1);
  }
}
function recoverStuckPosition(flight=admin.flight) {
  if(!flight&&isSupportedPosition(position.x,position.z,position.y))return false;
  const recovered=positionRecovery.recover(position,flight);
  if(!recovered)return false;
  position.set(recovered.x,recovered.y,recovered.z);
  player.position.copy(position);
  vertical=0;jumpY=Math.max(0,position.y-groundY(position.x,position.z));grounded=!flight;
  dashTime=shiftTime=0;dashEffects.clear();keys.clear();touchControls.reset();
  return true;
}
function runAdmin(command) {
  try {
    const c=parseAdminCommand(command);
    if(c.name==='fly') {
      admin.flight=!admin.flight;
      if(!admin.flight){
        const supported=isSupportedPosition(position.x,position.z,position.y);
        const recovered=recoverStuckPosition(false);
        vertical=0;grounded=true;if(!supported)position.y=groundY(position.x,position.z);
        jumpY=Math.max(0,position.y-groundY(position.x,position.z));player.position.copy(position);
        positionRecovery.remember(position);
        if(recovered){$('admin-status').textContent='Returned to last safe position.';refreshAdmin();save();return true;}
      } else {positionRecovery.remember(position);vertical=0;grounded=false;dashTime=shiftTime=0;dashEffects.clear();}
    } else if(c.name==='unstuck') {
      const recovered=recoverStuckPosition();
      $('admin-status').textContent=recovered?'Returned to last safe position.':canMove(position.x,position.z)?'Already in a clear position.':'No safe position found.';
      refreshAdmin();if(recovered)save();return true;
    } else if(c.name==='speed')admin.speed=c.value;
    else if(c.name==='time')dayPhase=((c.value-6)/24%1+1)%1;
    else if(c.name==='freeze')admin.frozen=!admin.frozen;
    else if(c.name==='fog')admin.fog=!admin.fog;
    else if(c.name==='heal'){health=100;mana=100;deathTime=null;}
    else if(c.name==='clear') {
      for(let i=hostiles.length-1;i>=0;i--)if(hostiles[i].adminSpawn) {
        const h=hostiles[i];scene.remove(h.root,h.bar);h.actor.animation.stopAllAction();hostiles.splice(i,1);
      }
    } else if(c.name==='spawn') {
      if(hostiles.filter(h=>h.adminSpawn).length+c.count>64)throw new Error('Maximum 64 admin entities.');
      const eliteEntry=Object.entries(regions).flatMap(([region,data])=>data.elites.map(elite=>({region,elite})))
        .find(({elite})=>elite.id===c.entity);
      const elite=eliteEntry?.elite;
      const stats=elite||null;
      let count=0;
      for(let i=0;i<100 && count<c.count;i++) {
        const angle=i*2.39996-yaw,dist=4+Math.sqrt(i)*1.2;
        const x=position.x+Math.sin(angle)*dist,z=position.z-Math.cos(angle)*dist;
        if(inWorld(x,z) && spawnHostile(x,z,elite?.model||c.entity,stats,eliteEntry?.region||regionAt(x,z)||'goblins',true))count++;
      }
      $('admin-status').textContent='Spawned '+count+' '+c.entity+'.';refreshAdmin();return true;
    }
    $('admin-status').textContent='Done · '+c.name;refreshAdmin();return true;
  } catch(error){$('admin-status').textContent=error.message;return false;}
}
$('admin-hud').onclick=toggleAdmin;
$('admin-pause').onclick=()=>{
  if(!paused)return;
  paused=false;$('pause-screen').hidden=true;$('hud').hidden=false;
  toggleAdmin();
};
$('admin-close').onclick=toggleAdmin;
adminInput.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.isComposing){e.preventDefault();adminForm.requestSubmit();}
});
adminForm.onsubmit=e=>{
  e.preventDefault();
  if(runAdmin(adminInput.value)){toggleAdmin();return;}
  toast($('admin-status').textContent);adminInput.focus();
};
const dragHandle=$('admin-drag');
let adminDrag=null;
function clampAdminPanel(left,top){
  const rect=adminDialog.getBoundingClientRect();
  adminDialog.style.left=Math.max(0,Math.min(innerWidth-rect.width,left))+'px';
  adminDialog.style.top=Math.max(0,Math.min(innerHeight-rect.height,top))+'px';
  adminDialog.style.right='auto';
}
dragHandle.addEventListener('pointerdown',e=>{
  if(e.target.closest('button')||e.button!==0)return;
  const r=adminDialog.getBoundingClientRect();
  adminDrag={id:e.pointerId,x:e.clientX-r.left,y:e.clientY-r.top};
  dragHandle.setPointerCapture(e.pointerId);e.preventDefault();
});
dragHandle.addEventListener('pointermove',e=>{
  if(adminDrag?.id===e.pointerId)clampAdminPanel(e.clientX-adminDrag.x,e.clientY-adminDrag.y);
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])
  dragHandle.addEventListener(event,()=>{adminDrag=null;});
window.addEventListener('resize',()=>{
  if(!admin.open||!adminDialog.style.left)return;
  const r=adminDialog.getBoundingClientRect();clampAdminPanel(r.left,r.top);
});
document.addEventListener('keydown',e=>{
  if(saveSelector.open)return;
  if(titleSettingsOpen) {
    if(e.code==='Escape' && !e.repeat){e.preventDefault();closeSettings();}
    return;
  }
  if(isAdminShortcut(e) && playing && !entry && !paused && !inventory.open && !grimoire.open) {
    if(admin.open && e.target===$('admin-command'))return;
    e.preventDefault();if(!e.repeat)toggleAdmin();return;
  }
  if(worldMap.open){
    if(['KeyM','Escape'].includes(e.code)){e.preventDefault();if(!e.repeat)worldMap.close();}return;
  }
  if(admin.open){if(e.code==='Escape'&&!e.repeat){e.preventDefault();toggleAdmin();}return;}
  if(talkingNpc)return;
  if(!playing || entry)return;
  if((e.code==='ControlLeft' || e.code==='ControlRight') && !paused && !inventory.open) {
    if(nativeMouse)return; // macOS handles modifier changes in the host.
    if(!canToggleMouseLock(firstPerson))return;
    if(!e.repeat) {
      if(mouseLocked || lockPending)releaseMouse();else requestMouse();
    }
    return;
  }
  if(e.ctrlKey || e.metaKey || e.altKey)return;
  if(paused) {
    if(e.code==='Escape' && !e.repeat) {
      e.preventDefault();
      if(!$('settings-panel').hidden)closeSettings();else resume();
    }
    return;
  }
  if(grimoire.open) {
    if(['KeyG','Escape'].includes(e.code)) {
      e.preventDefault();if(!e.repeat)grimoire.close();
    }
    return;
  }
  if(e.code==='KeyM' && !inventory.open){e.preventDefault();if(!e.repeat)openWorldMap();return;}
  if(e.code==='KeyG' && !inventory.open) {
    e.preventDefault();if(!e.repeat)grimoire.show();return;
  }
  if(inventory.open) {
    if(['KeyE','Escape','KeyQ'].includes(e.code)) {
      e.preventDefault();if(e.repeat)return;
      if(e.code==='KeyQ')inventory.drop();else closeInventory();
    }
    return;
  }
  if(e.code==='KeyE' || e.code==='KeyQ') {
    e.preventDefault();if(e.repeat)return;
    if(e.code==='KeyE')openInventory();
    else inventory.drop();
    return;
  }
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.code))e.preventDefault();
  keys.add(e.code);
  if(e.repeat)return;
  if(admin.flight && ['ShiftLeft','ShiftRight','Space'].includes(e.code)){e.preventDefault();return;}
  if(e.code==='ShiftLeft' || e.code==='ShiftRight') {
    shiftTime=0;
    triggerDash();
  }
  if(e.code==='Escape')pause();
  if(e.code==='Space' && grounded){vertical=6.2;grounded=false;}
  const spell=equippedSpellKeys(equippedSpells)[e.code];
  if(spell && castSpell(spell))castHeldKey=e.code;
  if(e.code==='KeyF')setZoom(firstPerson?lastThirdZoom:0);
  if(/^Digit[1-5]$/.test(e.code))activateHotbar(Number(e.code.slice(5))-1);
});
function triggerDash() {
  if(!playing || paused || inventory.open || grimoire.open || admin.open || admin.flight || deathTime!==null || dashCooldown>0)return;
  let f=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)+touchControls.vector.forward;
  let side=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+touchControls.vector.side;
  if(!f && !side)f=1;
  const length=Math.hypot(f,side);f/=length;side/=length;
  dashX=-Math.sin(yaw)*f+Math.cos(yaw)*side;
  dashZ=-Math.cos(yaw)*f-Math.sin(yaw)*side;
  dashClip=dodgeDirection(player.rotation.y,dashX,dashZ);
  cancelWeaponAction();
  dashTime=.19;dashCooldown=.55;
  dashEffects.trigger(position,dashX,dashZ);
}
document.addEventListener('keyup',e=>{
  keys.delete(e.code);
  if(castHeldKey===e.code)castHeldKey=null;
});
function releaseMouse() {
  lockPending=false;
  if(nativeMouse) {
    nativeMouseMessage({type:'unlock'});
    setMouseLocked(false);
  }
  if(document.pointerLockElement===renderer.domElement) {
    unlockIntent=true;document.exitPointerLock();
  }
}
function requestMouse() {
  if(touchControls.enabled)return;
  if(!playing || paused || inventory.open || grimoire.open || worldMap.open || admin.open || entry || mouseLocked)return;
  lockPending=true;
  if(nativeMouse) {
    nativeMouseMessage({type:'lock'});
    return;
  }
  const failed=()=>{
    if(!lockPending)return;
    lockPending=false;
    if(playing && !paused && !firstPerson)toast('Mouse lock was blocked. Use left-click drag to look.');
  };
  try {
    if(!renderer.domElement.requestPointerLock){failed();return;}
    const result=renderer.domElement.requestPointerLock();
    if(result?.catch)result.catch(failed);
  } catch { failed(); }
}
document.addEventListener('pointerlockchange',()=>{
  if(nativeMouse)return;
  const wasLocked=mouseLocked;
  setMouseLocked(document.pointerLockElement===renderer.domElement);
  if(mouseLocked){lockPending=false;unlockIntent=false;}
  else if(wasLocked) {
    const intentional=unlockIntent;unlockIntent=false;
    if(!intentional && playing && !paused && !inventory.open)pause();
  }
});
document.addEventListener('pointerlockerror',()=>{
  if(!lockPending)return;
  lockPending=false;
  if(playing && !paused && !firstPerson)toast('Mouse lock was blocked. Use left-click drag to look.');
});
function look(dx,dy) {
  const sensitivity=.003*settings.sensitivity/100;
  yaw-=dx*sensitivity;
  pitch=clampCameraPitch(pitch+dy*sensitivity*(settings.invert?-1:1));
}
let lookPointer=null,lastLookX=0,lastLookY=0;
$('mouse-lock-hint').addEventListener('click',requestMouse);
document.querySelector('#grimoire').addEventListener('close',()=>{
  if(firstPerson)requestMouse();
});
function canWorldAction() {
  return playing && !paused && !entry && !inventory.open && !grimoire.open && !worldMap.open && !admin.open && !talkingNpc && deathTime===null;
}
function attackWorld() {
  if(!canWorldAction())return;
  if(selectedSpell){castSpell(selectedSpell);return;}
  attackTarget();
}
function interactWorld() {
  if(!canWorldAction())return;
  if(!interactCell()&&!talkToVillager())searchCampCache();
}
$('cell-prompt').addEventListener('click',()=>interactWorld());
function currentWeapon(){return dungeonWeapons[inventory.state.hot[inventory.state.selected]?.id];}
function aimWeapon(center=true){
  camera.updateMatrixWorld();
  aimRay.setFromCamera(center||mouseLocked||touchControls.aimLocked?new THREE.Vector2(0,0):cursorAim,camera);
  const d=aimRay.ray.direction;
  return {direction:d,yaw:Math.atan2(d.x,d.z)};
}
function cancelWeaponAction(){
  bowHold=null;bowRelease=0;weaponAction.clear();weaponVfx.clear();
}
const bowHud=document.createElement('div');
bowHud.id='bow-charge';bowHud.hidden=true;
bowHud.innerHTML='<span>Bow draw</span><i></i>';document.getElementById('hud').append(bowHud);
function updateBowHud(){
  bowHud.hidden=!bowHold;
  if(bowHold){
    const c=bowCharge((performance.now()-bowHold.start)/1000);
    bowHud.style.setProperty('--charge',c*100+'%');bowHud.classList.toggle('full',c>=1);
  }
}
function beginBow(pointer){
  if(!canWorldAction()||selectedSpell||currentWeapon()?.attack!=='bow'||
    attackCooldown>0||dashTime>0||bowHold||weaponAction.current)return false;
  bowHold={pointer,start:performance.now(),yaw:aimWeapon().yaw};bowRelease=0;
  if(playerActor)playerActor.name=null;
  return true;
}
function releaseBow(pointer,cancel=false){
  if(!bowHold||bowHold.pointer!==pointer)return false;
  const charge=bowCharge((performance.now()-bowHold.start)/1000);
  bowHold=null;updateBowHud();
  if(cancel||!canWorldAction()||currentWeapon()?.attack!=='bow')return true;
  const weapon=currentWeapon(),aim=aimWeapon();
  spellEffects.weaponShot('bow',position,aim.direction,weapon.damage,charge);
  attackCooldown=rangedCooldown(weapon.damage);bowRelease=.38;
  return true;
}
function resolveWeaponImpact(a){
  const hits=[];
  for(const h of hostiles){
    const p=h.root.position,dx=p.x-position.x,dz=p.z-position.z;
    if(Math.abs(p.y-position.y)>2.4||!weaponHits(a.attack,dx,dz,a.yaw,h.hitRadius))continue;
    const d=Math.hypot(dx,dz),steps=Math.ceil(d/.4);let clear=true;
    for(let i=1;i<steps;i++)if(!canMove(position.x+dx*i/steps,position.z+dz*i/steps)){clear=false;break;}
    if(clear)hits.push({h,d,dx,dz});
  }
  hits.sort((a,b)=>a.d-b.d);
  const limit=a.attack.arc>.8?3:1;
  for(const {h,d,dx,dz} of hits.slice(0,limit)){
    const p=h.root.position,impact=p.clone(),alive=hitHostile(h,currentWeapon()?.damage||20);
    weaponVfx.impact(impact,a.profile.kind,a.attack.shake/.05);
    if(!alive){toast('Hostile defeated.');continue;}
    const resistant=h.elite||h.instanceBoss||h.instanceEnemy==='guardian';
    h.stun=Math.max(h.stun||0,a.attack.stun*(resistant?.25:1));
    const ux=d?dx/d:Math.sin(a.yaw),uz=d?dz/d:Math.cos(a.yaw);
    const push=a.attack.push*(resistant?.25:1),steps=Math.ceil(push/.2);
    for(let n=0;n<steps;n++){
      const x=p.x+ux*push/steps,z=p.z+uz*push/steps;
      if(!canMove(x,z)||Math.abs(groundY(x,z)-p.y)>1)break;
      p.x=x;p.z=z;
    }
  }
  return hits.length>0;
}
function attackTarget() {
  if(!canWorldAction()||attackCooldown>0||bowHold||dashTime>0)return;
  const weapon=currentWeapon(),profile=weaponProfile(weapon),aim=aimWeapon();
  if(weapon?.attack==='bow'){
    // Keyboard and hotbar activation use a quick draw. Pointer input holds to charge.
    if(beginBow('tap'))releaseBow('tap');
    return;
  }
  if(weapon?.attack==='staff'){
    attackCooldown=rangedCooldown(weapon.damage);attackTime=.38;
    spellEffects.weaponShot('staff',position,aim.direction,weapon.damage);return;
  }
  const old=weaponAction.current;
  weaponAction.start(profile,performance.now()/1000,aim.yaw);
  if(!old&&weaponAction.current&&playerActor)playerActor.name=null;
}
window.addEventListener('mouseup',e=>{if(e.button===2)resourceHold=null;if(e.button===0)releaseBow('mouse');});
window.addEventListener('blur',()=>{resourceHold=null;cancelWeaponAction();});
renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
renderer.domElement.addEventListener('mousedown',e=>{
  if(e.button===2 && !touchControls.enabled) {
    e.preventDefault();if(!mouseLocked)updateCursorAim(e);
    const r=canWorldAction()&&nearbyResource();
    if(r){resourceHold={id:r.id,elapsed:0};return;}
    interactWorld();
  } else if(e.button===0 && mouseLocked && !touchControls.enabled){if(!beginBow('mouse'))attackWorld();}
});
let lookStartX=0,lookStartY=0,lookMoved=false;
const touchLooks=new Map();
preventSafariPinch(renderer.domElement);
function touchSpan(){
  const [a,b]=touchLooks.values();
  return b?Math.hypot(a.x-b.x,a.y-b.y):0;
}
function cancelTouchHold(touch){clearTimeout(touch.holdTimer);touch.holdTimer=null;}
function clearTouchLooks(){for(const touch of touchLooks.values())cancelTouchHold(touch);touchLooks.clear();touchZoomTarget=null;}
window.addEventListener('blur',clearTouchLooks);

renderer.domElement.addEventListener('pointerdown',e=>{
  if(!playing || paused || inventory.open || grimoire.open || admin.open || mouseLocked || firstPerson && !touchControls.enabled)return;
  if(e.pointerType==='touch') {
    e.preventDefault();
    updateCursorAim(e);
    const resource=canWorldAction()&&nearbyResource();
    if(resource)resourceHold={id:resource.id,elapsed:0,pointerId:e.pointerId};
    const interactable=canWorldAction()&&(nearbyCellTarget()||nearbyVillager()||nearbyCampCache());
    const drawing=!resource&&!interactable&&beginBow(e.pointerId);
    const touch={startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,moved:false,held:false,holdTimer:null};
    touchLooks.set(e.pointerId,touch);
    if(touchLooks.size>1){
      // Neither finger may interact or attack during a pinch.
      bowHold=null;
      for(const t of touchLooks.values()){t.moved=true;cancelTouchHold(t);}
    } else {
      touch.holdTimer=setTimeout(()=>{
        if(touchLooks.get(e.pointerId)!==touch || touch.moved || touchLooks.size!==1)return;
        touch.held=true;
        if(resource||drawing)return;
        updateCursorAim({clientX:touch.x,clientY:touch.y});
        interactWorld();
      },400);
    }
    renderer.domElement.setPointerCapture(e.pointerId);return;
  }
  if(e.button!==0 || lookPointer!==null)return;
  updateCursorAim(e);
  beginBow(e.pointerId);
  lookPointer=e.pointerId;lookStartX=lastLookX=e.clientX;lookStartY=lastLookY=e.clientY;lookMoved=false;
  renderer.domElement.setPointerCapture(e.pointerId);
});
function updateCursorAim(e) {
  const rect=renderer.domElement.getBoundingClientRect();
  if(rect.width && rect.height)cursorAim.set(
    (e.clientX-rect.left)/rect.width*2-1,-((e.clientY-rect.top)/rect.height)*2+1
  );
}
renderer.domElement.addEventListener('pointermove',e=>{
  const touch=touchLooks.get(e.pointerId);
  if(touch) {
    if(!playing || paused || inventory.open || grimoire.open || worldMap.open)return;
    if(touchLooks.size>=2){
      const previous=touchSpan();
      touch.x=e.clientX;touch.y=e.clientY;touch.moved=true;
      const current=touchSpan();
      if(previous>=8 && current>=8){
        const base=touchZoomTarget??Math.max(minTouchZoom,zoom);
        touchZoomTarget=pinchZoomDistance(base,previous,current);
      }
      return;
    }
    if(Math.hypot(e.clientX-touch.startX,e.clientY-touch.startY)>9){touch.moved=true;cancelTouchHold(touch);if(resourceHold?.pointerId===e.pointerId)resourceHold=null;}
    if(touch.moved)look((e.clientX-touch.x)*1.7,(e.clientY-touch.y)*1.7);
    touch.x=e.clientX;touch.y=e.clientY;return;
  }
  if(!mouseLocked)updateCursorAim(e);
  if(mouseLocked || e.pointerId!==lookPointer || !playing || paused || inventory.open)return;
  if(Math.hypot(e.clientX-lookStartX,e.clientY-lookStartY)>9)lookMoved=true;
  const gain=e.pointerType==='touch'?1.7:1;
  look((e.clientX-lastLookX)*gain,(e.clientY-lastLookY)*gain);
  lastLookX=e.clientX;lastLookY=e.clientY;
});
document.addEventListener('mousemove',e=>{
  if(!nativeMouse && mouseLocked && playing && !paused && !inventory.open)look(e.movementX,e.movementY);
});
for(const event of ['pointerup','pointercancel','lostpointercapture']) {
  renderer.domElement.addEventListener(event,e=>{
    const drew=releaseBow(e.pointerId,event!=='pointerup');
    const touch=touchLooks.get(e.pointerId);
    if(resourceHold?.pointerId===e.pointerId)resourceHold=null;
    if(touch) {
      cancelTouchHold(touch);touchLooks.delete(e.pointerId);
      // A remaining finger can look immediately, but cannot cast on release.
      if(touch.moved || touchLooks.size){
        for(const remaining of touchLooks.values()){
          remaining.moved=true;cancelTouchHold(remaining);remaining.startX=remaining.x;remaining.startY=remaining.y;
        }
      }
      if(!drew && event==='pointerup' && !touch.moved && !touch.held && Math.hypot(e.clientX-touch.startX,e.clientY-touch.startY)<=9) {
        updateCursorAim(e);attackWorld();
      }
      return;
    }
    if(e.pointerId!==lookPointer)return;
    if(!drew && event==='pointerup' && !lookMoved && Math.hypot(e.clientX-lookStartX,e.clientY-lookStartY)<=9) {
      updateCursorAim(e);attackWorld();
    }
    lookPointer=null;
  });
}
document.addEventListener('wheel',e=>{
  if((mouseLocked || e.target===renderer.domElement) && playing && !paused && !inventory.open) {
    e.preventDefault();setZoom(zoom+e.deltaY*.008);
  }
},{passive:false});
window.addEventListener('blur',pause);
// Match the visible viewport as Safari's browser chrome and safe areas change.
let viewportWidth=0,viewportHeight=0;
function resizeViewport() {
  const view=window.visualViewport;
  const width=Math.max(1,Math.round(view?.width||innerWidth));
  const height=Math.max(1,Math.round(view?.height||innerHeight));
  const style=document.documentElement.style;
  style.setProperty('--game-width',width+'px');
  style.setProperty('--game-height',height+'px');
  style.setProperty('--game-left',Math.round(view?.offsetLeft||0)+'px');
  style.setProperty('--game-top',Math.round(view?.offsetTop||0)+'px');
  if(width!==viewportWidth || height!==viewportHeight) {
    viewportWidth=width;viewportHeight=height;
    camera.aspect=width/height;camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
  }
}
window.addEventListener('resize',resizeViewport);
window.addEventListener('orientationchange',resizeViewport);
window.visualViewport?.addEventListener('resize',resizeViewport);
window.visualViewport?.addEventListener('scroll',resizeViewport);
resizeViewport();
let nativeMouseMode='inactive';
function syncMouseMode() {
  const active=playing && !paused && !entry && !inventory.open && !grimoire.open && !admin.open && !talkingNpc;
  const mode=touchControls.enabled?'inactive':mouseLockMode(active,firstPerson);
  $('mouse-lock-hint').hidden=mode!=='required' || mouseLocked;
  if(nativeMouse && mode!==nativeMouseMode) {
    nativeMouseMode=mode;
    nativeMouseMessage({type:'active',active,required:mode==='required'});
  }
}
let saveTimer=0,nextCellUpdate=0,nextHudUpdate=0,nextMapUpdate=0;
const fpsCounter=createFpsCounter($('fps-counter'));
document.addEventListener('visibilitychange',()=>fpsCounter.reset());
function frame() {
  const now=performance.now();
  fpsCounter.tick(now);
  syncMouseMode();
  if(now>=nextCellUpdate){nextCellUpdate=now+100;updateCellStatus();}
  if(paused&&!pauseCharacterBusy){const disabled=switchLocked()||slots.length<2;$('pause-character-prev').disabled=disabled;$('pause-character-next').disabled=disabled;}
  requestAnimationFrame(frame);
  if(!ready||graphicsLost)return;
  const realDt=clock.getDelta(),dt=Math.min(realDt,.05);
  gameMusic.update(dt,playing,
    hostiles.some(h=>h.alert>0&&Math.hypot(h.root.position.x-position.x,h.root.position.z-position.z)<22));
  updateEntry(performance.now());if(shard)updatePeers(dt);
  if(playing && !paused && !entry && ready && !inventory.open && !grimoire.open && !worldMap.open && !admin.open && !talkingNpc && (!firstPerson || mouseLocked || touchControls.enabled)) {
    if(!activeInstance&&!admin.frozen)dayPhase=(dayPhase+realDt/cycleSeconds)%1;
    const zoomDirection=(keys.has('KeyO')?1:0)-(keys.has('KeyI')?1:0);
    if(zoomDirection)setZoom(zoom+zoomDirection*dt*12);
    else if(touchZoomTarget!==null){
      const next=approachZoom(Math.max(minTouchZoom,zoom),touchZoomTarget,dt);
      // Leave first person only when the pinch actually requests a wider view.
      if(!firstPerson || touchZoomTarget>minTouchZoom+.01)setZoom(next,true);
      if(next===touchZoomTarget)touchZoomTarget=null;
    }
    damageCooldown=Math.max(0,damageCooldown-dt);
    if(deathTime!==null) {
      const deathClip=playerActor.clips[gameplayClip('Death',playerActor.animationChoices)];
      const duration=deathClip?.duration||1.5;
      animateActor(playerActor,deathTime>=duration?'Death_Pose':'Death',dt);
      deathTime+=dt;
      if(deathTime>=duration+1.25){if(activeInstance)leaveCell();resetJourney();toast('Returned to Hollowmere.');}
    } else {
      updatePlayer(dt);updateUpperEncounter();collectPartySupply();updateStairTraversal();updateHarvest(dt);updateDungeonTraps(dt);updateHostiles(dt);updatePulse(dt);updateDrops();if(!activeInstance)updateVillageNpcs(dt);
      const bossFight=activeInstance?.layout&&hostiles.some(h=>(h.instanceEnemy==='guardian'||h.instanceBoss)&&h.alert>0&&Math.hypot(h.root.position.x-position.x,h.root.position.z-position.z)<20);
      mana=Math.min(100,mana+dt*(bossFight?3:9+inventory.stats().regen));
      if(gameSafe(position.x,position.z))health=Math.min(maxPlayerHealth(),health+dt*8);
      if(health<=0){deathTime=0;castHeldKey=null;keys.clear();dashEffects.clear();}
    }
    // HUD and minimap do not need to be repainted at the simulation rate.
    if(now>=nextHudUpdate){
    nextHudUpdate=now+100;
    $('health-value').textContent=Math.ceil(health);$('health-fill').style.width=health/maxPlayerHealth()*100+'%';
    $('mana-value').textContent=Math.floor(mana);$('mana-fill').style.width=mana+'%';
    for(const button of spellButtons) {
      const name=button.dataset.spell;
      button.classList.toggle('on-cooldown',cooldowns[name]>0);
      button.style.setProperty('--cooldown',Math.max(0,cooldowns[name]||0)/(spellCooldowns[name]||1)*100+'%');
      button.disabled=mana<spellCosts[name] || (name==='heal' && health>=maxPlayerHealth());
      button.classList.toggle('active',(name==='barrier' && barrierTime>0)||(name==='lantern' && lanternTime>0));
    }
    }
    saveTimer+=dt;
    if(now>=nextMapUpdate){nextMapUpdate=now+83;drawMap();}
    if(saveTimer>4){save();saveTimer=0;}
  }
  // Keep the idle pose moving while the fog reveals the character.
  if(playerActor && (!playing || entry))animateActor(playerActor,'Idle',dt);
  inventory.renderPreview(dt);
  customizer.render(dt,!playing && !$("menu").hidden);
  if(player && !playing)player.visible=false;
  updateCamera(dt);
  if(world&&!activeInstance)world.updateLods(camera,dt);
  if(world&&!activeInstance)world.updateOcclusion(occlusionPosition.set(position.x,groundY(position.x,position.z),position.z),playing && !firstPerson,camera.position);
  if(!activeInstance)campEffects?.(clock.elapsedTime,position);
  sky.position.copy(camera.position);
  const focus=playing?position:worldOrigin;
  // Keep the ground-level far plane tight while allowing aerial views across the world.
  const altitudeRange=Math.ceil(Math.max(0,camera.position.y-500)/500)*500;
  const far=activeInstance?125:Math.max(altitudeRange+2200,admin.fog?THREE.MathUtils.lerp(720,2200,THREE.MathUtils.smoothstep(camera.position.y,65,250)):2200);
  if(Math.abs(camera.far-far)>20){camera.far=far;camera.updateProjectionMatrix();}
  scene.fog.density=activeInstance?(activeInstance.entrance.kind==='dungeon'?DUNGEON_FOG_DENSITY:.009):admin.fog?THREE.MathUtils.lerp(.0026,.00055,THREE.MathUtils.smoothstep(camera.position.y,65,250))*2200/(2200+altitudeRange):0;
  if(!activeInstance){updateSky(focus);world?.updateGrass(clock.elapsedTime,camera.position);}
  activeInstance?.view.updateLighting?.(position,clock.elapsedTime);
  // Three.js frustum-culls each spatial batch. Portal visibility additionally
  // skips dungeon sections hidden behind solid walls.
  activeInstance?.view.updateVisibility?.(camera);
  if(renderer.shadowMap.enabled&&shadowDue(now,focus,activeInstance))renderer.shadowMap.needsUpdate=true;
  const adaptiveActive=playing&&!paused&&!entry&&!inventory.open&&!grimoire.open&&!admin.open&&!worldMap.open&&!document.hidden;
  adaptiveResolution.update(realDt,adaptiveActive);
  adaptiveResolution.begin(adaptiveActive);
  renderer.render(scene,camera);
  adaptiveResolution.end();
}
function collectAnimationClips(animationAssets) {
  const clips=[],seen=new Set();
  for(const set of animationAssets)for(const clip of set.animations) {
    if(clip.name==='T-Pose'||seen.has(clip.name))continue;
    // Movement is controlled by the game. Remove only the dodge root translation.
    if(clip.name.startsWith('Dodge_')) {
      const inPlace=clip.clone();
      inPlace.tracks=inPlace.tracks.filter(track=>track.name!=='root.position');
      seen.add(clip.name);clips.push(inPlace);continue;
    }
    seen.add(clip.name);clips.push(clip);
  }
  for(const [alias,name] of Object.entries({Idle:'Idle_A',Spellcast_Raise:'Ranged_Magic_Raise'})) {
    const original=clips.find(clip=>clip.name===name);
    if(original){const copy=original.clone();copy.name=alias;clips.push(copy);}
  }
  return clips;
}

async function init() {
  try {
    const animationSets=['General','MovementBasic','MovementAdvanced','CombatMelee','CombatRanged','Simulation','Special','Tools'];
    const headFiles=['mageHeadA.glb','rogueHeadA.glb','knightHeadA.glb','barbarianHeadA.glb','skull.glb'];
    const assetRoot=import.meta.env.BASE_URL+'assets/';
    const animationAsset=path=>loadAnimationAsset(loader,path,import.meta.env.BASE_URL+'boot-compressed/'+path.split('/').pop()+'.gz');
    // Load the assets used by spells, music, equipment and dungeon traversal
    // before enabling the menu. Limit parsing pressure on the main thread.
    const textureLoader=new THREE.TextureLoader();
    const sprites=['campfire-flame','fireball-blast','frost-shatter','healing-aura',
      'arcane-portal-ring','plasma-nova','smoke-bomb-puff','impact-hitstop-burst'];
    const extraAssets=Promise.all([
      mobileDevice?Promise.resolve():preloadInstanceModels(),
      mobileDevice?Promise.resolve():loadInBatches([...Object.keys(treasuryGear),...Object.keys(dungeonWeapons)],id=>loadWeapon(id),6),
      Promise.all(sprites.map(name=>textureLoader.loadAsync(import.meta.env.BASE_URL+'game-assets/vfx/'+name+'.png'))),
      mobileDevice?Promise.resolve():gameMusic.preload()
    ]);
    extraAssets.catch(()=>{});
    // Start independent downloads before the synchronous terrain construction.
    const [extras,result]=await Promise.all([
      Promise.all([
        Promise.all(animationSets.map(name=>animationAsset(animationPath(name)))),
        Promise.all(headFiles.map(name=>loader.loadAsync(headPath(name)))),
        loader.loadAsync(assetRoot+'characters/legacy-spooktober/Jack.glb'),
        loader.loadAsync(assetRoot+'characters/legacy-spooktober/Witch.glb'),
        loadGoblinAssets([]),
        loader.loadAsync(import.meta.env.BASE_URL+'packs/kaykit-characters/Skeleton_Golem.glb'),
        loader.loadAsync(import.meta.env.BASE_URL+'packs/kaykit-characters/Skeleton_Warrior.glb'),
        Promise.all(['Minion','Rogue','Mage'].map(name=>loader.loadAsync(import.meta.env.BASE_URL+'packs/kaykit-characters/Skeleton_'+name+'.glb'))),
        Promise.all(['General','MovementBasic','MovementAdvanced','CombatMelee','Simulation','Special'].map(name=>
          animationAsset(assetRoot+'animations/kaykit/Rig_Large_'+name+'.glb')))
      ]),
      Promise.all([
        ...outfits.map(({id})=>isAdventurerOutfit(id)?loadModel(id):loader.loadAsync(outfitPath(id))),
        yieldToBrowser().then(()=>makeWorld(scene))
      ])
    ]);
    const [animationAssets,headAssets,legacyJack,legacyWitch,goblins,skeletonGolem,skeletonWarrior,skeletonVariants,largeAnimationAssets]=extras;
    world=result[result.length-1];
    const clips=collectAnimationClips(animationAssets),largeClips=collectAnimationClips(largeAnimationAssets);
    playerAssets={legacyHeads:Object.fromEntries(headFiles.map((name,i)=>[name,headAssets[i]])),
      LegacyJack:legacyJack,LegacyWitch:legacyWitch};
    outfits.forEach(({id},i)=>{
      const asset=result[i];
      asset.animations=clips;
      playerAssets[id]=asset;
    });
    const [vampire,frostGolem,demon,werewolf]=await Promise.all(
      ['Vampire','FrostGolem','Tiefling','Werewolf_Wolf'].map(loadModel));
    Object.assign(encounterAssets,{
      dracula:{...vampire,animations:clips},
      golem:{...skeletonGolem,animations:largeClips},ice:{...frostGolem,animations:largeClips},
      demon:{...demon,animations:clips},alpha:{...werewolf,animations:clips},
      skeletonGolem:{...skeletonGolem,animations:largeClips},skeletonWarrior:{...skeletonWarrior,animations:clips},
      goblin:{...goblins.goblin,animations:clips},goblinChief:{...goblins.goblinChief,animations:largeClips},skeleton:{...skeletonVariants[0],animations:clips},boneRogue:{...skeletonVariants[1],animations:clips},boneMage:{...skeletonVariants[2],animations:clips},
      boneMinionRed:playerAssets.Bone_Minion,boneRogueRed:playerAssets.Bone_Rogue,boneMageRed:playerAssets.Bone_Mage,
      boneWarrior:playerAssets.Bone_Warrior,rogue:playerAssets.Rogue,knight:playerAssets.Knight,mage:playerAssets.Mage
    });
    campEffects=createCampEffects(world.group,groundY);
    // Only the wilderness entrances are visible. Hollowmere keeps its house doors.
    await addDungeonEntrances(world.group,WORLD_ENTRANCES.filter(e=>e.kind==='dungeon'&&isPublicEntrance(e)),groundY);
    villageNpcs=await createVillageNpcs({scene,loadModel,makeCharacter:(asset,h)=>character({...asset,animations:clips},h),
      makeCustomCharacter:async appearance=>{
        await ensureCharacterSkin(playerAssets,appearance);
        const actor=character(composeAppearance(playerAssets,appearance),1.8);actor.animationChoices=appearance.animations;return actor;
      },ground:groundY});
    const appearance=customizer.appearance;
    await ensureCharacterSkin(playerAssets,appearance);
    playerActor=makePlayerActor(appearance);player=new THREE.Group();
    player.add(playerActor.root);scene.add(player);
    position.y=groundY(position.x,position.z);
    player.rotation.y=facingTarget;
    applyEquipment(playerActor.root);
    preparePlayerPose();
    drawMapBase();drawMap();
    // Shader compilation must not hold the loading screen indefinitely on WebKit.
    player.visible=false;
    customizer.init(playerAssets);
    let memorialAppearance=slots[0]?.appearance;
    try{memorialAppearance=JSON.parse(localStorage.getItem('vaelwyn-memorial-appearance'))||memorialAppearance;}catch{}
    if(memorialAppearance)await updateMemorial(memorialAppearance);
    await extraAssets;
    await loadingScreen.complete();
    ready=true;$('play').disabled=false;setLabel($('play'),'Play');
  } catch(error) {
    console.error(error);loadingScreen.fail();setLabel($('play'),'Could not load the valley. Reload to retry.');
  }
}
const touchControls=createTouchControls(action=>{
  if(!playing || paused || entry || inventory.open || grimoire.open || admin.open || talkingNpc)return;
  if(action==='jump' && grounded){vertical=6.2;grounded=false;}
  if(action==='dash')triggerDash();
  if(action==='inventory')openInventory();
  if(action==='grimoire'){touchControls.reset();grimoire.show();}
  if(action==='pause')pause();
},settings.touchLayout);
$('setting-touch-layout').addEventListener('change',()=>touchControls.setLayout(settings.touchLayout));
function activateHotbar(index){
  if(!canWorldAction()||index<0||index>=5)return;
  if(selectedSpell)selectSpell(selectedSpell);
  if(inventory.state.selected!==index){cancelWeaponAction();inventory.select(index);}
  const stack=inventory.state.hot[index];
  if(stack?.id==='herb'){
    if(health>=maxPlayerHealth()){toast('Health is already full.');return;}
    health=Math.min(maxPlayerHealth(),health+20);
    if(--stack.count===0)inventory.set('hot:'+index,null);
    inventory.changed();spellBurst(position,0x8fffa8);return;
  }
  if(stack&&!dungeonWeapons[stack.id]){toast('This item has no direct use.');return;}
  attackTarget();
}
document.getElementById('hotbar').addEventListener('click',e=>{
  const button=e.target.closest('.item-slot');if(!button)return;
  activateHotbar([...button.parentElement.children].indexOf(button));
});
frame();
// Let the loading screen paint before world construction starts.
requestAnimationFrame(()=>requestAnimationFrame(init));

