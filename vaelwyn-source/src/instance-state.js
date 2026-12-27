import {SKELETON_GOLEM_HEIGHT,MINIBOSS_HEIGHT} from './skeleton-golem.js';
import {MINING_PRESET,chooseMiningChamber,miningChamberHeight,chamberSkeletons} from './dungeon-mining-chamber.js';
import {UPPER_PRESET,chooseUpperChamber,upperChamberHeight,upperChamberEnemies} from './dungeon-upper-chamber.js';
import {TREASURY_PRESET,chooseTreasuryRoom,treasuryChests} from './dungeon-treasury.js';
import {OUTPOST_PRESET,chooseOutpostRoom,outpostEnemies} from './dungeon-outpost.js';
import {RELIQUARY_PRESET,chooseReliquaryRoom,reliquaryEnemies} from './dungeon-reliquary.js';
import {SHRINE_PRESET,chooseShrineRoom,shrineEnemies} from './dungeon-shrine.js';
import {SUPPLY_PRESET,chooseSupplyRoom,supplyGuard,supplyReward} from './dungeon-supply.js';
import {ARCHIVE_PRESET,chooseArchiveRoom,archiveEnemies} from './dungeon-archive.js';
import {BARRACKS_PRESET,chooseBarracksRoom,barracksEnemies} from './dungeon-barracks.js';
import {RETINUE_PRESET,chooseRetinueRoom,retinueDoors,retinueEnemies} from './dungeon-retinue.js';
import {weaponIds} from './dungeon-weapons.js';
import { entranceById } from './world-entrances.js';
import roomLibrary from './dungeon-room-presets.json' with {type:'json'};
import {applyRoomSizes,selectRoomPreset} from './dungeon-room-layout.js';
import {addDungeonCaches} from './dungeon-caches.js';
import {chooseJailRoom,jailEnemies,jailWorldPose,jailKeyPosition} from './dungeon-jail.js';
import {chooseTreasureRoom,treasureEntrance,treasureGalleryHeight} from './dungeon-treasure-room.js';

export const INSTANCE_VERSION=1, TILE=2.6;
const hash=value=>{let h=2166136261;for(const c of String(value)){h=Math.imul(h^c.charCodeAt(0),16777619);}return h>>>0;};
function rng(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
const tileKey=(x,z)=>x+','+z;
export function newWorldState(seed){if(seed===undefined)seed=typeof crypto!=='undefined'&&typeof crypto.randomUUID==='function'?crypto.randomUUID():String(Date.now());return {version:INSTANCE_VERSION,seed:String(seed),interiors:{},dungeons:{}};}
export function readWorldState(value,fallback){
 if(value?.version!==INSTANCE_VERSION||typeof value.seed!=='string')return newWorldState(fallback);
 return {version:INSTANCE_VERSION,seed:value.seed,interiors:structuredClone(value.interiors||{}),dungeons:structuredClone(value.dungeons||{})};
}
// Connected room maze from randomized traversal + occasional extra loops.
// 3x3 rooms separated by two tile corridors; all tiles are snapped to TILE.
export function generateFloor(seed,floor,total,difficulty,version=7){
 const modern=version>=3,wide=version>=2,spacing=wide?9:5,extent=wide?2:1,limit=version>=25?7:wide?5:3;
 const random=rng(hash(seed+':'+floor)),rooms=[{id:'room-0',gx:0,gz:0,x:0,z:0}],used=new Set(['0,0']),edges=[];
 const dirs=[[1,0],[-1,0],[0,1],[0,-1]],count=(difficulty==='easy'?(wide?8:5):difficulty==='normal'?(wide?11:7):(wide?15:9)) + Math.min(floor-1,modern?5:2)+(version>=17?1:0)+(version>=18?1:0)+(version>=19?1:0)+(version>=20?1:0)+(version>=21?1:0)+(version>=22?1:0)+(version>=23?1:0)+(version>=24?1:0)+(version>=25?3+Math.min(floor,3):0);
 const [spineX,spineZ]=dirs[hash(seed+':spine')%dirs.length];
 while(rooms.length<count){
  const frontier=[];for(const r of rooms)for(const [dx,dz] of dirs){
   const gx=r.gx+dx,gz=r.gz+dz;if(Math.abs(gx)>limit||Math.abs(gz)>limit||used.has(tileKey(gx,gz)))continue;
   frontier.push([r,gx,gz]);
  }
  // Prefer extending the most recent branch some of the time.
  // A new room has exactly one neighbouring room. Branches may split, but never rejoin.
  const isolated=version>=5?frontier.filter(([parent,gx,gz])=>
   dirs.filter(([dx,dz])=>used.has(tileKey(gx+dx,gz+dz))).length===1):frontier;
  const candidates=version>=4&&random()<.58?isolated.filter(([r])=>r===rooms.at(-1)):isolated;
  const canExtend=([parent])=>parent.id!=='room-2'&&(version<10||parent.id!=='room-4')&&(version<11||parent.id!=='room-5')&&(version<12||parent.id!=='room-6');
  const allowed=version>=9?isolated.filter(canExtend):isolated;
  // Reserve a side branch for the treasure chamber, with an accessible parent.
  const side=hash(seed+':'+floor+':treasure-branch')%2?1:-1;
  const pool=version>=12&&rooms.length===6
   ? [[rooms[3],3*spineX-side*spineZ,3*spineZ+side*spineX]]
   : version>=11&&rooms.length===5
   ? [[rooms[1],spineX+side*spineZ,spineZ-side*spineX]]
   : version>=10&&rooms.length===4
   ? [[rooms[1],spineX-side*spineZ,spineZ+side*spineX]]
   : version>=9&&rooms.length<4
   ? [[rooms.at(-1),rooms.length*spineX,rooms.length*spineZ]]
   : version>=9 ? (candidates.filter(canExtend).length
      ? candidates.filter(canExtend) : allowed)
   : candidates.length?candidates:isolated;
  if(!pool.length)throw Error('Dungeon layout has no free branch.');
  const [parent,gx,gz]=pool[Math.floor(random()*pool.length)];
  const r={id:'room-'+rooms.length,gx,gz,x:gx*spacing*TILE,z:gz*spacing*TILE};
  used.add(tileKey(gx,gz));rooms.push(r);edges.push([parent.id,r.id]);
 }
 // A few loops, still absolutely deterministic.
 if(version<4)for(const a of rooms)for(const b of rooms)if(a.id<b.id&&Math.abs(a.gx-b.gx)+Math.abs(a.gz-b.gz)===1&&!edges.some(e=>e.includes(a.id)&&e.includes(b.id))&&random()<(modern?Math.max(.05,.24-floor*.04):.20))edges.push([a.id,b.id]);
 // Farthest room by graph distance is the boss room.
 const distances=new Map([[rooms[0].id,0]]),queue=[rooms[0].id];
 for(const a of queue)for(const e of edges){if(!e.includes(a))continue;const b=e.find(id=>id!==a);if(!distances.has(b)){distances.set(b,distances.get(a)+1);queue.push(b);}}
 const bossRoom=rooms.filter(r=>version<12||r.id!=='room-6').reduce((best,r)=>distances.get(r.id)>distances.get(best.id)?r:best,rooms[0]);
 const tiles=new Set();
 for(const r of rooms)for(let dx=-extent;dx<=extent;dx++)for(let dz=-extent;dz<=extent;dz++)tiles.add(tileKey(r.gx*spacing+dx,r.gz*spacing+dz));
 const gates=[];
 for(const [a,b] of edges){const r=rooms.find(x=>x.id===a),s=rooms.find(x=>x.id===b),dx=Math.sign(s.gx-r.gx),dz=Math.sign(s.gz-r.gz);
  for(let n=extent+1;n<spacing-extent;n++)for(let w=wide?-1:0;w<=(wide?1:0);w++)
   tiles.add(tileKey(r.gx*spacing+dx*n-dz*w,r.gz*spacing+dz*n+dx*w));
  if(wide&&r.id!=='room-0')gates.push({id:a+'-'+b,x:(r.x+s.x)/2,z:(r.z+s.z)/2,axis:dx?'x':'z',room:a});
 }
 const final=floor===total;
 const enemies=[],chests=[],traps=[];
 if(wide)for(const r of rooms){
  r.kind=r===rooms[0]?'entrance':r===bossRoom?'boss':
    ['combat','treasure','trap','empty','combat'][Math.floor(random()*5)];
 }
 if(version>=4&&!rooms.some(r=>r.kind==='treasure')){
  const treasure=rooms.find(r=>r.kind==='empty')||rooms.find(r=>r.kind==='combat');
  if(treasure)treasure.kind='treasure';
 }
 const jail=version>=9?chooseJailRoom(rooms,edges,bossRoom,id=>hash(seed+':'+floor+':jail:'+id)):null;
 if(jail)for(let i=gates.length-1;i>=0;i--){
  const id=gates[i].id;
  if(id.startsWith(jail.id+'-')||id.endsWith('-'+jail.id))gates.splice(i,1);
 }
 const mining=version>=12?chooseMiningChamber(rooms,edges):null;
 const treasure=version>=10?chooseTreasureRoom(rooms,edges,bossRoom,id=>hash(seed+':'+floor+':treasure:'+id)):null;
 if(treasure)for(let i=gates.length-1;i>=0;i--)if(gates[i].id===treasure.edge.join('-'))gates.splice(i,1);
 const upper=version>=11?chooseUpperChamber(rooms,edges,bossRoom,id=>hash(seed+':'+floor+':upper:'+id)):null;
 let bossHall=null;
 if(version>=14){
  const available=rooms.slice(1).filter(r=>r!==bossRoom&&!r.presetId);
  const leaves=available.filter(r=>edges.filter(e=>e.includes(r.id)).length===1);
  const choices=leaves.length?leaves:available;
  if(choices.length){
   bossHall=choices.reduce((a,b)=>hash(seed+':'+floor+':hall:'+a.id)<hash(seed+':'+floor+':hall:'+b.id)?a:b);
   const edge=edges.find(e=>e.includes(bossHall.id));
   const parent=rooms.find(r=>r.id===edge.find(id=>id!==bossHall.id));
   bossHall.presetId='numbered-room-3';bossHall.kind='combat';
   bossHall.presetAngle=Math.atan2(parent.gx-bossHall.gx,parent.gz-bossHall.gz);
  }
 }
 let arena=null,arenaDoors=[];
 if(version>=15){
  const available=rooms.slice(1).filter(r=>r!==bossRoom&&!r.presetId);
  const degree=r=>edges.filter(e=>e.includes(r.id)).length;
  const ranked=available.slice().sort((a,b)=>
   (degree(b)>1)-(degree(a)>1)||degree(b)-degree(a)||
   hash(seed+':'+floor+':arena:'+a.id)-hash(seed+':'+floor+':arena:'+b.id));
  arena=ranked[0]||null;
  if(arena){
   const links=edges.filter(e=>e.includes(arena.id));
   const parent=rooms.find(r=>r.id===links[0].find(id=>id!==arena.id));
   arena.presetId='numbered-room-6';arena.kind='combat';
   arena.presetAngle=Math.atan2(parent.gx-arena.gx,parent.gz-arena.gz)+Math.PI/2;
   arenaDoors=links.map(e=>{
    const other=rooms.find(r=>r.id===e.find(id=>id!==arena.id));
    const dx=Math.sign(other.gx-arena.gx),dz=Math.sign(other.gz-arena.gz);
    return {room:arena.id,x:arena.x+dx*3.5*TILE,z:arena.z+dz*3.5*TILE,axis:dx?'x':'z'};
   });
  }
 }
 let retinue=null;
 if(version>=17){
  retinue=chooseRetinueRoom(rooms,edges,bossRoom,id=>hash(seed+':'+floor+':retinue:'+id));
  if(retinue){
   arenaDoors.push(...retinueDoors(retinue,rooms,edges,TILE));
   for(let i=gates.length-1;i>=0;i--){
    const edge=edges.find(e=>e.includes(retinue.id)&&e.join('-')===gates[i].id);
    if(edge)gates.splice(i,1);
   }
  }
 }
 const barracks=version>=18?chooseBarracksRoom(rooms,edges,bossRoom,id=>hash(seed+':'+floor+':barracks:'+id)):null;
 const archive=version>=19?chooseArchiveRoom(rooms,edges,bossRoom,id=>hash(seed+':'+floor+':archive:'+id)):null;
 const supply=version>=20?chooseSupplyRoom(rooms,edges,bossRoom,id=>hash(seed+':'+floor+':supply:'+id)):null;
 const shrine=version>=21?chooseShrineRoom(rooms,edges,bossRoom,id=>hash(seed+':'+floor+':shrine:'+id)):null;
 const treasury=version>=22?chooseTreasuryRoom(rooms,edges,bossRoom,id=>hash(seed+':'+floor+':treasury:'+id)):null;
 const reliquary=version>=23?chooseReliquaryRoom(rooms,edges,bossRoom,id=>hash(seed+':'+floor+':reliquary:'+id)):null;
 const outpost=version>=24?chooseOutpostRoom(rooms,edges,bossRoom,id=>hash(seed+':'+floor+':outpost:'+id)):null;
 if(version>=13)bossRoom.presetId='numbered-room-2';
 if(version>=7)applyRoomSizes(rooms,tiles,roomLibrary,TILE);
 const hpScale=((difficulty==='easy'?1:difficulty==='normal'?1.25:1.6)+(floor-1)*.12)*(version>=25?1.12:1);
 for(const r of rooms.slice(1)){
  if(r===treasury){
   chests.push(...treasuryChests(r,roomLibrary.presets.find(p=>p.id===TREASURY_PRESET),
    id=>hash(seed+':'+floor+':'+r.id+':'+id)));
   continue;
  }
  if(r===outpost){
   enemies.push(...outpostEnemies(r,roomLibrary.presets.find(p=>p.id===OUTPOST_PRESET),hpScale));
   continue;
  }
  if(r===reliquary){
   enemies.push(...reliquaryEnemies(r,roomLibrary.presets.find(p=>p.id===RELIQUARY_PRESET),hpScale));
   continue;
  }
  if(r===shrine){
   enemies.push(...shrineEnemies(r,roomLibrary.presets.find(p=>p.id===SHRINE_PRESET),hpScale));
   continue;
  }
  if(r===supply){
   const preset=roomLibrary.presets.find(p=>p.id===SUPPLY_PRESET);
   enemies.push(supplyGuard(r,preset,hpScale));
   const chest=preset.props.find(p=>p.supplyRewardChest);
   chests.push({id:r.id+'-class-supply',...jailWorldPose(r,chest),gold:true,mimic:false,
    classChest:true,guardId:r.id+'-supply-keeper',loot:supplyReward('Warrior')});
   continue;
  }
  if(r===archive){
   enemies.push(...archiveEnemies(r,roomLibrary.presets.find(p=>p.id===ARCHIVE_PRESET),hpScale));
   continue;
  }
  if(r===barracks){
   enemies.push(...barracksEnemies(r,roomLibrary.presets.find(p=>p.id===BARRACKS_PRESET),hpScale));
   continue;
  }
  if(r===retinue){
   enemies.push(...retinueEnemies(r,roomLibrary.presets.find(p=>p.id===RETINUE_PRESET),hpScale));
   continue;
  }
  if(r===arena){
   const spec=roomLibrary.presets.find(p=>p.id===r.presetId).bossSpawn;
   enemies.push({id:r.id+'-arena-king',model:spec.model,...jailWorldPose(r,spec),
    hp:Math.round(900*hpScale),damage:Math.round(25*hpScale),height:spec.height,speed:2.25,
    miniBoss:true,encounter:r.id,label:'Bone King'});
   continue;
  }
  if(r===bossHall){
   const spec=roomLibrary.presets.find(p=>p.id===r.presetId).bossSpawn;
   enemies.push({id:r.id+'-hall-keeper',model:spec.model,...jailWorldPose(r,spec),
    hp:Math.round(750*hpScale),damage:Math.round(23*hpScale),height:spec.height,speed:2.2,
    miniBoss:true,label:'Hall Keeper'});
   continue;
  }
  if(r===mining){
   enemies.push(...chamberSkeletons(r,roomLibrary.presets.find(p=>p.id===MINING_PRESET),hpScale));
   continue;
  }
  if(r===upper){
   const preset=roomLibrary.presets.find(p=>p.id===UPPER_PRESET);
   enemies.push(...upperChamberEnemies(r,preset,hpScale));
   continue;
  }
  if(r===treasure?.room){
   const chest=jailWorldPose(r,{x:-1.7,z:-1.15});
   chests.push({id:r.id+'-treasure',...chest,mimic:false,loot:{id:'stone',count:12}});
   if(version>=12){
    enemies.push(...chamberSkeletons(r,roomLibrary.presets.find(p=>p.id===r.presetId),hpScale));
    continue;
   }
   for(const [i,p] of [{x:0,z:-2.2},{x:1.7,z:-2.2}].entries()){
    enemies.push({id:r.id+'-treasure-guard-'+i,model:'skeleton',...jailWorldPose(r,p),
     hp:Math.round(75*hpScale),damage:Math.round(9*hpScale),height:1.75,speed:2.8});
   }
   continue;
  }
  if(r===jail){
   const preset=roomLibrary.presets.find(p=>p.id===r.presetId);
   enemies.push(...jailEnemies(r,preset.skeletonCells,hpScale,version>=16));
   continue;
  }
  if(r!==bossRoom&&(!wide||r.kind==='combat')){
   for(let i=0;i<2+(random()<.25?1:0)+(version>=25&&floor>=2?1:0);i++){
    const model=(version>=4?['skeleton','boneRogue','boneMage']:['skeleton','boneRogue','boneMage','goblin'])[Math.floor(random()*(version>=4?3:4))];
    // Goblin scouts occasionally occupy a skeleton room.
    const scout=version>=4&&i===0&&hash(seed+':'+floor+':'+r.id+':scout')%8===0;
    enemies.push({id:r.id+'-mob-'+i,model:scout?'goblin':model,x:r.x+(i-1)*(wide?2.5:1.7),z:r.z-(version>=4?0:1.6),hp:Math.round(75*hpScale),damage:Math.round(9*hpScale),height:1.65,speed:2.8});
   }
  }
  if((r===bossRoom&&version<13&&(!modern||!final))||r.kind==='treasure'||(r!==bossRoom&&random()<(wide?.35:.64))){
   const mimic=r!==bossRoom&&random()<.23;
   chests.push({id:r.id+'-chest',x:r.x-2.1,z:r.z+2.0,mimic,loot:{id:r===bossRoom?'runicBlade':modern&&r.kind==='treasure'?weaponIds[Math.floor(random()*(weaponIds.length-1))]:random()<.5?'herb':'stone',count:r===bossRoom||modern&&r.kind==='treasure'?1:4+Math.floor(random()*7)}});
  }
  if(version>=4&&r.kind==='treasure'&&difficulty!=='easy'){
   chests.push({id:r.id+'-cache',x:r.x+2.3,z:r.z+2.1,mimic:false,
    loot:{id:'stone',count:(difficulty==='hard'?10:6)+floor}});
  }
 }

 // The jail's far door needs the key hidden in a cell. The entrance stays open.
 const jailPickup=[];
 if(version>=16&&jail){
  const onward=edges.find(e=>e[0]===jail.id);
  if(onward){
   const next=rooms.find(r=>r.id===onward[1]),dx=Math.sign(next.gx-jail.gx),dz=Math.sign(next.gz-jail.gz);
   const id='jail-key-'+jail.id;
   gates.push({id:onward.join('-'),x:(jail.x+next.x)/2,z:(jail.z+next.z)/2,
    axis:dx?'x':'z',room:jail.id,lock:'gold',keyGroup:id,jailDoor:true});
   const preset=roomLibrary.presets.find(p=>p.id==='numbered-room-7');
   jailPickup.push({id,...jailKeyPosition(jail,preset.skeletonCells,
    cell=>hash(seed+':'+floor+':jail-key:'+cell)),y:.08,label:'Cell key'});
  }
 }
 // Locked doors have a key bearer on the accessible side of the door.
 if(version>=6)for(const g of gates){
  if(g.keyGroup)continue;
  const roll=hash(seed+':'+floor+':'+g.id+':lock');
  if(roll%100>=60)continue;
  g.lock=roll%10<5?'bronze':roll%10<8?'silver':'gold';
  let bearer=enemies.find(v=>v.id.startsWith(g.room+'-')&&!v.keyGates&&!v.encounter&&!v.miniBoss);
  if(!bearer){
   const room=rooms.find(r=>r.id===g.room);
   bearer={id:g.room+'-keyguard-'+g.id,model:'skeleton',x:room.x+1.6,z:room.z-1.6,
    hp:Math.round(75*hpScale),damage:Math.round(9*hpScale),height:1.75,speed:2.8};
   enemies.push(bearer);
  }
  g.keyEnemyId=bearer.id;
  (bearer.keyGates??=[]).push(g.id);
 }
 if(version>=13){
  const preset=roomLibrary.presets.find(p=>p.id===bossRoom.presetId);
  const stair=dungeonStairs({tiles:[...tiles],rooms,bossRoom,final:false,raisedEntrance:false}).find(s=>s.id==='descend');
  const occupied=[];
  const alternatives=[[-3.4,-3.4],[3.4,-3.4],[-3.4,3.4],[3.4,3.4],[-3.5,0],[3.5,-1.7],[0,3.7],[-2.8,-1.8]];
  for(const [i,p] of preset.props.filter(p=>p.room2Loot).entries()){
   const fits=([x,z])=>Math.hypot(x,z+.6)>2.7&&
    !occupied.some(v=>Math.hypot(x-v[0],z-v[1])<1.6)&&
    room2StairClear(stair,bossRoom.x+x,bossRoom.z+z,1);
   const pos=[[p.x,p.z],...alternatives].find(fits)||[p.x,p.z];
   occupied.push(pos);
   const loot=[{id:'stone',count:10},{id:'herb',count:6},{id:'stone',count:12},
    {id:'lockpick',count:1},{id:'runicBlade',count:1},{id:'herb',count:8}][i];
   chests.push({id:bossRoom.id+'-vault-'+i,x:bossRoom.x+pos[0],z:bossRoom.z+pos[1],
    angle:p.angle,gold:p.model==='kit_chest_gold',mimic:false,loot});
  }
 }
 const guardianType=version>=25&&hash(seed+':'+floor+':guardian')%2?'boneMage':'skeletonGolem';
 const guardianNames={skeletonGolem:'Skeleton Golem',boneMage:'Skeleton Necromancer'};
 enemies.push({id:'guardian',model:guardianType,
  x:bossRoom.x,z:bossRoom.z-(version>=13?.6:1.1),hp:Math.round((version>=13?(final?1100:850):version>=4?(final?1100:650):(final?420:250))*hpScale),
  damage:Math.round((version>=4?(final?30:23):(final?20:15))*hpScale),
  height:version>=25?({skeletonGolem:7.2,boneMage:3.8}[guardianType]):version>=13?5.1:version>=4?(final?5.1:3.8):(final?2.1:3.2),speed:2.35,boss:true,label:version>=25?guardianNames[guardianType]:final?'Vault Keeper':'Skeleton Golem'});
 if(version>=6){
  const eligible=chests.filter(c=>!c.mimic&&['stone','herb'].includes(c.loot.id));
  for(const c of eligible)if(hash(seed+':'+floor+':'+c.id+':pick')%100<30)c.loot={id:'lockpick',count:1};
 }
 // Separate seeded rolls keep trap placement independent of room and loot generation.
 if(wide)for(const r of rooms.slice(1)){
  if(r===jail||r===treasure?.room||r===upper||r===mining||r===retinue||r===barracks||r===archive||r===supply||r===shrine||r===treasury||r===reliquary||r===outpost)continue;
  const roll=rng(hash(seed+':'+floor+':'+r.id+':hidden-traps'));
  const count=Math.floor(roll()*(version>=25?5:4)),placed=[];
  for(let i=0;i<80&&placed.length<count;i++){
   const spread=(r.size||5)*TILE-4.2;
   const x=r.x+(roll()-.5)*spread,z=r.z+(roll()-.5)*spread;
   if(placed.some(t=>Math.hypot(x-t.x,z-t.z)<1.6))continue;
   if(chests.some(c=>Math.hypot(x-c.x,z-c.z)<1.2))continue;
   if(r===bossRoom&&Math.hypot(x-(r.x+2.4),z-(r.z+2.25))<1.6)continue;
   const t={x,z,radius:.55,room:r.id};placed.push(t);traps.push(t);
  }
 }
 const pickupKeys=[];
 if(treasure){
  const {room,parent,edge}=treasure,pos=treasureEntrance(room),id=edge.join('-');
  gates.push({id,...pos,axis:Math.abs(Math.sin(room.presetAngle))>.5?'x':'z',
   room:parent.id,lock:'gold',keyGroup:id,treasureDoor:true,...(version>=12?{encounterRoom:room.id}:{})});
  pickupKeys.push({id,x:parent.x+1.6,z:parent.z-1.6,y:.08,label:'Treasure room key'});
 }
 pickupKeys.push(...jailPickup);
 // The entrance key opens every passage out of the first chamber.
 const entryKey=version>=8?{id:'entry',x:-3.8,z:-3.8,y:-ENTRY_HEIGHT+.12}:null;
 if(entryKey)for(const e of edges.filter(e=>e.includes('room-0'))){
  const other=rooms.find(r=>r.id===e.find(id=>id!=='room-0'));
  const dx=Math.sign(other.gx),dz=Math.sign(other.gz);
  gates.push({id:'entry-'+other.id,x:dx*6*TILE,z:dz*6*TILE,axis:dx?'x':'z',
   room:'room-0',lock:'gold',keyGroup:'entry'});
 }
 const decorations=version>=10?addDungeonCaches({rooms,chests,enemies,gates,traps,pickupKeys,entryKey},
  roomLibrary,selectRoomPreset,id=>rng(hash(seed+':'+floor+':'+id+':supplies'))):[];
 // Apply the visual size to existing saves as well as newly generated rooms.
 for(const enemy of enemies){
  // Dungeon bosses use the same two identities in authored rooms and generated floors.
  if(enemy.miniBoss){
   const necromancer=enemy.role==='mage'||enemy.model==='boneMage'||enemy.model==='boneMageRed';
   enemy.model=necromancer?'boneMage':'skeletonGolem';
   enemy.label=necromancer?'Skeleton Necromancer':'Skeleton Golem';
   if(necromancer){enemy.role='mage';enemy.height=3.8;}
   else enemy.height=SKELETON_GOLEM_HEIGHT;
  }
  if(enemy.id==='guardian'&&enemy.model==='boneMage')enemy.role='mage';
  if(enemy.model==='skeletonGolem')enemy.height=SKELETON_GOLEM_HEIGHT;
  else if(enemy.miniBoss)enemy.height=Math.max(enemy.height||0,MINIBOSS_HEIGHT);
 }
 return {floor,raisedEntrance:modern,tiles:[...tiles],rooms,edges,gates,arenaDoors,traps,bossRoom,enemies,chests,decorations,entryKey,pickupKeys,spawn:{x:0,z:0},exit:{x:0,z:2.45},descent:{x:bossRoom.x+2.4,z:bossRoom.z+2.25},final};
}
export function dungeonLayout(e,d,floor){return generateFloor(d.seed,floor,e.floors,e.difficulty,d.layoutVersion||1);}
export function floorState(d,floor){return d.floors[String(floor)]||{hp:{},chests:{}};}
export function enemyHP(f,e){return f.hp[e.id]??e.hp;}
export function chestState(f,id){return f.chests[id]||{status:'sealed'};}
export function mimicEnemy(chest){return {id:'mimic-'+chest.id,model:'mimic',x:chest.x,z:chest.z,hp:125,damage:13,height:1.4,speed:2.9,label:'Mimic'};}
export function allFloorLoot(layout,f){return layout.chests.every(c=>chestState(f,c.id).status==='looted');}
export function floorComplete(layout,f){
 return layout.enemies.filter(e=>e.boss||e.encounter&&f.encounters?.[e.encounter]).every(e=>enemyHP(f,e)<=0);
}
export function remainingTime(d,now=Date.now()){return Math.max(0,(d?.cooldownUntil||0)-now);}
function newDungeon(world,e,generation){return {generation,layoutVersion:25,seed:String(hash(world.seed+':'+e.id+':'+generation)),unlocked:1,floors:{},cooldownUntil:0,clearedAt:0};}
export function applyInstanceAction(world,action,actor,now=Date.now()){
 const e=entranceById(action.entranceId);if(!e)throw Error('Unknown entrance.');
 if(e.kind==='house'){
  const h=world.interiors[e.interiorId]??(world.interiors[e.interiorId]={ownerId:null,ownerName:null,furniture:{}});
  if(action.type==='enter')return h;
  if(action.type==='claim'){
   if(!e.claimable)throw Error('This public building cannot be claimed.');
   if(h.ownerId&&h.ownerId!==actor.id)throw Error('This house belongs to '+h.ownerName+'.');
   h.ownerId=actor.id;h.ownerName=actor.name;return h;
  }
  if(action.type==='release'){
   if(h.ownerId!==actor.id)throw Error('Only the owner can release this house.');
   h.ownerId=null;h.ownerName=null;return h;
  }
  throw Error('Invalid housing action.');
 }
 let d=world.dungeons[e.id];
 if(action.type==='enter'){
  if(remainingTime(d,now))throw Error('Dungeon is sealed for '+Math.ceil(remainingTime(d,now)/60000)+' min.');
  if(!d||d.clearedAt){d=newDungeon(world,e,(d?.generation||0)+1);world.dungeons[e.id]=d;}
  return d;
 }
 if(!d||d.clearedAt||action.generation!==d.generation)throw Error('This dungeon run has ended.');
 const floor=Number(action.floor);
 if(!Number.isInteger(floor)||floor<1||floor>d.unlocked||floor>e.floors)throw Error('Floor not unlocked.');
 const layout=dungeonLayout(e,d,floor),f=d.floors[String(floor)]??(d.floors[String(floor)]={hp:{},chests:{}});
 let encounterCleared=false;
 if(action.type==='resetArena'){
  const room=layout.rooms.find(r=>r.id===action.roomId&&['numbered-room-6',RETINUE_PRESET].includes(r.presetId));
  if(!room)throw Error('Unknown arena.');
  const boss=layout.enemies.find(e=>e.encounter===room.id&&e.miniBoss);
  if(!boss||!f.encounters?.[room.id]||!layout.enemies.some(e=>e.encounter===room.id&&enemyHP(f,e)>0))return {already:true};
  delete f.encounters[room.id];for(const e of layout.enemies.filter(e=>e.encounter===room.id))delete f.hp[e.id];
  return {reset:true};
 }
 if(action.type==='openEncounter'){
  const room=layout.rooms.find(r=>r.id===action.roomId&&[UPPER_PRESET,MINING_PRESET,'numbered-room-6',RETINUE_PRESET,BARRACKS_PRESET,ARCHIVE_PRESET,SUPPLY_PRESET,SHRINE_PRESET,RELIQUARY_PRESET,OUTPOST_PRESET].includes(r.presetId));
  if(!room)throw Error('Unknown encounter.');
  f.encounters??={};
  if(f.encounters[room.id])return {already:true};
  f.encounters[room.id]=true;
  return {opened:true};
 }
 if(action.type==='damage'){
  const target=layout.enemies.find(v=>v.id===action.enemyId)||layout.chests.filter(c=>c.mimic&&chestState(f,c.id).status==='mimic').map(mimicEnemy).find(v=>v.id===action.enemyId);
  if(!target||target.encounter&&!f.encounters?.[target.encounter]||!Number.isFinite(action.amount)||action.amount<=0||action.amount>500)throw Error('Invalid damage.');
  const previous=enemyHP(f,target);
  f.hp[target.id]=Math.max(0,previous-action.amount);
  if(previous>0&&!f.hp[target.id]&&target.encounter)
   encounterCleared=layout.enemies.filter(v=>v.encounter===target.encounter).every(v=>enemyHP(f,v)<=0);
  if(previous>0&&!f.hp[target.id]&&target.keyGates?.length){
   f.keyOwners??={};
   const keys=[];
   for(const gateId of target.keyGates){
    const gate=layout.gates.find(g=>g.id===gateId);
    if(!gate||f.keyOwners[gateId])continue;
    f.keyOwners[gateId]=actor.id;
    keys.push({id:gate.lock+'Key',count:1,keyId:dungeonKeyId(e.id,d.generation,floor,gateId)});
   }
   return {keys};
  }
  if(!f.hp[target.id]&&target.model==='mimic'){
   const chest=layout.chests.find(c=>'mimic-'+c.id===target.id);f.chests[chest.id]={status:'ready'};
  }
 }else if(action.type==='takeKey'){
  const key=layout.entryKey?.id===action.keyId?layout.entryKey:layout.pickupKeys?.find(k=>k.id===action.keyId);
  if(!key)throw Error('Unknown key.');
  if(f.keyOwners?.[key.id])throw Error('The key was already collected.');
  f.keyOwners??={};f.keyOwners[key.id]=actor.id;
  return {keys:[{id:'goldKey',count:1,keyId:dungeonKeyId(e.id,d.generation,floor,key.id)}]};
 }else if(action.type==='unlock'){
  const gate=layout.gates.find(g=>g.id===action.gateId&&g.lock);
  if(!gate)throw Error('Unknown lock.');
  if(gateOpen(gate,layout,f))return {already:true};
  if(action.method!=='key'&&action.method!=='lockpick')throw Error('Invalid unlock method.');
  const keyGroup=gate.keyGroup||gate.id;
  if(gate.keyGroup&&action.method!=='key')throw Error('Find the matching key first.');
  if(action.method==='key'&&(action.keyId!==dungeonKeyId(e.id,d.generation,floor,keyGroup)||f.keyOwners?.[keyGroup]!==actor.id))
   throw Error('You need the matching key.');
  f.gates??={};
  const state=f.gates[gate.id]??={attempts:0,open:false};
  const success=action.method==='key'||gate.lock==='bronze'||
   gate.lock==='silver'&&hash(d.seed+':'+floor+':'+gate.id+':'+state.attempts)%2===0;
  if(action.method==='lockpick')state.attempts++;
  state.open=success;
  if(success&&gate.encounterRoom){f.encounters??={};f.encounters[gate.encounterRoom]=true;}
  if(success&&gate.keyGroup)for(const sibling of layout.gates.filter(g=>g.keyGroup===gate.keyGroup)){
   f.gates[sibling.id]={attempts:0,open:true};
  }
  return {opened:success,pickBroken:action.method==='lockpick',encounterOpened:success&&!!gate.encounterRoom};
 }else if(action.type==='chest'){
  const c=layout.chests.find(v=>v.id===action.chestId);if(!c)throw Error('Unknown chest.');
  const state=chestState(f,c.id);
  if(c.classChest){
   const guard=layout.enemies.find(v=>v.id===c.guardId);
   if(!guard||enemyHP(f,guard)>0)throw Error('Defeat the Supply Keeper first.');
   if(state.claimers?.[actor.id])return {already:true,claimer:actor.id};
   const loot=supplyReward(action.classId||actor.classId);
   f.chests[c.id]={status:'personal',claimers:{...state.claimers,[actor.id]:loot.id}};
   return {opened:true,loot};
  }
  if(state.status==='looted')return {already:true,claimer:state.claimer};
  if(state.status==='mimic')throw Error('Defeat the mimic first.');
  if(state.status==='sealed'&&c.mimic){f.chests[c.id]={status:'mimic'};return {mimic:true};}
  f.chests[c.id]={status:'looted',claimer:actor.id};
 }else if(action.type==='descend'){
  if(layout.final)throw Error('This is the final floor.');
  if(!floorComplete(layout,f))throw Error(layout.enemies.some(e=>e.encounter&&f.encounters?.[e.encounter]&&enemyHP(f,e)>0)
   ?'Clear the upper chamber and defeat the floor guardian first.':'Defeat the floor guardian first.');
  d.unlocked=Math.max(d.unlocked,floor+1);
 }else throw Error('Invalid dungeon action.');
 if(floor===e.floors&&floorComplete(layout,f)&&Array.from({length:e.floors},(_,i)=>i+1).every(i=>floorComplete(dungeonLayout(e,d,i),floorState(d,i)))){
  d.clearedAt=now;d.cooldownUntil=now+e.cooldownMinutes*60000;
 }
 return {encounterCleared,cleared:!!d.clearedAt,...(d.clearedAt?{reward:{id:'vaultBlade',count:1}}:{})};
}

export function dungeonKeyId(entranceId,generation,floor,gateId){
 return [entranceId,generation,floor,gateId].join(':');
}
export function arenaEntered(room,x,z){
 return Math.abs(x-room.x)<7.2&&Math.abs(z-room.z)<7.2;
}
export function arenaLocked(roomId,layout,f){
 return !!f.encounters?.[roomId]&&layout.enemies.some(e=>e.encounter===roomId&&enemyHP(f,e)>0);
}
export function gateOpen(gate,layout,f){
 if(gate.lock)return !!f.gates?.[gate.id]?.open;
 return layout.enemies.filter(e=>e.id.startsWith(gate.room+'-')).every(e=>enemyHP(f,e)<=0);
}

// The entrance room opens into recessed flights at each connected corridor.
export const ENTRY_HEIGHT=3.8;
export function dungeonEntryFlights(layout) {
 if(!layout.raisedEntrance)return [];
 const room=layout.rooms[0];
 return layout.edges.filter(e=>e.includes(room.id)).map(e=>{
  const other=layout.rooms.find(r=>r.id===e.find(id=>id!==room.id));
  const dx=Math.sign(other.gx-room.gx),dz=Math.sign(other.gz-room.gz);
  return {x:room.x,z:room.z,dx,dz,high:2.5*TILE,low:2.5*TILE+6.4,angle:Math.atan2(dx,dz)};
 });
}
export function dungeonEntryTiles(layout) {
 const tiles=new Set(layout.tiles);
 for(const f of dungeonEntryFlights(layout))for(let n=3;n<=5;n++)for(const w of [-1,1]){
  tiles.delete(tileKey(Math.round(f.x/TILE)+f.dx*n-f.dz*w,Math.round(f.z/TILE)+f.dz*n+f.dx*w));
 }
 return tiles;
}
// Floor tiles remain in the navigation grid beneath entry flights. Split their
// visible surfaces at the landing so they cannot cover the descending steps.
export function dungeonEntryFloorParts(layout,x,z){
 const half=TILE/2;
 for(const f of dungeonEntryFlights(layout)){
  const along=(x-f.x)*f.dx+(z-f.z)*f.dz;
  const across=(x-f.x)*f.dz-(z-f.z)*f.dx;
  if(Math.abs(across)>.01||along+half<=f.high||along-half>=f.low)continue;
  const intervals=[[along-half,Math.min(along+half,f.high)],
   [Math.max(along-half,f.low),along+half]].filter(([a,b])=>b-a>1e-6);
  return intervals.map(([a,b])=>{
   const offset=(a+b)/2-along;
   return {x:x+f.dx*offset,z:z+f.dz*offset,
    w:f.dx?b-a:TILE,d:f.dz?b-a:TILE};
  });
 }
 return null;
}
export function dungeonGroundHeight(layout,stairs,x,z){
 if(!layout?.raisedEntrance)return stairHeight(stairs,x,z);
 const room=layout.rooms[0],rx=x-room.x,rz=z-room.z;
 let height=Math.abs(rx)<=2.5*TILE&&Math.abs(rz)<=2.5*TILE?-ENTRY_HEIGHT:0;
 for(const f of dungeonEntryFlights(layout)){
  const along=rx*f.dx+rz*f.dz,across=rx*f.dz-rz*f.dx;
  if(along>=f.high&&along<=f.low&&Math.abs(across)<1.12)
   height=-ENTRY_HEIGHT*(f.low-along)/(f.low-f.high);
 }
 for(const room of layout.rooms)if(room.presetId===MINING_PRESET){
  const upper=miningChamberHeight(room,x,z);
  if(upper!==null)height=Math.max(height,upper);
 }
 for(const room of layout.rooms)if(room.presetId===UPPER_PRESET){
  const upper=upperChamberHeight(room,x,z);
  if(upper!==null)height=Math.max(height,upper);
 }
 for(const room of layout.rooms)if(room.presetId==='numbered-room-8'){
  const gallery=treasureGalleryHeight(room,x,z);
  if(gallery!==null)height=Math.max(height,gallery);
 }
 for(const stair of stairs){
  const {along,across}=stairCoordinates(stair,x,z);
  if(Math.abs(across)<1.07&&along>=-3.2&&along<=stair.landingEnd)
   height=Math.max(height,(stair.base||0)+3.8*Math.min(1,(along+3.2)/6.4));
 }
 return height;
}
export function room2StairClear(stair,x,z,padding=0){
 if(!stair)return true;
 const dx=x-stair.x,dz=z-stair.z;
 const along=dx*stair.dx+dz*stair.dz,across=dx*stair.dz-dz*stair.dx;
 return along < -3.2-padding || along > stair.landingEnd+padding || Math.abs(across)>1.55+padding;
}
// Place exit flights along solid room walls, with a landing at the doorway.
export function dungeonStairs(layout) {
 const tiles=new Set(layout.tiles);
 function stair(room,id) {
  const dirs=[[0,1],[1,0],[0,-1],[-1,0]];
  const compact=!tiles.has(tileKey(Math.round(room.x/TILE)+2,Math.round(room.z/TILE)+2));
  if(compact){
   const side=dirs.find(([x,z])=>!tiles.has(tileKey(Math.round(room.x/TILE)+x*2,Math.round(room.z/TILE)+z*2)));
   if(side){
    const [sx,sz]=side,dx=sz,dz=-sx,angle=Math.atan2(dx,dz);
    const x=room.x+sx*TILE,z=room.z+sz*TILE;
    return {id,x,z,dx,dz,angle,model:'stairs_walled',sideX:sx,sideZ:sz,
     doorX:x+dx*1.5*TILE,doorZ:z+dz*1.5*TILE,landingEnd:1.5*TILE,
     spawn:{x:room.x-dx*2,z:room.z-dz*2,yaw:Math.atan2(-dx*2-sx*TILE,-dz*2-sz*TILE)}};
   }
   return {id,x:room.x,z:room.z,dx:0,dz:1,angle:0,model:'stairs_walled',sideX:0,sideZ:0,
    doorX:room.x,doorZ:room.z+1.5*TILE,landingEnd:1.5*TILE,
    spawn:{x:room.x,z:room.z-2,yaw:Math.PI}};
  }
  const side=dirs.find(([x,z])=>!tiles.has(tileKey(Math.round(room.x/TILE)+x*3,Math.round(room.z/TILE)+z*3)));
  if(!side){
   if(id==='exit'&&layout.raisedEntrance){
    const f=dungeonEntryFlights(layout)[0];
    return {id,x:room.x+2*TILE,z:room.z+2.7,dx:0,dz:1,angle:0,model:'stairs_wall_right',
     sideX:1,sideZ:0,doorX:room.x+2*TILE,doorZ:room.z+2.5*TILE,landingEnd:4.05,
     base:-ENTRY_HEIGHT,spawn:{x:room.x+2*(f?.dx||0),z:room.z+2*(f?.dz||0),yaw:Math.atan2(-(f?.dx||0),-(f?.dz||1))}};
   }
   const [dx,dz]=dirs[0],angle=Math.atan2(dx,dz);
   return {id,x:room.x+dx*2.7,z:room.z+dz*2.7,dx,dz,angle,model:'stairs_walled',sideX:0,sideZ:0,
    doorX:room.x+dx*2.5*TILE,doorZ:room.z+dz*2.5*TILE,landingEnd:4.05,
    spawn:{x:room.x-dx*2,z:room.z-dz*2,yaw:angle}};
  }
  const [sx,sz]=side,dx=sz,dz=-sx,angle=Math.atan2(dx,dz);
  const rightX=Math.cos(angle),rightZ=-Math.sin(angle);
  // The rendered stair is rotated by PI to make its high end face the door.
  // That rotation also swaps the asset's left and right walls.
  const model=sx*rightX+sz*rightZ>0?'stairs_wall_right':'stairs_wall_left';
  const entry=id==='exit'&&layout.raisedEntrance,flight=entry?dungeonEntryFlights(layout)[0]:null;
  return {id,...(entry?{base:-ENTRY_HEIGHT}:{}),x:room.x+sx*5.05,z:room.z+sz*5.05,dx,dz,angle,model,sideX:sx,sideZ:sz,
   doorX:room.x+sx*2*TILE+dx*2.5*TILE,doorZ:room.z+sz*2*TILE+dz*2.5*TILE,landingEnd:6.1,
   spawn:entry?{x:room.x+2*(flight?.dx||0),z:room.z+2*(flight?.dz||0),yaw:Math.atan2(-(flight?.dx||0),-(flight?.dz||1))}:{x:room.x-dx*2,z:room.z-dz*2,yaw:Math.atan2(-sx,-sz)}};
 }
 return [stair(layout.rooms[0],'exit'),...(!layout.final?[stair(layout.bossRoom,'descend')]:[])];
}
export function stairCoordinates(stair,x,z) {
 const dx=x-stair.x,dz=z-stair.z;
 return {along:dx*stair.dx+dz*stair.dz,across:dx*stair.dz-dz*stair.dx};
}
export function stairHeight(stairs,x,z) {
 let height=-Infinity;
 for(const stair of stairs){
  const {along,across}=stairCoordinates(stair,x,z);
  if(Math.abs(across)<1.07&&along>=-3.2&&along<=stair.landingEnd)
   height=Math.max(height,(stair.base||0)+3.8*Math.min(1,(along+3.2)/6.4));
 }
 return Number.isFinite(height)?height:0;
}
export function stairActivated(stair,x,z) {
 const {along,across}=stairCoordinates(stair,x,z);
 return along>=stair.landingEnd-.85&&along<=stair.landingEnd&&Math.abs(across)<.8;
}
