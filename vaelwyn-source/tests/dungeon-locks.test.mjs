import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFloor,newWorldState,applyInstanceAction,dungeonLayout,dungeonKeyId,gateOpen,floorState} from '../src/instance-state.js';
import {WORLD_ENTRANCES} from '../src/world-entrances.js';

test('locked doors have a reachable key bearer in the preceding room',()=>{
 const tiers=new Set();let picks=0;
 for(let seed=0;seed<150;seed++){
  const l=generateFloor(seed,1,3,'normal');
  for(const g of l.gates.filter(g=>g.lock)){
   tiers.add(g.lock);
   const enemy=l.enemies.find(e=>e.id===g.keyEnemyId);
   assert.ok(enemy?.keyGates.includes(g.id));
   assert.ok(enemy.id.startsWith(g.room+'-'));
   const room=l.rooms.find(r=>r.id===g.room);
   assert.ok(Math.hypot(enemy.x-room.x,enemy.z-room.z)<5);
  }
  picks+=l.chests.filter(c=>c.loot.id==='lockpick').length;
 }
 assert.deepEqual([...tiers].sort(),['bronze','gold','silver']);assert.ok(picks>0);
});
test('keys drop once and only matching keys open their locks',()=>{
 const w=newWorldState('keys0'),e=WORLD_ENTRANCES.find(e=>e.kind==='dungeon'),actor={id:'player'};
 const d=applyInstanceAction(w,{type:'enter',entranceId:e.id},actor),l=dungeonLayout(e,d,1);
 const g=l.gates.find(g=>g.lock&&g.keyEnemyId);assert.ok(g);
 const action={entranceId:e.id,generation:d.generation,floor:1};
 const enemy=l.enemies.find(v=>v.id===g.keyEnemyId);
 const r=applyInstanceAction(w,{...action,type:'damage',enemyId:enemy.id,amount:500},actor);
 const keyId=dungeonKeyId(e.id,d.generation,1,g.id);
 assert.deepEqual(r.keys,[{id:g.lock+'Key',count:1,keyId}]);
 assert.equal(applyInstanceAction(w,{...action,type:'damage',enemyId:enemy.id,amount:1},actor).keys,undefined);
 assert.throws(()=>applyInstanceAction(w,{...action,type:'unlock',gateId:g.id,method:'key',keyId:'wrong'},actor));
 assert.equal(applyInstanceAction(w,{...action,type:'unlock',gateId:g.id,method:'key',keyId},actor).opened,true);
 assert.equal(gateOpen(g,l,floorState(d,1)),true);
});
test('lockpicks break on every attempt with tier-specific success',()=>{
 const found=new Set();
 for(let seed=0;seed<100&&found.size<3;seed++){
  const w=newWorldState('pick'+seed),e=WORLD_ENTRANCES.find(e=>e.kind==='dungeon'),actor={id:'player'};
  const d=applyInstanceAction(w,{type:'enter',entranceId:e.id},actor),l=dungeonLayout(e,d,1);
  for(const g of l.gates.filter(g=>g.lock&&!g.keyGroup&&!found.has(g.lock))){
   const a={type:'unlock',entranceId:e.id,generation:d.generation,floor:1,gateId:g.id,method:'lockpick'};
   let r=applyInstanceAction(w,a,actor);assert.equal(r.pickBroken,true);
   if(g.lock==='bronze')assert.equal(r.opened,true);
   if(g.lock==='gold'){assert.equal(r.opened,false);assert.equal(applyInstanceAction(w,a,actor).opened,false);}
   if(g.lock==='silver'){
    const first=r.opened;
    if(!first){r=applyInstanceAction(w,a,actor);assert.equal(r.pickBroken,true);assert.equal(r.opened,true);}
   }
   found.add(g.lock);
  }
 }
 assert.equal(found.size,3);
});
