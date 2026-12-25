import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {remasteredModels,remasteredFile} from '../src/dungeon-kit.js';
import {generateFloor,dungeonStairs,stairHeight,stairActivated,dungeonEntryFlights,dungeonEntryTiles,dungeonGroundHeight,ENTRY_HEIGHT} from '../src/instance-state.js';
import {moveAcrossSurfaces} from '../src/terrain-motion.js';

test('mapped remastered models exist in the bundled pack',()=>{
 for(const name of Object.keys(remasteredModels)){
  assert.ok(existsSync(new URL('../public/packs/kaykit-dungeon-remastered/Models/gltf/'+remasteredFile(name),import.meta.url)),name);
 }
 assert.equal(remasteredFile('stairs_wall_left'),'stairs_wall_left.gltf.glb');
 assert.equal(remasteredFile('stairs_wall_right'),'stairs_wall_right.gltf.glb');
});

test('players can walk up the wall stairs to the landing',()=>{
 for(let seed=0;seed<50;seed++)for(const stair of dungeonStairs(generateFloor(seed,1,3,'normal'))){
  const ground=(x,z)=>stairHeight([stair],x,z);
  let p={x:stair.x-stair.dx*3.3,z:stair.z-stair.dz*3.3,y:stair.base||0,grounded:true};
  for(let i=0;i<100&&!stairActivated(stair,p.x,p.z);i++)p=moveAcrossSurfaces(p,stair.dx*.1,stair.dz*.1,()=>true,ground,()=>-Infinity);
  assert.ok(p.y>(stair.base||0)+3.7);
  assert.ok(stairActivated(stair,p.x,p.z));
 }
});

test('entrance flights connect the raised room to each first corridor',()=>{
 for(let seed=0;seed<100;seed++){
  const layout=generateFloor(seed,1,3,'normal'),stairs=dungeonStairs(layout),tiles=dungeonEntryTiles(layout);
  const ground=(x,z)=>dungeonGroundHeight(layout,stairs,x,z);
  assert.equal(ground(0,0),-ENTRY_HEIGHT);
  for(const f of dungeonEntryFlights(layout)){
   const tileAt=n=>Math.round((f.x+f.dx*n)/2.6)+','+Math.round((f.z+f.dz*n)/2.6);
   assert.ok(tiles.has(tileAt(f.high+.1)));
   assert.ok(tiles.has(tileAt(f.low+.3)));
   assert.ok(Math.abs(ground(f.x+f.dx*f.low,f.z+f.dz*f.low))<1e-8);
   let p={x:f.x+f.dx*(f.low+.3),z:f.z+f.dz*(f.low+.3),y:0,grounded:true};
   for(let i=0;i<80;i++)p=moveAcrossSurfaces(p,-f.dx*.1,-f.dz*.1,()=>true,ground,()=>-Infinity);
   assert.equal(p.y,-ENTRY_HEIGHT);
  }
 }
});
