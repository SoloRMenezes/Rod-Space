import test from 'node:test';
import assert from 'node:assert/strict';
import { Ray,Vector3 } from 'three';
import { villagers,routePosition,targetVillager } from '../src/village-npcs.js';

test('village residents have unique ids and bounded routes',()=>{
  assert.equal(new Set(villagers.map(v=>v.id)).size,villagers.length);
  for(const v of villagers)for(let t=0;t<40;t+=.25){
    const p=routePosition(v,t);
    for(const [key,i] of [['x',0],['z',1]]) {
      assert.ok(p[key]>=Math.min(v.at[i],v.to[i])-1e-8);
      assert.ok(p[key]<=Math.max(v.at[i],v.to[i])+1e-8);
    }
  }
});
test('talk requires both range and aim',()=>{
  const npc={root:{position:new Vector3(0,0,0)}};
  const ray=new Ray(new Vector3(0,1,3),new Vector3(0,0,-1));
  assert.equal(targetVillager([npc],new Vector3(0,0,3),ray,()=>0),npc);
  assert.equal(targetVillager([npc],new Vector3(0,0,4),ray,()=>0),null);
  ray.direction.set(1,0,0);
  assert.equal(targetVillager([npc],new Vector3(0,0,3),ray,()=>0),null);
});

test('each villager offers several lines and cycles independently',async()=>{
  const {nextVillagerLine}=await import('../src/village-npcs.js');
  for(const def of villagers) {
    assert.ok(new Set(def.lines).size>=3);
    const npc={def};
    assert.deepEqual(def.lines.map(()=>nextVillagerLine(npc)),def.lines);
    assert.equal(nextVillagerLine(npc),def.lines[0]);
    assert.equal(nextVillagerLine({def}),def.lines[0]);
  }
});
