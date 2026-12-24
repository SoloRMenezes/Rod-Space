import { entranceById } from './world-entrances.js';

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
export function generateFloor(seed,floor,total,difficulty){
 const random=rng(hash(seed+':'+floor)),rooms=[{id:'room-0',gx:0,gz:0,x:0,z:0}],used=new Set(['0,0']),edges=[];
 const dirs=[[1,0],[-1,0],[0,1],[0,-1]],count=(difficulty==='easy'?5:difficulty==='normal'?7:9)+Math.min(floor-1,2);
 while(rooms.length<count){
  const frontier=[];for(const r of rooms)for(const [dx,dz] of dirs){
   const gx=r.gx+dx,gz=r.gz+dz;if(Math.abs(gx)>3||Math.abs(gz)>3||used.has(tileKey(gx,gz)))continue;
   frontier.push([r,gx,gz]);
  }
  const [parent,gx,gz]=frontier[Math.floor(random()*frontier.length)];
  const r={id:'room-'+rooms.length,gx,gz,x:gx*5*TILE,z:gz*5*TILE};
  used.add(tileKey(gx,gz));rooms.push(r);edges.push([parent.id,r.id]);
 }
 // A few loops, still absolutely deterministic.
 for(const a of rooms)for(const b of rooms)if(a.id<b.id&&Math.abs(a.gx-b.gx)+Math.abs(a.gz-b.gz)===1&&!edges.some(e=>e.includes(a.id)&&e.includes(b.id))&&random()<.20)edges.push([a.id,b.id]);
 // Farthest room by graph distance is the boss room.
 const distances=new Map([[rooms[0].id,0]]),queue=[rooms[0].id];
 for(const a of queue)for(const e of edges){if(!e.includes(a))continue;const b=e.find(id=>id!==a);if(!distances.has(b)){distances.set(b,distances.get(a)+1);queue.push(b);}}
 const bossRoom=rooms.reduce((best,r)=>distances.get(r.id)>distances.get(best.id)?r:best,rooms[0]);
 const tiles=new Set();
 for(const r of rooms)for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)tiles.add(tileKey(r.gx*5+dx,r.gz*5+dz));
 for(const [a,b] of edges){const r=rooms.find(x=>x.id===a),s=rooms.find(x=>x.id===b),dx=Math.sign(s.gx-r.gx),dz=Math.sign(s.gz-r.gz);
  for(let n=2;n<=3;n++)tiles.add(tileKey(r.gx*5+dx*n,r.gz*5+dz*n));}
 const enemies=[],chests=[];
 const hpScale=(difficulty==='easy'?1:difficulty==='normal'?1.25:1.6)+(floor-1)*.12;
 for(const r of rooms.slice(1)){
  if(r!==bossRoom){
   for(let i=0;i<2+(random()<.25?1:0);i++){
    const model=['skeleton','boneRogue','boneMage','goblin'][Math.floor(random()*4)];
    enemies.push({id:r.id+'-mob-'+i,model,x:r.x+(i-1)*1.7,z:r.z-1.6,hp:Math.round(75*hpScale),damage:Math.round(9*hpScale),height:1.65,speed:2.8});
   }
  }
  if(r===bossRoom||random()<.64){
   const mimic=r!==bossRoom&&random()<.23;
   chests.push({id:r.id+'-chest',x:r.x-2.1,z:r.z+2.0,mimic,loot:{id:r===bossRoom?'scoutBoots':random()<.5?'herb':'stone',count:r===bossRoom?1:4+Math.floor(random()*7)}});
  }
 }
 const final=floor===total;
 enemies.push({id:'guardian',model:final?'goblinChief':'boneWarrior',x:bossRoom.x,z:bossRoom.z-1.1,hp:Math.round((final?420:250)*hpScale),damage:Math.round((final?20:15)*hpScale),height:final?3:2.4,speed:2.35,boss:true,label:final?'Vault Keeper':'Floor Guardian'});
 return {floor,tiles:[...tiles],rooms,edges,bossRoom,enemies,chests,spawn:{x:0,z:0},exit:{x:0,z:2.45},descent:{x:bossRoom.x+2.4,z:bossRoom.z+2.25},final};
}
export function dungeonLayout(e,d,floor){return generateFloor(d.seed,floor,e.floors,e.difficulty);}
export function floorState(d,floor){return d.floors[String(floor)]||{hp:{},chests:{}};}
export function enemyHP(f,e){return f.hp[e.id]??e.hp;}
export function chestState(f,id){return f.chests[id]||{status:'sealed'};}
export function mimicEnemy(chest){return {id:'mimic-'+chest.id,model:'mimic',x:chest.x,z:chest.z,hp:125,damage:13,height:1.4,speed:2.9,label:'Mimic'};}
export function allFloorLoot(layout,f){return layout.chests.every(c=>chestState(f,c.id).status==='looted');}
export function floorComplete(layout,f){return layout.enemies.every(e=>enemyHP(f,e)<=0)&&allFloorLoot(layout,f);}
export function remainingTime(d,now=Date.now()){return Math.max(0,(d?.cooldownUntil||0)-now);}
function newDungeon(world,e,generation){return {generation,seed:String(hash(world.seed+':'+e.id+':'+generation)),unlocked:1,floors:{},cooldownUntil:0,clearedAt:0};}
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
 if(action.type==='damage'){
  const target=layout.enemies.find(v=>v.id===action.enemyId)||layout.chests.filter(c=>c.mimic&&chestState(f,c.id).status==='mimic').map(mimicEnemy).find(v=>v.id===action.enemyId);
  if(!target||!Number.isFinite(action.amount)||action.amount<=0||action.amount>500)throw Error('Invalid damage.');
  f.hp[target.id]=Math.max(0,enemyHP(f,target)-action.amount);
  if(!f.hp[target.id]&&target.model==='mimic'){
   const chest=layout.chests.find(c=>'mimic-'+c.id===target.id);f.chests[chest.id]={status:'ready'};
  }
 }else if(action.type==='chest'){
  const c=layout.chests.find(v=>v.id===action.chestId);if(!c)throw Error('Unknown chest.');
  const state=chestState(f,c.id);
  if(state.status==='looted')return {already:true,claimer:state.claimer};
  if(state.status==='mimic')throw Error('Defeat the mimic first.');
  if(state.status==='sealed'&&c.mimic){f.chests[c.id]={status:'mimic'};return {mimic:true};}
  f.chests[c.id]={status:'looted',claimer:actor.id};
 }else if(action.type==='descend'){
  if(layout.final)throw Error('This is the final floor.');
  if(!floorComplete(layout,f))throw Error('Defeat the guardian and collect all floor loot first.');
  d.unlocked=Math.max(d.unlocked,floor+1);
 }else throw Error('Invalid dungeon action.');
 if(floor===e.floors&&floorComplete(layout,f)&&Array.from({length:e.floors},(_,i)=>i+1).every(i=>floorComplete(dungeonLayout(e,d,i),floorState(d,i)))){
  d.clearedAt=now;d.cooldownUntil=now+e.cooldownMinutes*60000;
 }
 return {cleared:!!d.clearedAt};
}
