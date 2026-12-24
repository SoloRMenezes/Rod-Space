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

const {buildingSurfaceAt,buildingBodyBlocks}=await import('../src/building-collision.js');
const {moveAcrossSurfaces,updateVertical}=await import('../src/terrain-motion.js');
const stairs=buildingCollider([
  box(0,.15,0,2,.3,.8),box(0,.3,.8,2,.6,.8),box(0,.45,1.6,2,.9,.8),box(0,2.1,2.6,2,4.2,1.2)
],pose(0,0),0);
const surface=(x,z,y)=>buildingSurfaceAt(stairs,x,z,y);
const clear=(x,z,y)=>!buildingBodyBlocks(stairs,x,z,y);
let walker={x:0,z:-1,y:0,grounded:true};
for(let i=0;i<32;i++)walker=moveAcrossSurfaces(walker,0,.1,clear,()=>0,surface);
assert.ok(walker.y>.89&&walker.y<.91,'walk up three actual steps');
assert.ok(walker.z<2,'solid wall still blocks at the top');
assert.ok(!clear(0,2.6,.9),'wall remains solid');
assert.equal(surface(0,2.6,1),-Infinity,'cannot snap to a high roof');
const crate=buildingCollider([box(0,.5,0,1,1,1)],pose(0,0),0);
assert.ok(buildingBodyBlocks(crate,0,0,0));
assert.ok(!buildingBodyBlocks(crate,0,0,1));
assert.equal(buildingSurfaceAt(crate,0,0,.9),-Infinity);
assert.equal(buildingSurfaceAt(crate,0,0,1.1),1);
let jumper={x:0,z:-1,y:0,grounded:false},v=6.2;
for(let i=0;i<60;i++){
  jumper=moveAcrossSurfaces(jumper,0,.045,(x,z,y)=>!buildingBodyBlocks(crate,x,z,y),()=>0,(x,z,y)=>buildingSurfaceAt(crate,x,z,y));
  const result=updateVertical({...jumper,velocity:v},Math.max(0,buildingSurfaceAt(crate,jumper.x,jumper.z,jumper.y+.025)),1/60);
  jumper={...jumper,...result};v=result.velocity;
  if(jumper.grounded&&jumper.y>.9)break;
}
assert.ok(jumper.grounded&&jumper.y===1,'jump and land on produce crate');
console.log('PASS: stepped stairs, solid walls, overhead roof, and jumping onto a crate.');
