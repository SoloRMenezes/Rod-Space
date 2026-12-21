import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createSpellEffects} from '../src/spell-effects.js';

function setup({wall=()=>false,hostiles=[]}={}){
  const scene=new THREE.Scene(),hits=[];
  const effects=createSpellEffects(scene,{
    groundY:()=>0,canMove:(x,z)=>!wall(x,z),getHostiles:()=>hostiles,
    hit:(h,n)=>hits.push([h,n]),heal:()=>{},
    loadTexture:()=>new THREE.Texture()
  });
  return {effects,scene,hits};
}
function cast(s){s.effects.projectile('fireball',new THREE.Vector3(),new THREE.Vector3(1,0,0));}
test('expired fireballs extinguish without explosion or damage',()=>{
  const h={root:{position:new THREE.Vector3(30,0,0)}},s=setup({hostiles:[h]});
  cast(s);for(let i=0;i<24;i++)s.effects.update(.05);
  assert.equal(s.hits.length,0);assert.ok(s.scene.children.some(m=>m.name==='smoke-bomb-puff'));
  for(let i=0;i<15;i++)s.effects.update(.05);
  assert.equal(s.scene.children.length,0);s.effects.dispose();
});
test('wall collision triggers one small explosion and nearby splash',()=>{
  const h={root:{position:new THREE.Vector3(5,0,1)}},s=setup({wall:x=>x>=4,hostiles:[h]});
  cast(s);for(let i=0;i<10;i++)s.effects.update(.05);
  assert.deepEqual(s.hits,[[h,18]]);assert.ok(s.scene.children.some(m=>m.name==='fireball-blast'));s.effects.clear();s.effects.dispose();
});
test('direct hits deal direct damage once',()=>{
  const h={root:{position:new THREE.Vector3(5,0,0)}},s=setup({hostiles:[h]});
  cast(s);for(let i=0;i<35;i++)s.effects.update(.05);
  assert.deepEqual(s.hits,[[h,38]]);
  s.effects.clear();s.effects.dispose();
});
