import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {groupTerrain,updateTerrainCulling} from '../src/terrain-culling.js';

test('terrain groups retain transformed bounds and become visible again after turning',()=>{
 const parent=new THREE.Group();parent.scale.setScalar(.5);
 const make=x=>{
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(2,2,2),new THREE.MeshBasicMaterial(),1);
  mesh.setMatrixAt(0,new THREE.Matrix4().makeTranslation(x,0,0));mesh.computeBoundingSphere();return mesh;
 };
 const a=make(0),b=make(1000),chunks=groupTerrain(parent,[a,b]);
 const camera=new THREE.PerspectiveCamera(60,1,.1,100);
 camera.position.set(0,0,10);camera.lookAt(0,0,0);
 updateTerrainCulling(chunks,camera);
 assert.equal(a.parent.visible,true);assert.equal(b.parent.visible,false);
 camera.position.set(500,0,10);camera.lookAt(500,0,0);
 updateTerrainCulling(chunks,camera);
 assert.equal(a.parent.visible,false);assert.equal(b.parent.visible,true);
});
