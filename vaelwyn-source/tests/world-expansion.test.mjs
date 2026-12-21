import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
const server=await createServer({server:{middlewareMode:true},appType:'custom',optimizeDeps:{noDiscovery:true,include:[]},logLevel:'error'});
const {basinRadius,height,surfaceHeight,roadRoutes,isSafe}=await server.ssrLoadModule('/src/world.js');
const {worldLimit,regionAt,commonModels,regions}=await server.ssrLoadModule('/src/encounters.js');
await server.close();
import {goblinCamp,campCaches} from '../src/goblin-camp.js';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';

test('roads reach the outer world in every direction',()=>{
  assert.equal(worldLimit,740);
  assert.equal(roadRoutes.length,5); // Four ward exits and the camp spur.
  for(const route of roadRoutes.slice(0,4)) {
    const [x,z]=route.at(-1);
    assert.ok(basinRadius(x,z)>690);
    assert.ok(basinRadius(x,z)<worldLimit);
  }
  assert.ok(roadRoutes[0].at(-1)[1]<0 && roadRoutes[1].at(-1)[1]>0);
  assert.ok(roadRoutes[2].at(-1)[0]>0 && roadRoutes[3].at(-1)[0]<0);
});
test('terrain is continuous across resolution boundaries',()=>{
  for(const z of [-220,-130,0,180,220])for(const x of [-240,240])
    assert.ok(Math.abs(surfaceHeight(x-.001,z)-surfaceHeight(x+.001,z))<.1);
  for(const x of [-220,-130,0,180,220])for(const z of [-245,235])
    assert.ok(Math.abs(surfaceHeight(x,z-.001)-surfaceHeight(x,z+.001))<.1);
  for(const [x,z] of [[0,0],[-210,38],[350,8],[0,-700],[700,0]]) {
    assert.ok(Number.isFinite(height(x,z)));
    assert.ok(Number.isFinite(surfaceHeight(x,z)));
  }
});
test('camp is outside the ward and has distinct valid loot',()=>{
  assert.equal(isSafe(goblinCamp.x,goblinCamp.z),false);
  assert.equal(regionAt(goblinCamp.x,goblinCamp.z),'goblins');
  assert.equal(new Set(campCaches.map(c=>c.id)).size,campCaches.length);
  for(const c of campCaches) {
    assert.ok(Math.hypot(c.x-goblinCamp.x,c.z-goblinCamp.z)<goblinCamp.radius);
    assert.ok(c.loot.id && Number.isInteger(c.loot.count) && c.loot.count>0);
  }
  assert.ok(commonModels.goblin && regions.goblins.common.includes('goblin'));
});
test('goblin and chief use skinned KayKit rigs compatible with shared animation names',()=>{
  for(const name of ['OrcRaider','OrcBrute']) {
    const data=readFileSync(new URL('../public/packs/kaykit-characters/'+name+'.glb',import.meta.url));
    const length=data.readUInt32LE(12);
    const gltf=JSON.parse(data.subarray(20,20+length).toString());
    const joints=gltf.skins[0].joints.map(i=>gltf.nodes[i].name);
    for(const joint of ['root','hips','spine','upperarm.l','upperarm.r','upperleg.l','upperleg.r'])
      assert.ok(joints.includes(joint),name+' missing '+joint);
    assert.ok(gltf.meshes.some(m=>m.primitives.some(p=>p.attributes.JOINTS_0!==undefined)));
  }
});
