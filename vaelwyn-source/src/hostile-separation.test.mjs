import test from 'node:test';
import assert from 'node:assert/strict';
import {separationDistance} from './hostile-collision.js';

test('separation only computes distances for overlapping hostile bounds',()=>{
 assert.equal(separationDistance(3,4,5),-1);
 assert.equal(separationDistance(-3,4,5.01),5);
 assert.equal(separationDistance(0,0,1),0);
 for(let i=0;i<1000;i++){
  const x=Math.sin(i)*4,z=Math.cos(i*3)*4,d=Math.hypot(x,z),actual=separationDistance(x,z,2.2);
  if(d>=2.2)assert.equal(actual,-1);else assert(Math.abs(actual-d)<1e-12);
 }
});
