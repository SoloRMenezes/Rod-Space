import {jailWorldPose} from './dungeon-jail.js';
import {upperLocal} from './dungeon-upper-chamber.js';

export const RETINUE_PRESET='extra-sample-7';
export function chooseRetinueRoom(rooms,edges,boss,rank){
 const degree=r=>edges.filter(e=>e.includes(r.id)).length;
 const choices=rooms.slice(1).filter(r=>r!==boss&&!r.presetId)
  .sort((a,b)=>degree(a)-degree(b)||rank(a.id)-rank(b.id));
 const room=choices[0];if(!room)return null;
 const edge=edges.find(e=>e.includes(room.id));
 const parent=rooms.find(r=>r.id===edge.find(id=>id!==room.id));
 room.presetId=RETINUE_PRESET;room.kind='combat';
 room.presetAngle=Math.atan2(parent.gx-room.gx,parent.gz-room.gz);
 return room;
}
export function retinueEntered(room,x,z){
 const p=upperLocal(room,x,z);
 return Math.abs(p.x)<10.3&&Math.abs(p.z)<5.9;
}
export function retinueDoors(room,rooms,edges,tile){
 return edges.filter(e=>e.includes(room.id)).map(e=>{
  const other=rooms.find(r=>r.id===e.find(id=>id!==room.id));
  const dx=Math.sign(other.gx-room.gx),dz=Math.sign(other.gz-room.gz);
  const a=room.presetAngle||0;
  const localX=Math.cos(a)*dx-Math.sin(a)*dz;
  const half=Math.abs(localX)>.5?4.5:2.5;
  return {room:room.id,x:room.x+dx*half*tile,z:room.z+dz*half*tile,axis:dx?'x':'z'};
 });
}
export function retinueEnemies(room,preset,scale){
 return [preset.bossSpawn,...preset.encounterSpawns].map((p,i)=>{
  const stats={boss:[950,25,2.1],front:[115,13,2.5],knife:[80,10,3.3],
   mage:[75,13,2.4],archer:[75,11,2.6]}[p.role];
  return {id:room.id+'-retinue-'+i,model:p.model,...jailWorldPose(room,p),
   hp:Math.round(stats[0]*scale),damage:Math.round(stats[1]*scale),speed:stats[2],
   height:p.height,miniBoss:p.role==='boss',encounter:room.id,role:p.role,
   label:p.role==='boss'?'Bone Warden':undefined};
 });
}
// Steer toward a comfortable firing band and slide along its edge.
export function rangedSteering(p,target,phase){
 const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz)||.001;
 const ux=dx/d,uz=dz/d,radial=d<7?-1:d>12?1:0;
 const strafe=phase<Math.PI?1:-1;
 return {x:ux*radial+uz*strafe*.65,z:uz*radial-ux*strafe*.65};
}
