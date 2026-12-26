import {jailWorldPose} from './dungeon-jail.js';
import {upperLocal} from './dungeon-upper-chamber.js';

export const OUTPOST_PRESET='rest';
export function chooseOutpostRoom(rooms,edges,boss,rank){
 const degree=r=>edges.filter(e=>e.includes(r.id)).length;
 const room=rooms.slice(1).filter(r=>r!==boss&&!r.presetId)
  .sort((a,b)=>degree(a)-degree(b)||rank(a.id)-rank(b.id))[0];
 if(!room)return null;
 const edge=edges.find(e=>e.includes(room.id));
 const parent=rooms.find(r=>r.id===edge.find(id=>id!==room.id));
 room.presetId=OUTPOST_PRESET;room.kind='combat';
 room.presetAngle=Math.atan2(parent.gx-room.gx,parent.gz-room.gz);
 return room;
}
export function outpostEntered(room,x,z){
 const p=upperLocal(room,x,z);
 return Math.abs(p.x)<10.3&&Math.abs(p.z)<5.9;
}
export function outpostEnemies(room,preset,scale){
 return [preset.bossSpawn,...preset.encounterSpawns].map((p,i)=>({
  id:room.id+'-outpost-'+i,model:p.model,role:p.role,gear:p.gear,
  ...jailWorldPose(room,p),height:p.height,
  coverExit:p.cover?jailWorldPose(room,p.cover):null,
  hp:Math.round((p.role==='mage'?95:75)*scale),
  damage:Math.round((p.role==='mage'?13:11)*scale),
  speed:p.role==='mage'?2.4:2.6,encounter:room.id
 }));
}
