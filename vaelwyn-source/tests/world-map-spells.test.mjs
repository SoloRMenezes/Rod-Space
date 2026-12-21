import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {headingPoint} from '../src/map-projection.js';
import {spells,spellCosts,spellCooldowns,spellKeys} from '../src/spell-catalog.js';
import {createSpellEffects} from '../src/spell-effects.js';

test('heading projection keeps forward up and north rotates around center',()=>{
  for(const yaw of [0,.5,Math.PI/2,Math.PI,-Math.PI/3]){
    const [x,y]=headingPoint(-Math.sin(yaw)*10,-Math.cos(yaw)*10,yaw);
    assert.ok(Math.abs(x)<1e-8);assert.ok(Math.abs(y+10)<1e-8);
  }
  const [x,y]=headingPoint(0,-10,Math.PI/2);
  assert.ok(Math.abs(x-10)<1e-8);assert.ok(Math.abs(y)<1e-8);
});
test('spell catalog has unique keys and positive costs and cooldowns',()=>{
  assert.equal(new Set(spells.map(s=>s[0])).size,spells.length);
  assert.equal(Object.keys(spellKeys).length,spells.length);
  for(const [id] of spells){assert.ok(spellCosts[id]>0);assert.ok(spellCooldowns[id]>0);}
});
test('projectiles hit, frost slows and zones expire',()=>{
  const scene=new THREE.Scene(),h={root:{position:new THREE.Vector3(0,0,-3)}};
  let damage=0,healing=0;
  const fx=createSpellEffects(scene,{groundY:()=>0,canMove:()=>true,getHostiles:()=>[h],
    hit:(_,n)=>damage+=n,heal:n=>healing+=n,loadTexture:()=>new THREE.Texture()});
  const p=new THREE.Vector3(),dir=new THREE.Vector3(0,0,-1);
  fx.setPlayerGetter(()=>p);
  fx.projectile('frost',p,dir);
  for(let i=0;i<5;i++)fx.update(.05);
  assert.equal(damage,20);assert.equal(h.slowTime,4);
  fx.zone('grove',p);fx.zone('ward',p);
  assert.ok(fx.inside('ward',p));fx.update(1);assert.equal(healing,4);
  for(let i=0;i<9;i++)fx.update(1);
  assert.equal(fx.inside('ward',p),false);
  fx.clear();assert.equal(scene.children.length,0);
});
