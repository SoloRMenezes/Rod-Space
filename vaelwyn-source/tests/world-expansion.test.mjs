import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
const server=await createServer({server:{middlewareMode:true},appType:'custom',optimizeDeps:{noDiscovery:true,include:[]},logLevel:'error'});
const {basinRadius,height,surfaceHeight,roadRoutes,isSafe}=await server.ssrLoadModule('/src/world.js');
const {worldLimit,regionAt,commonModels,regions}=await server.ssrLoadModule('/src/encounters.js');
await server.close();
import {goblinCamp,campCaches} from '../src/goblin-camp.js';
import {createGoblinAsset} from '../src/goblin-model.js';
import * as THREE from 'three';

test('roads reach the outer world in every direction',()=>{
  assert.equal(worldLimit,740);
  for(const route of roadRoutes.slice(0,8)) {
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
test('goblin clips bind to named joints',()=>{
  const {scene,animations}=createGoblinAsset();
  const mixer=new THREE.AnimationMixer(scene);
  for(const clip of animations) {
    for(const track of clip.tracks)assert.ok(scene.getObjectByName(track.name.split('.')[0]));
    mixer.clipAction(clip).play();mixer.update(.1);mixer.stopAllAction();
  }
});
