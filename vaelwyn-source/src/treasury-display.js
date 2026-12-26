import * as THREE from 'three';
export function flatTreasure(scene){
 const obj=scene.clone(true),root=new THREE.Group(),pivot=new THREE.Group();
 const box=new THREE.Box3().setFromObject(obj),size=box.getSize(new THREE.Vector3()),c=box.getCenter(new THREE.Vector3());
 obj.position.sub(c);pivot.add(obj);root.add(pivot);
 if(size.x<size.y&&size.x<size.z)pivot.rotation.z=Math.PI/2;
 else if(size.z<size.x&&size.z<size.y)pivot.rotation.x=Math.PI/2;
 root.scale.setScalar(1.25/Math.max(size.x,size.y,size.z,.001));
 return root;
}
