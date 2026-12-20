import test from 'node:test';
import assert from 'node:assert/strict';
import { Ray,Vector3 } from 'three';
import { targetedCampCache } from '../src/camp-interaction.js';
import { buildGoblinCamp,campModels,campCaches } from '../src/goblin-camp.js';
import { existsSync } from 'node:fs';

test('camp solids all reference existing KayKit Dungeon models',()=>{
  const placed=[];
  buildGoblinCamp((key,x,z,size)=>placed.push({key,x,z,size}),()=>{},()=>0);
  assert.ok(placed.length>40);
  for(const p of placed) {
    assert.ok(p.size.every(n=>n>0));
    assert.ok(existsSync(new URL('../public/packs/kaykit-dungeon/Models/gltf/'+campModels[p.key]+'.gltf.glb',import.meta.url)),p.key);
  }
  for(const c of campCaches)assert.ok(placed.some(p=>p.key==='chest' && p.x===c.x && p.z===c.z));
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
