import test from 'node:test';
import assert from 'node:assert/strict';
import {frontierVillage,frontierHomes,frontierRoad,frontierCamps,frontierDungeons} from './frontier-world.js';
import {WORLD_ENTRANCES,canUseEntrance} from './world-entrances.js';
import {bossKits,bossKitFor,bossAttackAt,bossHits} from './boss-attacks.js';
import {generateFloor,applyInstanceAction,newWorldState} from './instance-state.js';

test('frontier landmarks have unique persistent entrances and caches fit the village',()=>{
 assert.equal(frontierCamps.length,5);assert.equal(frontierDungeons.length,3);
 assert(frontierRoad.some(([x,z])=>x===frontierVillage.x&&z===frontierVillage.z));
 const ids=WORLD_ENTRANCES.map(e=>e.id);assert.equal(new Set(ids).size,ids.length);
 for(const d of frontierDungeons)assert(WORLD_ENTRANCES.some(e=>e.id===d.id&&e.public));
 for(const e of WORLD_ENTRANCES.filter(e=>e.id.startsWith('brackenford-')))assert(canUseEntrance(e,e.exit),e.id);
 for(const h of frontierHomes)assert(Math.hypot(h.x-frontierVillage.x,h.z-frontierVillage.z)<frontierVillage.radius);
});
test('new dungeons expand connected layouts without changing old saves',()=>{
 for(let seed=0;seed<30;seed++)for(const difficulty of ['easy','normal','hard']){
  const old=generateFloor(String(seed),1,4,difficulty,24),next=generateFloor(String(seed),1,4,difficulty,25);
  assert(next.rooms.length>old.rooms.length);
  assert.equal(next.edges.length,next.rooms.length-1);
  const seen=new Set(['room-0']);
  for(let i=0;i<next.rooms.length;i++)for(const [a,b] of next.edges)if(seen.has(a))seen.add(b);
  assert.equal(seen.size,next.rooms.length);
  assert(next.enemies.some(e=>e.boss&&e.id==='guardian'));
 }
 const d=applyInstanceAction(newWorldState('test'),{type:'enter',entranceId:'cinderwatch-keep'},{id:'a'});
 assert.equal(d.layoutVersion,25);
});
test('boss warnings use directional, bounded hit shapes',()=>{
 for(const id of ['golem','ice','demon','dracula','gulk','alpha'])assert.equal(bossKitFor({elite:id}),bossKits[id]);
 assert.equal(bossKitFor({}),null);
 assert.equal(bossKitFor({elite:'guardian',instanceEnemy:'guardian',bossModel:'ice'}),bossKits.ice);
 const lane={kind:'lane',length:8,width:2},cone={kind:'cone',radius:5,arc:1},circle={kind:'circle',radius:4};
 assert(bossHits(lane,4,0,Math.PI/2));assert(!bossHits(lane,-4,0,Math.PI/2));
 assert(bossHits(cone,0,4,0));assert(!bossHits(cone,4,0,0));
 assert(bossHits(circle,3,0,0));assert(!bossHits(circle,4.1,0,0));
 assert.notEqual(bossAttackAt(bossKits.dracula,0,1),bossAttackAt(bossKits.dracula,0,.4));
});
