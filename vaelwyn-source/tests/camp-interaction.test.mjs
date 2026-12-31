import test from 'node:test';
import assert from 'node:assert/strict';
import { Ray,Vector3 } from 'three';
import { targetedCampCache } from '../src/camp-interaction.js';
import { buildGoblinCamp,campModels,campCaches } from '../src/goblin-camp.js';
import { existsSync } from 'node:fs';

test('camps have grounded palisades, tents and loot',async()=>{
  const {buildCampStructures,campSites}=await import('../src/camp-structures.js');
  const matrices=[],collisions=[],placed=[];
  buildCampStructures((g,m,t)=>matrices.push(t),(x,z)=>0,(x,z,r)=>collisions.push({x,z,r}));
  buildGoblinCamp((key,x,z,size)=>placed.push({key,x,z,size}),()=>{});
  assert.ok(campSites.length>=6);
  assert.ok(matrices.length>500);
  assert.ok(matrices.every(m=>m.elements.every(Number.isFinite)));
  assert.ok(collisions.length>20);
  for(const p of placed)assert.ok(campModels[p.key]&&p.size.every(n=>n>0));
  for(const c of campCaches.slice(0,3))assert.ok(placed.some(p=>p.key==='chest'&&p.x===c.x&&p.z===c.z));
});
test('search requires a nearby, aimed, unlooted cache',()=>{
  const caches=[{id:'a',x:0,z:0},{id:'b',x:5,z:0}],position={x:0,z:2};
  const ray=new Ray(new Vector3(0,.48,4),new Vector3(0,0,-1)),ground=()=>0;
  assert.equal(targetedCampCache(caches,new Set(),position,ray,ground)?.id,'a');
  assert.equal(targetedCampCache(caches,new Set(['a']),position,ray,ground),null);
  assert.equal(targetedCampCache(caches,new Set(),{x:0,z:4},ray,ground),null);
  ray.direction.set(1,0,0);
  assert.equal(targetedCampCache(caches,new Set(),position,ray,ground),null);
});
