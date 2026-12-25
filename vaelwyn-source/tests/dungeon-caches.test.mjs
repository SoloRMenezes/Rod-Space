import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFloor} from '../src/instance-state.js';

test('supplies are deterministic, separated and available in existing layouts',()=>{
 let count=0;
 for(let seed=0;seed<25;seed++){
  const a=generateFloor('supplies-'+seed,1,3,'normal',10);
  assert.deepEqual(a,generateFloor('supplies-'+seed,1,3,'normal',10));
  const extra=a.chests.filter(c=>c.id.endsWith('-supply'));
  count+=extra.length;
  assert.equal(new Set(a.chests.map(c=>c.id)).size,a.chests.length);
  for(const c of extra){
   for(const other of a.chests)if(c!==other)assert.ok(Math.hypot(c.x-other.x,c.z-other.z)>=1.84);
   assert.ok(!a.gates.some(g=>Math.hypot(c.x-g.x,c.z-g.z)<3.3));
   assert.ok(!a.traps.some(t=>Math.hypot(c.x-t.x,c.z-t.z)<.8+t.radius));
  }
  assert.ok(a.decorations.every(p=>['coinsMedium','potA_decorated','lootSackA'].includes(p.model)));
 }
 assert.ok(count>30);
});

test('older layouts keep their original supplies',()=>{
 assert.deepEqual(generateFloor('old',1,3,'normal',9).decorations,[]);
});
