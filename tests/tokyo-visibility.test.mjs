import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../assets/vendor/three.module.min.js';
import {segmentBlocked,sectorKey,VISIBILITY,createVisibility,splitStaticInstances} from '../tokyo-visibility.js';

test('solid box must be strictly between camera and target',()=>{
  const box=new THREE.Box3(new THREE.Vector3(-1,-1,-5),new THREE.Vector3(1,1,-3));
  const eye=new THREE.Vector3();
  assert.equal(segmentBlocked(eye,new THREE.Vector3(0,0,-10),box),true);
  assert.equal(segmentBlocked(eye,new THREE.Vector3(4,0,-10),box),false);
  assert.equal(segmentBlocked(eye,new THREE.Vector3(0,0,-2),box),false);
  assert.equal(segmentBlocked(new THREE.Vector3(0,0,-4),new THREE.Vector3(0,0,-10),box),false);
});
test('sector batches retain transforms and split across negative coordinates',()=>{
  assert.equal(sectorKey(-1,VISIBILITY.sectorSize),'-1,1');
  const group=new THREE.Group(), mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),2);
  mesh.position.y=3;
  mesh.setMatrixAt(0,new THREE.Matrix4().makeTranslation(-10,0,0));
  mesh.setMatrixAt(1,new THREE.Matrix4().makeTranslation(VISIBILITY.sectorSize+10,0,0));
  group.add(mesh);splitStaticInstances(group);
  assert.equal(group.children.length,2);
  assert.ok(group.children.every(m=>m.count===1 && m.position.y===3));
});
test('occlusion delays hiding, reveals immediately and restores secondary passes',()=>{
  const v=createVisibility(), camera=new THREE.PerspectiveCamera(60,1,.5,1200);
  camera.lookAt(0,0,-1);
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial());
  mesh.position.z=-80;v.register(mesh,'tokyo');v.addBlocker(0,-10,-30,30,30,4);
  v.update(camera,'tokyo',0,0);assert.equal(mesh.visible,true);
  v.update(camera,'tokyo',0,.3);assert.equal(mesh.visible,false);
  assert.throws(()=>v.withFullScene('tokyo',()=>{assert.equal(mesh.visible,true);throw Error('test');}));
  assert.equal(mesh.visible,false);
  camera.position.x=100;camera.lookAt(0,0,-80);
  v.update(camera,'tokyo',0,.4);assert.equal(mesh.visible,true);
});
test('distance LOD uses hysteresis and only drops explicitly marked detail',()=>{
  const v=createVisibility(),camera=new THREE.PerspectiveCamera(60,1,.5,1200);
  camera.lookAt(0,0,-1);
  const mat=new THREE.MeshStandardMaterial(),mesh=new THREE.Mesh(new THREE.BoxGeometry(),mat);
  mesh.position.z=-260;v.register(mesh,'tokyo',true);
  v.update(camera,'tokyo',0,0);assert.equal(mesh.visible,false);assert.notEqual(mesh.material,mat);
  camera.position.z=-30;v.update(camera,'tokyo',0,1);assert.equal(mesh.visible,false);
  camera.position.z=-100;v.update(camera,'tokyo',0,2);assert.equal(mesh.visible,true);assert.equal(mesh.material,mat);
});
test('high speed expands the visibility margin ahead of camera movement',()=>{
  const v=createVisibility(), camera=new THREE.PerspectiveCamera(60,1,.5,1200);
  camera.lookAt(0,0,-1);
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial());
  mesh.position.set(45,0,-40);v.register(mesh,'tokyo');
  v.update(camera,'tokyo',0,0);assert.equal(mesh.visible,false);
  v.update(camera,'tokyo',6,1);assert.equal(mesh.visible,true);
});
