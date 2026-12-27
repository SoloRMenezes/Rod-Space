import test from 'node:test';
import assert from 'node:assert/strict';
import {inWorld,inEasternLand,EAST_EDGE,MAP_EXTENT} from './world-bounds.js';
import {frontierVillage,frontierHomes,frontierRoad} from './frontier-world.js';
import {outerLevel} from './outer-terrain.js';
import {pathSplat} from './path-material.js';
import {createMapExploration} from './map-exploration.js';

test('Brackenford sits at the tip of a playable eastern land extension',()=>{
 assert(inWorld(0,0));assert(inWorld(1000,-35));assert(inWorld(1190,-75));
 assert(EAST_EDGE-frontierVillage.x<=60);
 assert(!inWorld(EAST_EDGE+1,-55));assert(!inEasternLand(1000,400));
 for(const h of frontierHomes)assert(inWorld(h.x,h.z));
 for(const [x,z] of frontierRoad){assert(inWorld(x,z));assert.equal(outerLevel(x,z),1);}
});
test('rectangular road masks keep eastern cells in their own rows',()=>{
 const pixels=pathSplat(6,[2*6+5],4);
 assert.equal(pixels.length,6*4*4);assert.equal(pixels[(2*6+5)*4],255);
 assert.equal(pixels[(1*6+5)*4],0);
});
test('map expansion preserves previous exploration',()=>{
 const data=new Map([['vaelwyn-mini-map-explored-v1',JSON.stringify([48*96+48])]]);
 const storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 const map=createMapExploration({extent:MAP_EXTENT,grid:160,storage,key:'new',previousExtent:775});
 assert(map.known(775/48,775/48));assert(data.has('new'));
});
