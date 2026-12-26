import test from 'node:test';
import assert from 'node:assert/strict';
import {WORLD_ENTRANCES} from '../src/world-entrances.js';
import {newWorldState,generateFloor,applyInstanceAction,dungeonLayout,floorState,mimicEnemy,remainingTime,floorComplete,dungeonKeyId} from '../src/instance-state.js';
const player={id:'a',name:'A'},other={id:'b',name:'B'};
function defeatGuardian(world,action,actor,now){
 let result;
 for(let i=0;i<8;i++){
  result=applyInstanceAction(world,{...action,type:'damage',enemyId:'guardian',amount:500},actor,now);
  const dungeon=world.dungeons[action.entranceId],floor=floorState(dungeon,action.floor);
  if((floor.hp.guardian??Infinity)===0)break;
 }
 return result;
}

test('stable entrance IDs, finite coordinates and unique homes',()=>{assert.equal(new Set(WORLD_ENTRANCES.map(e=>e.interiorId)).size,WORLD_ENTRANCES.length);for(const e of WORLD_ENTRANCES)for(const p of [e.entry,e.exit,e.interiorSpawn])for(const k of ['x','y','z'])assert.ok(Number.isFinite(p[k]));});
test('deterministic maze is connected and every descent has a guardian',()=>{const a=generateFloor('test',1,3,'normal');assert.deepEqual(a,generateFloor('test',1,3,'normal'));assert.notDeepEqual(a,generateFloor('other',1,3,'normal'));const seen=new Set([a.rooms[0].id]);while(true){const n=seen.size;for(const [x,y] of a.edges){if(seen.has(x))seen.add(y);if(seen.has(y))seen.add(x);}if(seen.size===n)break;}assert.equal(seen.size,a.rooms.length);assert.equal(a.enemies.filter(e=>e.boss).length,1);});
test('house ownership is account-wide and prevents double claim',()=>{const w=newWorldState('seed'),e=WORLD_ENTRANCES.find(e=>e.claimable),a={entranceId:e.id};applyInstanceAction(w,{...a,type:'enter'},player);applyInstanceAction(w,{...a,type:'claim'},player);assert.throws(()=>applyInstanceAction(w,{...a,type:'claim'},other));assert.equal(w.interiors[e.interiorId].ownerId,'a');});
test('dungeon progress, mimics, floor lock and cooldown survive serialization',()=>{const w=newWorldState('seed'),e=WORLD_ENTRANCES.find(e=>e.kind==='dungeon'),a={entranceId:e.id};const d=applyInstanceAction(w,{...a,type:'enter'},player,1000);assert.throws(()=>applyInstanceAction(w,{...a,type:'descend',floor:1,generation:d.generation},player));for(let floor=1;floor<=e.floors;floor++){const action={...a,floor,generation:d.generation};const l=dungeonLayout(e,d,floor);for(const chest of l.chests){if(chest.classChest){
 const guard=l.enemies.find(e=>e.id===chest.guardId);
 applyInstanceAction(w,{...action,type:'openEncounter',roomId:guard.encounter},player,1000);
 for(let hp=guard.hp;hp>0;hp-=500)applyInstanceAction(w,{...action,type:'damage',enemyId:guard.id,amount:Math.min(500,hp)},player,1000);
 }
 let r=applyInstanceAction(w,{...action,type:'chest',chestId:chest.id},player,1000);if(r.mimic){applyInstanceAction(w,{...action,type:'damage',enemyId:mimicEnemy(chest).id,amount:500},other,1000);applyInstanceAction(w,{...action,type:'chest',chestId:chest.id},other,1000);}}for(const enemy of l.enemies){if(enemy.encounter){
 const room=l.rooms.find(r=>r.id===enemy.encounter);
 if(room.presetId==='numbered-room-8'){
  const gate=l.gates.find(g=>g.encounterRoom===room.id),keyId=dungeonKeyId(e.id,d.generation,floor,gate.keyGroup);
  if(!floorState(d,floor).encounters?.[room.id]){
   applyInstanceAction(w,{...action,type:'takeKey',keyId:gate.keyGroup},player,1000);
   applyInstanceAction(w,{...action,type:'unlock',gateId:gate.id,method:'key',keyId},player,1000);
  }
 }else applyInstanceAction(w,{...action,type:'openEncounter',roomId:enemy.encounter},player,1000);
}let remaining=enemy.hp;while(remaining>0){const amount=Math.min(500,remaining);applyInstanceAction(w,{...action,type:'damage',enemyId:enemy.id,amount},player,1000);remaining-=amount;}}assert.ok(floorComplete(l,floorState(d,floor)));if(floor<e.floors)applyInstanceAction(w,{...action,type:'descend'},player,1000);}assert.ok(remainingTime(d,1001)>0);assert.throws(()=>applyInstanceAction(w,{...a,type:'enter'},other,1001));const saved=JSON.parse(JSON.stringify(w));const next=applyInstanceAction(saved,{...a,type:'enter'},other,d.cooldownUntil+1);assert.notEqual(next.seed,d.seed);assert.equal(next.generation,2);});
test('floor progression requires the guardian but permits unclaimed loot',()=>{
 const w=newWorldState('optional-loot'),e=WORLD_ENTRANCES.find(e=>e.kind==='dungeon');
 const d=applyInstanceAction(w,{type:'enter',entranceId:e.id},player);
 const action={entranceId:e.id,floor:1,generation:d.generation};
 assert.throws(()=>applyInstanceAction(w,{...action,type:'descend'},player));
 defeatGuardian(w,action,player);
 assert.doesNotThrow(()=>applyInstanceAction(w,{...action,type:'descend'},player));
 assert.equal(d.unlocked,2);
});
test('new dungeons have deterministic gates and varied rooms, old runs retain their layout',()=>{
 const w=newWorldState('gates'),e=WORLD_ENTRANCES.find(e=>e.kind==='dungeon');
 const d=applyInstanceAction(w,{type:'enter',entranceId:e.id},player);
 const l=dungeonLayout(e,d,1);
 assert.equal(d.layoutVersion,24);assert.ok(l.gates.length>0);
 assert.ok(l.rooms.some(r=>r.kind==='combat'));
 assert.deepEqual(l,dungeonLayout(e,d,1));
 const old={seed:d.seed,generation:1};
 assert.equal(dungeonLayout(e,old,1).gates.length,0);
});
test('final guardian awards one reward without requiring chest collection',()=>{
 const w=newWorldState('reward'),e=WORLD_ENTRANCES.find(e=>e.kind==='dungeon');
 const d=applyInstanceAction(w,{type:'enter',entranceId:e.id},player);
 let result;
 for(let floor=1;floor<=e.floors;floor++){
  const a={entranceId:e.id,floor,generation:d.generation};
  result=defeatGuardian(w,a,player);
  if(floor<e.floors)applyInstanceAction(w,{...a,type:'descend'},player);
 }
 assert.equal(result.cleared,true);assert.equal(result.reward.id,'vaultBlade');
 assert.throws(()=>applyInstanceAction(w,{type:'damage',entranceId:e.id,floor:e.floors,generation:d.generation,enemyId:'guardian',amount:500},player));
});
test('deeper new floors have more rooms and remain connected',()=>{
 const first=generateFloor('depth',1,4,'hard'),last=generateFloor('depth',4,4,'hard');
 assert.ok(last.rooms.length>first.rooms.length);
 const seen=new Set([last.rooms[0].id]);
 for(let i=0;i<last.rooms.length;i++)for(const [a,b] of last.edges){if(seen.has(a))seen.add(b);if(seen.has(b))seen.add(a);}
 assert.equal(seen.size,last.rooms.length);
});

test('new layouts are trees with wall-facing stairs and dungeon-only skeleton guardians',async()=>{
 const {dungeonStairs,stairHeight,stairActivated}=await import('../src/instance-state.js');
 for(let seed=0;seed<80;seed++){
  const l=generateFloor(String(seed),1,3,'hard');
  assert.equal(l.edges.length,l.rooms.length-1);
  assert.equal(l.enemies.find(e=>e.boss).model,'skeletonWarrior');
  assert.ok(l.enemies.every(e=>['skeleton','boneRogue','boneMage','skeletonWarrior','goblin'].includes(e.model)));
  for(const s of dungeonStairs(l)){
   assert.equal(stairActivated(s,s.spawn.x,s.spawn.z),false);
   assert.equal(stairHeight([s],s.spawn.x,s.spawn.z),0);
   assert.equal(stairActivated(s,s.x+(s.landingEnd-.5)*s.dx,s.z+(s.landingEnd-.5)*s.dz),true);
   assert.ok(stairHeight([s],s.x+3.2*s.dx,s.z+3.2*s.dz)>(s.base||0));
  }
  assert.ok(l.rooms.some(r=>r.kind==='treasure'));
 }
});

test('Room 2 vault has a golem and six usable chests in new layouts',()=>{
 for(let seed=0;seed<80;seed++){
  const l=generateFloor(String(seed),1,3,'normal',13);
  assert.equal(l.bossRoom.presetId,'numbered-room-2');
  const boss=l.enemies.find(e=>e.boss);
  assert.equal(boss.model,'skeletonGolem');assert.equal(boss.height,5.8);
  const chests=l.chests.filter(c=>c.id.startsWith(l.bossRoom.id+'-vault-'));
  assert.equal(chests.length,6);assert.equal(chests.filter(c=>c.gold).length,2);
  assert.ok(chests.every(c=>!c.mimic&&Math.hypot(c.x-boss.x,c.z-boss.z)>3));
  assert.equal(generateFloor(String(seed),1,3,'normal',12).bossRoom.presetId,undefined);
 }
 const w=newWorldState('vault'),e=WORLD_ENTRANCES.find(e=>e.kind==='dungeon');
 const d=applyInstanceAction(w,{type:'enter',entranceId:e.id},player);
 const l=dungeonLayout(e,d,1),c=l.chests.find(c=>c.id.includes('-vault-'));
 const result=applyInstanceAction(w,{type:'chest',entranceId:e.id,floor:1,generation:d.generation,chestId:c.id},player);
 assert.equal(floorState(d,1).chests[c.id].status,'looted');
});

test('Room 3 places a golem at the far end of its hall',async()=>{
 const {upperLocal}=await import('../src/dungeon-upper-chamber.js');
 for(let seed=0;seed<150;seed++){
  const l=generateFloor(String(seed),1,3,'normal',14);
  const hall=l.rooms.find(r=>r.presetId==='numbered-room-3');
  assert.ok(hall);
  const boss=l.enemies.find(e=>e.id===hall.id+'-hall-keeper');
  assert.equal(boss.model,'skeletonGolem');assert.ok(boss.miniBoss);
  const local=upperLocal(hall,boss.x,boss.z);
  assert.ok(Math.abs(local.x)<.001);assert.ok(Math.abs(local.z+7.5)<.001);
  assert.ok(l.tiles.includes(Math.round(boss.x/2.6)+','+Math.round(boss.z/2.6)));
 }
});

test('Room 6 seals every entrance during the Bone King fight and reopens on defeat',async()=>{
 const {arenaLocked,arenaEntered}=await import('../src/instance-state.js');
 for(let seed=0;seed<150;seed++){
  const l=generateFloor(String(seed),1,3,'normal',15);
  const room=l.rooms.find(r=>r.presetId==='numbered-room-6');assert.ok(room);
  const boss=l.enemies.find(e=>e.encounter===room.id&&e.miniBoss);assert.equal(boss.model,'boneWarrior');
  const doors=l.arenaDoors.filter(d=>d.room===room.id);
  assert.equal(doors.length,l.edges.filter(e=>e.includes(room.id)).length);assert.ok(doors.length);
  const f={hp:{},chests:{}};
  assert.equal(arenaLocked(room.id,l,f),false);
  assert.equal(arenaEntered(room,room.x,room.z),true);
  f.encounters={[room.id]:true};
  assert.equal(arenaLocked(room.id,l,f),true);
  f.hp[boss.id]=0;assert.equal(arenaLocked(room.id,l,f),false);
 }
 const w=newWorldState('arena'),e=WORLD_ENTRANCES.find(e=>e.kind==='dungeon');
 const d=applyInstanceAction(w,{type:'enter',entranceId:e.id},player),l=dungeonLayout(e,d,1);
 const room=l.rooms.find(r=>r.presetId==='numbered-room-6'),boss=l.enemies.find(e=>e.encounter===room.id);
 const a={entranceId:e.id,generation:d.generation,floor:1,roomId:room.id};
 applyInstanceAction(w,{...a,type:'openEncounter'},player);
 applyInstanceAction(w,{...a,type:'damage',enemyId:boss.id,amount:50},player);
 assert.equal(applyInstanceAction(w,{...a,type:'resetArena'},player).reset,true);
 assert.equal(floorState(d,1).encounters?.[room.id],undefined);
 assert.equal(floorState(d,1).hp[boss.id],undefined);
});
