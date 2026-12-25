import test from 'node:test';
import assert from 'node:assert/strict';
import {hostileRadius,projectileHitsHostile} from '../src/hostile-collision.js';
test('hitboxes follow hostile size and reject nearby misses',()=>{
 const h={root:{position:{x:0,y:0,z:0}},hitRadius:hostileRadius(1.35),hitHeight:1.35};
 assert.equal(projectileHitsHostile({x:.3,y:1,z:0},h),true);
 assert.equal(projectileHitsHostile({x:.8,y:1,z:0},h),false);
 assert.equal(projectileHitsHostile({x:0,y:2,z:0},h),false);
});
