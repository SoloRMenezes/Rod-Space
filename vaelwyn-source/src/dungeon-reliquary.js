import {jailWorldPose} from './dungeon-jail.js';
import {upperLocal} from './dungeon-upper-chamber.js';

export const RELIQUARY_PRESET='reliquary';
export function chooseReliquaryRoom(rooms,edges,boss,rank){
 const degree=r=>edges.filter(e=>e.includes(r.id)).length;
 const room=rooms.slice(1).filter(r=>r!==boss&&!r.presetId)
  .sort((a,b)=>degree(a)-degree(b)||rank(a.id)-rank(b.id))[0];
 if(!room)return null;
 const edge=edges.find(e=>e.includes(room.id));
 const parent=rooms.find(r=>r.id===edge.find(id=>id!==room.id));
 room.presetId=RELIQUARY_PRESET;room.kind='combat';
 room.presetAngle=Math.atan2(parent.gx-room.gx,parent.gz-room.gz);
 return room;
}
export function reliquaryEntered(room,x,z){
 const p=upperLocal(room,x,z);
 return Math.abs(p.x)<5.9&&Math.abs(p.z)<8.7;
}
export function reliquaryEnemies(room,preset,scale){
 return [preset.bossSpawn,...preset.encounterSpawns].map((p,i)=>({
  id:room.id+'-reliquary-'+i,model:p.model,...jailWorldPose(room,p),role:p.role,
  height:p.height,gear:p.gear,miniBoss:p.role==='boss',encounter:room.id,
  hp:Math.round((p.role==='boss'?850:75)*scale),
  damage:Math.round((p.role==='boss'?24:13)*scale),
  speed:p.role==='boss'?2.15:2.4,label:p.role==='boss'?'Summoned Bone Colossus':undefined
 }));
}
