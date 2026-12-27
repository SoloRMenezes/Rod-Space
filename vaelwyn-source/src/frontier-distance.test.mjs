import test from 'node:test';
import assert from 'node:assert/strict';
import {frontierVillage,frontierRoad,frontierSpurs,frontierHomes,frontierNpcs,frontierLowland,nearFrontierVillage} from './frontier-world.js';
import {outerLevel} from './outer-terrain.js';

test('Brackenford lies deep in the eastern wilderness',()=>{
 assert(Math.hypot(frontierVillage.x,frontierVillage.z)>500);
 assert(!nearFrontierVillage(205,-43));
 assert(nearFrontierVillage(frontierVillage.x,frontierVillage.z));
 for(const home of frontierHomes)assert(nearFrontierVillage(home.x,home.z));
 for(const npc of frontierNpcs)assert(nearFrontierVillage(...npc.at));
});
test('the eastern road and Cinderwatch spur have walkable terrain',()=>{
 for(const route of [frontierRoad,frontierSpurs[0]])for(let i=1;i<route.length;i++){
  const [ax,az]=route[i-1],[bx,bz]=route[i];
  for(let n=0;n<=20;n++){
   const t=n/20,x=ax+(bx-ax)*t,z=az+(bz-az)*t;
   assert(frontierLowland(x,z));
   assert.equal(outerLevel(x,z),1);
  }
 }
});
