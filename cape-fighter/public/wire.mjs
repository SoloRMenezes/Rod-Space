// Only the presentation snapshot is encoded. Local prediction, hit tests and scorekeeping
// continue to use the room's full precision state.
import {missileTypes} from './missile-styles.mjs';
export const WIRE_VERSION=10;
const kinds=['gun','rocket','dart','guided','aircraft','dive','surface-launch'];
const parts=['engine','leftWing','rightWing','tail','hull'];
const q=(value,scale)=>Math.round(value*scale);
function within(p,x,y,z,range){return (p.x-x)**2+(p.y-y)**2+(p.z-z)**2<=range*range}

// Sides travel as a tiny code rather than the word, to keep the packet small.
const TEAM_CODES=['red','blue'];
const teamCode=team=>team==='red'?1:team==='blue'?2:0;
function packPlane(p){
 const d=p.damage,h=p.lastHit;
 return [p.id,p.name,p.bot?1:0,p.level,p.kills,p.deaths,p.hits,p.fired,p.streak,p.best,
  q(p.x,100),q(p.y,100),q(p.z,100),q(p.yaw,10000),q(p.pitch,10000),q(p.bank,10000),
  q(p.speed,100),q(p.power,1000),p.hp,p.dead,p.activeSlot,p.base,p.progress,p.points,
  p.mods,p.target,p.lock,p.wreck,d&&parts.some(k=>d[k])?parts.map(k=>d[k]):null,
  h?[parts.indexOf(h.part),h.x,h.y,h.z,h.t]:null,q(p.enginePhase||0,1000),p.sightWeapon??null,p.cloaked?1:0,p.skillUntil??0,p.shield??0,p.volleyIndex??0,p.dive?.phase??null,q(p.sink||0,10),p.chargeArmed?1:0,p.phaseFlashUntil||0,p.rainDrive?1:0,p.waterReady||0,teamCode(p.team),p.spawnShield??0];
}
function unpackPlane(row){
 if(!Array.isArray(row))return row; // The receiver's exact plane also carries pilot state.
 const [id,name,bot,level,kills,deaths,hits,fired,streak,best,x,y,z,yaw,pitch,bank,speed,power,hp,dead,
  activeSlot,base,progress,points,mods,target,lock,wreck,d,h,phase,sightWeapon,cloaked,skillUntil,shield,volleyIndex,divePhase,sink,chargeArmed,phaseFlashUntil,rainDrive,waterReady,teamId,spawnShield]=row;
 return {id,name,spawnShield:spawnShield??0,team:teamId===1?'red':teamId===2?'blue':null,chargeArmed:!!chargeArmed,bot:!!bot,rainDrive:!!rainDrive,waterReady,phaseFlashUntil,level,kills,deaths,hits,fired,streak,best,x:x/100,y:y/100,z:z/100,yaw:yaw/10000,
  pitch:pitch/10000,bank:bank/10000,speed:speed/100,power:power/1000,hp,dead,activeSlot,base,progress,points,
  mods,target,lock,wreck,sink:(sink??0)/10,cloaked:Boolean(cloaked),skillUntil,shield,volleyIndex,dive:divePhase?{phase:divePhase}:null,
  damage:{engine:d?.[0]??0,leftWing:d?.[1]??0,rightWing:d?.[2]??0,tail:d?.[3]??0,hull:d?.[4]??0},
  lastHit:h?{part:parts[h[0]],x:h[1],y:h[2],z:h[3],t:h[4]}:null,enginePhase:phase/1000,sightWeapon};
}

function packShot(s,roster){
 // A departed owner's last projectile may still be in flight.
 const row=[s.id,roster.get(s.owner)??s.owner,kinds.indexOf(s.kind),q(s.x,10),q(s.y,10),q(s.z,10),
  q(s.v[0],2),q(s.v[1],2),q(s.v[2],2)];
 const flags=(s.lit?1:0)|(s.tracer?2:0)|(s.ring?4:0)|(s.small?8:0)|(s.stage==='drop'?16:s.stage==='float'?32:0)|(s.lane<0?64:0);
 row.push(roster.get(s.track)??s.track??null,s.targetLife??null,s.energy??null,flags);
 if(s.kind==='guided')row.push(missileTypes.indexOf(s.flight));
 return row;
}
function unpackShot(row,planes){
 if(!Array.isArray(row))return row;
 const [id,from,kindIndex,x,y,z,vx,vy,vz,tracked,targetLife,energy,flags,flightIndex]=row,kind=kinds[kindIndex];
 const identifier=v=>typeof v==='number'?planes[v]?.id:v;
 return {id,owner:identifier(from),kind,energy,type:kind==='gun'?0:2,x:x/10,y:y/10,z:z/10,v:[vx/2,vy/2,vz/2],
  track:identifier(tracked)??null,targetLife:targetLife??null,lit:!!(flags&1),tracer:!!(flags&2),ring:!!(flags&4),small:!!(flags&8),
  stage:flags&16?'drop':flags&32?'float':null,flight:missileTypes[flightIndex],lane:flags&64?-1:1};
}

// Encode common rows once per broadcast, then select the visible effects for each viewer.
export function prepareSnapshot(state){
 const roster=new Map(state.planes.map((p,i)=>[p.id,i]));
 const planeRows=state.planes.map(packPlane),shotRows=state.shots.map(s=>packShot(s,roster));
 const events=state.waterEvents??[];
 const waterRows=events.map(e=>[e.id,e.t,e.x,e.z,kinds.indexOf(e.kind),e.dx,e.dz,e.vy,e.energy]);
 return function forPlayer(id){
  const index=roster.get(id),viewer=state.planes[index];if(!viewer)return state;
  const planes=planeRows.slice();planes[index]=viewer;
  const shots=[],waterEvents=[];
  for(let i=0;i<state.shots.length;i++){
   const s=state.shots[i];
   if(s.owner===id)shots.push(s);
   else if(s.track===id||within(viewer,s.x,s.y,s.z,s.kind==='gun'?2400:3300))shots.push(shotRows[i]);
  }
  for(let i=0;i<events.length;i++){
   const e=events[i];
   if(within(viewer,e.x,0,e.z,e.kind==='aircraft'?4450:2550))waterEvents.push(waterRows[i]);
  }
  const decoyEvents=(state.decoyEvents??[]).filter(e=>within(viewer,e.x,e.y,e.z,2600));
  const combatEvents=(state.combatEvents??[]).filter(e=>e.owner===id||e.target===id||e.points.some(([x,y,z])=>within(viewer,x,y,z,4400)));
  const devices=(state.devices??[]).filter(d=>d.kind==='wingpair'||d.owner===id||within(viewer,d.x,d.y,d.z,3300));
  // Mode, sides and score travel with every snapshot: the HUD needs the team
  // score and the mode picker needs to know what is actually being flown.
  return {wire:WIRE_VERSION,devices,t:state.t,planes,shots,feed:state.feed,waterEvents,decoyEvents,combatEvents,
   mode:state.mode??null,teamSize:state.teamSize??0,teams:state.teams??null,round:state.round??null};
 };
}

export function unpackSnapshot(packet){
 if(packet.wire==null)return packet; // Previous local servers and room hosts use object snapshots.
 if(packet.wire!==WIRE_VERSION)throw Error('空域协议已更新，请刷新游戏');
 const planes=packet.planes.map(unpackPlane);
 return {t:packet.t,round:packet.round??null,devices:packet.devices??[],planes,shots:packet.shots.map(s=>unpackShot(s,planes)),feed:packet.feed,decoyEvents:packet.decoyEvents??[],combatEvents:packet.combatEvents??[],mode:packet.mode??null,teamSize:packet.teamSize??0,teams:packet.teams??null,
  waterEvents:packet.waterEvents.map(([id,t,x,z,k,dx,dz,vy,energy])=>({id,t,x,z,kind:kinds[k],dx,dz,vy,energy}))};
}
