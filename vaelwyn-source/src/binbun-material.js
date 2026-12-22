import * as THREE from 'three';

// Godot exports of the textures referenced by grass_01.tres.
let textures;
function sourceTextures(){
  if(!textures){
    const loader=new THREE.TextureLoader(),base=import.meta.env?.BASE_URL??'./';
    const load=name=>{
      const t=loader.load(base+'packs/godot-grass/textures/'+name);
      t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;
      t.colorSpace=THREE.NoColorSpace;return t;
    };
    textures={noise:load('binbun-noise.png'),wind:load('binbun-wind.png'),palette:load('binbun-palette.png')};
    textures.palette.colorSpace=THREE.SRGBColorSpace;
  }
  return textures;
}
// Translation of Binbun's ground/grass fragment shader palette lookup.
export function bindBinbunMaterial(shader){
  const t=sourceTextures();
  shader.uniforms.binbunNoise={value:t.noise};
  shader.uniforms.binbunPalette={value:t.palette};
  shader.uniforms.binbunWind={value:t.wind};
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    uniform sampler2D binbunNoise;
    uniform sampler2D binbunPalette;
    vec3 binbunColor(vec3 world_pos){
      float noise_value=texture2D(binbunNoise,world_pos.xz*0.1).r;
      return texture2D(binbunPalette,vec2(noise_value,0.0)).rgb;
    }`);
  return t;
}
