import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildingCollider,buildingBlocks} from '../src/building-collision.js';
const part=(geo,matrix=new THREE.Matrix4())=>({geometry:geo,matrix});
const box=(x,y,z,w,h,d)=>part(new THREE.BoxGeometry(w,h,d),new THREE.Matrix4().makeTranslation(x,y,z));
const pose=(x,z,a=0,s=1)=>new THREE.Matrix4().compose(new THREE.Vector3(x,0,z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),a),new THREE.Vector3(s,s,s));
const c=buildingCollider([box(0,1,0,4,2,2),box(0,3,0,6,.2,4)],pose(0,0),0);
assert.equal(c.minX,-2);assert.equal(c.maxX,2);assert.equal(c.minZ,-1);assert.equal(c.maxZ,1);
assert.ok(buildingBlocks(c,1.999,.999));
assert.ok(!buildingBlocks(c,2.01,0));
assert.ok(!buildingBlocks(c,0,1.01));
assert.ok(!buildingBlocks(c,2.4,1.4)); // roof overhang: open at walker height
assert.ok(!buildingBlocks(c,2.29,0,.28));
assert.ok(buildingBlocks(c,2.27,0,.28));
const rotated=buildingCollider([box(0,1,0,4,2,2)],pose(5,7,Math.PI/4,2),0);
const p=(x,z)=>[5+(x+z)*Math.SQRT1_2*2,7+(-x+z)*Math.SQRT1_2*2];
assert.ok(buildingBlocks(rotated,...p(1.999,.999)));
assert.ok(!buildingBlocks(rotated,...p(2.01,0)));
assert.ok(!buildingBlocks(rotated,...p(0,1.01)));
const l=buildingCollider([box(-1,1,0,2,2,4),box(1,1,-1,2,2,2)],pose(0,0),0);
assert.ok(buildingBlocks(l,-1,1));
assert.ok(buildingBlocks(l,1,-1));
assert.ok(!buildingBlocks(l,1,1)); // empty concave corner must remain walkable
console.log('PASS: exact transformed base, concave footprint, roof clearance, and actor radius.');
