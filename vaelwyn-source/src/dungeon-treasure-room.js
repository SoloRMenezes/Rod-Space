import {jailWorldPose,JAIL_PRESET} from './dungeon-jail.js';

export const TREASURE_PRESET='numbered-room-8';
export function chooseTreasureRoom(rooms,edges,boss,rank){
 const choices=rooms.slice(1).filter(r=>{
  if(r===boss||r.presetId)return false;
  const links=edges.filter(e=>e.includes(r.id));
  if(links.length!==1)return false;
  const parent=rooms.find(n=>n.id===links[0].find(id=>id!==r.id));
  return parent&&parent!==rooms[0]&&parent.presetId!==JAIL_PRESET;
 });
 if(!choices.length)return null;
 const room=choices.reduce((a,b)=>rank(a.id)<rank(b.id)?a:b);
 const edge=edges.find(e=>e.includes(room.id));
 const parent=rooms.find(r=>r.id===edge.find(id=>id!==room.id));
 room.presetId=TREASURE_PRESET;
 room.presetAngle=Math.atan2(parent.gx-room.gx,parent.gz-room.gz);
 room.kind='treasure';
 return {room,parent,edge};
}

export function treasureRoomBounds(room,tile){
 if(room.presetId==='numbered-room-3'){
  const sideways=Math.abs(Math.sin(room.presetAngle||0))>.5;
  return {x:(sideways?9:5)*tile/2,z:(sideways?5:9)*tile/2};
 }
 if(room.presetId!==TREASURE_PRESET)return {x:(room.size||5)*tile/2,z:(room.size||5)*tile/2};
 const sideways=Math.abs(Math.sin(room.presetAngle||0))>.5;
 return {x:(sideways?5:7)*tile/2,z:(sideways?7:5)*tile/2};
}

export function treasureRoomLocal(room,x,z){
 const a=room.presetAngle||0,c=Math.cos(a),s=Math.sin(a),dx=x-room.x,dz=z-room.z;
 return {x:c*dx-s*dz,z:s*dx+c*dz};
}

export function treasureEntrance(room){
 return jailWorldPose(room,{x:0,z:6.5});
}

export function treasureGalleryHeight(room,x,z){
 const p=treasureRoomLocal(room,x,z);
 // The stairs rise eastward from x=-1.3 to the upper gallery at x=3.9.
 if(p.x>=-1.3&&p.x<3.9&&Math.abs(p.z-2.25)<1.07)return 3.2*(p.x+1.3)/5.2;
 // Compare grid indices to avoid floating-point equality at tile boundaries.
 const ix=Math.round(p.x/2.6),iz=Math.round(p.z/2.6);
 const onGallery=(iz===-2&&ix>=-3&&ix<=3)||(ix===-3&&iz>=-1&&iz<=2)||
  (ix===-2&&iz>=-1&&iz<=2)||((ix===2||ix===3)&&iz>=-1&&iz<=1);
 return onGallery?3.2:null;
}
