import assert from 'node:assert/strict';
import fs from 'node:fs';
import { COSMO_CARS } from '../tokyo-cosmo-cars.js';

assert.equal(COSMO_CARS.length,12);
assert.equal(new Set(COSMO_CARS.map(([id])=>id)).size,12);
for (const [id] of COSMO_CARS) {
  const b=fs.readFileSync(new URL('../assets/models/cosmo-cars/'+id+'.glb',import.meta.url));
  assert.equal(b.toString('ascii',0,4),'glTF',id);
  assert.equal(b.readUInt32LE(4),2,id);
  assert.equal(b.readUInt32LE(8),b.length,id);
  const json=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
  assert.ok(json.meshes.length >= 5,id);
  assert.ok(json.materials.some(m=>m.name==='glass'),id);
  assert.ok(json.nodes.filter(n=>/wheel/i.test(n.name||'')).length >= 4,id);
}
console.log('PASS: all 12 Cosmo GLBs contain body, glass and four wheels.');
