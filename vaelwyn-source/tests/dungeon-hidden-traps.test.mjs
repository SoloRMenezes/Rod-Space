import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFloor} from '../src/instance-state.js';
import {readFileSync} from 'node:fs';
test('traps are hidden, small, deterministic and distributed per room',()=>{
 const counts=new Set();
 for(let seed=0;seed<30;seed++){
  const layout=generateFloor('traps-'+seed,1,3,'normal');
  assert.deepEqual(layout.traps,generateFloor('traps-'+seed,1,3,'normal').traps);
  for(const room of layout.rooms){
   const traps=layout.traps.filter(t=>t.room===room.id);
   assert.ok(traps.length<=3);counts.add(traps.length);
   if(room.id==='room-0')assert.equal(traps.length,0);
   for(const t of traps){
    assert.equal(t.radius,.55);
    assert.ok(Math.abs(t.x-room.x)<=4.4&&Math.abs(t.z-room.z)<=4.4);
   }
  }
 }
 assert.deepEqual([...counts].sort(),[0,1,2,3]);
 const scene=readFileSync(new URL('../src/instance-scene.js',import.meta.url),'utf8');
 assert.doesNotMatch(scene,/layout\.traps\|\|\[\]/);
});
test('recessed entrance stairs rise toward the corridor',()=>{
 const scene=readFileSync(new URL('../src/instance-scene.js',import.meta.url),'utf8');
 assert.match(scene,/f\.low-f\.high,f\.angle\+Math\.PI/);
});
