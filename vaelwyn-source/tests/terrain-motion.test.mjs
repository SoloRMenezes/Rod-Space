import test from 'node:test';
import assert from 'node:assert/strict';
import {moveAcrossTerrain,updateVertical} from '../src/terrain-motion.js';

const cliff=(x)=>x>=1?1:0;
test('cliffs block walking and permit crossing after jumping',()=>{
  const start={x:0,z:0,y:0,grounded:true};
  const blocked=moveAcrossTerrain(start,3,0,()=>true,cliff);
  assert.ok(blocked.x<1);
  const jumped=moveAcrossTerrain({...start,y:1.1,grounded:false},3,0,()=>true,cliff);
  assert.ok(Math.abs(jumped.x-3)<1e-6);
  const high=moveAcrossTerrain({...start,y:1.1,grounded:false},3,0,()=>true,x=>x>=1?2:0);
  assert.ok(high.x<1);
});
test('jump rises and falling lands on the actual floor',()=>{
  let state={y:0,velocity:6.2,grounded:false};
  for(let i=0;i<10;i++)state=updateVertical(state,0,1/60);
  assert.ok(state.y>.7 && !state.grounded);
  for(let i=0;i<90;i++)state=updateVertical(state,0,1/60);
  assert.deepEqual(state,{y:0,velocity:0,grounded:true});
  const falling=updateVertical({y:3,velocity:0,grounded:true},0,1/60);
  assert.ok(falling.y<3 && falling.y>2.9 && !falling.grounded);
});
