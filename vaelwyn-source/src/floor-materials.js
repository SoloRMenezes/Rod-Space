import {DoubleSide} from 'three';

// KayKit floor meshes have open backs. Keep their original texture and render
// the same surface from below, including the edges of grates and cutouts.
const undersideMaterials=new WeakMap();
export function showFloorUndersides(root){
 function twoSided(material){
  if(material.side===DoubleSide)return material;
  if(!undersideMaterials.has(material)){
   const copy=material.clone();copy.side=DoubleSide;
   undersideMaterials.set(material,copy);
  }
  return undersideMaterials.get(material);
 }
 root.traverse(obj=>{
  if(!obj.isMesh)return;
  obj.material=Array.isArray(obj.material)?obj.material.map(twoSided):twoSided(obj.material);
 });
 return root;
}
