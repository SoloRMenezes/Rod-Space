import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {generateFloor} from '../src/instance-state.js';

function glb(path){
 const b=readFileSync(new URL('../public/'+path,import.meta.url));
 return JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
}
test('KayKit skeletons have skins compatible with the animation rig',()=>{
 const animations=glb('packs/kaykit-adventurers/Animations/gltf/Rig_Medium/Rig_Medium_General.glb');
 const targets=new Set(animations.animations.flatMap(a=>a.channels.map(c=>animations.nodes[c.target.node].name)));
 for(const name of ['Minion','Rogue','Mage','Warrior','Golem']){
  const model=glb('packs/kaykit-characters/Skeleton_'+name+'.glb');
  assert.ok(model.skins?.length&&model.meshes?.length,name);
  const joints=model.skins[0].joints.map(i=>model.nodes[i].name);
  assert.ok(joints.length>=20&&joints.filter(n=>targets.has(n)).length>=18,name);
 }
});
test('branches never rejoin or touch an unconnected room',()=>{
 let scouts=0,undead=0;
 for(let seed=0;seed<250;seed++){
  const l=generateFloor(seed,4,4,'hard'),byId=new Map(l.rooms.map(r=>[r.id,r]));
  assert.equal(l.edges.length,l.rooms.length-1);
  const parent=new Map();
  for(const [a,b] of l.edges){assert.ok(!parent.has(b));parent.set(b,a);}
  for(const r of l.rooms.slice(1)){
   const seen=new Set();let id=r.id;
   while(id!==l.rooms[0].id){assert.ok(!seen.has(id));seen.add(id);id=parent.get(id);assert.ok(id);}
  }
  for(const a of l.rooms)for(const b of l.rooms){
   if(Math.abs(a.gx-b.gx)+Math.abs(a.gz-b.gz)!==1)continue;
   assert.ok(l.edges.some(e=>e.includes(a.id)&&e.includes(b.id)),a.id+' / '+b.id);
  }
  for(const e of l.enemies){if(e.model==='goblin')scouts++;else undead++;}
  const boss=l.enemies.find(e=>e.boss);
  assert.equal(boss.model,'skeletonGolem');assert.ok(boss.height>=5);
  assert.ok(byId.has(l.bossRoom.id));
 }
 assert.ok(scouts>0&&undead>scouts*5);
});
