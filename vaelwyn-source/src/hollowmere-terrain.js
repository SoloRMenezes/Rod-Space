import * as THREE from 'three';
import {bindBinbunMaterial} from './binbun-material.js';
import data from './hollowmere-world-data.js';
import {CELL,GROUND,outerLevel,outerHeight} from './outer-terrain.js';
import {renderAutoTerrain,TERRAIN_CELL} from './hollowmere-terrain-renderer.js';

export const HOLLOWMERE_SCALE=2.1;
export const HOLLOWMERE_GRID=data.heights.length;
export const HOLLOWMERE_EDGE=HOLLOWMERE_GRID*3/(2*HOLLOWMERE_SCALE);
export const HOLLOWMERE_GROUND=2/HOLLOWMERE_SCALE;
export const hollowmereLake={x:63/HOLLOWMERE_SCALE,z:-7.2/HOLLOWMERE_SCALE,
  rx:27/HOLLOWMERE_SCALE,rz:41.4/HOLLOWMERE_SCALE};
export function inHollowmere(x,z) {
  return x>=-HOLLOWMERE_EDGE && x<HOLLOWMERE_EDGE && z>=-HOLLOWMERE_EDGE && z<HOLLOWMERE_EDGE;
}
function cell(x,z) {
  return [Math.floor(x*HOLLOWMERE_SCALE/3+HOLLOWMERE_GRID/2),
    Math.floor(z*HOLLOWMERE_SCALE/3+HOLLOWMERE_GRID/2)];
}
const pathCells=new Set(data.paths);
export function hollowmerePathCell(ix,iz) {
  const x=ix+HOLLOWMERE_GRID/2,z=iz+HOLLOWMERE_GRID/2;
  return x>=0&&z>=0&&x<HOLLOWMERE_GRID&&z<HOLLOWMERE_GRID&&pathCells.has(z*HOLLOWMERE_GRID+x);
}
export function hollowmereHeight(x,z) {
  if(!inHollowmere(x,z))return outerHeight(x,z);
  const [ix,iz]=cell(x,z);
  return (data.heights[iz]?.[ix]??1)*HOLLOWMERE_GROUND;
}
export async function addHollowmereTerrain(parent) {
  const loader=new GLTFLoaderCache();
  const records=[],n=HOLLOWMERE_GRID,heights=data.heights;
  const has=(x,y,z)=>{
    const ix=Math.round(x/3+n/2-.5),iz=Math.round(z/3+n/2-.5),level=Math.round(y/2);
    return ix>=0&&iz>=0&&ix<n&&iz<n&&level>=0&&heights[iz][ix]>level;
  };
  for(let z=0;z<n;z++)for(let x=0;x<n;x++) {
    let neighbor=Infinity;
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)
      if(dx||dz)neighbor=Math.min(neighbor,heights[z+dz]?.[x+dx]??0);
    for(let level=Math.max(0,Math.min(heights[z][x]-1,neighbor));level<heights[z][x];level++)
      records.push({name:TERRAIN_CELL,x:(x+.5-n/2)*3,y:level*2,z:(z+.5-n/2)*3,rotation:0});
  }
  const pixels=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++)pixels[i*4+3]=255;
  for(const i of data.paths)pixels[i*4]=255;
  const mask=new THREE.DataTexture(pixels,n,n,THREE.RGBAFormat);
  mask.magFilter=mask.minFilter=THREE.NearestFilter;mask.needsUpdate=true;
  const materials=new Map();
  function paintSurface(source) {
    if(materials.has(source))return materials.get(source);
    const material=source.clone();
    material.onBeforeCompile=shader=>{
      bindBinbunMaterial(shader);
      shader.uniforms.hollowmerePaths={value:mask};
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vHollowmerePosition;')
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          vec4 hmPosition=vec4(position,1.0);
          #ifdef USE_INSTANCING
            hmPosition=instanceMatrix*hmPosition;
          #endif
          vHollowmerePosition=(modelMatrix*hmPosition).xyz;`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vHollowmerePosition;\nuniform sampler2D hollowmerePaths;')
        .replace('#include <map_fragment>',`#include <map_fragment>
          if(diffuseColor.g>diffuseColor.r*1.12 && diffuseColor.g>diffuseColor.b*1.15) {
            diffuseColor.rgb=binbunColor(vHollowmerePosition);
            float snow=smoothstep(${52/HOLLOWMERE_SCALE},${58/HOLLOWMERE_SCALE},vHollowmerePosition.y);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.83,.91),snow);
            vec2 uvHm=vHollowmerePosition.xz/${n*3/HOLLOWMERE_SCALE}+vec2(.5);
            float path=texture2D(hollowmerePaths,uvHm).r;
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.47,.12),path*(1.-snow));
          }`);
    };
    material.customProgramCacheKey=()=> 'hollowmere-game-v1';
    materials.set(source,material);return material;
  }
  const terrain=await renderAutoTerrain(records,name=>loader.load(name),{
    paintSurface,nativeJoins:true,omitBuried:true,hasCell:has
  });
  const group=new THREE.Group();group.scale.setScalar(1/HOLLOWMERE_SCALE);
  group.add(...terrain);parent.add(group);
  return group;
}

import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
class GLTFLoaderCache {
  constructor(){this.loader=new GLTFLoader();this.pending=new Map();}
  load(name) {
    if(!this.pending.has(name))this.pending.set(name,this.loader.loadAsync(
      `${import.meta.env.BASE_URL}hollowmere-kit/${name}_Color1.glb`
    ).then(g=>{
      g.scene.updateMatrixWorld(true);const parts=[];
      g.scene.traverse(o=>{if(o.isMesh)parts.push({geometry:o.geometry,material:o.material,matrix:o.matrixWorld.clone()});});
      return {parts};
    }));
    return this.pending.get(name);
  }
}

// Render the outer ground and hills with the same kit pieces as the village.
export async function addOuterTerrain(parent,roadCells) {
  const loader=new GLTFLoaderCache(),half=560,side=half*2;
  const pixels=new Uint8Array(side*side*4);
  for(const key of roadCells){
    const [x,z]=key.split(',').map(Number);
    if(x>=-half&&x<half&&z>=-half&&z<half)pixels[((z+half)*side+x+half)*4]=255;
  }
  const mask=new THREE.DataTexture(pixels,side,side,THREE.RGBAFormat);
  mask.magFilter=mask.minFilter=THREE.NearestFilter;mask.needsUpdate=true;
  const materials=new Map();
  function paint(source){
    if(materials.has(source))return materials.get(source);
    const m=source.clone();
    m.onBeforeCompile=shader=>{
      bindBinbunMaterial(shader);
      shader.uniforms.outerPaths={value:mask};
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vOuterPosition;')
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          vec4 op=vec4(position,1.0);
          #ifdef USE_INSTANCING
            op=instanceMatrix*op;
          #endif
          vOuterPosition=(modelMatrix*op).xyz;`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vOuterPosition;\nuniform sampler2D outerPaths;')
        .replace('#include <map_fragment>',`#include <map_fragment>
          if(diffuseColor.g>diffuseColor.r*1.12 && diffuseColor.g>diffuseColor.b*1.15){
            diffuseColor.rgb=binbunColor(vOuterPosition);
            float snow=smoothstep(${52/2.1},${58/2.1},vOuterPosition.y);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.83,.91),snow);
            vec2 uvOuter=vOuterPosition.xz/${(side*CELL).toFixed(1)}+vec2(.5);
            float path=texture2D(outerPaths,uvOuter).r;
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.47,.12),path*(1.-snow));
          }`);
    };
    m.customProgramCacheKey=()=> 'outer-kit-v1';materials.set(source,m);return m;
  }
  const top=await loader.load('Hill_Top_E_Center');
  const group=new THREE.Group();parent.add(group);
  const matrix=new THREE.Matrix4(),partMatrix=new THREE.Matrix4();
  const edge=HOLLOWMERE_GRID/2;
  const stride=side+2,levels=new Uint8Array(stride*stride);
  const index=(x,z)=>(z+half+1)*stride+x+half+1;
  for(let z=-half-1;z<=half;z++)for(let x=-half-1;x<=half;x++)
    levels[index(x,z)]=outerLevel((x+.5)*CELL,(z+.5)*CELL);
  const levelAt=(x,z)=>levels[index(x,z)]||1;
  const records=[];
  const lowerNeighbor=(x,z)=>{
    let min=levelAt(x,z);
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)
      if(dx||dz)min=Math.min(min,levelAt(x+dx,z+dz));
    return min;
  };
  for(let cz=-half;cz<half;cz+=40)for(let cx=-half;cx<half;cx+=40){
    const coords=[];
    for(let z=cz;z<Math.min(cz+40,half);z++)for(let x=cx;x<Math.min(cx+40,half);x++){
      if(x>=-edge&&x<edge&&z>=-edge&&z<edge)continue;
      const level=levelAt(x,z),neighbor=level>1?lowerNeighbor(x,z):level;
      if(neighbor<level){
        // The lower tile closes the small gaps under the curved cliff foot.
        coords.push([x,z,neighbor]);
        // Exposed transitions use the shaped kit pieces at each step.
        for(let l=neighbor;l<level;l++)
          records.push({name:TERRAIN_CELL,x:(x+.5)*3,y:l*2,z:(z+.5)*3,rotation:0});
      } else coords.push([x,z,level]);
    }
    for(const part of top.parts){
      const mesh=new THREE.InstancedMesh(part.geometry,paint(part.material),coords.length);
      coords.forEach(([x,z,level],i)=>{
        matrix.makeScale(1/2.1,1/2.1,1/2.1);
        matrix.setPosition((x+.5)*CELL,level*GROUND,(z+.5)*CELL);
        partMatrix.multiplyMatrices(matrix,part.matrix);mesh.setMatrixAt(i,partMatrix);
      });
      mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);
    }
  }
  const has=(x,y,z)=>y>=0&&Math.round(y/2)<outerLevel(x/2.1,z/2.1);
  const hills=await renderAutoTerrain(records,name=>loader.load(name),{
    paintSurface:paint,nativeJoins:true,omitBuried:true,hasCell:has
  });
  const hillGroup=new THREE.Group();hillGroup.scale.setScalar(1/2.1);
  hillGroup.add(...hills);group.add(hillGroup);
  return group;
}
