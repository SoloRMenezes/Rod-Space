import test from 'node:test';
import assert from 'node:assert/strict';
import {shoulderOffset,orbitOffset} from './camera-orbit.js';

test('locked camera is lower and closer at neutral pitch',()=>{
  const locked=shoulderOffset(6.2,0),free=orbitOffset(6.2,0);
  assert.ok(locked.horizontal<free.horizontal);
  assert.ok(locked.height<free.height);
  assert.equal(locked.horizontal,3.2);
  assert.ok(shoulderOffset(2,0).horizontal<=2);
});
import {createCameraFollow} from './camera-orbit.js';
test('camera follows player translation without frame-dependent lag',()=>{
 const follow=createCameraFollow(),camera={x:2,y:4,z:6};
 follow.update(camera,0,1,0);
 follow.update(camera,1,1.2,-2);
 assert.deepEqual(camera,{x:3,y:4.2,z:4});
 follow.update(camera,3,1.4,-5);
 assert.ok(Math.abs(camera.y-4.4)<1e-8);
 assert.equal(camera.x-3,2);assert.equal(camera.z+5,6);
 follow.reset();follow.update(camera,100,20,100);
 assert.equal(camera.x,5);
});
