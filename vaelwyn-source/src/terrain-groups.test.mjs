import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {groupTerrain,updateTerrainCulling} from './terrain-culling.js';

test('flat terrain groups use the requested spatial size and restore visibility on turns',()=>{
 const parent=new THREE.Group(),make=x=>{
  const m=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),1);
  m.setMatrixAt(0,new THREE.Matrix4().makeTranslation(x,0,0));m.computeBoundingSphere();return m;
 };
 const a=make(5),b=make(110),chunks=groupTerrain(parent,[a,b],96);
 assert.equal(chunks.length,2);
 const camera=new THREE.PerspectiveCamera(60,1,.1,40);
 camera.position.set(5,0,10);camera.lookAt(5,0,0);updateTerrainCulling(chunks,camera);
 assert(a.parent.visible);assert(!b.parent.visible);
 camera.position.set(110,0,10);camera.lookAt(110,0,0);updateTerrainCulling(chunks,camera);
 assert(!a.parent.visible);assert(b.parent.visible);
});
