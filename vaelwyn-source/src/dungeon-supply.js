import {jailWorldPose} from './dungeon-jail.js';
import {upperLocal} from './dungeon-upper-chamber.js';

export const SUPPLY_PRESET='stores';
export function chooseSupplyRoom(rooms,edges,boss,rank){
 const degree=r=>edges.filter(e=>e.includes(r.id)).length;
 const room=rooms.slice(1).filter(r=>r!==boss&&!r.presetId)
  .sort((a,b)=>degree(a)-degree(b)||rank(a.id)-rank(b.id))[0];
 if(!room)return null;
 const edge=edges.find(e=>e.includes(room.id));
 const parent=rooms.find(r=>r.id===edge.find(id=>id!==room.id));
 room.presetId=SUPPLY_PRESET;room.kind='combat';
 room.presetAngle=Math.atan2(parent.gx-room.gx,parent.gz-room.gz);
 return room;
}
export function supplyEntered(room,x,z){
 const p=upperLocal(room,x,z);
 return Math.abs(p.x)<10.3&&Math.abs(p.z)<5.9;
}
export function supplyGuard(room,preset,scale){
 const p=preset.bossSpawn;
 return {id:room.id+'-supply-keeper',model:p.model,...jailWorldPose(room,p),
  role:'boss',height:p.height,hp:Math.round(420*scale),damage:Math.round(18*scale),
  speed:2.2,miniBoss:true,encounter:room.id,label:'Supply Keeper'};
}
export const supplyRewards={
 Mage:'cryptStaff',Cleric:'supplyMace',Warrior:'raiderAxe',Paladin:'ironSword',
 Rogue:'supplyDagger',Ranger:'hunterBow',Druid:'supplyWand'
};
export function supplyReward(classId){
 return {id:Object.hasOwn(supplyRewards,classId)?supplyRewards[classId]:'ironSword',count:1};
}
