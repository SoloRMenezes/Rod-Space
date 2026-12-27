import * as THREE from 'three';
import {bindBinbunMaterial} from './binbun-material.js';
import {CELL} from './outer-terrain.js';

// The demo uses one camera-facing 0.4 m quad per blade and 10,000
// surface placements over 20 × 20 m. Placements come from Binbun's main.tscn.
export function createGrass(parent,{surfaceHeight,canGrow,mobile=false}){
  const base=import.meta.env?.BASE_URL??'./';
  const atlas=new THREE.TextureLoader().load(base+'packs/godot-grass/textures/grass_basic_atlas.png');
  const material=new THREE.MeshLambertMaterial({color:0xffffff,alphaMap:atlas,alphaTest:.1,side:THREE.DoubleSide});
  material.onBeforeCompile=shader=>{
    bindBinbunMaterial(shader);
    // The source demo has zero wind velocity, so no wind samples are needed.
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      varying vec3 vBinbunColor;
      uniform sampler2D binbunNoise;
      uniform sampler2D binbunPalette;`)
      .replace('#include <uv_vertex>',`#include <uv_vertex>
        float tile=mod(float(gl_InstanceID),4.0);
        vAlphaMapUv=(vAlphaMapUv+vec2(mod(tile,2.0),floor(tile/2.0)))*0.5;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vec2 origin=instanceMatrix[3].xz;
        float noiseValue=texture2D(binbunNoise,origin*0.1).r;
        vBinbunColor=texture2D(binbunPalette,vec2(noiseValue,0.0)).rgb;
        float distanceFade=1.0-smoothstep(48.0,65.0,distance(cameraPosition.xz,origin));
        transformed.y*=distanceFade;`)
      .replace('#include <project_vertex>',`
        vec4 mvPosition=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.0);
        mvPosition.xy+=transformed.xy*instanceMatrix[0].x;
        gl_Position=projectionMatrix*mvPosition;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vBinbunColor;
      float grassBayer(vec2 p){
        int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
        ivec2 q=ivec2(mod(floor(p),4.0));
        return float(m[q.x+q.y*4])/16.0;
      }`)
      .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=vBinbunColor;')
      .replace('#include <alphatest_fragment>',`
        float coverage=clamp((diffuseColor.a-0.4)/0.2,0.0,1.0);
        if(coverage<grassBayer(gl_FragCoord.xy)+0.01)discard;`)
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal *= faceDirection;');
  };
  const geometry=new THREE.PlaneGeometry(.4,.4,1,1);
  geometry.translate(0,.2,0);
  const normals=geometry.getAttribute('normal');
  for(let i=0;i<normals.count;i++)normals.setXYZ(i,0,1,0);
  const group=new THREE.Group();parent.add(group);
  const chunks=new Map(),size=20,limits=mobile?[625,256,64]:[10000,2500,625];
  const radius=mobile?45:76,reach=mobile?3:4;
  let placements=null,disposed=false,lastCheck=-Infinity;
  const ready=new THREE.FileLoader().setResponseType('arraybuffer')
    .loadAsync(base+'packs/godot-grass/demo-placements.bin')
    .then(data=>{if(!disposed)placements=new Float32Array(data);})
    .catch(error=>{throw error;});
  function tier(distance){return distance<32?0:distance<50?1:2;}
  function ensureChunk(cx,cz,detail){
    const key=cx+','+cz,limit=limits[detail];
    let chunk=chunks.get(key);
    if(!chunk){
      chunk={cx,cz,mesh:null,processed:0,used:0,counts:new Map()};
      chunks.set(key,chunk);
    }
    if(chunk.processed<limit){
      const mesh=new THREE.InstancedMesh(geometry,material,limit);
      const array=mesh.instanceMatrix.array;
      if(chunk.mesh){
        array.set(chunk.mesh.instanceMatrix.array);
        group.remove(chunk.mesh);chunk.mesh.dispose();
      }
      // Terrain heights are constant within each block. Reuse them for the
      // thousands of blades and their footprint checks in this chunk.
      const heights=new Float64Array(16*16).fill(NaN);
      function blockHeight(x,z){
        const ix=Math.floor(x/CELL)-cx*14+1,iz=Math.floor(z/CELL)-cz*14+1;
        if(ix<0||ix>=16||iz<0||iz>=16)return surfaceHeight(x,z);
        const index=iz*16+ix;
        if(Number.isNaN(heights[index]))heights[index]=surfaceHeight(x,z);
        return heights[index];
      }
      const turn=((Math.imul(cx,73856093)^Math.imul(cz,19349663))>>>0)%4;
      for(let i=chunk.processed;i<limit;i++){
        let x=placements[i*3],z=placements[i*3+1];
        for(let j=0;j<turn;j++){const old=x;x=-z;z=old;}
        x+=(cx+.5)*size;z+=(cz+.5)*size;
        const scale=placements[i*3+2];
        const y=blockHeight(x,z),r=.2*scale;
        if(canGrow(x,z,y)){
          if(blockHeight(x-r,z-r)===y && blockHeight(x-r,z+r)===y &&
             blockHeight(x+r,z-r)===y && blockHeight(x+r,z+r)===y){
            const offset=chunk.used++*16;
            array[offset]=array[offset+5]=array[offset+10]=scale;
            array[offset+12]=x;array[offset+13]=y-.012;array[offset+14]=z;array[offset+15]=1;
          }
        }
        if(i+1===625 || i+1===2500 || i+1===10000)chunk.counts.set(i+1,chunk.used);
      }
      chunk.processed=limit;chunk.counts.set(limit,chunk.used);chunk.mesh=mesh;
      mesh.count=chunk.used;mesh.instanceMatrix.needsUpdate=true;
      mesh.computeBoundingSphere();group.add(mesh);
    }
    return chunk;
  }
  return {ready,update(time,camera){
    if(!placements || !camera || time-lastCheck<.12)return;
    lastCheck=time;
    const cx=Math.floor(camera.x/size),cz=Math.floor(camera.z/size),wanted=[];
    for(let x=cx-reach;x<=cx+reach;x++)for(let z=cz-reach;z<=cz+reach;z++){
      const distance=Math.hypot((x+.5)*size-camera.x,(z+.5)*size-camera.z);
      if(distance>=radius)continue;
      const key=x+','+z,detail=tier(distance),chunk=chunks.get(key);
      if(!chunk || chunk.processed<limits[detail])wanted.push({x,z,distance,detail});
    }
    wanted.sort((a,b)=>a.distance-b.distance);
    for(const {x,z,detail} of wanted.slice(0,2))ensureChunk(x,z,detail);
    for(const [key,chunk] of chunks){
      const distance=Math.hypot((chunk.cx+.5)*size-camera.x,(chunk.cz+.5)*size-camera.z);
      if(distance>radius+19){group.remove(chunk.mesh);chunk.mesh.dispose();chunks.delete(key);continue;}
      const detail=tier(distance);
      chunk.mesh.visible=distance<radius;
      if(chunk.processed>=limits[detail]){
        // A larger cached prefix may contain rejected placements. Store its
        // accepted counts when upgrading so lower detail can reuse the mesh.
        chunk.mesh.count=chunk.counts.get(limits[detail])??chunk.used;
      }
    }
  },dispose(){
    disposed=true;group.removeFromParent();for(const {mesh} of chunks.values())mesh?.dispose();
    geometry.dispose();material.dispose();atlas.dispose();
  }};
}
