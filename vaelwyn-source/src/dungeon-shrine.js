import {jailWorldPose} from './dungeon-jail.js';
import {upperLocal} from './dungeon-upper-chamber.js';

export const SHRINE_PRESET='shrine';
export function chooseShrineRoom(rooms,edges,boss,rank){
 const degree=r=>edges.filter(e=>e.includes(r.id)).length;
 const room=rooms.slice(1).filter(r=>r!==boss&&!r.presetId)
  .sort((a,b)=>degree(a)-degree(b)||rank(a.id)-rank(b.id))[0];
 if(!room)return null;
 const edge=edges.find(e=>e.includes(room.id));
 const parent=rooms.find(r=>r.id===edge.find(id=>id!==room.id));
 room.presetId=SHRINE_PRESET;room.kind='combat';
 room.presetAngle=Math.atan2(parent.gx-room.gx,parent.gz-room.gz);
 return room;
}
export function shrineEntered(room,x,z){
 const p=upperLocal(room,x,z);
 return Math.abs(p.x)<5.9&&Math.abs(p.z)<8.7;
}
export function shrineEnemies(room,preset,scale){
 return preset.encounterSpawns.map((p,i)=>{
  const route=p.cover?jailWorldPose(room,{x:p.cover.x,z:p.cover.z}):null;
  return {id:room.id+'-shrine-'+i,model:p.model,...jailWorldPose(room,p),
   role:p.role,gear:p.gear,height:p.height,coverExit:route,
   retreatPoint:p.role==='mage'?jailWorldPose(room,{x:1.75,z:-6.1}):null,
   hp:Math.round((p.role==='mage'?90:115)*scale),
   damage:Math.round((p.role==='mage'?14:13)*scale),
   speed:p.role==='mage'?2.9:2.7,encounter:room.id};
 });
}

// Move to the back of the shrine before using normal ranged spacing.
export function shrineRetreatSteering(position,point){
 const dx=point.x-position.x,dz=point.z-position.z,d=Math.hypot(dx,dz);
 return d<.65?null:{x:dx/d,z:dz/d};
}
