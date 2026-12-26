import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {redGolemAppearance,SKELETON_GOLEM_HEIGHT} from '../src/skeleton-golem.js';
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
