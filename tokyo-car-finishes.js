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

// Find separate rear-wing pieces in the imported meshes. Weld UV seams for
// classification while keeping the original geometry and material groups.
function markWingPieces(geometry, transform, bounds, size, centre) {
  const positions=geometry.attributes.position, count=positions.count;
  const parent=Int32Array.from({length:count},(_,i)=>i);
  const find=i=>{ while (parent[i]!==i) { parent[i]=parent[parent[i]]; i=parent[i]; } return i; };
  const join=(a,b)=>{ parent[find(a)]=find(b); };
  const welded=new Map(), point=new THREE.Vector3();
  for (let i=0;i<count;i++) {
    point.fromBufferAttribute(positions,i).applyMatrix4(transform);
    const key=[point.x,point.y,point.z].map(v=>Math.round(v*10000)).join(',');
    if (welded.has(key)) join(i,welded.get(key)); else welded.set(key,i);
  }
  const index=geometry.index;
  const n=index ? index.count : count;
  for (let i=0;i+2<n;i+=3) {
    const a=index ? index.getX(i) : i;
    join(a,index ? index.getX(i+1) : i+1);
    join(a,index ? index.getX(i+2) : i+2);
  }
  const pieces=new Map();
  for (let i=0;i<count;i++) {
    const id=find(i);
    if (!pieces.has(id)) pieces.set(id,new THREE.Box3());
    point.fromBufferAttribute(positions,i).applyMatrix4(transform);
    pieces.get(id).expandByPoint(point);
  }
  const mask=new Float32Array(count), blade=new Float32Array(count);
  const pieceCentre=new THREE.Vector3(), extent=new THREE.Vector3();
  for (const [id,box] of pieces) {
    box.getCenter(pieceCentre); box.getSize(extent);
    const rear=(pieceCentre.z-centre.z)/size.z;
    const height=(pieceCentre.y-bounds.min.y)/size.y;
    // Exclude the main shell and small low-mounted trim.
    if (rear < -.30 && height > .53 && extent.z < size.z*.24 && extent.x < size.x*.98) {
      box.userDataWing=extent.x > size.x*.22 ? 1 : 0;
    }
  }
  for (let i=0;i<count;i++) {
    const value=pieces.get(find(i)).userDataWing;
    if (value!==undefined) { mask[i]=1; blade[i]=value; }
  }
  geometry.setAttribute('wingPanel',new THREE.BufferAttribute(mask,1));
  geometry.setAttribute('wingBlade',new THREE.BufferAttribute(blade,1));
}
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

// Mark the upper centre body panels on each imported model before it is cloned.
export function markRoofPanels(root) {
  root.updateMatrixWorld(true);
  const inverse=root.matrixWorld.clone().invert();
  const bounds=new THREE.Box3().setFromObject(root).applyMatrix4(inverse);
  const size=bounds.getSize(new THREE.Vector3());
  const centre=bounds.getCenter(new THREE.Vector3());
  if (!size.y || !size.z) return;
  root.traverse(object=>{
    if (!object.isMesh || !object.geometry.attributes.position) return;
    const mats=Array.isArray(object.material) ? object.material : [object.material];
    if (!mats.some(m=>['metallic','texture','paint','paint_2'].includes(m.name))) return;
    const geometry=object.geometry.clone();
    const positions=geometry.attributes.position;
    const transform=new THREE.Matrix4().multiplyMatrices(inverse,object.matrixWorld);
    const point=new THREE.Vector3(), roof=new Float32Array(positions.count), heights=new Float32Array(positions.count);
    for (let i=0;i<positions.count;i++) {
      point.fromBufferAttribute(positions,i).applyMatrix4(transform);
      const height=(point.y-bounds.min.y)/size.y;
      heights[i]=height;
      const length=Math.abs(point.z-centre.z)/size.z;
      roof[i]=THREE.MathUtils.smoothstep(height,.72,.82)
        * (1-THREE.MathUtils.smoothstep(length,.24,.31));
    }
    geometry.setAttribute('roofPanel',new THREE.BufferAttribute(roof,1));
    geometry.setAttribute('panelHeight',new THREE.BufferAttribute(heights,1));
    markWingPieces(geometry,transform,bounds,size,centre);
    object.geometry=geometry;
  });
}

const glassMaps=new WeakMap();
export function setGlassFinish(material,key) {
  if (!glassMaps.has(material)) glassMaps.set(material,material.map || null);
  const finish=FINISHES[key] || FINISHES.gloss;
  const map=key==='carbon' ? carbonWeave() : glassMaps.get(material);
  if (material.map!==map) { material.map=map; material.needsUpdate=true; }
  material.roughness=finish.roughness;
  material.metalness=finish.metalness;
}

export function configureSurface(material, region) {
  if (surfaces.has(material)) return;
  const uniforms={
    uMainFinish:{value:new THREE.Vector3()},
    uAccentFinish:{value:new THREE.Vector3()},
    uCarbonWeave:{value:carbonWeave()},
    uRoofColor:{value:new THREE.Color()},
    uBottomColor:{value:new THREE.Color()},
    uTopColor:{value:new THREE.Color()},
    uWindowColor:{value:new THREE.Color()},
    uWindowFinish:{value:new THREE.Vector3()},
    uBottomFinish:{value:new THREE.Vector3()},
    uRoofFinish:{value:new THREE.Vector3()}
  };
  surfaces.set(material,uniforms);
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        varying vec3 vFinishPosition;
        varying vec3 vFinishNormal;
        attribute float roofPanel;
        attribute float panelHeight;
        attribute float wingPanel;
        attribute float wingBlade;
        varying vec2 vWing;
        varying float vPanelHeight;
        varying float vRoofPanel;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vFinishPosition=position;
        vFinishNormal=normal;
        vRoofPanel=roofPanel;
        vWing=vec2(wingPanel,wingBlade);
        vPanelHeight=panelHeight;`);
    const selection=region==='atlas' ? `
      vec2 cell=min(floor(vMapUv*vec2(25.0,18.0)),vec2(24.0,17.0));
      bool mainFace=(cell.x==24.0 && cell.y>=7.0 && cell.y<=11.0)
        || (cell.x<24.0 && cell.y>=6.0 && cell.y<=12.0)
        || (cell.x==24.0 && cell.y==0.0) || (cell.x==0.0 && cell.y==15.0);
      bool accentFace=cell.x==24.0 && cell.y==13.0;
      float windowMask=cell.x==24.0 && cell.y==12.0 ? 1.0 : 0.0;
      float finishMask=(mainFace || accentFace) ? 1.0 : 0.0;
      vec3 finishValues=mainFace ? uMainFinish : uAccentFinish;
    ` : `float finishMask=1.0; float windowMask=0.0;
      vec3 finishValues=${region==='main' ? 'uMainFinish' : 'uAccentFinish'};`;
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec3 vFinishPosition;
        varying vec3 vFinishNormal;
        uniform vec3 uMainFinish;
        uniform vec3 uAccentFinish;
        uniform sampler2D uCarbonWeave;
        uniform vec3 uRoofColor;
        uniform vec3 uBottomColor;
        uniform vec3 uTopColor;
        uniform vec3 uWindowColor;
        uniform vec3 uWindowFinish;
        uniform vec3 uBottomFinish;
        uniform vec3 uRoofFinish;
        varying float vPanelHeight;
        varying float vRoofPanel;
        varying vec2 vWing;`)
      .replace('#include <map_fragment>',`#include <map_fragment>
        ${selection}
        vec3 axis=abs(normalize(vFinishNormal));
        vec2 weaveUV=axis.y>=axis.x && axis.y>=axis.z ? vFinishPosition.xz
          : (axis.x>=axis.z ? vFinishPosition.zy : vFinishPosition.xy);
        float weaveValue=texture2D(uCarbonWeave,weaveUV*7.0).r;
        float roofShade=1.0;
        ${region==='atlas' ? `if (mainFace && cell.y>=7.0 && cell.y<=12.0 && cell.x==24.0) {
          float shades[6]; shades[0]=1.18; shades[1]=1.08; shades[2]=1.0; shades[3]=0.86; shades[4]=0.72; shades[5]=0.55;
          roofShade=pow(shades[int(clamp(cell.y-7.0,0.0,5.0))],2.2);
        } else if (mainFace && cell.y>=6.0 && cell.y<=12.0) {
          float shades[7]; shades[0]=1.15; shades[1]=1.08; shades[2]=1.0; shades[3]=0.86;
          shades[4]=0.72; shades[5]=0.55; shades[6]=0.4;
          roofShade=pow(shades[int(clamp(cell.y-6.0,0.0,6.0))],2.2);
        }` : ''}
        float bodyMask=${region==='atlas' ? '(mainFace ? 1.0 : 0.0)' : region==='main' ? '1.0' : '0.0'};
        float bottomMask=(1.0-smoothstep(0.415,0.425,vPanelHeight))*bodyMask;
        diffuseColor.rgb=mix(diffuseColor.rgb,uBottomColor*roofShade,bottomMask);
        float roofMask=smoothstep(0.48,0.52,vRoofPanel)*finishMask;
        diffuseColor.rgb=mix(diffuseColor.rgb,uRoofColor*roofShade,roofMask);
        finishValues=mix(finishValues,uBottomFinish,bottomMask);
        finishValues=mix(finishValues,uRoofFinish,roofMask);
        float wingMask=smoothstep(0.48,0.52,vWing.x)*finishMask;
        float blade=smoothstep(0.48,0.52,vWing.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(uTopColor,uBottomColor,blade),wingMask);
        finishValues=mix(finishValues,mix(uMainFinish,uBottomFinish,blade),wingMask);
        diffuseColor.rgb *= mix(1.0,0.42+weaveValue*0.9,finishMask*finishValues.z);
        diffuseColor.rgb=mix(diffuseColor.rgb,uWindowColor,windowMask);
        finishValues=mix(finishValues,uWindowFinish,windowMask);
        finishMask=max(finishMask,windowMask);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,finishValues.x,finishMask);`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        metalnessFactor=mix(metalnessFactor,finishValues.y,finishMask);`);
  };
  material.customProgramCacheKey=()=> 'tokyo-finish-v8-'+region;
  material.needsUpdate=true;
}

export function setSurfaceFinish(material, main, accent, roofColor, bottomColor, bottomFinish, roofFinish, topColor, windowColor, windowFinish) {
  const uniforms=surfaces.get(material);
  if (!uniforms) return;
  uniforms.uRoofColor.value.set(roofColor || '#e76c00');
  uniforms.uBottomColor.value.set(bottomColor || '#e76c00');
  uniforms.uTopColor.value.set(topColor || '#e76c00');
  uniforms.uWindowColor.value.set(windowColor || '#263b50');
  const glass=FINISHES[windowFinish] || FINISHES.gloss;
  uniforms.uWindowFinish.value.set(glass.roughness,glass.metalness,glass.carbon);
  for (const [uniform,key] of [[uniforms.uMainFinish,main],[uniforms.uAccentFinish,accent],[uniforms.uBottomFinish,bottomFinish || main],[uniforms.uRoofFinish,roofFinish || main]]) {
    const f=FINISHES[key] || FINISHES.gloss;
    uniform.value.set(f.roughness,f.metalness,f.carbon);
  }
}
