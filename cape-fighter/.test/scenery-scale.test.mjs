import test from 'node:test';
import assert from 'node:assert/strict';
import {houses,trees,sceneryScale,obstacleHit} from '../public/map-solids.mjs';
import {inAirfield,ground,roads} from '../public/geography.mjs';

test('larger trees fill the landscape without obstructing airports or major roads',()=>{
  assert.ok(trees.length>20000);
  const segments=roads.flatMap(path=>path.slice(1).map((b,i)=>[path[i],b]));
  for(const {x,y,z,s} of trees){
    assert.ok(!inAirfield(x,z));
    assert.ok(y>=10 && y<=1070 && s>=6*sceneryScale.tree);
    for(const [[ax,az],[bx,bz]] of segments){
      const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
      assert.ok(Math.hypot(x-ax-t*dx,z-az-t*dz)>=30);
    }
  }
});
test('scaled scenery participates in collision detection',()=>{
  const {x,y,z,s}=trees[0];
  assert.equal(obstacleHit({x,y:y+s*3,z},{x,y:y+s*.3,z}).kind,'wood');
  const [hx,hz,w,d,h]=houses.find(entry=>!entry[6]);
  const hy=ground(hx,hz);
  assert.ok(w>=13*sceneryScale.houseWidth);
  assert.equal(obstacleHit({x:hx,y:hy+h*3,z:hz},{x:hx,y:hy+1,z:hz}).kind,'building');
});
