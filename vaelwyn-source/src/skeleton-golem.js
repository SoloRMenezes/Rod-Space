import * as THREE from 'three';

export const SKELETON_GOLEM_HEIGHT=7.2;
export const MINIBOSS_HEIGHT=4.4;

const redMaterials=new WeakMap();

// The golem uses a different cloth swatch from the smaller skeletons.
export function redGolemAppearance(root){
 root.traverse(object=>{
  if(!object.isMesh)return;
  const redMaterial=material=>{
   if(redMaterials.has(material))return redMaterials.get(material);
   const copy=material.clone();
   if(material.name==='Glow'){
    copy.color?.set(0xffc05a);
    copy.emissive?.set(0xffa329);
   }else if(material.map){
    const previous=material.onBeforeCompile,tint=new THREE.Color(0x9c3548);
    copy.onBeforeCompile=shader=>{
     previous.call(copy,shader);
     shader.uniforms.golemClothTint={value:tint};
     shader.fragmentShader='uniform vec3 golemClothTint;\n'+shader.fragmentShader;
     shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      if(vMapUv.x >= 0.250 && vMapUv.x < 0.375 && vMapUv.y >= 0.500 && vMapUv.y < 0.750){
       float shade=dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722));
       diffuseColor.rgb=golemClothTint*clamp(shade/0.16,0.42,1.65);
      }`);
    };
    copy.customProgramCacheKey=()=> 'red-skeleton-golem';
   }
   redMaterials.set(material,copy);
   return copy;
  };
  object.material=Array.isArray(object.material)?object.material.map(redMaterial):redMaterial(object.material);
 });
}
