import {jailWorldPose} from './dungeon-jail.js';
import {upperLocal} from './dungeon-upper-chamber.js';

export const BARRACKS_PRESET='barracks';
export function chooseBarracksRoom(rooms,edges,boss,rank){
 const degree=r=>edges.filter(e=>e.includes(r.id)).length;
 const choices=rooms.slice(1).filter(r=>r!==boss&&!r.presetId)
  .sort((a,b)=>degree(a)-degree(b)||rank(a.id)-rank(b.id));
 const room=choices[0];if(!room)return null;
 const edge=edges.find(e=>e.includes(room.id));
 const parent=rooms.find(r=>r.id===edge.find(id=>id!==room.id));
 room.presetId=BARRACKS_PRESET;room.kind='combat';
 room.presetAngle=Math.atan2(parent.gx-room.gx,parent.gz-room.gz);
 return room;
}
export function barracksContains(room,x,z){
 const p=upperLocal(room,x,z);
 return Math.abs(p.x)<8.7&&Math.abs(p.z)<8.7;
}
export function barracksEntered(room,x,z){
 const p=upperLocal(room,x,z);
 return Math.abs(p.x)<8&&Math.abs(p.z)<8;
}
export function barracksEnemies(room,preset,scale){
 return preset.encounterSpawns.map((p,i)=>({
  id:room.id+'-barracks-knife-'+i,model:p.model,...jailWorldPose(room,p),
  role:'knife',height:p.height,hp:Math.round(80*scale),damage:Math.round(10*scale),
  speed:3.3,encounter:room.id
 }));
}
