import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniMapCache} from './mini-map-cache.js';
test('minimap repaints only for visible changes and explicit invalidation',()=>{
 const cache=createMiniMapCache(),p={x:0,z:0,yaw:0};
 const near={root:{position:{x:10,z:5}}},far={root:{position:{x:500,z:500}}};
 const actors=[near,far];
 assert.equal(cache.update(p,actors,null),true);
 assert.equal(cache.update(p,actors,null),false);
 far.root.position.x++;assert.equal(cache.update(p,actors,null),false);
 near.root.position.x++;assert.equal(cache.update(p,actors,null),true);
 assert.deepEqual(cache.markers,[11,5]);
 p.yaw=.1;assert.equal(cache.update(p,actors,null),true);
 assert.equal(cache.update(p,actors,'waypoint'),true);
 cache.invalidate();assert.equal(cache.update(p,actors,'waypoint'),true);
 actors.pop();actors.pop();assert.equal(cache.update(p,actors,'waypoint'),true);
 assert.deepEqual(cache.markers,[]);
});
