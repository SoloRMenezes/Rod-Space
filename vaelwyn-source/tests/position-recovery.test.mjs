import test from 'node:test';
import assert from 'node:assert/strict';
import {createPositionRecovery} from '../src/position-recovery.js';

const clear=(x,z)=>!(x>=2&&x<=6&&Math.abs(z)<=3);
const ground=()=>1;
test('high-speed flight remembers the last walkable point before a wall',()=>{
  const rescue=createPositionRecovery(clear,ground);
  rescue.reset({x:0,y:8,z:0});
  rescue.track({x:0,y:8,z:0},{x:4,y:8,z:0});
  const last=rescue.snapshot();
  assert.ok(last.x<2&&last.x>1.8);
  assert.equal(last.y,8);
  rescue.track({x:4,y:8,z:0},{x:5,y:2,z:0});
  assert.deepEqual(rescue.snapshot(),last);
  assert.deepEqual(rescue.recover({x:5,y:2,z:0},true),last);
});
test('disabling flight lands safely outside the building',()=>{
  const rescue=createPositionRecovery(clear,ground);
  rescue.reset({x:1.9,y:20,z:0});
  assert.deepEqual(rescue.recover({x:3,y:20,z:0},false),{x:1.9,y:1,z:0});
});
test('clear position is unaffected and old saves fall back to nearby clear terrain',()=>{
  const rescue=createPositionRecovery(clear,ground);
  assert.equal(rescue.recover({x:0,y:3,z:0}),null);
  rescue.reset();
  const p=rescue.recover({x:3,y:2,z:0});
  assert.ok(clear(p.x,p.z));
  assert.ok(Math.hypot(p.x-3,p.z)<1.5);
  assert.equal(p.y,1);
});
test('crossing through a building updates history only at a clear exit',()=>{
  const rescue=createPositionRecovery(clear,ground);
  rescue.reset({x:0,y:4,z:0});
  rescue.track({x:0,y:4,z:0},{x:8,y:4,z:0});
  assert.deepEqual(rescue.snapshot(),{x:8,y:4,z:0});
});
