import {jailWorldPose} from './dungeon-jail.js';
import {upperLocal} from './dungeon-upper-chamber.js';

export const MINING_PRESET='numbered-room-9';

export function chooseMiningChamber(rooms,edges){
 const room=rooms.find(r=>r.id==='room-6');
 if(!room)return null;
 const edge=edges.find(e=>e.includes(room.id));
 const parent=rooms.find(r=>r.id===edge.find(id=>id!==room.id));
 room.presetId=MINING_PRESET;
 room.presetAngle=Math.atan2(parent.gx-room.gx,parent.gz-room.gz);
 room.kind='combat';
 return room;
}

export function miningChamberHeight(room,x,z){
 const p=upperLocal(room,x,z);
 if(p.x>=-10.4&&p.x<=-2.6&&p.z>=-6.5&&p.z<=1.3)return 3.2;
 if(Math.abs(p.x+6.5)<1.07&&p.z>=1.3&&p.z<=6.5)return 3.2*(6.5-p.z)/5.2;
 return null;
}

export function chamberSkeletons(room,preset,hpScale){
 return (preset.skeletonCells||[]).flatMap(cell=>(cell.spawns||[]).map((p,i)=>({
  id:room.id+'-chamber-'+cell.id+'-'+i,model:'skeleton',...jailWorldPose(room,p),
  encounter:room.id,level:p.y>2?1:0,
  hp:Math.round(75*hpScale),damage:Math.round(9*hpScale),height:1.75,speed:2.8
 })));
}

export function miningContains(room,x,z){
 const p=upperLocal(room,x,z);
 return Math.abs(p.x)<=10.401&&Math.abs(p.z)<=6.501;
}

export function miningEntered(room,x,z){
 const p=upperLocal(room,x,z);
 return Math.abs(p.x)<9.8&&p.z>-6&&p.z<5.4;
}
