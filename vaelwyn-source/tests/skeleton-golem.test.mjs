import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {redGolemAppearance,SKELETON_GOLEM_HEIGHT,MINIBOSS_HEIGHT} from '../src/skeleton-golem.js';
import {generateFloor} from '../src/instance-state.js';

test('golems tower over skeleton troops in every dungeon encounter',()=>{
 for(let version=1;version<=24;version++){
  for(let seed=0;seed<12;seed++){
   const floor=generateFloor(String(seed),1,3,'normal',version);
   for(const enemy of floor.enemies.filter(e=>e.model==='skeletonGolem')){
    assert.equal(enemy.height,SKELETON_GOLEM_HEIGHT);
    assert.ok(enemy.height>2*1.9);
   }
  }
 }
});

test('red golem keeps source materials intact and uses warm eyes',()=>{
 const body=new THREE.MeshStandardMaterial({map:new THREE.Texture()});
 const eyes=new THREE.MeshStandardMaterial({name:'Glow',emissive:0x00ffff});
 const root=new THREE.Group();
 root.add(new THREE.Mesh(new THREE.BoxGeometry(),body),new THREE.Mesh(new THREE.BoxGeometry(),eyes));
 redGolemAppearance(root);
 assert.notEqual(root.children[0].material,body);
 assert.notEqual(root.children[1].material,eyes);
 assert.equal(root.children[1].material.emissive.getHex(),0xffa329);
 assert.equal(eyes.emissive.getHex(),0x00ffff);
 const shader={uniforms:{},fragmentShader:'#include <map_fragment>'};
 root.children[0].material.onBeforeCompile(shader);
 assert.ok(shader.fragmentShader.includes('golemClothTint;\n'));
 assert.ok(shader.uniforms.golemClothTint);
});

test('legacy and current dungeon guardians use the full-sized red golem',()=>{
 for(let version=1;version<=24;version++)for(const floor of [1,2]){
  const layout=generateFloor('keeper-scale',floor,2,'normal',version);
  const guardian=layout.enemies.find(e=>e.id==='guardian');
  assert.equal(guardian.model,'skeletonGolem');
  assert.equal(guardian.height,SKELETON_GOLEM_HEIGHT);
  assert.ok(guardian.height>=7.2);
  for(const enemy of layout.enemies){
   if(enemy.miniBoss)assert.ok(enemy.height>=MINIBOSS_HEIGHT);
  }
 }
 assert.ok(SKELETON_GOLEM_HEIGHT>MINIBOSS_HEIGHT&&MINIBOSS_HEIGHT>3.8);
});
