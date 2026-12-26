import {jailWorldPose} from './dungeon-jail.js';
import {treasuryLoot} from './treasury-gear.js';
export const TREASURY_PRESET='treasury';
export function chooseTreasuryRoom(rooms,edges,boss,rank){
 const degree=r=>edges.filter(e=>e.includes(r.id)).length;
 const room=rooms.slice(1).filter(r=>r!==boss&&!r.presetId)
  .sort((a,b)=>degree(a)-degree(b)||rank(a.id)-rank(b.id))[0];
 if(!room)return null;
 const edge=edges.find(e=>e.includes(room.id));
 const parent=rooms.find(r=>r.id===edge.find(id=>id!==room.id));
 room.presetId=TREASURY_PRESET;room.kind='treasure';
 room.presetAngle=Math.atan2(parent.gx-room.gx,parent.gz-room.gz);
 return room;
}
export function treasuryChests(room,preset,rank){
 return preset.props.filter(p=>p.treasuryChest).map((p,i)=>({
  id:room.id+'-treasury-'+i,...jailWorldPose(room,p),gold:p.model==='kit_chest_gold',
  mimic:false,loot:treasuryLoot(i,rank)
 }));
}
