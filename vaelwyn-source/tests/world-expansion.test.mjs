import {inWorld} from '../src/world-bounds.js';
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
  assert.equal(roadRoutes.length,4); // Four ward exits.
  for(const route of roadRoutes.slice(0,4)) {
    const [x,z]=route.at(-1);
    assert.ok(basinRadius(x,z)>690);
    assert.ok(inWorld(x,z));
  }
  assert.ok(roadRoutes[0].at(-1)[1]<0 && roadRoutes[1].at(-1)[1]>0);
  assert.ok(roadRoutes[2].at(-1)[0]>0 && roadRoutes[3].at(-1)[0]<0);
});
test('outer terrain follows the kit grid and remains finite',async()=>{
  const {CELL,GROUND,outerHeight}=await import('../src/outer-terrain.js');
  for(const [x,z] of [[0,0],[-210,38],[350,8],[0,-700],[700,0],[320,270],[-440,380]]) {
    assert.ok(Number.isFinite(height(x,z)));
    assert.equal(surfaceHeight(x,z),height(x,z));
    const level=height(x,z)/GROUND;
    assert.ok(level>=1 && level<=4 && Math.abs(level-Math.round(level))<1e-8);
    if(Math.max(Math.abs(x),Math.abs(z))>122)assert.equal(height(x,z),outerHeight(x,z));
  }
});

test('camp is outside the ward and has distinct valid loot',()=>{
  assert.equal(isSafe(goblinCamp.x,goblinCamp.z),false);
  assert.equal(regionAt(goblinCamp.x,goblinCamp.z),'goblins');
  assert.equal(new Set(campCaches.map(c=>c.id)).size,campCaches.length);
  for(const c of campCaches) {
    assert.ok(Math.hypot(c.x-goblinCamp.x,c.z-goblinCamp.z)<goblinCamp.radius || ['bracken-roadside','western-hollow','northern-approach','southern-approach','eastwood-hollow'].includes(c.id));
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

test('goblin camp is separated from every road',async()=>{
  const {CatmullRomCurve3,Vector3}=await import('three');
  for(const route of roadRoutes) {
    const curve=new CatmullRomCurve3(route.map(([x,z])=>new Vector3(x,0,z)));
    for(const p of curve.getPoints(Math.ceil(curve.getLength()/1.5)))
      assert.ok(Math.hypot(p.x-goblinCamp.x,p.z-goblinCamp.z)>goblinCamp.radius+10);
  }
});
