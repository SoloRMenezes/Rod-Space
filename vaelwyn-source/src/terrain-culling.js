import * as THREE from 'three';

// Terrain does not cast shadows. Cull whole spatial groups before Three
// traverses their individual batches, using bounds of every mesh in the group.
export function groupTerrain(parent,meshes,chunkSize=192){
 const chunks=new Map();
 for(const mesh of meshes){
  if(!mesh.boundingSphere)mesh.computeBoundingSphere();
  const {center}=mesh.boundingSphere;
  const key=Math.floor(center.x/chunkSize)+','+Math.floor(center.z/chunkSize);
  if(!chunks.has(key)){
   const group=new THREE.Group(),bounds=new THREE.Sphere().makeEmpty();
   parent.add(group);chunks.set(key,{group,bounds});
  }
  const chunk=chunks.get(key);
  chunk.group.add(mesh);chunk.bounds.union(mesh.boundingSphere);
 }
 return [...chunks.values()];
}

export function updateTerrainCulling(chunks,camera){
 camera.updateMatrixWorld();
 projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
 frustum.setFromProjectionMatrix(projection);
 let parent=null;
 for(const {group,bounds} of chunks){
  if(parent!==group.parent){parent=group.parent;parent.updateWorldMatrix(true,false);}
  sphere.copy(bounds).applyMatrix4(group.parent.matrixWorld);
  group.visible=frustum.intersectsSphere(sphere);
 }
}

const projection=new THREE.Matrix4(),frustum=new THREE.Frustum(),sphere=new THREE.Sphere();
