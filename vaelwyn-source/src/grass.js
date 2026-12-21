import * as THREE from 'three';

// Colors and offsets from Binbun's palette_01.tres.
export function grassPalette(){
  const colors=[new THREE.Color(0xa8ca58),new THREE.Color(0x75a743),new THREE.Color(0x468232)];
  return (value,out=new THREE.Color())=>{
    const t=THREE.MathUtils.clamp((value-1/6)*3,0,2);
    return t<1?out.copy(colors[0]).lerp(colors[1],t):out.copy(colors[1]).lerp(colors[2],t-1);
  };
}

export function createGrass(parent,{surfaceHeight,canGrow,noise}){
  const wind={value:0},palette=grassPalette(),color=new THREE.Color();
  const atlas=new THREE.TextureLoader().load(`${import.meta.env?.BASE_URL??'./'}packs/godot-grass/textures/grass_basic_atlas.png`);
  const material=new THREE.MeshLambertMaterial({color:0xffffff,alphaMap:atlas,alphaTest:.4,side:THREE.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.uniforms.grassTime=wind;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float grassTime;')
      .replace('#include <uv_vertex>',`#include <uv_vertex>
        float tile = floor(fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453)*4.0);
        vAlphaMapUv=(vAlphaMapUv+vec2(mod(tile,2.0),floor(tile/2.0)))*0.5;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        float sway=sin(grassTime*0.9+instanceMatrix[3].x*0.21+instanceMatrix[3].z*0.17);
        transformed.x+=sway*0.10*uv.y*uv.y;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal *= faceDirection;');
  };
  // Two intersecting quads with their pivots at ground level.
  const geometry=new THREE.BufferGeometry(),positions=[],uv=[],normals=[],indices=[];
  for(let plane=0;plane<2;plane++){
    const dx=plane?0:.5,dz=plane ? .5 : 0,k=plane*4;
    positions.push(-dx,0,-dz,dx,0,dz,-dx,1,-dz,dx,1,dz);
    uv.push(0,0,1,0,0,1,1,1);normals.push(0,1,0,0,1,0,0,1,0,0,1,0);
    indices.push(k,k+1,k+2,k+2,k+1,k+3);
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  let seed=81295;
  const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const chunks=new Map(),dummy=new THREE.Object3D();
  function scatter(x,z,spacing,near){
    const px=x+(random()-.5)*spacing*.96,pz=z+(random()-.5)*spacing*.96,r=Math.hypot(px,pz+5);
    if(r>260||(near?r>=85:r<85)||random()>(near ? .94 : r<145 ? .38 : .13)||!canGrow(px,pz))return;
    const key=Math.floor(px/40)+','+Math.floor(pz/40);
    if(!chunks.has(key))chunks.set(key,[]);
    dummy.position.set(px,surfaceHeight(px,pz)-.025,pz);
    dummy.rotation.y=random()*Math.PI;
    const h=.23+random()*.32,w=.48+random()*.42;
    dummy.scale.set(w,h,w);dummy.updateMatrix();
    palette(.5+noise(px*.04,pz*.04)*.28+(random()-.5)*.24,color);
    chunks.get(key).push([dummy.matrix.clone(),color.clone()]);
  }
  for(let x=-86;x<=86;x+=.78)for(let z=-91;z<=81;z+=.78)scatter(x,z,.78,true);
  for(let x=-260;x<=260;x+=1.35)for(let z=-265;z<=255;z+=1.35)scatter(x,z,1.35,false);
  const group=new THREE.Group();parent.add(group);
  const patches=[];
  for(const items of chunks.values()){
    const patch=new THREE.InstancedMesh(geometry,material,items.length);
    items.forEach(([matrix,tint],i)=>{patch.setMatrixAt(i,matrix);patch.setColorAt(i,tint);});
    patch.receiveShadow=true;patch.computeBoundingSphere();group.add(patch);patches.push(patch);
  }
  let lastCheck=-Infinity;
  return {update(time,camera){wind.value=time;
    if(camera && time-lastCheck>.3) {
      lastCheck=time;
      for(const patch of patches) {
        const sphere=patch.boundingSphere;
        patch.visible=camera.distanceTo(sphere.center)<95+sphere.radius;
      }
    }
  },dispose(){group.removeFromParent();geometry.dispose();material.dispose();atlas.dispose();}};
}
