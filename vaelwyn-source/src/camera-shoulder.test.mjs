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
