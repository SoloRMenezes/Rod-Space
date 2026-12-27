import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {renderAutoTerrain,TERRAIN_CELL} from './hollowmere-terrain-renderer.js';

test('native flat plateaus omit buried cores while retaining exposed edge cores',async()=>{
 const records=[];
 for(let x=0;x<3;x++)for(let z=0;z<3;z++)records.push({name:TERRAIN_CELL,x:x*3,y:0,z:z*3});
 const hasCell=(x,y,z)=>y===0&&x>=0&&x<=6&&z>=0&&z<=6;
 const core=new THREE.BoxGeometry(),other=new THREE.BoxGeometry(),material=new THREE.MeshBasicMaterial();
 const load=async name=>({parts:[{geometry:name==='Hill_Cliff_E'?core:other,material,matrix:new THREE.Matrix4()}]});
 for(const nativeJoins of [true,false]){
  const meshes=await renderAutoTerrain(records,load,{hasCell,nativeJoins,omitBuried:true});
  const cores=meshes.filter(m=>m.geometry===core).reduce((n,m)=>n+m.count,0);
  assert.equal(cores,nativeJoins?8:9);
 }
});
