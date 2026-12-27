import test from 'node:test';
import assert from 'node:assert/strict';
import {createShadowSchedule} from './shadow-schedule.js';

test('shadow refresh is bounded and follows scene changes and teleports',()=>{
  const tick=createShadowSchedule(),p={x:0,y:0,z:0};
  assert.equal(tick(0,p,null),true);
  assert.equal(tick(16,p,null),false);
  assert.equal(tick(33.3,p,null),true);
  assert.equal(tick(34,p,'dungeon'),true);
  p.x=5;assert.equal(tick(35,p,'dungeon'),true);
  assert.equal(tick(36,p,'dungeon',true),true);
});
