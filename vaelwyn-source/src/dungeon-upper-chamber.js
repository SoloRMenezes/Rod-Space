import {jailWorldPose} from './dungeon-jail.js';

export const UPPER_PRESET='numbered-room-10';

export function chooseUpperChamber(rooms,edges,boss,rank){
 const candidates=rooms.slice(1).filter(r=>r!==boss&&!r.presetId&&
  edges.filter(e=>e.includes(r.id)).length===1);
 if(!candidates.length)return null;
 const room=candidates.reduce((a,b)=>rank(a.id)<rank(b.id)?a:b);
 const edge=edges.find(e=>e.includes(room.id));
 const parent=rooms.find(r=>r.id===edge.find(id=>id!==room.id));
 room.presetId=UPPER_PRESET;
 // The east doorway faces the connecting corridor.
 room.presetAngle=Math.atan2(-(parent.gz-room.gz),parent.gx-room.gx);
 room.kind='combat';
 return room;
}

export function upperLocal(room,x,z){
 const a=room.presetAngle||0,c=Math.cos(a),s=Math.sin(a),dx=x-room.x,dz=z-room.z;
 return {x:c*dx-s*dz,z:s*dx+c*dz};
}

export function upperChamberHeight(room,x,z){
 const p=upperLocal(room,x,z);
 if(p.x>=-9.1&&p.x<=9.1&&p.z>=-7.8&&p.z<=0)return 3.2;
 if(Math.abs(p.x-7.75)<1.07&&p.z>=0&&p.z<=5.2)return 3.2*(5.2-p.z)/5.2;
 return null;
}

export function upperChamberEntered(room,x,z,y){
 const p=upperLocal(room,x,z);
 return y>=3.05&&p.x>1.3&&p.x<9.1&&p.z>-7.8&&p.z<0;
}

export function upperChamberEnemies(room,preset,hpScale){
 return (preset.skeletonCells||[]).flatMap(cell=>(cell.spawns||[]).map((p,i)=>({
  id:room.id+'-upper-'+cell.id+'-'+i,model:'skeleton',...jailWorldPose(room,p),
  encounter:room.id,level:p.y>2?1:0,hp:Math.round(75*hpScale),damage:Math.round(9*hpScale),height:1.75,speed:2.8
 })));
}
