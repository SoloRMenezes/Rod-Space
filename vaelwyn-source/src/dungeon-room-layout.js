import {TREASURY_PRESET} from './dungeon-treasury.js';
import {OUTPOST_PRESET} from './dungeon-outpost.js';
import {RELIQUARY_PRESET} from './dungeon-reliquary.js';
import {SHRINE_PRESET} from './dungeon-shrine.js';
import {SUPPLY_PRESET} from './dungeon-supply.js';
import {ARCHIVE_PRESET} from './dungeon-archive.js';
import {BARRACKS_PRESET} from './dungeon-barracks.js';
import {RETINUE_PRESET} from './dungeon-retinue.js';
import {MINING_PRESET} from './dungeon-mining-chamber.js';
import {UPPER_PRESET} from './dungeon-upper-chamber.js';
import {jailWorldPose,JAIL_PRESET} from './dungeon-jail.js';
import {TREASURE_PRESET,treasureRoomBounds} from './dungeon-treasure-room.js';

export function selectRoomPreset(library,room,index){
 if(!room||index===0||room.kind==='trap')return null;
 if(room.kind==='boss')return room.presetId==='numbered-room-2'?library.presets.find(p=>p.id===room.presetId)||null:null;
 if(['numbered-room-3','numbered-room-6',RETINUE_PRESET,BARRACKS_PRESET,ARCHIVE_PRESET,SUPPLY_PRESET,SHRINE_PRESET,TREASURY_PRESET,RELIQUARY_PRESET,OUTPOST_PRESET].includes(room.presetId))return library.presets.find(p=>p.id===room.presetId)||null;
 if(room.presetId===MINING_PRESET)return library.presets.find(p=>p.id===MINING_PRESET)||null;
 if(room.presetId===UPPER_PRESET)return library.presets.find(p=>p.id===UPPER_PRESET)||null;
 if(room.presetId===JAIL_PRESET)return library.presets.find(p=>p.id===JAIL_PRESET)||null;
 if(room.presetId===TREASURE_PRESET)return library.presets.find(p=>p.id===TREASURE_PRESET)||null;
 // The tavern belongs to Hollowmere and never appears in dungeon generation.
 const choices=library.presets.filter(p=>p.id!=='numbered-room-11'&&p.enabled&&p.kinds.includes(room.kind)&&(room.size!==undefined||(p.size||5)===5));
 if(!choices.length)return null;
 return choices[Math.abs(index+Math.round(room.x*3+room.z*7))%choices.length];
}

export function applyRoomSizes(rooms,tiles,library,tile){
 for(const [index,room] of rooms.entries()){
  room.size=5;
  const preset=selectRoomPreset(library,room,index);
  if(preset?.id===OUTPOST_PRESET){
   for(let dx=-3;dx<=3;dx++)for(let dz=-2;dz<=2;dz++){
    const p=jailWorldPose(room,{x:dx*tile,z:dz*tile});
    tiles.add(Math.round(p.x/tile)+','+Math.round(p.z/tile));
   }
   continue;
  }
  if([SHRINE_PRESET,TREASURY_PRESET,RELIQUARY_PRESET].includes(preset?.id)){
   if(preset.id===TREASURY_PRESET)room.size=7;
   for(let dx=preset.id===TREASURY_PRESET?-3:-2;dx<=(preset.id===TREASURY_PRESET?3:2);dx++)for(let dz=-3;dz<=3;dz++){
    const p=jailWorldPose(room,{x:dx*tile,z:dz*tile});
    tiles.add(Math.round(p.x/tile)+','+Math.round(p.z/tile));
   }
   continue;
  }
  if([RETINUE_PRESET,SUPPLY_PRESET].includes(preset?.id)){
   for(let dx=-4;dx<=4;dx++)for(let dz=-2;dz<=2;dz++){
    const p=jailWorldPose(room,{x:dx*tile,z:dz*tile});
    tiles.add(Math.round(p.x/tile)+','+Math.round(p.z/tile));
   }
   continue;
  }
  if([BARRACKS_PRESET,ARCHIVE_PRESET].includes(preset?.id)){
   room.size=7;
   const x=Math.round(room.x/tile),z=Math.round(room.z/tile);
   for(let dx=-3;dx<=3;dx++)for(let dz=-3;dz<=3;dz++)tiles.add((x+dx)+','+(z+dz));
   continue;
  }
  if(preset?.id==='numbered-room-6'){
   room.size=7;
   const x=Math.round(room.x/tile),z=Math.round(room.z/tile);
   for(let dx=-3;dx<=3;dx++)for(let dz=-3;dz<=3;dz++)tiles.add((x+dx)+','+(z+dz));
   continue;
  }
  if(preset?.id==='numbered-room-3'){
   // An odd tile count keeps the authored hall aligned with the dungeon grid.
   const a=room.presetAngle||0,c=Math.cos(a),s=Math.sin(a);
   for(let dx=-2;dx<=2;dx++)for(let dz=-4;dz<=4;dz++){
    const x=room.x+(c*dx+s*dz)*tile,z=room.z+(-s*dx+c*dz)*tile;
    tiles.add(Math.round(x/tile)+','+Math.round(z/tile));
   }
   continue;
  }
  if(preset?.id===MINING_PRESET){
   room.size=8;
   for(let dx=-4;dx<=4;dx++)for(let dz=-2;dz<=2;dz++){
    const p=jailWorldPose(room,{x:dx*tile,z:dz*tile});
    tiles.add(Math.round(p.x/tile)+','+Math.round(p.z/tile));
   }
   continue;
  }
  if(preset?.id===UPPER_PRESET){
   room.size=7;
   for(let dx=-3;dx<=4;dx++)for(let dz=-3;dz<=3;dz++){
    if(dx===4&&(dz<1||dz>2))continue;
    const p=jailWorldPose(room,{x:dx*tile,z:dz*tile});
    tiles.add(Math.round(p.x/tile)+','+Math.round(p.z/tile));
   }
   continue;
  }
  if(preset?.id===TREASURE_PRESET){
   room.size=7;
   const bounds=treasureRoomBounds(room,tile),x=Math.round(room.x/tile),z=Math.round(room.z/tile);
   for(let dx=-(bounds.x/tile-.5);dx<=bounds.x/tile-.5;dx++)
    for(let dz=-(bounds.z/tile-.5);dz<=bounds.z/tile-.5;dz++)tiles.add((x+dx)+','+(z+dz));
   continue;
  }
  if(preset?.id===JAIL_PRESET){
   room.size=9;
   const x=Math.round(room.x/tile),z=Math.round(room.z/tile);
   for(let dx=-4;dx<=4;dx++)for(let dz=-4;dz<=4;dz++)tiles.add((x+dx)+','+(z+dz));
   continue;
  }
  if(preset?.size!==7)continue;
  room.size=7;
  const x=Math.round(room.x/tile),z=Math.round(room.z/tile);
  for(let dx=-3;dx<=3;dx++)for(let dz=-3;dz<=3;dz++)tiles.add((x+dx)+','+(z+dz));
 }
}
