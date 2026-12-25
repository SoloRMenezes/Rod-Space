import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {dungeonWeapons,weaponIds,weaponObject} from '../src/dungeon-weapons.js';
import {Inventory,itemInfo} from '../src/inventory.js';
import {generateFloor} from '../src/instance-state.js';
import * as THREE from 'three';

test('dungeon weapons use real KayKit models and have increasing endgame power',()=>{
 for(const id of weaponIds){
  const w=dungeonWeapons[id];
  assert.ok(existsSync(new URL('../public/assets/kaykit-gear/'+w.model+'.gltf',import.meta.url)));
  assert.equal(itemInfo(id).slot,'combat');assert.ok(w.damage>20);
 }
 assert.equal(dungeonWeapons.vaultBlade.damage,Math.max(...weaponIds.map(id=>dungeonWeapons[id].damage)));
});
test('weapon objects have the requested world size',()=>{
 const model=new THREE.Mesh(new THREE.BoxGeometry(1,4,1));
 const root=weaponObject(model,1.5);
 const size=new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
 assert.ok(Math.abs(size.y-1.5)<1e-6);
});
test('treasure rooms offer weapons and never boots',()=>{
 let count=0;
 for(let i=0;i<30;i++)for(const c of generateFloor('loot-'+i,1,3,'normal').chests){
  assert.notEqual(c.loot.id,'scoutBoots');
  if(weaponIds.includes(c.loot.id)){count++;assert.equal(c.loot.count,1);}
 }
 assert.ok(count>0);
});
test('main hand accepts weapons and rejects boots',()=>{
 const inv=Object.create(Inventory.prototype);
 assert.equal(inv.accepts('combat:0',{id:'vaultBlade',count:1}),true);
 assert.equal(inv.accepts('combat:0',{id:'scoutBoots',count:1}),false);
});
