import test from 'node:test';
import assert from 'node:assert/strict';
import {clampCameraPitch,orbitOffset,minCameraPitch,maxCameraPitch} from '../src/camera-orbit.js';

test('vertical orbit reaches near overhead and low angles',()=>{
  assert.equal(clampCameraPitch(-10),minCameraPitch);
  assert.equal(clampCameraPitch(10),maxCameraPitch);
  assert.equal(clampCameraPitch(.1),.1);
  const low=orbitOffset(6.2,minCameraPitch),high=orbitOffset(6.2,maxCameraPitch);
  assert.ok(low.height<0);
  assert.ok(high.height>7);
  assert.ok(high.horizontal<.5);
  assert.equal(low.horizontal,6.2);
  assert.ok(high.ahead<.2);
  assert.ok(high.horizontal<orbitOffset(6.2,.1).horizontal);
});
