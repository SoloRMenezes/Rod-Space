import {jailWorldPose} from './dungeon-jail.js';
import {upperLocal} from './dungeon-upper-chamber.js';

export const ARCHIVE_PRESET='archive';
export function chooseArchiveRoom(rooms,edges,boss,rank){
 const degree=r=>edges.filter(e=>e.includes(r.id)).length;
 const choices=rooms.slice(1).filter(r=>r!==boss&&!r.presetId)
  .sort((a,b)=>degree(a)-degree(b)||rank(a.id)-rank(b.id));
 const room=choices[0];if(!room)return null;
 const edge=edges.find(e=>e.includes(room.id));
 const parent=rooms.find(r=>r.id===edge.find(id=>id!==room.id));
 room.presetId=ARCHIVE_PRESET;room.kind='combat';
 room.presetAngle=Math.atan2(parent.gx-room.gx,parent.gz-room.gz);
 return room;
}
export function archiveEntered(room,x,z){
 const p=upperLocal(room,x,z);return Math.abs(p.x)<8&&Math.abs(p.z)<8;
}
export function archiveEnemies(room,preset,scale){
 return preset.encounterSpawns.map((p,i)=>({
  id:room.id+'-archive-mage-'+i,model:p.model,...jailWorldPose(room,p),
  role:'mage',height:p.height,hp:Math.round(75*scale),damage:Math.round(13*scale),
  speed:2.4,encounter:room.id
 }));
}
