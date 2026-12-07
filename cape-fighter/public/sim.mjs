import {duelHalf,duelHeight,duelSpawn} from './duel.mjs';
import {environmentAt} from './environment.mjs';
import {stationsPerShell,hiveMesh,hitShellFace} from './hive-shell.mjs';
import {obstacleHit} from './map-solids.mjs?v=20261207-cover';
import {beamContacts,launchHive,droneContacts,fireSignature,stepDevices,deviceViews} from './signatures.mjs?v=20261207-shield';
import {levelProtected,loadouts,activeLoadout,locksOn,sights,sightPoint,towards,DECOY_LEVEL,DECOY_COUNT,DECOY_COOLDOWN} from './weapons.mjs?v=20261207-shield';
import {attackOrigin,dropSurfaceMissile,floatOnWater,guideMissile,gunVolley,rangeMultiplier,portPosition,missileVolley,updateSurfaceMissile,weaponBasis} from './armament.mjs?v=20261207-shield';
import {DAMAGE_PENALTY,ENGINE_STUTTER_AT,freshDamage,aircraftIntersection,airframeContact,damageAt} from './damage.mjs?v=20261207-shield';
import {canopyShape,legacyLevel,MAX_LEVEL,models,killExperience,XP_PER_LEVEL,wrapAngle} from './aircraft.mjs';
import {sameTeam} from './modes.mjs?v=20261207-shield';
import {HALF,airspaceExit,ground,fieldById,spawnAt} from './geography.mjs';
import {PHASE_CHARGES,cloakVisible,combatSystem,shieldCapacity} from './combat.mjs';
import {advanceDive,belowSurface,diveControls,inWater} from './water-flight.mjs';
export {HALF,ground};
export const DT=.05;

// How long an attacker keeps the claim on a target it has damaged. If the
// target goes down — or leaves the airspace — within this window, the last
// pilot or bot to hit it gets the kill, even when the final blow was a crash
// or the player simply left. Measured in simulation seconds, which is the
// clock both the simulation and the server agree on.
export const KILL_CREDIT_SECONDS=60;
export const KILL_CREDIT_MS=KILL_CREDIT_SECONDS*1000;

// Steepest bank a pilot can command with full turn input. Roughly 66 degrees,
// which is a hard turn without rolling inverted.
export const MAX_BANK=1.15;
const FUEL_BURST_CHANCE=.065;
export {models};
export const STANDARD_BOTS=40, OPEN_BOTS=48;
export const availableLevel=level=>Number.isInteger(level)&&level>=1&&level<models.length?level:1;
export const perks=[
 ['机体耐久 +4','Hull +4'],['武器伤害 +1.5%','Damage +1.5%'],
 ['速度 +1.2%','Speed +1.2%'],['导弹转向 +5%','Missile steering +5%'],
 ['承伤减免 +1.5%','Damage reduction +1.5%'],['炮弹初速 +2%','Gun velocity +2%'],
];
function rollPerk(p){
 const pool=loadouts[p.level].some(w=>w.kind==='guided')?[0,1,2,3,4,5]:[0,1,2,4,5];
 const index=pool[Math.floor(Math.random()*pool.length)];
 p.mods[index]=(p.mods[index]??0)+1;
 if(index===0)p.hp=Math.min(maxHP(p),p.hp+4);
 return index;
}
export function restorePilot(p){
 if(!p.level){p.level=1;p.peakLevel=Math.max(1,p.peakLevel??1);if(p.wreck)p.wreck.level=1}
 for(let i=0;i<Math.min(p.points??0,4);i++)rollPerk(p);
 p.points=0;
 if(!p.ammo||!p.reloadAt)resetArmament(p);
 return p;
}
export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const forward=p=>[-Math.sin(p.yaw)*Math.cos(p.pitch),Math.sin(p.pitch),-Math.cos(p.yaw)*Math.cos(p.pitch)];
export function maxHP(p){return models[p.level].armor+4*p.mods[0]}
const rangeBetween=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const pointOf=p=>[p.x,p.y,p.z];
const hullStrike={part:'hull',x:0,y:.1,z:0};
function resetArmament(p){
 p.ammo=loadouts[p.level].map(w=>w.capacity??0);
 p.reloadRequested=false;p.energyRechargeAt=0;p.reloadAt=[0,0];p.quickRequested=false;p.quickUntil=0;p.quickCharge=false;p.missileSight=null;
}
function resetDefense(p){
 resetArmament(p);
 if(p.phaseLife!==p.deaths){p.phaseLife=p.deaths;p.phaseCharges=PHASE_CHARGES}
 p.phaseFlashUntil=0;
 p.decoys=p.level>=DECOY_LEVEL?DECOY_COUNT:0;
 p.decoyReady=0;p.decoyWindow=null;p.threat=0;p.deployDecoy=false
 p.hiveNext=null;p.sweepEmptyAt=null;p.handlingLeft=0;p.shieldArmed=false;p.shieldHitAt=-10;p.shield=0;p.skillUntil=0;p.skillReady=0;p.deploySkill=false;
 p.cloaked=false;p.cloakStarts=0;p.boost=0;p.reversal=null;p.rushLeft=0;p.brakeLeft=0;
 p.dive=null;p.stall=0;p.sink=0;p.verticalStall=false;
 p.beamContacts=null;p.burst=null;p.volleyIndex=0;p.gunHold=0;p.floatReady=0;p.specialReady=0;p.rackHalf=false;p.chargeUntil=0;
 p.jammedUntil=0;p.dragged=false;p.chargeArmed=false;p.blackout=null;p.phaseJump=null;p.rainDrive=false;p.waterReady=0;
}
function resetUpgrade(p,xp=0){p.progress=xp;p.mods=[0,0,0];p.points=0;p.perkAwards=0;p.lastPerk=null}
// Puts a plane back to the start of a round: tier 1, no upgrades, no score, no
// leftover weapon or defensive state. Position is untouched so the reset does
// not teleport anyone, and a dead plane is revived rather than left as a wreck.

// Who last damaged a plane, and when — in simulation seconds, because `t` is the
// only clock the simulation and the server agree on.
function recordHit(victim,attacker,time){
 victim.lastHitBy=attacker.id;
 victim.lastHitAt=time;
}

// Still owed the kill at `time`? A departed attacker keeps its claim, so the
// caller resolves the id against its own roster (the arena, or the list of
// pilots who have left) instead of dropping the kill on the floor.
export function creditedWithin(victim,time){
 return Boolean(victim?.lastHitBy)&&Number.isFinite(victim.lastHitAt)&&time-victim.lastHitAt<=KILL_CREDIT_SECONDS;
}

// The id of the pilot owed the kill, or null when the window has passed.
export function killerIdOf(victim,time){
 return creditedWithin(victim,time)?victim.lastHitBy:null;
}
export function resetRound(p,level=1){
 if(!p)return p;
 p.level=level;p.peakLevel=level;
 p.kills=0;p.deaths=0;p.streak=0;p.best=0;p.hits=0;p.fired=0;p.recentKills=[];
 resetUpgrade(p,0);resetDefense(p);
 if(p.dead){p.dead=0;p.wreck=null;p.deathAt=0}
 p.hp=maxHP(p);p.damage=freshDamage();p.lastHit=null;p.lastHitBy=null;p.lastHitAt=null;
 p.target=null;p.lock=0;p.sightWeapon=null;p.activeSlot=0;
 return p;
}
export function migrateLegacyPilot(p){
 const current=p.level,retired=current>=MAX_LEVEL;
 p.level=legacyLevel(current);
 p.peakLevel=Math.max(p.level,legacyLevel(p.peakLevel??current));
 if(p.wreck)p.wreck.level=legacyLevel(p.wreck.level);
 if(retired){
  resetUpgrade(p);resetDefense(p);
  p.hp=Math.min(p.hp,maxHP(p));
  p.speed=Math.min(p.speed,models[p.level].topSpeed);
 }
 return p;
}
export function promote(p,enemyLevel=p.level,cap=MAX_LEVEL){
 p.kills++;p.lastPerk=null;
 const remaining=Math.max(0,Math.min(models.length-1,cap)-p.level);
 if(p.dead||!remaining)return 0;
 const reward=Math.min(killExperience(p.level,enemyLevel),remaining*XP_PER_LEVEL-p.progress);
 const total=p.progress+reward,gained=Math.floor(total/XP_PER_LEVEL);
 if(gained){
  if(inWater(p)){p.y=14;p.pitch=Math.max(.10,p.pitch)}
  p.level+=gained;p.peakLevel=Math.max(p.peakLevel??0,p.level);
  resetUpgrade(p,total%XP_PER_LEVEL);p.hp=maxHP(p);p.damage=freshDamage();p.lastHit=null;resetDefense(p)
 }else{
  p.progress=total;
  if((p.perkAwards??0)<4){p.perkAwards=(p.perkAwards??0)+1;p.lastPerk=rollPerk(p)}
 }
 return reward
}
export function control(raw={}){let axis=v=>clamp(Number(v)||0,-1,1);return {pitchTarget:Number.isFinite(raw.pitchTarget)?wrapAngle(raw.pitchTarget):null,seq:Number.isSafeInteger(raw.seq)?raw.seq:0,bank:clamp(Number(raw.bank)||0,-Math.PI,Math.PI),turn:axis(raw.turn),pitch:axis(raw.pitch),throttle:axis(raw.throttle),fire:!!raw.fire,secondaryHeld:raw.secondaryHeld===true,rolling:raw.rolling===true,weapon:Number(raw.weapon)===1?1:0}}
// Both the local view and the room use the same response curve, in seconds.
function approach(error,rate,dt){
 if(Math.abs(error)<.00005)return error;
 return clamp(error*(-Math.expm1(-24*dt)),-rate*dt,rate*dt)
}
const intact=freshDamage();
const damagedResponse=(loss,floor=.10)=>Math.max(floor,1-DAMAGE_PENALTY*loss);
export function damageBankBias(p){
 const d=p.damage??intact;
 return (d.leftWing-d.rightWing)*.055*DAMAGE_PENALTY;
}
export function engineOutput(p){
 if(p.power<=-.99)return 0;
 const damage=p.damage?.engine??0,baseLoss=damage*(models[p.level].twinEngine?.39:.55);
 if(damage<ENGINE_STUTTER_AT)return damagedResponse(baseLoss,.08);
 const phase=p.enginePhase??0;
 const pulse=clamp((Math.sin(phase)-.12)/.72,0,1);
 const intermittent=(.10+.42*(damage-ENGINE_STUTTER_AT))*pulse*pulse*(3-2*pulse);
 return damagedResponse(baseLoss+(1-baseLoss)*intermittent,.08);
}
// Turns were slightly wide, so the whole yaw response is scaled up. This keeps
// the balance between banking and stick input intact — it just tightens the
// radius everywhere by the same proportion. Raise it to turn faster still.
export const TURN_GAIN=1.15;

export function turnVelocity(p,turn,bank=p.bank){
 const m=models[p.level],damage=p.damage??intact;
 return TURN_GAIN*(Math.sin(bank)*m.yawRate*.44+turn*m.yawRate)*damagedResponse(.48*damage.tail);
}
// The motion vector includes loss of lift, even when the nose still points up.
export function flightVelocity(p){
 if(p.blackout)return p.blackout.v;
 const f=forward(p);
 const speed=p.speed+(p.rushLeft>0?loadouts[17][1].thrust*Math.min(1,p.rushLeft/.18):0);
 return [f[0]*speed,f[1]*speed-(p.reversal?0:p.sink??0),f[2]*speed];
}
export function flightDirection(p){
 const v=flightVelocity(p),speed=Math.hypot(...v)||1;
 return v.map(n=>n/speed);
}
export function moveAircraft(p,u,dt){
 if(p.blackout){
  const [vx,vy,vz]=p.blackout.v;
  p.x+=vx*dt;p.y+=vy*dt;p.z+=vz*dt;return;
 }
 if(p.reversal){
  const r=p.reversal,step=Math.min(dt,r.left);
  r.left-=step;dt-=step;
  const t=1-r.left/r.duration,ease=t*t*(3-2*t);
  const angle=r.pitch+Math.PI*ease,inverted=Math.cos(angle)<0;
  p.yaw=wrapAngle(r.yaw+(inverted?Math.PI:0));
  p.pitch=Math.asin(Math.sin(angle));
  p.bank=wrapAngle(r.bank*(1-ease)+(inverted?Math.PI:0));
  p.speed=r.speed*(1-.06*t);
  const dir=forward(p);p.x+=dir[0]*p.speed*step;p.y+=dir[1]*p.speed*step;p.z+=dir[2]*p.speed*step;
  if(r.left<=.00001)p.reversal=null;
  if(dt<=.00001)return;
 }
 const m=models[p.level],d=p.damage??intact;
 const handling=p.handlingLeft>0?combatSystem(p.level):null;
 if(p.handlingLeft>0)p.handlingLeft=Math.max(0,p.handlingLeft-dt);
 const submerged=inWater(p);
 if(submerged)u=diveControls(p,u);
 const wingLoss=Math.max(d.leftWing,d.rightWing);
 const stallSpeed=m.speed*(.44+.23*wingLoss+.07*d.hull+.055*Math.abs(Math.sin(p.bank)));
 const climbAngle=Math.sin(p.pitch);
 const recovering=Number.isFinite(u.pitchTarget)?Math.sin(u.pitchTarget)<=.30:u.pitch<=0;
 if(submerged||climbAngle<=.10&&recovering)p.verticalStall=false;
 else if(climbAngle>=.96&&p.speed<stallSpeed*.90)p.verticalStall=true;
 const loss=submerged?0:Math.max(p.verticalStall?1:0,clamp((1-p.speed/(stallSpeed*(handling?.stall??1)))*2.7,0,1));
 p.stall=(p.stall??0)+(loss-(p.stall??0))*(-Math.expm1(-dt*(loss>0?2.9:2.1)));
 const authority=1-.92*p.stall;
 // For a human, `u.bank` is the commanded bank angle in radians (Pilot.steer
 // limits it to MAX_BANK). Bots keep their own gentler convention.
 const target=(p.bot?u.turn*.95:clamp(u.bank,-MAX_BANK,MAX_BANK))+damageBankBias(p);
 p.bank=wrapAngle(p.bank+approach(wrapAngle(target-p.bank),m.rollRate*(u.rolling?1.55:1)*authority*damagedResponse(.50*wingLoss),dt));
 // A barrel roll owns the visible bank. Use the bank A/D would normally
 // command for yaw response, so steering strength does not disappear as the
 // aircraft passes through inverted attitudes.
 const turnBank=u.rolling&&u.turn?Math.sign(u.turn)*MAX_BANK:p.bank;
 p.yaw=wrapAngle(p.yaw+turnVelocity(p,u.turn,turnBank)*(handling?.yaw??1)*(p.brakeLeft>0?1.8:1)*authority*dt*(submerged?.58:1));
 const pitchRate=m.pitchRate*(handling?.pitch??1)*authority*damagedResponse(.46*d.tail+.12*wingLoss);
 const rise=Number.isFinite(u.pitchTarget)?approach(wrapAngle(u.pitchTarget-p.pitch),pitchRate,dt):u.pitch*pitchRate*dt;
 const noseDown=p.verticalStall?Math.sign(Math.cos(p.pitch)||1)*Math.max(.70,Math.abs(Math.cos(p.pitch))):Math.cos(p.pitch);
 p.pitch=wrapAngle(p.pitch+rise-(p.verticalStall?1.05:.60)*p.stall*dt*noseDown);
 p.bank=wrapAngle(p.bank+dt*p.stall*(d.leftWing-d.rightWing)*.8);
 p.power=p.bot?u.throttle:clamp(p.power+u.throttle*dt*.7,-1,1);
 const wetDrive=p.level===13&&p.rainDrive;
 const cleanSpeed=m.speed+p.power*(p.power>0?m.topSpeed-m.speed:m.speed*.46);
 p.enginePhase=d.engine>=ENGINE_STUTTER_AT?((p.enginePhase??0)+dt*(3.1+2.0*d.engine))%(Math.PI*2):0;
 const climbLoad=submerged?0:clamp((Math.sin(p.pitch)-.85)/.145,0,1);
 const engineFactor=engineOutput(p)*(p.dragged?.61:1);
 const climbDrive=p.verticalStall?0:1-climbLoad;
 const boosted=p.boost>0&&(p.boost>.95||p.boost<.65),braking=p.brakeLeft>0;
 if(braking)p.brakeLeft=Math.max(0,p.brakeLeft-dt);
 if(p.boost>0)p.boost=Math.max(0,p.boost-dt);
 const speed=(submerged?Math.max(66,Math.min(146,cleanSpeed*.30)):braking?m.speed*.60:boosted?Math.max(cleanSpeed+p.speed*.18,m.topSpeed*1.16):cleanSpeed)*(wetDrive?1.18:1)*(1+.012*p.mods[2])*engineFactor*climbDrive*damagedResponse(.075*wingLoss+.045*d.hull);
 const change=(speed-p.speed)*(-Math.expm1(-dt*(submerged?3.2:1.06)));
 const engineOff=engineFactor===0;
 if(engineOff&&!submerged){
  // With the motor stopped, momentum is exchanged for height and lost to drag.
  const drag=.06*p.speed+.0012*p.speed*p.speed;
  p.speed=Math.max(0,p.speed+(-9.81*Math.sin(p.pitch)-drag)*dt);
 }else{
  p.speed+=clamp(change*(boosted?3.5:1),-m.accel*(braking?3.5:1.28)*dt,m.accel*engineFactor*dt*(boosted?3.4:wetDrive?1.35:1));
  if(!submerged)p.speed=Math.max(0,p.speed+9.81*(p.stall*Math.max(0,-Math.sin(p.pitch))-climbLoad*Math.max(0,Math.sin(p.pitch)))*dt);
 }
 const sinkTarget=p.stall*(38+.19*m.speed)+(engineOff?12:0)+(p.verticalStall?16:0);
 const sink=p.sink??0;
 // Loss of lift accelerates the fall instead of snapping to a downward speed.
 p.sink=submerged?0:Math.max(0,sink+clamp((sinkTarget-sink)*(-Math.expm1(-dt*1.5)),-18*dt,9.81*dt));
 const v=flightVelocity(p);p.x+=v[0]*dt;p.y+=v[1]*dt;p.z+=v[2]*dt;
 if(p.rushLeft>0)p.rushLeft=Math.max(0,p.rushLeft-dt);
 if(m.amphibious)advanceDive(p);
}
export function applyControl(p,d){
 const next=control(d);
 if(Number.isSafeInteger(d.reload)&&d.reload>(p.lastReloadRequest??0)){
  p.lastReloadRequest=d.reload;if(!p.dead)p.reloadRequested=true;
 }
 if(Number.isSafeInteger(d.secondary)&&d.secondary>(p.lastSecondaryRequest??0)){
  p.lastSecondaryRequest=d.secondary;
  if(!p.dead)p.quickRequested=true;
 }
 if(Number.isSafeInteger(d.decoy)&&d.decoy>(p.lastDecoyRequest??0)){
  p.lastDecoyRequest=d.decoy;
  if(!p.dead)p.deployDecoy=true
 }
 if(Number.isSafeInteger(d.skill)&&d.skill>(p.lastSkillRequest??0)){
  p.lastSkillRequest=d.skill;
  const system=combatSystem(p.level);
  if(!p.dead&&system&&!system.passive)p.deploySkill=true;
 }
 if(!next.seq||next.seq>(p.input.seq||0))p.input=next;
}
function surfaceIntersection(start,end){
 const terrain=terrainIntersection(start,end),solid=obstacleHit(start,end);
 return solid&&(!terrain||solid.t<terrain.t)?solid:terrain;
}
function terrainIntersection(start,end){
 const dx=end.x-start.x,dy=end.y-start.y,dz=end.z-start.z;
 if(dy<0&&start.y>=0&&end.y<=0){
  const t=-start.y/dy,x=start.x+t*dx,z=start.z+t*dz;
  // A coastline cliff may stand between a dry starting point and the water.
  if(ground(x,z)<0&&ground(start.x,start.z)<0)return {t,x,z,y:0,water:true};
 }
 const floor=(t)=>Math.max(0,ground(start.x+t*dx,start.z+t*dz));
 if(end.y>floor(1))return null;
 let low=0,high=1;
 for(let i=0;i<9;i++){const t=(low+high)/2;if(start.y+dy*t>floor(t))low=t;else high=t}
 const x=start.x+dx*high,z=start.z+dz*high,height=ground(x,z);
 return {t:high,x,z,y:Math.max(0,height),water:height<0}
}
function proximityHit(s,end,p,start,radius){
 const x=s.x-start.x,y=s.y-start.y,z=s.z-start.z;
 const vx=end.x-p.x-x,vy=end.y-p.y-y,vz=end.z-p.z-z;
 const t=clamp(-(x*vx+y*vy+z*vz)/(vx*vx+vy*vy+vz*vz||1),0,1);
 return (x+t*vx)**2+(y+t*vy)**2+(z+t*vz)**2<=radius**2?{...hullStrike,t,near:true}:null
}

function stopAtTerrain(a,b){
 const solid=obstacleHit(a,b);
 const steps=Math.max(1,Math.ceil(rangeBetween(a,b)/90));
 for(let i=1;i<=steps;i++){
  const f=i/steps,x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f,z=a.z+(b.z-a.z)*f;
  if(solid&&solid.t<=f)return solid;
  if(y<=Math.max(0,ground(x,z))+1)return {x,y,z};
 }
 return b;
}

function botControl(p,traffic,now){
 const self=traffic.get(p.id);
 let target=null,targetDistance=Infinity,trafficThreat=null,soonest=Infinity,pursuer=null;
 for(const neighbor of traffic.values()){
  if(neighbor===self||neighbor.dead)continue;
  const x=neighbor.x-self.x,y=neighbor.y-self.y,z=neighbor.z-self.z;
  const range=Math.hypot(x,y,z),weighted=range*(neighbor.bot?1.28:1)*(p.level>=8?1+Math.min(1,Math.abs(p.level-neighbor.level)*.086):1);
  if(!levelProtected(p.level,neighbor.level)&&!sameTeam(p,neighbor)&&weighted<targetDistance&&!belowSurface(neighbor)&&cloakVisible(neighbor,range)&&!obstacleHit(p,neighbor)){target=neighbor;targetDistance=weighted}
  if(p.level>=7&&range>60&&range<360&&neighbor.target===p.id&&
   (x*self.vx+y*self.vy+z*self.vz)<-range*self.speed*.55)pursuer=neighbor;
  if(range>220+2.6*(self.speed+neighbor.speed))continue;
  const vx=neighbor.vx-self.vx,vy=neighbor.vy-self.vy,vz=neighbor.vz-self.vz;
  const closing=-(x*vx+y*vy+z*vz),relativeSpeed2=vx*vx+vy*vy+vz*vz;
  if(closing<=0||relativeSpeed2<=1)continue;
  const time=closing/relativeSpeed2;
  const margin=24+Math.min(29,Math.sqrt(relativeSpeed2)*.055);
  if(time>2.6||time>=soonest||Math.hypot(x+vx*time,y+vy*time,z+vz*time)>margin)continue;
  trafficThreat={x:x+vx*time,z:z+vz*time};soonest=time
 }
 if(trafficThreat){
  if(!(p.avoidUntil>now)){
   const side=trafficThreat.x*Math.cos(p.yaw)-trafficThreat.z*Math.sin(p.yaw);
   p.avoidTurn=side< -8?.93:-.93
  }
  p.avoidUntil=now+.90
 }
 let input=p.input;
 if(p.avoidUntil>now){
  input={turn:p.avoidTurn,pitchTarget:.06,throttle:-.64,fire:false,weapon:0}
 }else if(target){
  const range=rangeBetween(target,p),kit=loadouts[p.level],payload=kit[1];
  const reach=payload?.range??0;
  let slot=payload&&range>(p.level===1?150:230)&&range<(reach||550)?1:0;
  if(payload?.kind==='surface')slot=range<1050&&ground(p.x+self.vx*.28,p.z+self.vz*.28)<-2?1:0;
  if(payload?.pattern==='tide')slot=range<payload.range?1:0;
  if(slot&&p.specialReady>now+.15)slot=0;
  const w=kit[slot],lead=p.level>=3&&w.kind==='gun'?Math.min(.62,range/(w.speed+p.speed))*.78:0;
  const x=target.x+target.vx*lead-p.x,z=target.z+target.vz*lead-p.z,y=target.y+target.vy*lead-p.y;
  const turn=wrapAngle(Math.atan2(-x,-z)-p.yaw),pitch=wrapAngle(Math.atan2(y,Math.hypot(x,z))-p.pitch);
  const reachWeapon=w.kind==='gun'?Math.min(1250,(w.speed+p.speed)*w.life):w.range;
  input={turn:clamp(turn*1.65,-.90,.90),pitch:clamp(pitch*2,-.8,.8),throttle:range>620?.68:-.24,
   fire:Math.abs(turn)<.19&&Math.abs(pitch)<.15&&range<reachWeapon,weapon:slot};
  if(!(p.skillReady>now)){
   const kind=combatSystem(p.level)?.kind;
   const maneuver=['flaps','brake','reverse'].includes(kind);
   if(maneuver?pursuer||range<450&&Math.abs(turn)>1.3:kind==='sweep'?range<=1500:kind==='breach'?belowSurface(p):
      kind==='dash'?range>800&&range<1500:['belt','sight','shell','seeker','intercept','rack','overload'].includes(kind)&&input.fire)p.deploySkill=true;
  }
  if(pursuer&&!input.fire){
   const side=(pursuer.x-p.x)*Math.cos(p.yaw)-(pursuer.z-p.z)*Math.sin(p.yaw);
   input.turn=side>0?-1:1;input.pitch=Math.max(.22,input.pitch);input.throttle=.85;
  }
  if(payload?.pattern==='ram'&&range<payload.range&&!(p.specialReady>now)){input.weapon=1;input.fire=true}
  if(p.chargeUntil>now)input.weapon=1;
 }
 const floor=Math.max(0,ground(p.x,p.z),ground(p.x+self.vx*.85,p.z+self.vz*.85),ground(p.x+self.vx*1.7,p.z+self.vz*1.7));
 if(p.y+Math.min(0,self.vy)*1.7<floor+50)return {...input,pitchTarget:.31,fire:false};
 return input
}

// Sides start apart: red to the north, blue to the south, each in a loose grid
// so the opening seconds are a head-on pass rather than a furball. Seat index
// drives the grid, which keeps teammates from spawning inside each other.
function teamSpawn(p,planes,seed){
 const side=Object.values(planes).filter(q=>q.team===p.team&&q!==p).length;
 const sign=p.team==='blue'?1:-1;
 const columns=5,spacingX=150,spacingZ=170;
 const col=side%columns,row=Math.floor(side/columns);
 const limit=HALF-700;
 const x=clamp((col-(columns-1)/2)*spacingX+(Math.random()-.5)*60,-limit,limit);
 const z=clamp(sign*(limit*.60+row*spacingZ)+(Math.random()-.5)*70,-limit,limit);
 const yaw=p.team==='blue'?Math.PI:0;
 const y=Math.max(0,ground(x,z),ground(x-Math.sin(yaw)*420,z-Math.cos(yaw)*420))+430+row*70;
 return {x,y,z,yaw,turn:0};
}
function randomAirspace(p,planes){
 const limit=HALF-650,traffic=Object.values(planes);
 let spot;
 for(let attempt=0;attempt<12;attempt++){
  const x=(Math.random()*2-1)*limit,z=(Math.random()*2-1)*limit,yaw=(Math.random()*2-1)*Math.PI;
  const dx=-Math.sin(yaw),dz=-Math.cos(yaw);
  const y=Math.max(0,ground(x,z),ground(x+dx*380,z+dz*380),ground(x+dx*760,z+dz*760))+245+Math.random()*245;
  spot={x,y,z,yaw};
  if(!traffic.some(q=>q!==p&&!q.dead&&Math.hypot(q.x-x,q.y-y,q.z-z)<210))break;
 }
 return spot;
}
export const MATCH_SPAWN_DISTANCE=900;
export function separatedSpawn(p,planes){
 const limit=HALF-1000,traffic=Object.values(planes).filter(q=>q!==p&&!q.dead&&Number.isFinite(q.x)&&Number.isFinite(q.z));
 let best=null,clearance=-1;
 const consider=(x,z)=>{
  const distance=traffic.reduce((min,q)=>Math.min(min,Math.hypot(q.x-x,q.z-z)),Infinity);
  if(distance>clearance){best={x,z};clearance=distance;}
 };
 for(let i=0;i<32;i++){consider((Math.random()*2-1)*limit,(Math.random()*2-1)*limit);if(clearance>=MATCH_SPAWN_DISTANCE)break;}
 if(clearance<MATCH_SPAWN_DISTANCE)for(let x=-limit;x<=limit;x+=900)for(let z=-limit;z<=limit;z+=900)consider(x,z);
 const {x,z}=best;
 const yaw=Math.atan2(x,z)+(Math.random()-.5)*.8;
 const dx=-Math.sin(yaw),dz=-Math.cos(yaw);
 const y=Math.max(0,ground(x,z),ground(x+dx*800,z+dz*800),ground(x+dx*1600,z+dz*1600))+430+Math.random()*170;
 return {x,y,z,yaw};
}
export class Arena{
 constructor({open=false,duel=false,mode=null}={}){this.duel=duel;this.open=open||duel;this.mode=mode;this.teamSize=mode?.teamSize??0;this.progression=mode?.progression!==false;this.flatLevel=mode?.flatLevel??null;this.seating=0;this.teams={red:0,blue:0};this.planes=Object.create(null);this.shots=[];this.feed=[];this.waterEvents=[];this.decoyEvents=[];this.combatEvents=[];this.wells=[];this.devices=[];this.debris=[];this.waterId=0;this.t=0;this.seq=0;this.id=0}
 add(id,name,bot=false,base="cape",aircraft=1,team=null){
  if(this.planes[id])return;
  // Free-for-all pins everyone to the same airframe so tiers cannot decide a
  // fight before it starts.
  const level=this.flatLevel??(this.open?availableLevel(aircraft):1);
  // Without an explicit side, alternate seats so a 10v10 fills evenly.
  const side=this.teamSize?team??(this.seating++%2?'blue':'red'):null;
  const p={id,base:fieldById(base).id,name:String(name||'飞行员').slice(0,14),bot,level,peakLevel:level,team:side,kills:0,progress:0,mods:[0,0,0],points:0,fired:0,deaths:0,streak:0,best:0,lock:0,target:null,hits:0,input:control(),dead:0};
  this.planes[id]=p;this.spawn(p);return p
 }
 changeAircraft(p,level){
  if(!this.open||p.bot||this.planes[p.id]!==p||!Number.isInteger(level)||level<1||level>=models.length||p.level===level)return false;
  const recovering=inWater(p);
  const position=p.dead?null:{x:p.x,y:recovering?Math.max(14,p.y):p.y,z:p.z,yaw:p.yaw,pitch:recovering?Math.max(.10,p.pitch):p.pitch,bank:p.bank,power:p.power};
  this.devices=this.devices.filter(d=>d.owner!==p.id);
  p.level=level;p.peakLevel=Math.max(p.peakLevel,level);resetUpgrade(p);this.spawn(p,!position);
  if(position)Object.assign(p,position,{safe:0});
  p.input=control({bank:p.bank,pitchTarget:p.pitch,seq:p.input.seq});
  return true;
 }
 spawn(p,reviving=false){let human=Object.values(this.planes).find(a=>a!==p&&!a.bot&&!a.dead);
 if(p.bot&&!this.open)this.scaleBot(p,true);
 const initial=spawnAt(fieldById(p.base)),i=this.id++;
 if(this.mode?.spawnShield)Object.assign(p,separatedSpawn(p,this.planes));
 else if(this.teamSize)Object.assign(p,teamSpawn(p,this.planes,this.id++));
 else if(this.duel)Object.assign(p,duelSpawn(this.planes,p));
 else if(reviving||p.bot&&Number(p.id.slice(3))>=8)Object.assign(p,randomAirspace(p,this.planes));
 else if(p.bot&&human){
  const angle=i*2.39996,radius=430+(i%4)*135;
  p.x=clamp(human.x+Math.sin(angle)*radius,-HALF+100,HALF-100);
  p.z=clamp(human.z+Math.cos(angle)*radius,-HALF+100,HALF-100);
  p.y=Math.min(3100,Math.max(ground(p.x,p.z)+120,human.y+60+(i%5)*38));
  p.yaw=human.yaw+Math.sin(angle)*.88;
 }
 else{Object.assign(p,initial);p.x+=Math.sin(i*2.4)*32;p.y+=i%5*5}
 p.wreck=null;p.damage=freshDamage();p.enginePhase=0;p.lastHit=null;p.lastHitBy=null;p.lastHitAt=null;p.activeSlot=0;p.target=null;p.lock=0;p.pitch=0;p.bank=0;p.power=0;p.speed=models[p.level].speed;p.hp=maxHP(p);p.cool=1;p.safe=this.mode?.spawnShield??2;p.dead=0;p.avoidUntil=0;resetDefense(p)}
 scaleBot(p,spawning){
  if(this.flatLevel!==null)return;
  const humans=Object.values(this.planes).filter(v=>!v.bot);
  const top=Math.max(0,...humans.map(v=>v.level));
  const bands=[.12,.24,.34,.45,.51,.58,.64,.73,.89,.94,.97,1];
  const slot=Number(p.id.replace('bot',''))%bands.length;
  const target=Math.min(this.mode?.maxLevel??MAX_LEVEL,Math.round(top*(bands[slot]??.6)));
  if(target<=p.level)return;
  if(!spawning&&(p.dead||p.threat||p.lastHit&&this.t-p.lastHit.t<8||p.lastFireAt>this.t-4||
      humans.some(v=>!v.dead&&(v.target===p.id||rangeBetween(v,p)<800))))return;
  const healthFraction=Number.isFinite(p.hp)?p.hp/maxHP(p):1;
  p.level=target;p.peakLevel=Math.max(p.peakLevel??0,target);resetUpgrade(p);resetDefense(p);
  p.hp=maxHP(p)*healthFraction;p.activeSlot=0;p.lock=0;p.target=null;p.sightWeapon=null;
 }
 event(s,type,args){this.feed.unshift([++this.seq,s,type,args,this.t]);this.feed.length=Math.min(5,this.feed.length)}
 combat(kind,style,points,radius=0,duration=.50,detail){
  this.combatEvents.push({id:++this.id,t:this.t,kind,style,points,radius,duration,...detail});
  if(this.combatEvents.length>40)this.combatEvents.shift();
 }
 tickSystems(p,dt){
  if(p.dead)return;
  const system=combatSystem(p.level);
  if(p.level===13){
   const {mode}=environmentAt(this.t);p.rainDrive=mode==='rain'||mode==='storm';
  }
  if(p.dive&&!models[p.level].amphibious){
   if(p.y<1)p.y=14;
   p.dive=null;p.skillUntil=0;
  }
  if(!(p.skillUntil>this.t)){
   p.cloaked=false;
   if(!system?.passive){p.shield=0;p.shieldArmed=false}
   if(p.dive?.phase==='ready')p.dive=null;
  }
  if(p.cloakStarts&&p.cloakStarts<=this.t){
   p.cloakStarts=0;
   p.cloaked=true;
   for(const shot of this.shots){
    if(shot.track===p.id)shot.track=null;
    if(shot.resume?.id===p.id)shot.resume=null;
   }
  }
  if(p.level===18&&!(p.hiveNext>this.t)){
   launchHive(this,p,p.hiveNext==null?stationsPerShell:12);
   p.hiveNext=this.t+6;
  }
  if(system?.passive){
   const cap=shieldCapacity(p.level,maxHP(p));
   if(!p.shieldArmed){p.shield=cap;p.shieldArmed=true}
   else if(this.t-(p.shieldHitAt??-10)>=4)p.shield=Math.min(cap,p.shield+dt*cap/8);
  }
  if(p.phaseJump&&p.phaseJump.at<=this.t){
   const {x,y,z}=p.phaseJump;Object.assign(p,{x,y,z,phaseJump:null});
  }
  if(p.blackout){
   if(this.t<p.blackout.until){p.deploySkill=false;return}
   p.blackout=null;
  }
  const requested=p.deploySkill||p.bot&&(p.threat===3&&['shield','cloak','jam','breakturn'].includes(system?.kind)||system?.kind==='repair'&&p.hp<maxHP(p)*.65);
  p.deploySkill=false;
  if(requested&&system&&!system.passive&&!(p.skillReady>this.t)){
   const kind=system.kind;
   if(kind==='overload'){
    if(p.chargeArmed||p.skillUntil>this.t)return;
    p.chargeArmed=true;return;
   }
   if(kind==='breach'){
    if(!inWater(p)||!belowSurface(p))return;
    const start={x:p.x,y:3,z:p.z};
    const targets=Object.values(this.planes).filter(q=>!levelProtected(p.level,q.level)&&q!==p&&!q.dead&&q.safe<=0&&!q.cloaked&&q.y>3&&rangeBetween(start,q)<=2400&&stopAtTerrain(start,q)===q)
     .sort((a,b)=>rangeBetween(start,a)-rangeBetween(start,b)).slice(0,3);
    if(!targets.length)return;
    const w={...loadouts[8][1],label:system.label[0],en:system.label[1],ports:[[0,0,0]],damage:350,speed:1220,steer:4.2,life:5};
    const basis=weaponBasis(p,forward(p));
    for(let i=0;i<3;i++){
     const lane=i-1,target=targets[i%targets.length];
     const [shot]=missileVolley({...p,volleyIndex:1},w,basis,target,this.t,()=>++this.id);
     Object.assign(shot,{x:p.x+lane*3*Math.cos(p.yaw),y:p.y,z:p.z-lane*3*Math.sin(p.yaw),v:[lane*37*Math.cos(p.yaw),320,-lane*37*Math.sin(p.yaw)],rising:true});this.shots.push(shot);
    }
   }
   if(kind==='sweep'){
    const targets=Object.values(this.planes).filter(q=>!levelProtected(p.level,q.level)&&q!==p&&!q.dead&&q.safe<=0&&!q.cloaked&&!belowSurface(q)&&rangeBetween(p,q)<=1500&&stopAtTerrain(p,q)===q)
     .sort((a,b)=>rangeBetween(p,a)-rangeBetween(p,b)).slice(0,4);
    if(!targets.length){p.sweepEmptyAt=this.t;return}
    const basis=weaponBasis(p,forward(p));
    for(const [i,target] of targets.entries()){
     const from=portPosition(p,basis,[(i%2?1:-1)*5,(i<2?1:-1)*1.8,0]);
     const guard=this.blockBeam(from,target,p.id);
     this.combat('ray','bluePlasma',[pointOf(from),pointOf(guard?.impact??target)],0,.4,{owner:p.id,target:target.id});
     if(guard||target.reversal)continue;
     const outcome=this.strike(target,p,hullStrike,100*(1+.015*p.mods[1]),0,attackOrigin(p,{label:system.label[0],en:system.label[1]}));p.hits++;
     if(!target.dead&&outcome!=='phased'&&outcome!=='water-blocked'){target.blackout={v:flightVelocity(target).slice(),until:this.t+3};target.burst=null;target.quickCharge=false;target.chargeUntil=0;target.quickUntil=0;target.skillUntil=0;}
    }
    if(p.level!==14)return;
   }
   p.skillUntil=this.t+system.duration;
   if(system.yaw)p.handlingLeft=system.duration;
   if(['belt','brake','reverse'].includes(kind)){
    p.ammo[0]=loadouts[p.level][0].capacity;p.reloadAt[0]=0;p.cool=0;
   }
   if(['rack','dash','shield'].includes(kind)){p.specialReady=0;p.rackHalf=false}
   if(kind==='repair'||kind==='bulkhead'){
    p.hp=Math.min(maxHP(p),p.hp+maxHP(p)*(kind==='repair'?.25:.15));
    if(kind==='repair')for(const part of ['engine','leftWing','rightWing'])p.damage[part]*=.5;
   }
   if(kind==='breakturn')this.deploy(p,true);
   if(kind==='jam'){
    for(const shot of this.shots){
     if(shot.track===p.id)shot.track=null;
     if(shot.resume?.id===p.id)shot.resume=null;
    }
   }
   p.skillReady=this.t+system.cooldown;
   if(system.kind==='brake')p.brakeLeft=system.duration;
   if(system.kind==='dash')p.boost=system.duration;
   if(system.kind==='shield')p.shield=shieldCapacity(p.level,maxHP(p));
   if(system.kind==='reverse'){
    p.reversal={duration:system.duration,left:system.duration,direction:forward(p),side:Math.sign(p.bank)||1,
     yaw:p.yaw,pitch:p.pitch,bank:p.bank,speed:Math.max(p.speed,20)};
   }
   if(system.kind==='cloak'){
    p.cloakStarts=this.t+.16;p.skillUntil+=.16;launchHive(this,p,16);
   }
  }
  p.dragged=!(system?.kind==='dash'&&p.skillUntil>this.t)&&this.wells.some(w=>!levelProtected(w.level??this.planes[w.owner]?.level,p.level)&&w.owner!==p.id&&rangeBetween(w,p)<w.radius);
 }
 strike(p,shooter,contact,damage,bypass=0,source){
  // Team modes have no friendly fire, so a stray round from a teammate is
  // ignored rather than scoring against your own side.
  if(this.mode?.spawnShield&&(p.safe>0||shooter?.safe>0))return;
  if(shooter&&sameTeam(shooter,p))return;
  if(p.reversal||p.phaseJump||levelProtected(source?.level??shooter?.level,p.level))return;
  damage*=1-.015*(p.mods[4]??0);
  if(p.level===13&&p.rainDrive&&damage>0&&this.t>=(p.waterReady??0)){
   p.waterReady=this.t+.5;return 'water-blocked';
  }
  if(p.level===17&&damage>0){
   if(p.phaseLife!==p.deaths){p.phaseLife=p.deaths;p.phaseCharges=PHASE_CHARGES}
   if(p.phaseCharges>0){p.phaseCharges--;p.phaseFlashUntil=this.t+.38;return 'phased'}
  }
  if(p.level===16)p.shieldHitAt=this.t;
  const blocked=Math.min(p.shield??0,damage*(p.level===16?1:1-bypass));
  if(blocked){
   p.shield-=blocked;
   if(!p.shield&&p.level===16){
    const x=(Math.random()-.5)*(HALF-500)*2,z=(Math.random()-.5)*(HALF-500)*2,y=Math.max(ground(x,z)+350,450+Math.random()*1650);
    p.phaseJump={x,y,z,at:this.t+.9};
    this.combat('phase-beacon','bluePlasma',[[x,y,z]],55,.9,{owner:p.id});damage=blocked;
   }
   const incoming=shooter?towards(p,shooter):forward(p);
   this.combat('shield','pulse',[pointOf(p)],models[p.level].span+1,.32,{owner:p.id,yaw:Math.atan2(incoming[0],incoming[2]),pitch:-Math.asin(incoming[1])});
  }
  if(p.cloaked||p.cloakStarts)p.skillUntil=0;
  p.cloaked=false;p.cloakStarts=0;
  damage-=blocked;if(damage<=.001)return;
  // Remember who last hurt this aircraft, so a crash a few seconds later still
  // credits the attacker rather than counting as a plain accident.
  if(shooter&&shooter!==p)recordHit(p,shooter,this.t);
  damageAt(p,contact,damage,maxHP(p),this.t);
  const cause=contact.critical==='pilot'?'pilot':contact.critical==='fuel'&&Math.random()<FUEL_BURST_CHANCE?'fuel':'';
  if(cause||p.hp<=0)this.die(p,shooter,cause,contact,source);
 }
 // Use the same live escort triangles for instantaneous beams and moving rounds.
 blockBeam(start,end,owner,shells){
  if(!this.devices.some(d=>d.kind==='hive'&&d.owner!==owner&&d.units>0))return null;
  let first=Infinity,node=null;
  for(const shell of (shells??droneContacts(this).shells).values()){
   if(shell.owner.id===owner||!proximityHit(start,end,shell.owner,shell.owner,shell.radius))continue;
   for(const [i,j,k] of hiveMesh(shell.extent).faces){
    const a=shell.nodes[i],b=shell.nodes[j],c=shell.nodes[k];
    if(!a||!b||!c)continue;
    const hit=hitShellFace(start,end,a,b,c,first);
    if(hit){first=hit.t;node=hit.node}
   }
  }
  if(!node)return null;
  const impact={x:start.x+(end.x-start.x)*first,y:start.y+(end.y-start.y)*first,z:start.z+(end.z-start.z)*first};
  const d=node.d,index=d.stations.indexOf(node.station);
  if(index>=0){
   if(index===d.units-1){d.mode='escort';d.next=this.t+.6}
   d.stations.splice(index,1);d.units--;
   this.combat('hive-guard','ion',[pointOf(node),pointOf(impact)],3,.32,{owner:d.owner});
  }
  return {impact,owner:d.owner};
 }
 interceptors(p){
  return this.shots.filter(s=>!s.spent&&s.track===p.id&&rangeBetween(s,p)<620).sort((a,b)=>rangeBetween(a,p)-rangeBetween(b,p)).slice(0,2);
 }
 emit(p,target,w,all,f,intercepts){
  const damage=w.damage*(1+.015*p.mods[1]);
  const from={x:p.x+f[0]*6,y:p.y+f[1]*6,z:p.z+f[2]*6};
  if(intercepts.length){
   for(const s of intercepts){s.spent=true;this.combat('beam',w.energy,[pointOf(from),pointOf(s)]);}
   p.hits++;
   return;
  }
  if(!target||target.dead||levelProtected(p.level,target.level))return;
  const aimed=sightPoint(p,target);
  if(w.pattern==='intercept'||w.pattern==='chain'){
   if(rangeBetween(aimed,target)>18){this.combat('beam',w.energy,[pointOf(from),pointOf(stopAtTerrain(from,aimed))]);return}
   const points=[pointOf(from)],hit=new Set([p]);
   let current=target,origin=from;
   for(let i=0;current&&i<(w.pattern==='chain'?(w.jumps??3):1);i++){
    if(stopAtTerrain(origin,current)!==current)break;
    const guard=this.blockBeam(origin,current,p.id);if(guard){points.push(pointOf(guard.impact));break}
    const outcome=this.strike(current,p,hullStrike,damage*(w.falloff??.56)**i,w.bypass,attackOrigin(p,w));hit.add(current);points.push(pointOf(current));
    if(w.pattern==='chain'&&outcome!=='phased'&&outcome!=='water-blocked'){current.jammedUntil=this.t+1.25;current.target=null;current.lock=0;}
    origin=current;
    current=all.filter(a=>!levelProtected(p.level,a.level)&&!hit.has(a)&&!a.dead&&!a.cloaked&&a.safe<=0&&rangeBetween(origin,a)<(w.linkRange??485)&&stopAtTerrain(origin,a)===a)
     .sort((a,b)=>rangeBetween(origin,a)-rangeBetween(origin,b))[0];
   }
   if(hit.size>1)p.hits++;
   if(points.length>1)this.combat(w.pattern==='chain'?'chain':'beam',w.energy,points);
   return;
  }
  const [dx,dy,dz]=towards(from,aimed),wide=w.pattern==='shear';
  let end=stopAtTerrain(from,{x:from.x+dx*w.range,y:from.y+dy*w.range,z:from.z+dz*w.range});
  const guard=this.blockBeam(from,end,p.id);if(guard)end=guard.impact;
  const length=rangeBetween(from,end),hits=[],width=w.width??110;
  function waveRange(point){
   const x=point.x-from.x,y=point.y-from.y,z=point.z-from.z,along=x*dx+y*dy+z*dz;
   return along>=0&&along<=length&&Math.hypot(x-dx*along,y-dy*along,z-dz*along)<Math.min(width,25+along*(width/2340))?along:Infinity;
  }
  for(const a of all){
   if(levelProtected(p.level,a.level)||a===p||a.dead||a.safe>0||a.id===guard?.owner)continue;
   const along=(a.x-from.x)*dx+(a.y-from.y)*dy+(a.z-from.z)*dz;
   if(along<0||along>length)continue;
   const contact=wide?(Number.isFinite(waveRange(a))&&stopAtTerrain(from,a)===a?{...hullStrike,t:along/(length||1)}:null):
    aircraftIntersection({...from,kind:'gun',energy:w.energy},end,a);
   if(contact)hits.push({a,contact});
  }
  hits.sort((a,b)=>a.contact.t-b.contact.t);
  for(const [index,{a,contact}] of hits.entries())this.strike(a,p,contact,damage*Math.max(.34,.68**index),w.bypass??(wide?.47:0),attackOrigin(p,w));
  if(w.cutMissiles)for(const shot of this.shots){
   if(shot.owner!==p.id&&shot.track&&Number.isFinite(waveRange(shot))&&stopAtTerrain(from,shot)===shot){shot.track=null;shot.targetLife=null;}
  }
  if(hits.length)p.hits++;
  this.combat(wide?'shear':'beam',w.energy,[pointOf(from),pointOf(end)],wide?width:0);
 }
 burst(s,where,all,target){
  const radius=s.radius;
  const duration=s.pattern==='well'?(s.fieldLife??2.75):.66;
  if(s.pattern==='well')this.wells.push({...where,owner:s.owner,level:s.originWeapon?.level,radius,until:this.t+duration});
  this.combat(s.pattern,s.energy,[pointOf(where)],radius,duration);
  const shooter=this.planes[s.owner];
  for(const p of all){
   if(p.id===s.owner||p===target||p.dead||p.safe>0)continue;
   const spread=rangeBetween(where,p)/radius;
   if(spread<1&&stopAtTerrain(where,p)===p)this.strike(p,shooter,hullStrike,s.damage*(1-spread)*.52,0,s.originWeapon);
  }
 }
 die(p,k,cause='',contact=canopyShape,source){
  if(p.dead)return;
  p.hp=0;p.dead=3;p.deaths++;p.streak=0;p.target=null;p.lock=0;
  const floor=ground(p.x,p.z),surface=floor<0?'water':'land';
  const blast=cause==='fuel'||cause==='collision';
  const carry=cause==='collision'?.36:blast?.66:1;
  p.wreck={stage:blast?'breakup':'fall',cause,level:p.level,surface,age:0,impactTime:null,fall:Math.min(-6,Math.sin(p.pitch)*p.speed*carry),horizontal:Math.cos(p.pitch)*p.speed*carry,spin:p.bank<0?-1:1};
  if(source)p.wreck.attacker=source;
  if(cause==='pilot')p.wreck.canopy={x:contact.x,y:contact.y,z:contact.z};
  p.peakLevel=Math.max(p.peakLevel??0,p.level);
  p.progress=0;
  if(blast)p.wreck.burst={x:p.x,y:p.y,z:p.z};
  if(cause!=='obstacle'&&p.y<=Math.max(floor,0)+1.8)this.impact(p);
  if(k&&sameTeam(k,p))k=null;
  // A crash, a midair collision or a fuel burst still belongs to whoever was
  // shooting at this aircraft a moment ago. Resolve that before scoring so a
  // plain accident is not the only outcome.
  let attributed=false;
  if(!k){
   const claim=killerIdOf(p,this.t);
   if(claim){
    const attacker=this.planes[claim];
    if(attacker&&attacker!==p&&!sameTeam(attacker,p)){
     k=attacker;attributed=true;
    }
   }
  }
  if(k)this.creditKill(k,p,{cause,surface,source,attributed});
  else if(cause!=='collision')this.event(p.name+(cause==='fuel'?' 油箱爆炸':cause==='pilot'?' 驾驶舱遭致命命中':surface==='water'?' 落水':' 触地坠毁'),'crash',[pilotInfo(p),cause||surface])
 }

 // Scores a kill for `k` against `p`. Kept apart from die() because a pilot who
 // leaves the airspace also has to award the kill owed to whoever last hit them,
 // and both paths must score identically.
 creditKill(k,p,{cause='',surface='land',source=null,attributed=false,departed=false}={}){
  if(!k||k===p||sameTeam(k,p))return 0;
  if(!k.dead){k.streak++;k.best=Math.max(k.best,k.streak)}
  const attacker={...pilotInfo(k),level:source?.level??k.level},victim=pilotInfo(p);
  let experience=0;
  // Free-for-all and open mode are scored by plain eliminations. Modes that
  // keep tier progression still credit the side, so the scoreboard works in
  // every team mode.
  if(this.open||!this.progression)k.kills++;
  else experience=promote(k,p.wreck?.level??p.level,this.mode?.maxLevel??MAX_LEVEL);
  if(this.teamSize&&k.team)this.teams[k.team]=(this.teams[k.team]??0)+1;
  k.recentKills=[...(k.recentKills??[]).slice(-63),{count:k.kills,attacker,victim,xp:experience,perk:this.open?null:k.lastPerk,source}];
  const reason=departed?' · 离开空域':cause==='fuel'?' · 油箱爆炸':cause==='pilot'?' · 座舱击穿':cause==='collision'?' · 空中相撞':cause==='obstacle'?' · 撞击地物':surface==='water'?' · 落水':' · 坠毁';
  // When the kill comes from an earlier hit rather than the final blow, say so,
  // so the feed does not claim someone shot the aircraft down just now.
  const credit=attributed&&!departed?' · 一分钟内曾中弹':'';
  this.event(attacker.name+' [Lv.'+attacker.level+'] 击落 '+victim.name+' [Lv.'+victim.level+']'+(source?.label?' · '+source.label:'')+reason+credit+(experience?' · +'+experience+' 经验':''),'kill',[attacker,victim,departed?'departure':cause||(attributed?surface:'weapon'),experience,source?.en??source?.label]);
  return experience;
 }

 // A pilot left the airspace. If somebody hit them inside the credit window,
 // that attacker gets the kill; otherwise the departure is silent.
 depart(id){
  const p=this.planes[id];
  if(!p)return false;
  const claim=p.dead?null:killerIdOf(p,this.t);
  let scored=false;
  if(claim){
   const attacker=this.planes[claim];
   if(attacker&&attacker!==p&&!sameTeam(attacker,p)){
    this.creditKill(attacker,p,{departed:true,attributed:true});
    scored=true;
   }
  }
  delete this.planes[id];
  return scored;
 }
 waterHit(kind,x,z,vx,vy,vz){
  const horizontal=Math.hypot(vx,vz)||1;
  const energy=kind==='aircraft'||kind==='dive'?clamp(.22+Math.hypot(vx,vy,vz)/540+Math.abs(vy)/220,.28,1):
   kind==='gun'?clamp(.12+Math.abs(vy)/1450,.12,.45):clamp(.44+Math.abs(vy)/1200,.44,.92);
  this.waterEvents.push({id:++this.waterId,t:this.t,x,z,kind,dx:vx/horizontal,dz:vz/horizontal,vy,energy});
  if(this.waterEvents.length>64)this.waterEvents.shift();
 }
 impact(p,solid=false){
  const height=ground(p.x,p.z),wreck=p.wreck;
  wreck.surface=!solid&&height<0?'water':'land';wreck.stage='impact';wreck.impactTime=this.t;
  const horizontal=wreck.horizontal;
  wreck.impactSpeed=Math.hypot(horizontal,wreck.fall);wreck.impactVertical=Math.abs(wreck.fall);
  if(wreck.surface==='land')this.combat('wreck-impact','land',[pointOf(p)],20,1.3,{vx:-Math.sin(p.yaw)*horizontal,vz:-Math.cos(p.yaw)*horizontal,vy:wreck.fall});
  if(wreck.surface==='water')this.waterHit('aircraft',p.x,p.z,-Math.sin(p.yaw)*horizontal,wreck.fall,-Math.cos(p.yaw)*horizontal);
  if(!solid)p.y=Math.max(0,height)+.45
 }
 fall(p,dt){
  if(this.mode?.singleLife&&p.dead<=.001)return;
  const w=p.wreck;w.age+=dt;
  if(w.stage!=='impact'){
   const start={x:p.x,y:p.y,z:p.z};
   w.fall-=dt*48;w.horizontal*=Math.exp(-dt*.13);p.x-=Math.sin(p.yaw)*w.horizontal*dt;p.z-=Math.cos(p.yaw)*w.horizontal*dt;
   p.y+=w.fall*dt;
   p.pitch=wrapAngle(p.pitch+clamp(wrapAngle(-1.42-p.pitch),-.66*dt,.66*dt));
   p.bank=wrapAngle(p.bank+w.spin*dt*2.8);
   const contact=surfaceIntersection(start,p);
   if(contact){Object.assign(p,{x:contact.x,y:contact.y,z:contact.z});this.impact(p,Boolean(contact.kind))}
   else if(w.age>2.45)w.stage='breakup'
  }else if(w.surface==='water'){
   p.y-=dt*2.8;
   p.pitch=wrapAngle(p.pitch+clamp(wrapAngle(-1.1-p.pitch),-.4*dt,.4*dt));
  }
  p.dead=Math.max(0,p.dead-dt);
  if(p.dead<=.0001){
   if(w.stage!=='impact'){
    this.debris.push({x:p.x,y:p.y,z:p.z,vx:-Math.sin(p.yaw)*w.horizontal,vy:w.fall,vz:-Math.cos(p.yaw)*w.horizontal});
   }
   if(this.mode?.singleLife){p.dead=.001;w.stage="breakup";return}
   this.spawn(p,true)
  }
 }
 collide(planes,starts){
  const contacts=[];
  for(let i=0;i<planes.length;i++){
   const a=planes[i];if(a.dead||a.safe>0)continue;
   for(let j=i+1;j<planes.length;j++){
    const b=planes[j];if(b.dead||b.safe>0)continue;
    const a0=starts.get(a.id),b0=starts.get(b.id),t=airframeContact(a,b,a0,b0);
    if(Number.isFinite(t))contacts.push({a,b,a0,b0,t})
   }
  }
  for(const {a,b,a0,b0,t} of contacts.sort((left,right)=>left.t-right.t)){
   if(a.dead||b.dead||a.reversal||b.reversal)continue;
   for(const [p,start] of [[a,a0],[b,b0]]){
    if(levelProtected((p===a?b:a).level,p.level))continue;
    p.x=start.x+(p.x-start.x)*t;p.y=start.y+(p.y-start.y)*t;p.z=start.z+(p.z-start.z)*t;
    this.die(p,null,'collision');p.wreck.other=pilotInfo(p===a?b:a)
   }
   this.event(a.name+' 与 '+b.name+' 空中相撞','collision',[pilotInfo(a),pilotInfo(b)])
  }
 }
 deploy(p,bonus=false){
  p.deployDecoy=false;
  if(p.level<DECOY_LEVEL||!bonus&&(!p.decoys||p.decoyReady>this.t))return;
  if(!bonus){p.decoys--;p.decoyReady=this.t+DECOY_COOLDOWN}
  const side=p.decoys%2?1:-1,dx=Math.cos(p.yaw)*side,dz=-Math.sin(p.yaw)*side;
  const {right,up}=weaponBasis(p,forward(p));
  const event={id:++this.id,t:this.t,x:p.x,y:p.y,z:p.z,dx,dz,velocity:flightVelocity(p),outward:right.map(n=>n*side),up};
  p.decoyWindow={t:this.t+.85,x:p.x+dx*17,y:p.y-6,z:p.z+dz*17};
  this.decoyEvents.push(event)
 }
 step(dt=DT){this.t+=dt;const all=Object.values(this.planes);
 if(!this.open&&!(this.nextScale>this.t)){
  this.nextScale=this.t+2;
  for(const p of all)if(p.bot)this.scaleBot(p,false);
 }
 this.wells=this.wells.filter(w=>w.until>this.t);
 this.combatEvents=this.combatEvents.filter(e=>this.t-e.t<e.duration);
 for(const p of all){if(this.mode?.spawnShield&&p.safe>0)p.deploySkill=false;this.tickSystems(p,dt);}
 while(this.waterEvents.length&&this.t-this.waterEvents[0].t>1)this.waterEvents.shift();
 while(this.decoyEvents.length&&this.t-this.decoyEvents[0].t>1.8)this.decoyEvents.shift();
 this.debris=this.debris.filter(w=>{
  w.vy-=dt*48;const end={x:w.x+w.vx*dt,y:w.y+w.vy*dt,z:w.z+w.vz*dt};
  const hit=surfaceIntersection(w,end);if(!hit){Object.assign(w,end);return true}
  if(hit.water)this.waterHit('aircraft',hit.x,hit.z,w.vx,w.vy,w.vz);
  else this.combat('wreck-impact','land',[pointOf(hit)],20,1.3,{vx:w.vx,vz:w.vz,vy:w.vy});return false
 });
 const starts=new Map(all.map(p=>{
  const [vx,vy,vz]=flightVelocity(p);
  // `team` has to travel with the traffic view, or a bot cannot tell a
  // teammate from an enemy and the sides merge into one furball.
  return [p.id,{x:p.x,y:p.y,z:p.z,vx,vy,vz,speed:p.speed,target:p.target,dead:p.dead,bot:p.bot,level:p.level,cloaked:p.cloaked,team:p.team}]
 }));
 for(const p of all){if(p.dead){this.fall(p,dt);continue}
 const u=p.bot?botControl(p,starts,this.t):p.input;
 const wasInWater=inWater(p),start=starts.get(p.id);
 moveAircraft(p,u,dt);
 const f=forward(p);
 if(this.duel){
  const limit=duelHalf-40;
  if(Math.abs(p.x)>limit){p.x=clamp(p.x,-limit,limit);p.yaw=Math.sign(p.x)*Math.abs(p.yaw)}
  if(Math.abs(p.z)>limit){p.z=clamp(p.z,-limit,limit);if(p.z*Math.cos(p.yaw)<0)p.yaw=wrapAngle(Math.PI-p.yaw)}
  if(Math.abs(p.y-duelHeight)>limit){p.y=clamp(p.y,duelHeight-limit,duelHeight+limit);p.pitch=p.y>duelHeight?-.25:.25;p.sink=0}
 }
 if(Math.abs(p.x)>HALF||Math.abs(p.z)>HALF){p.x=clamp(p.x,-HALF,HALF);p.z=clamp(p.z,-HALF,HALF);p.yaw=Math.atan2(p.x,p.z);p.pitch=.06}
 const floor=ground(p.x,p.z),diving=inWater(p),canSubmerge=diving&&floor<0;
 const broad=obstacleHit(start,p,models[p.level].span);
 if(broad&&!p.reversal){
  let hit=obstacleHit(start,p,1);
  const right=weaponBasis(p,f).right;
  for(const sign of [-1,1]){
   const offset=sign*models[p.level].span*.78;
   const tip=q=>({x:q.x+right[0]*offset,y:q.y+right[1]*offset,z:q.z+right[2]*offset});
   const contact=obstacleHit(tip(start),tip(p),1.25);
   if(contact&&(!hit||contact.t<hit.t))hit=contact;
  }
  if(hit){Object.assign(p,{x:hit.x,y:hit.y,z:hit.z});this.die(p,null,'obstacle');this.impact(p,true);continue}
 }
 p.y=Math.min(3200,p.y);if(!p.reversal&&p.y<=(canSubmerge?floor:Math.max(0,floor))+.8){
  const surface=canSubmerge?null:surfaceIntersection(start,p);
  if(surface)Object.assign(p,{x:surface.x,y:surface.y,z:surface.z});
  this.die(p);continue
 }
 const submerged=diving&&belowSurface(p),wasSubmerged=wasInWater&&belowSurface(start);
 if(submerged!==wasSubmerged){
  const entry=submerged&&surfaceIntersection(start,p);
  this.waterHit('dive',entry?.x??p.x,entry?.z??p.z,start.vx,submerged?-Math.abs(start.vy):Math.abs(f[1]*p.speed),start.vz);
  if(submerged){p.target=null;p.lock=0;p.burst=null;p.deployDecoy=false}
 }
 if(wasInWater&&!diving&&!p.bot)p.input={...p.input,pitchTarget:p.pitch,pitch:0};
 p.safe=Math.max(0,p.safe-dt);p.cool=Math.max(-dt,p.cool-dt);
 if(this.mode?.spawnShield&&p.safe>0){p.target=null;p.lock=0;p.missileSight=null;p.quickRequested=false;p.quickUntil=0;p.burst=null;p.deploySkill=false;continue;}
 if(p.blackout){p.quickRequested=false;p.reloadRequested=false;p.deployDecoy=false;continue}
 if(diving){p.deployDecoy=false;if(!p.quickRequested&&loadouts[p.level][u.weapon]?.pattern!=='tide')continue}
 if(p.bot&&p.threat===3&&p.decoys>0&&!(p.decoyReady>this.t)){
  p.deployDecoy=this.shots.some(s=>s.track===p.id&&rangeBetween(s,p)<175+7*p.level);
 }
 if(p.deployDecoy)this.deploy(p);
 if(p.decoyWindow?.t<this.t)p.decoyWindow=null;
 if(p.level===12&&p.chargeArmed&&(p.quickRequested||u.fire&&u.weapon===1)){
  p.chargeArmed=false;p.skillUntil=this.t+1.5+Math.random()*1.5;p.specialReady=0;
  p.reloadAt[1]=0;p.skillReady=this.t+combatSystem(12).cooldown;
 }
 const overloading=p.level===12&&p.skillUntil>this.t;
 const kit=activeLoadout(p,this.t),secondary=kit[1];
 if(!p.ammo||!p.reloadAt)resetArmament(p);
 for(let i=0;i<kit.length;i++)if(p.reloadAt[i]&&p.reloadAt[i]<=this.t){
  p.ammo[i]=kit[i].capacity;p.reloadAt[i]=0;
 }
 const primary=kit[0];
 if(primary.supply==='capacitor'&&this.t>=(p.energyRechargeAt??0))p.ammo[0]=Math.min(primary.capacity,p.ammo[0]+dt*primary.capacity*.42);
 if(p.reloadRequested){
  p.reloadRequested=false;
  if(!primary.supply&&p.ammo[0]<primary.capacity&&!p.reloadAt[0]){
   p.reloadAt[0]=this.t+primary.reload;p.burst=null;
  }
 }
 if(p.quickRequested){
  p.quickRequested=false;
  if(secondary&&!p.reversal&&!p.quickCharge&&!(p.specialReady>this.t)&&!p.reloadAt[1]&&(!diving||secondary.pattern==='tide'))
   p.quickUntil=this.t+(locksOn(secondary)?secondary.lockTime+1:.20);
 }
 if(secondary?.kind==='guided'&&!diving){
  const seeker=p.missileSight??={target:null,lock:0};
  if(p.lock>=1&&p.sightWeapon===kit[0].label&&kit[0].assist){
   Object.assign(seeker,{sightWeapon:p.sightWeapon,target:p.target,lock:p.lock,sightLife:p.sightLife});
  }
  sights(p,all,f,secondary,dt,this.t,seeker);
 }else p.missileSight=null;
 if(p.quickCharge&&!this.devices.some(d=>d.owner===p.id&&d.kind==='lance'&&d.life===p.deaths)){p.quickCharge=false;p.chargeUntil=0}
 const quick=overloading||p.quickUntil>this.t;

 p.activeSlot=quick||p.quickCharge?1:kit[u.weapon]?u.weapon:0;
 const w=kit[p.activeSlot];
 if(diving&&w.pattern!=='tide')continue;
 const scanner=secondary?.pattern==='cross'?secondary:w;
 const contacts=scanner.beamTargets?beamContacts(p,scanner,all,stopAtTerrain):null;
 p.beamContacts=contacts?.map(v=>v.id)??null;
 if(w===secondary&&p.missileSight)Object.assign(p,p.missileSight);
 else sights(p,all,f,w,dt,this.t);
 p.gunHold=u.fire&&w.kind==='gun'?(p.gunHold??0)+dt:0;
 if(p.burst?.label!==w.label||p.reversal)p.burst=null;
 const salvo=p.burst&&p.burst.at<=this.t+1e-8;
 const ready=w.kind==='surface'?!(p.floatReady>this.t):p.activeSlot===1?!(p.specialReady>this.t):p.cool<=1e-8;
 const trigger=(w.supply!=='capacitor'||p.ammo[0]>=w.roundsPerTrigger)&&!p.reversal&&!p.quickCharge&&(u.fire||quick)&&!p.reloadAt[p.activeSlot]&&ready&&(!locksOn(w)||p.lock>=1);
 if(!salvo&&!trigger)continue;
 const target=this.planes[p.target],assisted=w.assist&&target&&p.lock>=1;
 if(p.cloaked||p.cloakStarts)p.skillUntil=0;
 p.cloaked=false;p.cloakStarts=0;
 if(trigger){
  if(quick){p.quickUntil=0;p.quickCharge=w.pattern==='lance'}
  if(!overloading&&w.capacity&&w.supply!=='continuous'){
   p.ammo[p.activeSlot]=Math.max(0,p.ammo[p.activeSlot]-w.roundsPerTrigger);
   if(w.supply==='capacitor')p.energyRechargeAt=this.t+.55;
   else if(p.ammo[p.activeSlot]<=0)p.reloadAt[p.activeSlot]=this.t+w.reload;
  }
  // Carry the fraction left over from the fixed tick so rapid weapons retain their cadence.
  if(w.kind==='surface')p.floatReady=this.t+w.delay;
  else if(p.activeSlot===1){
   if(w.ripple)p.rackHalf=!p.rackHalf;
   p.specialReady=this.t+(w.ripple&&p.rackHalf?.38:w.delay);
   if(w.ripple){p.target=null;p.lock=0;p.missileSight=null}
  }else p.cool=Math.max(-dt+.000001,p.cool)+w.delay;
  p.lastFireAt=this.t;
  p.volleyIndex=(p.volleyIndex??0)+1;
  if(w.burst)p.burst={label:w.label,remaining:w.burst-1,at:this.t+.05};
 }else if(--p.burst.remaining===0)p.burst=null;
 else p.burst.at+=.05;
 const basis=weaponBasis(p,f),nextId=()=>++this.id;
 if(w.kind==='signature'){
  fireSignature(this,p,w,all,stopAtTerrain,contacts??[],quick);p.fired++;continue
 }
 if(w.kind==='surface'){
  this.shots.push(dropSurfaceMissile(p,w,basis,this.t,nextId()));
  p.fired++;
  continue
 }
 if(w.kind==='emitter'){p.fired++;this.emit(p,target,w,all,f,this.interceptors(p));continue}
 const eligible=assisted?[target]:!w.assist?all.filter(v=>!levelProtected(p.level,v.level)&&v!==p&&!v.dead&&!v.cloaked&&v.safe<=0&&!obstacleHit(p,v)):[];
 const rounds=w.kind==='guided'?missileVolley(p,w,basis,target,this.t,nextId):
  gunVolley(p,w,basis,eligible.map(v=>starts.get(v.id)),assisted,this.t,nextId);
 p.fired+=rounds.length;
 this.shots.push(...rounds);
 }
 this.collide(all,starts);
 stepDevices(this,all,dt,stopAtTerrain);
 const {contacts:drones,shells}=droneContacts(this);
 const strikeCraft=this.devices.filter(d=>d.kind==='wingpair');
 let replacedFloat=false;
 this.shots=this.shots.filter(s=>{
  if(s.spent||this.duel&&Math.max(Math.abs(s.x),Math.abs(s.y-duelHeight),Math.abs(s.z))>duelHalf)return false;
  if(s.rising){
   s.x+=s.v[0]*dt;s.y+=s.v[1]*dt;s.z+=s.v[2]*dt;if(s.y<3)return true;
   s.rising=false;s.ignition=this.t;s.started=this.t;s.lit=true;
   this.waterHit('surface-launch',s.x,s.z,...s.v);
   this.combat('water-ignition','surface',[[s.x,.35,s.z]],8.5,1.55,{owner:s.owner,target:s.track,shot:s.id});
  }
  if(s.stage){
   const raised=updateSurfaceMissile(s,all,this.t,dt,(from,target)=>stopAtTerrain(from,target)===target);
   if(raised){
    this.waterHit('surface-launch',s.x,s.z,...s.v);
    this.combat('water-ignition','surface',[[s.x,.35,s.z]],8.5,1.55,{owner:s.owner,target:s.track,shot:s.id});
   }
   else if(s.stage==='float')return s.life>0;
   else{
    const end={x:s.x+s.v[0]*dt,y:s.y+s.v[1]*dt,z:s.z+s.v[2]*dt},contact=surfaceIntersection(s,end);
    if(contact){
     if(!contact.water)return false;
     this.waterHit('guided',contact.x,contact.z,...s.v);
     let count=0,oldest=null;
     for(const other of this.shots){
      if(other.owner!==s.owner||other.stage!=='float'||other.life<=0||other.spent)continue;
      count++;
      if(!oldest||other.readyAt<oldest.readyAt)oldest=other;
     }
     if(oldest&&count>=(s.maxDeployed??5)){oldest.spent=true;replacedFloat=true}
     floatOnWater(s,contact,this.t);
     return true
    }
    Object.assign(s,end);s.life-=dt;
    return s.life>0
   }
  }
  if(s.kind==='guided'&&!s.coasting){
   const tracked=this.planes[s.track];
   if(tracked&&obstacleHit(s,tracked)){s.track=null;s.resume=null;}
   guideMissile(s,this.planes,forward,this.t,dt);
  }
  const tick=Math.min(dt,Math.max(0,s.life));
  const end={x:s.x+s.v[0]*tick,y:s.y+s.v[1]*tick,z:s.z+s.v[2]*tick};
  // Resolve the first solid surface intersected, independently of player join order.
  const surface=surfaceIntersection(s,end);
  let first=surface?.t??Infinity,target=null,contact=null;
  for(const p of all){
   if(s.diverted)break;
   if(levelProtected(s.originWeapon?.level??this.planes[s.owner]?.level,p.level)||p.id===s.owner||p.dead||p.safe>0)continue;
   const start=starts.get(p.id);
   const hit=aircraftIntersection(s,end,p,start)??(s.track===p.id?proximityHit(s,end,p,start,s.nearRange):s.ring?proximityHit(s,end,p,start,8):null);
   if(hit&&hit.t<first){target=p;contact=hit;first=hit.t}
  }
  let drone=null;
  for(const node of drones){
   if(s.diverted||node.d.owner===s.owner||node.destroyed)continue;
   if(Math.abs(node.x-s.x)>Math.abs(end.x-s.x)+1.4||Math.abs(node.z-s.z)>Math.abs(end.z-s.z)+1.4)continue;
   const hit=proximityHit(s,end,node,node,1.4);if(hit&&hit.t<first){first=hit.t;drone=node}
  }
  if(!s.diverted)for(const {owner,radius,nodes,extent} of shells.values()){
   if(owner.id===s.owner||!proximityHit(s,end,owner,owner,radius))continue;
   for(const [i,j,k] of hiveMesh(extent).faces){
    const a=nodes[i],b=nodes[j],c=nodes[k];
    if(!a||!b||!c||a.destroyed||b.destroyed||c.destroyed)continue;
    const hit=hitShellFace(s,end,a,b,c,first);
    if(hit){first=hit.t;drone=hit.node}
   }
  }
  let struckWing=null;
  if(!s.diverted)for(const d of strikeCraft){
   if(d.owner===s.owner||d.hp<=0)continue;
   const hit=proximityHit(s,end,d,d,9);
   if(hit&&hit.t<first){first=hit.t;struckWing=d}
  }
  if(struckWing){
   const shooter=this.planes[s.owner];
   if(shooter)shooter.hits++;
   struckWing.hp=Math.max(0,struckWing.hp-s.damage*rangeMultiplier((s.travel??0)+rangeBetween(s,struckWing)));
   if(struckWing.hp===0){
    this.combat('missile-impact','ordnance',[pointOf(struckWing)],12,.85,{owner:s.owner});
    const pilot=s.originWeapon?.pilot??(shooter&&pilotInfo(shooter));
    if(pilot){
     const owner=this.planes[struckWing.owner];
     this.event(pilot.name+' 击落双翼攻击机','wing-kill',[{...pilot,level:s.originWeapon?.level??shooter?.level},owner&&{...pilotInfo(owner),level:struckWing.level}]);
    }
   }else this.combat('beam-hit','bluePlasma',[pointOf(struckWing)],3,.25,{owner:s.owner});
   return false;
  }
  if(drone){
   const {d,station}=drone,idx=d.stations.indexOf(station);
   if(idx===d.units-1){d.mode='escort';d.next=this.t+.6}
   d.stations.splice(idx,1);d.units--;drone.destroyed=true;
   this.combat('hive-guard','ion',[pointOf(drone),[s.x+(end.x-s.x)*first,s.y+(end.y-s.y)*first,s.z+(end.z-s.z)*first]],2,.24,{owner:d.owner});
   return false;
  }
  if(target){
   const shooter=this.planes[s.owner];if(shooter)shooter.hits++;
   const distance=(s.travel??0)+Math.hypot(...s.v)*tick*first;
   const falloff=s.close?Math.max(.49,1-distance/760):rangeMultiplier(distance);
   this.strike(target,shooter,contact,s.damage*falloff*(contact.near?(s.ring?.22:.84):1),0,s.originWeapon);
   if(s.kind==='guided')this.combat('missile-impact',s.small?'small':'ordnance',
    [[s.x+(end.x-s.x)*first,s.y+(end.y-s.y)*first,s.z+(end.z-s.z)*first]],s.small?5:12,.85);
   if(s.pattern)this.burst(s,{x:s.x+(end.x-s.x)*first,y:s.y+(end.y-s.y)*first,z:s.z+(end.z-s.z)*first},all,target);
   return false
  }
  if(surface){
   if(s.pattern&&!s.diverted)this.burst(s,surface,all);
   if(surface.water)this.waterHit(s.kind,surface.x,surface.z,...s.v);
   else if(s.kind==='guided')this.combat('missile-impact',s.small?'small':'ordnance',[pointOf(surface)],s.small?5:12,.85);
   else if(s.kind==='gun')this.combat('round-impact',surface.kind??'soil',[pointOf(surface)],2,.42,{owner:s.owner,normal:surface.normal??[0,1,0]});
   return false
  }
  s.travel=(s.travel??0)+Math.hypot(...s.v)*tick;
  Object.assign(s,end);s.life-=dt;
  if(Math.abs(s.x)>HALF+32||Math.abs(s.z)>HALF+32||s.y>3232)return false;
  if(s.kind==='guided'&&s.life<=0&&!s.coasting&&!s.diverted){
   s.coasting=true;s.track=null;s.lit=false;s.life=airspaceExit(s,...s.v);
  }
  return s.life>0
 });
 if(drones.length)this.devices=this.devices.filter(d=>d.kind!=='hive'||d.units>0);
 if(replacedFloat)this.shots=this.shots.filter(s=>!s.spent);
 for(const p of all){p.threat=0;p.missileNotice='';}
 for(const p of all){
  const seeker=p.missileSight;
  if(p.dead||!seeker||seeker.lock<.2)continue;
  const target=this.planes[seeker.target];
  if(target?.level>=DECOY_LEVEL&&!target.dead)target.threat=Math.max(target.threat,seeker.lock>=1?2:1)
 }
 for(const s of this.shots){
  const target=this.planes[s.track];
  if(target&&!target.dead&&(target.level>=DECOY_LEVEL||s.flight==='surface')){
   target.threat=3;
   if(s.flight==='surface')target.missileNotice='surface';
   if(s.turnbackNotice)target.missileNotice='turnback';
   if(s.relockNotice)target.missileNotice='relock';
  }
 }
 }
 snapshot(){return {t:this.t,mode:this.mode?.id??null,teamSize:this.teamSize,teams:{...this.teams},planes:Object.values(this.planes).map(({input,cool,safe,lastDecoyRequest,deployDecoy,decoyWindow,lastSkillRequest,deploySkill,perkAwards,avoidUntil,avoidTurn,burst,gunHold,lastFireAt,...p})=>({...p,spawnShield:this.mode?.spawnShield?Math.max(0,safe):0,damage:{...p.damage},dive:p.dive?{...p.dive}:null,reversal:p.reversal?{...p.reversal}:null,lastHit:p.lastHit?{...p.lastHit}:null,wreck:p.wreck?{...p.wreck}:null})),shots:this.shots.map(({id,owner,x,y,z,v,kind,type,energy,track,targetLife,lit,tracer,ring,small,stage,flight,lane})=>({id,owner,x,y,z,v:[...v],kind,type,energy,track,targetLife,lit,tracer,ring,small,stage,flight,lane})),devices:deviceViews(this.devices),feed:this.feed,waterEvents:this.waterEvents.slice(),decoyEvents:this.decoyEvents.slice(),combatEvents:this.combatEvents.slice()}}
}
function pilotInfo({name,bot,level}){return {name,bot,level}}
const botNames=['白鸥','海风','赤狐','雨燕','灰鲸','灯芯','信天翁','岩燕','黑潮','流云','夜鸥','远岬','白鲨','长风','银鸥','海雀','山鹰','北辰','星隼','夜航','游隼','青鹭','白帆','猎隼',
 '碎浪','蓝鲸','礁石','逆风','霜翼','红隼','松鸦','极光','鹗鹰','雪豹','灰雁','风笛',
 '白鹳','晚潮','苍鹭','铁杉','海燕','雪鸮','云雀','海岬','隼影','回声','银狐','暮星'];
export function fillBots(arena,n=arena.open?OPEN_BOTS:STANDARD_BOTS){
 for(let i=0;i<n;i++){
  const level=arena.open?1+Math.round(i*(MAX_LEVEL-1)/Math.max(1,n-1)):1;
  arena.add('bot'+i,botNames[i%botNames.length]+' · AI',true,'cape',level)
 }
}
