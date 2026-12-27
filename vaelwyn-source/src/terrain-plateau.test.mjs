import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {plateauQuad,mergePlateauTiles} from './terrain-plateau.js';

test('flat outer terrain retains tile bounds and upward winding with two triangles',()=>{
 const source=new THREE.PlaneGeometry(3,3,3,3).rotateX(-Math.PI/2);
 const quad=plateauQuad(source);
 assert.equal(quad.index.count,6);
 assert(quad.boundingSphere.radius>2.12&&quad.boundingSphere.radius<2.13);
 const p=quad.attributes.position,a=new THREE.Vector3().fromBufferAttribute(p,0);
 const b=new THREE.Vector3().fromBufferAttribute(p,1).sub(a);
 const c=new THREE.Vector3().fromBufferAttribute(p,2).sub(a);
 assert(b.cross(c).y>0);
 for(let i=1;i<4;i++)assert.equal(quad.attributes.uv.getX(i),quad.attributes.uv.getX(0));
});

test('plateau merging covers each original tile once without crossing holes or levels',()=>{
 const tiles=[[-2,-1,1],[-1,-1,1],[0,-1,2],[-2,0,1],[0,0,2],[0,1,2]];
 const expanded=[];
 for(const [x,z,level,w,d] of mergePlateauTiles(tiles))
  for(let j=0;j<d;j++)for(let i=0;i<w;i++)expanded.push([x+i,z+j,level].join(','));
 assert.deepEqual(expanded.sort(),tiles.map(t=>t.join(',')).sort());
 assert(mergePlateauTiles(tiles).length<tiles.length);
});
