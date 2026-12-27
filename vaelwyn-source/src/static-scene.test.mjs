import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {freezeStaticTransforms} from './static-scene.js';

test('static scenery keeps world transforms and accepts moving children',()=>{
  const root=new Group(),child=new Group();
  root.position.x=4;child.position.z=3;root.add(child);
  freezeStaticTransforms(root);
  assert.equal(child.matrixAutoUpdate,false);
  assert.deepEqual(child.getWorldPosition(new Vector3()).toArray(),[4,0,3]);
  const moving=new Group();child.add(moving);moving.position.y=2;
  root.updateMatrixWorld();assert.deepEqual(moving.getWorldPosition(new Vector3()).toArray(),[4,2,3]);
});
