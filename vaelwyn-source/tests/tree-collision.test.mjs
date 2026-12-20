import test from 'node:test';
import assert from 'node:assert/strict';
import {trunkFootprint,treeCollisionAt} from '../src/tree-collision.js';

test('canopy vertices do not enlarge or shift the trunk collider',()=>{
  const trunk=trunkFootprint([{x:0,y:0,z:0},{x:.08,y:.08,z:0},
    {x:0,y:.08,z:.08},{x:.04,y:.1,z:.04},{x:1,y:.7,z:1}]);
  assert.ok(Math.abs(trunk.x-.04)<1e-8);
  assert.ok(Math.abs(trunk.r-Math.hypot(.04,.04))<1e-8);
});
test('trunk offset rotates and scales with each planted tree',()=>{
  const c=treeCollisionAt({x:.05,z:0,r:.04},10,20,10,Math.PI/2);
  assert.ok(Math.abs(c.x-10)<1e-8);
  assert.ok(Math.abs(c.z-19.5)<1e-8);
  assert.ok(Math.abs(c.r-.4)<1e-8);
});
