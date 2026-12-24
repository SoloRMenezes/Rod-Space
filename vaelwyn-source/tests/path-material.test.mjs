import test from 'node:test';
import assert from 'node:assert/strict';
import {pathSplat,bindPathMaterial} from '../src/path-material.js';
test('splat map is entirely based on existing road voxels and cardinal grass neighbors',()=>{
  const n=5,i=(x,z)=>z*n+x;
  const ids=[i(1,1),i(2,1),i(1,2),i(2,2),i(3,2),i(2,3)];
  const p=pathSplat(n,ids),at=(x,z)=>Array.from(p.slice(i(x,z)*4,i(x,z)*4+4));
  assert.deepEqual(at(0,0),[0,0,0,0]);
  assert.deepEqual(at(1,1),[255,9,0,255]); // north and west grass
  assert.deepEqual(at(2,2),[255,0,7,255]); // interior cardinal, three diagonal recesses
  assert.equal(p.filter((v,k)=>k%4===0&&v===255).length,ids.length);
});
test('both shader grids get world-space dirt, neighbor blending and normal perturbation',()=>{
  const s={uniforms:{},fragmentShader:'#include <common>\nvoid main(){\n#include <map_fragment>\n#include <normal_fragment_maps>\n}'};
  bindPathMaterial(s,{},5,3/2.1,'vWorld');
  for(const name of ['dirtPerlin','dirtVoronoi','pathCoverage','dFdx(dirtHeight)','vWorld.xz'])assert.ok(s.fragmentShader.includes(name));
  assert.ok(s.uniforms.pathSplatmap);
});
