import {EAST_GRID_MAX} from './world-bounds.js';
import {groupTerrain} from './terrain-culling.js';
import {plateauQuad,mergePlateauTiles} from './terrain-plateau.js';
import {joinTerrainPaths,localPathIndexes} from './terrain-join.js';
import * as THREE from 'three';
import {memorialPathCells} from './hollowmere-memorial.js';
import {bindBinbunMaterial} from './binbun-material.js';
import {pathSplat,bindPathMaterial} from './path-material.js';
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
const combinedPaths=[...data.paths,...memorialPathCells(HOLLOWMERE_GRID,CELL)];
const pathCells=new Set(combinedPaths);
export function hollowmerePathCell(ix,iz) {
  const x=ix+HOLLOWMERE_GRID/2,z=iz+HOLLOWMERE_GRID/2;
  return x>=0&&z>=0&&x<HOLLOWMERE_GRID&&z<HOLLOWMERE_GRID&&pathCells.has(z*HOLLOWMERE_GRID+x);
}
export function hollowmereHeight(x,z) {
  if(!inHollowmere(x,z))return outerHeight(x,z);
  const [ix,iz]=cell(x,z);
  return (data.heights[iz]?.[ix]??1)*HOLLOWMERE_GROUND;
}
export async function addHollowmereTerrain(parent,worldPaths) {
  const loader=new GLTFLoaderCache();
  const records=[],n=HOLLOWMERE_GRID,heights=data.heights;
  const has=(x,y,z)=>{
    const ix=Math.round(x/3+n/2-.5),iz=Math.round(z/3+n/2-.5),level=Math.round(y/2);
    if(level<0)return false;
    if(ix<0||iz<0||ix>=n||iz>=n)return outerLevel(x/2.1,z/2.1)>level;
    return heights[iz][ix]>level;
  };
  for(let z=0;z<n;z++)for(let x=0;x<n;x++) {
    let neighbor=Infinity;
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)
      if(dx||dz)neighbor=Math.min(neighbor,heights[z+dz]?.[x+dx]??1);
    for(let level=Math.max(0,Math.min(heights[z][x]-1,neighbor));level<heights[z][x];level++)
      records.push({name:TERRAIN_CELL,x:(x+.5-n/2)*3,y:level*2,z:(z+.5-n/2)*3,rotation:0});
  }
  // Include one cell of the surrounding world so edge feathering sees both sides.
  const maskSide=n+2;
  const paths=worldPaths??joinTerrainPaths(n,combinedPaths,new Set());
  const pixels=pathSplat(maskSide,localPathIndexes(maskSide,paths));
  const mask=new THREE.DataTexture(pixels,maskSide,maskSide,THREE.RGBAFormat);
  mask.magFilter=mask.minFilter=THREE.NearestFilter;mask.needsUpdate=true;
  const materials=new Map();
  function paintSurface(source) {
    if(materials.has(source))return materials.get(source);
    const material=source.clone();
    material.onBeforeCompile=shader=>{
      bindBinbunMaterial(shader);
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vHollowmerePosition;')
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          vec4 hmPosition=vec4(position,1.0);
          #ifdef USE_INSTANCING
            hmPosition=instanceMatrix*hmPosition;
          #endif
          vHollowmerePosition=(modelMatrix*hmPosition).xyz;`);
      bindPathMaterial(shader,mask,maskSide,CELL,'vHollowmerePosition');
    };
    material.customProgramCacheKey=()=> 'hollowmere-path-dirt-v2';
    materials.set(source,material);return material;
  }
  const terrain=await renderAutoTerrain(records,name=>loader.load(name),{
    paintSurface,nativeJoins:true,omitBuried:true,hasCell:has
  });
  const group=new THREE.Group();group.scale.setScalar(1/HOLLOWMERE_SCALE);
  const chunks=groupTerrain(group,terrain);parent.add(group);
  return chunks;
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
  const loader=new GLTFLoaderCache(),half=560,side=half*2,maxX=EAST_GRID_MAX,width=half+maxX;
  // Compute shared edges across the join before splitting the two GPU textures.
  const indexes=[];
  for(const key of roadCells){
    const [x,z]=key.split(',').map(Number);
    if(z>=-half&&z<half&&x>=-half&&x<maxX)indexes.push((z+half)*width+x+half);
  }
  const pixels=pathSplat(width,indexes,side);
  const westPixels=new Uint8Array(side*side*4),eastPixels=new Uint8Array(side*side*4);
  for(let z=0;z<side;z++){
    const row=z*width*4,split=row+side*4;
    westPixels.set(pixels.subarray(row,split),z*side*4);
    eastPixels.set(pixels.subarray(split,split+side*4),z*side*4);
  }
  const makeMask=data=>{
    const texture=new THREE.DataTexture(data,side,side,THREE.RGBAFormat);
    texture.magFilter=texture.minFilter=THREE.NearestFilter;texture.needsUpdate=true;return texture;
  };
  const mask=makeMask(westPixels),eastMask=makeMask(eastPixels);
  const materials=new Map();
  function paint(source){
    if(materials.has(source))return materials.get(source);
    const m=source.clone();
    m.onBeforeCompile=shader=>{
      bindBinbunMaterial(shader);
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vOuterPosition;')
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          vec4 op=vec4(position,1.0);
          #ifdef USE_INSTANCING
            op=instanceMatrix*op;
          #endif
          vOuterPosition=(modelMatrix*op).xyz;`);
      bindPathMaterial(shader,mask,side,CELL,'vOuterPosition',{eastMask});
    };
    m.customProgramCacheKey=()=> 'outer-path-dirt-v2';materials.set(source,m);return m;
  }
  const top=await loader.load('Hill_Top_E_Center');
  const topParts=top.parts.map(part=>({...part,geometry:plateauQuad(part.geometry)}));
  const group=new THREE.Group();parent.add(group);
  const topMeshes=[];
  const matrix=new THREE.Matrix4(),partMatrix=new THREE.Matrix4();
  const edge=HOLLOWMERE_GRID/2;
  const stride=width+2,levels=new Uint8Array(stride*(side+2));
  const index=(x,z)=>(z+half+1)*stride+x+half+1;
  for(let z=-half-1;z<=half;z++)for(let x=-half-1;x<=maxX;x++){
    const wx=(x+.5)*CELL,wz=(z+.5)*CELL;
    levels[index(x,z)]=x< -half||x>=maxX||z< -half||z>=half?0:outerLevel(wx,wz);
  }
  const levelAt=(x,z)=>x< -half-1||x>maxX||z< -half-1||z>half?0:levels[index(x,z)]??0;
  const records=[];
  const lowerNeighbor=(x,z)=>{
    let min=levelAt(x,z);
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)
      if(dx||dz)min=Math.min(min,levelAt(x+dx,z+dz));
    return min;
  };
  for(let cz=-half;cz<half;cz+=40)for(let cx=-half;cx<maxX;cx+=40){
    const coords=[];
    for(let z=cz;z<Math.min(cz+40,half);z++)for(let x=cx;x<Math.min(cx+40,maxX);x++){
      if(x>=-edge&&x<edge&&z>=-edge&&z<edge)continue;
      const level=levelAt(x,z);if(!level)continue;
      const neighbor=lowerNeighbor(x,z);
      if(neighbor<level){
        // The lower tile closes the small gaps under the curved cliff foot.
        coords.push([x,z,neighbor]);
        // Exposed transitions use the shaped kit pieces at each step.
        for(let l=neighbor;l<level;l++)
          records.push({name:TERRAIN_CELL,x:(x+.5)*3,y:l*2,z:(z+.5)*3,rotation:0});
      } else coords.push([x,z,level]);
    }
    const rectangles=mergePlateauTiles(coords);
    for(const part of topParts){
      const mesh=new THREE.InstancedMesh(part.geometry,paint(part.material),rectangles.length);
      rectangles.forEach(([x,z,level,w,d],i)=>{
        matrix.makeScale(w/2.1,1/2.1,d/2.1);
        matrix.setPosition((x+w/2)*CELL,level*GROUND,(z+d/2)*CELL);
        partMatrix.multiplyMatrices(matrix,part.matrix);mesh.setMatrixAt(i,partMatrix);
      });
      mesh.receiveShadow=true;mesh.computeBoundingSphere();topMeshes.push(mesh);
    }
  }
  // Skip entire regions of flat ground before Three traverses their batches.
  const topChunks=groupTerrain(group,topMeshes,96);
  const has=(x,y,z)=>y>=0&&x/2.1>=-half*CELL&&x/2.1<maxX*CELL&&z/2.1>=-half*CELL&&z/2.1<half*CELL&&Math.round(y/2)<outerLevel(x/2.1,z/2.1);
  const hills=await renderAutoTerrain(records,name=>loader.load(name),{
    paintSurface:paint,nativeJoins:true,omitBuried:true,hasCell:has
  });
  const hillGroup=new THREE.Group();hillGroup.scale.setScalar(1/2.1);
  const chunks=groupTerrain(hillGroup,hills);group.add(hillGroup);
  return [...topChunks,...chunks];
}
