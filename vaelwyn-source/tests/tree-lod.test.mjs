import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {simplifyTreeGeometry,treeDetailLevel} from '../src/tree-lod.js';
import {parseAdminCommand} from '../src/admin-commands.js';

test('tree detail decreases with distance',()=>{
  assert.equal(treeDetailLevel(20),0);
  assert.equal(treeDetailLevel(150),1);
  assert.equal(treeDetailLevel(500),2);
});
test('simplification reduces triangles and preserves valid attributes',()=>{
  const source=new THREE.SphereGeometry(1,32,16);
  const low=simplifyTreeGeometry(source,3);
  assert.notEqual(low,source);
  assert.ok(low.index.count<source.index.count);
  assert.equal(low.getAttribute('position').count,low.getAttribute('uv').count);
  assert.ok(Number.isFinite(low.boundingSphere.radius));
});
test('fog is an admin command',()=>assert.deepEqual(parseAdminCommand('/fog'),{name:'fog'}));
