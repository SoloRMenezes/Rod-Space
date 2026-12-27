import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {frontierRoad,frontierSpurs,brackenfordBranches,frontierVillage,frontierHomes} from './frontier-world.js';

const sample=route=>{
 const curve=new THREE.CatmullRomCurve3(route.map(([x,z])=>new THREE.Vector3(x,0,z)));
 return curve.getPoints(Math.ceil(curve.getLength()*2));
};
test('Hollowmere road forks at Brackenford into two distinct roads',()=>{
 const junction=[frontierVillage.x,frontierVillage.z];
 assert.deepEqual(frontierRoad.at(-1),junction);
 for(const branch of brackenfordBranches){
  assert.deepEqual(branch[0],junction);assert(frontierSpurs.includes(branch));
 }
 assert(brackenfordBranches[0][1][1]<junction[1]);
 assert(brackenfordBranches[1][1][1]>junction[1]);
 assert(brackenfordBranches[1][4][1]-brackenfordBranches[0][4][1]>300);
});
test('Brackenford houses clear both streets and each other',()=>{
 const streets=[frontierRoad,...frontierSpurs].flatMap(sample);
 assert(frontierHomes.length>=20);
 for(const [i,h] of frontierHomes.entries()){
  const distance=streets.reduce((d,p)=>Math.min(d,Math.hypot(p.x-h.x,p.z-h.z)),Infinity);
  assert(distance>=h.radius+6.6+2,`Plot ${i+1} overlaps a street`);
  for(const other of frontierHomes.slice(0,i))
   assert(Math.hypot(h.x-other.x,h.z-other.z)>=h.radius+other.radius+2,`Plot ${i+1} overlaps another plot`);
 }
});
