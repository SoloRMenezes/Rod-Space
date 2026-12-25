import test from 'node:test';
import assert from 'node:assert/strict';
import {canUseEntrance,WORLD_ENTRANCES} from '../src/world-entrances.js';
test('house doors require approach from the front',()=>{
 for(const e of WORLD_ENTRANCES.filter(e=>e.kind==='house')){
  const p=d=>({x:e.entry.x+Math.sin(e.doorYaw)*d,y:e.entry.y,z:e.entry.z+Math.cos(e.doorYaw)*d});
  assert.equal(canUseEntrance(e,p(1)),true);
  assert.equal(canUseEntrance(e,p(-1)),false);
  assert.equal(canUseEntrance(e,p(5)),false);
 }
});
test('wilderness dungeons are usable and stay outside the Hollowmere ward',()=>{
 for(const e of WORLD_ENTRANCES.filter(e=>e.kind==='dungeon')){
  const {x,z}=e.entry,a=Math.atan2(z+5,x/1.05);
  const ward=77+3*Math.sin(a*5)+2*Math.cos(a*9)+13;
  assert.ok(Math.hypot(x/1.05,z+5)>ward+10,e.id);
  assert.equal(canUseEntrance(e,e.entry),true,e.id);
 }
});
