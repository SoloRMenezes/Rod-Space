import * as THREE from './assets/vendor/three.module.min.js';

export const FINISHES = {
  gloss: {label:'Gloss paint', roughness:.23, metalness:.22, carbon:0},
  matte: {label:'Matte', roughness:.88, metalness:.03, carbon:0},
  carbon: {label:'Carbon fibre', roughness:.34, metalness:.32, carbon:1},
  metal: {label:'Metal', roughness:.28, metalness:.82, carbon:0},
  plastic: {label:'Plastic', roughness:.64, metalness:.02, carbon:0}
};

const surfaces = new WeakMap();
let weaveTexture;
function carbonWeave() {
  if (weaveTexture) return weaveTexture;
  const size=64, data=new Uint8Array(size*size*4);
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    const cellX=Math.floor(x/8), cellY=Math.floor(y/8);
    const over=((cellX+cellY)%4)<2;
    const across=(over ? x : y)%8;
    const strand=Math.sin((over ? x : y)*Math.PI*1.5)*.045;
    const ridge=Math.sin((across+.5)/8*Math.PI);
    const value=Math.round(255*Math.min(1,Math.max(0,.37+.48*ridge+strand+(over?.08:0))));
    const i=(y*size+x)*4;
    data[i]=data[i+1]=data[i+2]=value; data[i+3]=255;
  }
  weaveTexture=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
  weaveTexture.wrapS=weaveTexture.wrapT=THREE.RepeatWrapping;
  weaveTexture.magFilter=THREE.LinearFilter;
  weaveTexture.minFilter=THREE.LinearMipMapLinearFilter;
  weaveTexture.generateMipmaps=true;
  weaveTexture.needsUpdate=true;
  return weaveTexture;
}

export function configureSurface(material, region) {
  if (surfaces.has(material)) return;
  const uniforms={
    uMainFinish:{value:new THREE.Vector3()},
    uAccentFinish:{value:new THREE.Vector3()},
    uCarbonWeave:{value:carbonWeave()}
  };
  surfaces.set(material,uniforms);
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        varying vec3 vFinishPosition;
        varying vec3 vFinishNormal;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vFinishPosition=position;
        vFinishNormal=normal;`);
    const selection=region==='atlas' ? `
      vec2 cell=min(floor(vMapUv*vec2(25.0,18.0)),vec2(24.0,17.0));
      bool mainFace=cell.x==24.0 && cell.y>=7.0 && cell.y<=10.0;
      bool accentFace=(cell.x==24.0 && cell.y>=11.0 && cell.y<=13.0)
        || (cell.x<24.0 && cell.y>=6.0 && cell.y<=12.0);
      float finishMask=(mainFace || accentFace) ? 1.0 : 0.0;
      vec3 finishValues=mainFace ? uMainFinish : uAccentFinish;
    ` : `float finishMask=1.0;
      vec3 finishValues=${region==='main' ? 'uMainFinish' : 'uAccentFinish'};`;
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec3 vFinishPosition;
        varying vec3 vFinishNormal;
        uniform vec3 uMainFinish;
        uniform vec3 uAccentFinish;
        uniform sampler2D uCarbonWeave;`)
      .replace('#include <map_fragment>',`#include <map_fragment>
        ${selection}
        vec3 axis=abs(normalize(vFinishNormal));
        vec2 weaveUV=axis.y>=axis.x && axis.y>=axis.z ? vFinishPosition.xz
          : (axis.x>=axis.z ? vFinishPosition.zy : vFinishPosition.xy);
        float weaveValue=texture2D(uCarbonWeave,weaveUV*7.0).r;
        diffuseColor.rgb *= mix(1.0,0.42+weaveValue*0.9,finishMask*finishValues.z);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,finishValues.x,finishMask);`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        metalnessFactor=mix(metalnessFactor,finishValues.y,finishMask);`);
  };
  material.customProgramCacheKey=()=> 'tokyo-finish-v1-'+region;
  material.needsUpdate=true;
}

export function setSurfaceFinish(material, main, accent) {
  const uniforms=surfaces.get(material);
  if (!uniforms) return;
  for (const [uniform,key] of [[uniforms.uMainFinish,main],[uniforms.uAccentFinish,accent]]) {
    const f=FINISHES[key] || FINISHES.gloss;
    uniform.value.set(f.roughness,f.metalness,f.carbon);
  }
}
