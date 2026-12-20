import test from 'node:test';
import assert from 'node:assert/strict';
import {mouseLockMode,canToggleMouseLock} from '../src/mouse-lock-policy.js';

test('first person requires lock during play and cannot toggle it off',()=>{
  assert.equal(mouseLockMode(true,true),'required');
  assert.equal(canToggleMouseLock(true),false);
  assert.equal(mouseLockMode(true,false),'optional');
  assert.equal(canToggleMouseLock(false),true);
  assert.equal(mouseLockMode(false,true),'inactive');
});
