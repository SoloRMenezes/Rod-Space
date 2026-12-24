import {simplifyTreeGeometry,treeDetailLevel} from './tree-lod.js';
import {trunkFootprint,treeCollisionAt} from './tree-collision.js';
import {buildingCollider,buildingBlocks,buildingBodyBlocks,buildingSurfaceAt} from './building-collision.js';
import {createGrass} from './grass.js';
import {CELL,makeRoadCells,touchesPathCell} from './outer-terrain.js';
import { buildGoblinCamp, goblinCamp, campModels } from './goblin-camp.js';
import { dungeonPropPath } from './kaykit-packs.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createCameraOcclusion } from './camera-occlusion.js';
import {hollowmereHomes} from './hollowmere-village.js';
import {addHollowmereTerrain,addOuterTerrain,hollowmerePathCell,hollowmereHeight,hollowmereLake,inHollowmere} from './hollowmere-terrain.js';

const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => { x = clamp(x); return x*x*(3-2*x); };
function noise(x,z) {
  const ix=Math.floor(x),iz=Math.floor(z),fx=smooth(x-ix),fz=smooth(z-iz);
  const hash=(a,b)=>{const n=Math.sin(a*127.1+b*311.7)*43758.5453;return (n-Math.floor(n))*2-1;};
  const a=hash(ix,iz)*(1-fx)+hash(ix+1,iz)*fx;
  const b=hash(ix,iz+1)*(1-fx)+hash(ix+1,iz+1)*fx;
  return a*(1-fz)+b*fz;
}
export const basinRadius = (x,z) => Math.hypot(x/1.05,z+5);
export const lakeRadius = (x,z) => Math.hypot((x-hollowmereLake.x)/hollowmereLake.rx,(z-hollowmereLake.z)/hollowmereLake.rz);
export function ridgeRadius(x,z) {
  const angle=Math.atan2(z+5,x/1.05);
  return 77+3*Math.sin(angle*5)+2*Math.cos(angle*9);
}
export const isSafe = (x,z) => basinRadius(x,z)<ridgeRadius(x,z)+13;
// The saved block terrain is the source of truth for rendering and movement.
export function height(x,z) {
  return hollowmereHeight(x,z);
}
// Four roads leave the ward and continue into the outer world.
export const roadRoutes=[
  [[0,0],[0,-30],[-2,-60],[0,-85],[0,-130],[-15,-220],[12,-350],[-25,-520],[0,-705]],
  [[0,0],[0,30],[2,60],[0,85],[0,130],[14,220],[-18,350],[22,520],[0,700]],
  [[0,0],[13,-24],[35,-34],[56,-21],[68,-5],[130,-5],[220,-18],[350,8],[520,-20],[730,-5]],
  [[0,0],[-28,-2],[-55,2],[-84,-5],[-130,-5],[-210,14],[-350,-12],[-520,10],[-730,-5]]
];
const roadCurves=roadRoutes.map(points=>new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z))));
const roadSamples=roadCurves.map(c=>c.getPoints(Math.ceil(c.getLength()/1.5)));
const roadCellSize=12, roadCells=new Map(), sampleCells=new Map();
for(const samples of roadSamples)for(const p of samples) {
  const key=Math.floor(p.x/roadCellSize)+','+Math.floor(p.z/roadCellSize);
  if(!sampleCells.has(key))sampleCells.set(key,[]);
  sampleCells.get(key).push(p);
}
function nearRoad(x,z,range) {
  const cx=Math.floor(x/roadCellSize),cz=Math.floor(z/roadCellSize),n=Math.ceil(range/roadCellSize);
  for(let i=cx-n;i<=cx+n;i++)for(let j=cz-n;j<=cz+n;j++) {
    const cell=sampleCells.get(i+','+j);
    if(cell && cell.some(p=>(p.x-x)**2+(p.z-z)**2<range*range))return true;
  }
  return false;
}
const outerRoadCells=makeRoadCells(roadSamples,(x,z)=>1.65+4.95*smooth((basinRadius(x,z)-115)/110));
function pathCell(x,z) {
  const wx=(x+.5)*3/2.1,wz=(z+.5)*3/2.1;
  return inHollowmere(wx,wz)?hollowmerePathCell(x,z):outerRoadCells.has(x+','+z);
}
function nearPath(x,z,radius=0) {return touchesPathCell(x,z,radius,pathCell);}
// Most grass is far from a road. Cache a conservative cell-level check
// before doing the exact distance test for individual blades.
const grassPathCache=new Map();
function grassNearPath(x,z) {
  const ix=Math.floor(x/CELL),iz=Math.floor(z/CELL),key=ix+','+iz;
  let nearby=grassPathCache.get(key);
  if(nearby===undefined){
    nearby=nearPath((ix+.5)*CELL,(iz+.5)*CELL,.65+CELL*Math.SQRT1_2);
    if(grassPathCache.size>50000)grassPathCache.clear();
    grassPathCache.set(key,nearby);
  }
  return nearby && nearPath(x,z,.65);
}
export function surfaceHeight(x,z) {return height(x,z);}
function randomGenerator(seed) {
  return () => { seed = (seed*1664525+1013904223) >>> 0; return seed/4294967296; };
}
function mesh(geometry, material, parent) {
  const m = new THREE.Mesh(geometry, material);
  parent.add(m); return m;
}
function standard(color, extra={}) {
  return new THREE.MeshStandardMaterial({ color, roughness: .88, flatShading: true, ...extra });
}
export async function makeWorld(scene) {
  const rand = randomGenerator(14281);
  const group = new THREE.Group(); scene.add(group);
  const floor=new THREE.Group();group.add(floor);
  await addHollowmereTerrain(floor);
  await addOuterTerrain(floor,outerRoadCells);
  const water=mesh(new THREE.CircleGeometry(1,64),standard(0x4297ac,{roughness:.27,metalness:.08}),group);
  water.rotation.x=-Math.PI/2; water.scale.set(hollowmereLake.rx*1.35,hollowmereLake.rz*1.25,1);
  water.position.set(hollowmereLake.x,1.4/2.1,hollowmereLake.z); water.receiveShadow=true;

  const loader=new GLTFLoader();
  const names={
    homeA:'building_home_A_yellow', homeB:'building_home_B_yellow',
    tavern:'building_tavern_yellow', market:'building_market_yellow',
    mill:'building_windmill_yellow', well:'building_well_yellow',
    church:'building_church_yellow'
  };
  const forestNames={
    treeA:'Tree_1_A_Color1',treeB:'Tree_1_B_Color1',treeC:'Tree_2_A_Color1',
    treeD:'Tree_2_B_Color1',treeE:'Tree_3_A_Color1',treeF:'Tree_4_A_Color1',
    bushA:'Bush_1_A_Color1',bushB:'Bush_2_B_Color1',bushC:'Bush_3_A_Color1',
    rock:'Rock_1_A_Color1',rockC:'Rock_2_C_Color1'
  };
  const models={};
  const dungeonProps={crate:'crate',barrel:'barrel',bench:'bench',pot:'potA',bookcase:'bookcaseFilled',chest:'chest_common'};
  const paths=[
    ...Object.entries(names).map(([key,name])=>[key,'medieval/'+name]),
    ...Object.entries(forestNames).map(([key,name])=>[key,'forest/'+name]),
    ...Object.entries(dungeonProps).map(([key,name])=>[key,null,name]),
    ...Object.entries(campModels).map(([key,name])=>['camp_'+key,null,name])
  ];
  await Promise.all(paths.map(async ([key,path,prop])=>{
    const gltf=await loader.loadAsync(prop?dungeonPropPath(prop):import.meta.env.BASE_URL+'assets/'+path+'.gltf');
    const obj=gltf.scene;
    const box=new THREE.Box3().setFromObject(obj);
    const size=box.getSize(new THREE.Vector3()), center=box.getCenter(new THREE.Vector3());
    const normalized=new THREE.Group();
    obj.position.set(-center.x,-box.min.y,-center.z);
    normalized.add(obj);
    normalized.scale.setScalar(1/size.y);
    normalized.userData.size=size.clone().divideScalar(size.y);
    normalized.updateMatrixWorld(true);
    models[key]=normalized;
  }));
  const collisions=[],batches=new Map(),parts={},modelSizes={};
  for(const [key,model] of Object.entries(models)) {
    model.updateMatrixWorld(true);parts[key]=[];modelSizes[key]=model.userData.size;
    model.traverse(o=>{if(o.isMesh)parts[key].push({geometry:o.geometry,material:o.material,matrix:o.matrixWorld.clone()});});
  }
  const trunks={},treeSites=[];
  const vertex=new THREE.Vector3();
  for(const key of ['treeA','treeB','treeC','treeD','treeE','treeF']) {
    const points=[];
    for(const part of parts[key]) {
      const positions=part.geometry.getAttribute('position');
      for(let i=0;i<positions.count;i++) {
        vertex.fromBufferAttribute(positions,i).applyMatrix4(part.matrix);
        if(vertex.y>=-.0001 && vertex.y<=.12)points.push({x:vertex.x,y:vertex.y,z:vertex.z});
      }
    }
    trunks[key]=trunkFootprint(points);
  }
  const treeGeometries=new Set();
  for(const key of ['treeA','treeB','treeC','treeD','treeE','treeF'])
    for(const part of parts[key])treeGeometries.add(part.geometry);
  function emit(geometry,material,matrix) {
    const e=matrix.elements,cell=treeGeometries.has(geometry)?80:160,chunk=Math.floor(e[12]/cell)+','+Math.floor(e[14]/cell);
    const id=geometry.uuid+':'+material.uuid+':'+chunk;
    if(!batches.has(id))batches.set(id,{geometry,material,matrices:[]});
    batches.get(id).matrices.push(matrix);
  }
  const up=new THREE.Vector3(0,1,0),rotation=new THREE.Quaternion(),placement=new THREE.Matrix4();
  function place(key,x,z,h,angle=0,collide=0) {
    if((trunks[key] || key.startsWith('bush')) &&
      nearPath(x,z,trunks[key]?h*.16:h*.75))return;
    rotation.setFromAxisAngle(up,angle);
    placement.compose(new THREE.Vector3(x,surfaceHeight(x,z),z),rotation,new THREE.Vector3(h,h,h));
    for(const part of parts[key])
      emit(part.geometry,part.material,new THREE.Matrix4().multiplyMatrices(placement,part.matrix));
    if(trunks[key]){collisions.push(treeCollisionAt(trunks[key],x,z,h,angle));treeSites.push({x,z});}
    else if(Object.hasOwn(names,key)||Object.hasOwn(dungeonProps,key)){
      const collider=buildingCollider(parts[key],placement,surfaceHeight(x,z));
      if(collider)collisions.push(collider);
    } else if(collide)collisions.push({x,z,r:collide});
  }
  const campClear=(x,z)=>Math.hypot(x-goblinCamp.x,z-goblinCamp.z)<goblinCamp.radius;
  hollowmereHomes.forEach(h=>place(h.key,h.x,h.z,h.height,h.rotation));
  // Furnish the village with the same supplied KayKit props.
  for(const [key,x,z,h,r] of [
    ['crate',-9,11,.9,.3],['barrel',-9,12.4,1.1,.2],
    ['bench',-1,12,.8,1.1],['pot',-1,16,.7,.4],
    ['crate',11,-.5,.9,1.4],['barrel',12,-1.5,1.1,.1],
    ['pot',6,10.5,.7,1],['bookcase',-14,-7,2,1.1]
  ])place(key,x,z,h,r);
  // Keep the road, village and the stones clear of vegetation.
  const clear = (x,z,r) => !nearRoad(x,z,4+r) &&
    basinRadius(x,z)<110 && height(x,z)<12 && lakeRadius(x,z)>1.18 && !campClear(x,z) &&
    !(Math.abs(x)<28 && z>-28 && z<31);
  // Jittered spacing keeps the woodland dense without overlapping trunks.
  const forestSites=[];
  for(let gx=-205;gx<=205;gx+=5.5) for(let gz=-210;gz<=200;gz+=5.5) {
    const x=gx+(rand()-.5)*3.1,z=gz+(rand()-.5)*3.1;
    const r=basinRadius(x,z);
    const density=noise(x*.034,z*.034);
    if(campClear(x,z))continue;
    if(!clear(x,z,2) && !(r<198 && height(x,z)<13 && lakeRadius(x,z)>1.18 &&
      !nearRoad(x,z,6) && !(Math.abs(x)<28 && z>-28 && z<31))) continue;
    if(r>198 || density<-.57 || rand()<.10)continue;
    const treeKeys=['treeA','treeB','treeC','treeD','treeE','treeF'];
    const key=treeKeys[Math.floor(rand()*treeKeys.length)];
    place(key,x,z,8+rand()*7,rand()*Math.PI*2);
    
  }
  // Wider-spaced woodland and clearings beyond the original ridge.
  for(let gx=-750;gx<=750;gx+=12)for(let gz=-755;gz<=745;gz+=12) {
    const x=gx+(rand()-.5)*8,z=gz+(rand()-.5)*8,r=basinRadius(x,z);
    if(r<201 || r>730 || height(x,z)>12 || campClear(x,z) || nearRoad(x,z,10))continue;
    if(noise(x*.015,z*.015)<-.35 || rand()<.18)continue;
    const keys=['treeA','treeB','treeC','treeD','treeE','treeF'];
    place(keys[Math.floor(rand()*keys.length)],x,z,8+rand()*9,rand()*Math.PI*2);
    if(rand()<.24)place(rand()<.5?'bushA':'rock',x+2,z+2,.7+rand()*1.5,rand()*6.28);
  }
  // Surround the camp with trees while leaving its clearing open.
  for(const [radius,count] of [[31,22],[38,27],[45,31]]) {
    for(let i=0;i<count;i++) {
      const a=(i+.35*rand())/count*Math.PI*2;
      const r=radius+(rand()-.5)*2;
      const x=goblinCamp.x+Math.cos(a)*r,z=goblinCamp.z+Math.sin(a)*r;
      if(nearRoad(x,z,10) || treeSites.some(p=>Math.hypot(p.x-x,p.z-z)<4.5))continue;
      const keys=['treeA','treeB','treeC','treeD','treeE','treeF'];
      place(keys[Math.floor(rand()*keys.length)],x,z,9+rand()*6,rand()*Math.PI*2);
    }
  }
  // Encounter sites sit in clearings between trunks throughout the outer forest.
  for(let x=-750;x<=750;x+=14)for(let z=-755;z<=745;z+=14) {
    const sx=x+(rand()-.5)*3,sz=z+(rand()-.5)*3,r=basinRadius(sx,sz);
    if(!isSafe(sx,sz) && r<730 && height(sx,sz)<12 && lakeRadius(sx,sz)>1.2 && !campClear(sx,sz) && !nearRoad(sx,sz,8))
      forestSites.push({x:sx,z:sz});
  }
  for(let i=0;i<45;i++) {
    const x=(rand()-.5)*155,z=35-rand()*145;
    if(clear(x,z,1)) place(rand()>.5?'rock':'rockC',x,z,.5+rand()*1.8,rand()*6.28);
  }
  // Understory in clustered patches, with open roads and village approaches.
  const undergrowth=['bushA','bushB','bushC'];
  for(let patch=0;patch<300;patch++) {
    const px=(rand()-.5)*230,pz=(rand()-.5)*230-5;
    for(let j=0;j<4;j++) {
      const x=px+(rand()-.5)*7,z=pz+(rand()-.5)*7;
      if(!clear(x,z,.7))continue;
      const key=undergrowth[Math.floor(rand()*undergrowth.length)];
      place(key,x,z,.55+rand()*1.25,rand()*Math.PI*2);
    }

  }
  function placeCamp(key,x,z,dimensions,angle=0,elevation=0,tilt=0,pitch=0) {
    const name='camp_'+key,size=modelSizes[name];
    const scale=new THREE.Vector3(...dimensions).divide(size);
    const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch,angle,tilt,'YXZ'));
    const transform=new THREE.Matrix4().compose(
      new THREE.Vector3(x,surfaceHeight(x,z)+elevation,z),q,scale);
    for(const part of parts[name])
      emit(part.geometry,part.material,new THREE.Matrix4().multiplyMatrices(transform,part.matrix));
  }
  buildGoblinCamp(placeCamp,(x,z,r)=>collisions.push({x,z,r}),surfaceHeight);
  const occlusion=createCameraOcclusion(group);
  const treeLods=[],simplified=new Map();
  for(const batch of batches.values()) {
    const instances=new THREE.InstancedMesh(batch.geometry,batch.material,batch.matrices.length);
    batch.matrices.forEach((m,i)=>instances.setMatrixAt(i,m));
    instances.castShadow=true; instances.receiveShadow=true; group.add(instances);
    occlusion.register(instances,batch.matrices);
    if(treeGeometries.has(batch.geometry)) {
      if(!simplified.has(batch.geometry))simplified.set(batch.geometry,[6,3].map(n=>simplifyTreeGeometry(batch.geometry,n)));
      const levels=simplified.get(batch.geometry).map(geometry=>{
        const mesh=new THREE.InstancedMesh(geometry,batch.material,batch.matrices.length);
        batch.matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));
        mesh.receiveShadow=true;mesh.castShadow=false;mesh.visible=false;
        mesh.computeBoundingSphere();group.add(mesh);return mesh;
      });
      instances.computeBoundingSphere();
      treeLods.push({levels:[instances,...levels],centre:instances.boundingSphere.center.clone(),
        radius:instances.boundingSphere.radius,level:0});
    }
  }
  // Small patches of meadow flowers use instancing.
  const flowers=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),standard(0xffffff),1500);
  const dummy=new THREE.Object3D(); let count=0;
  for(let patch=0;patch<100;patch++) {
    const px=(rand()-.5)*95,pz=34-rand()*112;
    const color=new THREE.Color([0xe9c773,0xe5a9ae,0xc3b7ea,0xf4e6b7][Math.floor(rand()*4)]);
    for(let j=0;j<15;j++) {
      const x=px+(rand()-.5)*5,z=pz+(rand()-.5)*5;
      if(nearRoad(x,z,2.1) || lakeRadius(x,z)<1.12 || (Math.abs(x)<20 && z>-25 && z<27)) continue;
      dummy.position.set(x,height(x,z)+.12+rand()*.1,z);
      dummy.scale.set(.07,.12+rand()*.08,.07);
      dummy.updateMatrix(); flowers.setMatrixAt(count,dummy.matrix); flowers.setColorAt(count,color); count++;
    }
  }
  flowers.count=count; group.add(flowers);

  const collisionCells=new Map(),cellSize=8;
  for(const c of collisions) {
    // Index every occupied cell, including wide and rotated building footprints.
    const minX=c.type==='building'?c.volumeBounds.minX:c.x-c.r, maxX=c.type==='building'?c.volumeBounds.maxX:c.x+c.r;
    const minZ=c.type==='building'?c.volumeBounds.minZ:c.z-c.r, maxZ=c.type==='building'?c.volumeBounds.maxZ:c.z+c.r;
    for(let i=Math.floor((minX-.28)/cellSize);i<=Math.floor((maxX+.28)/cellSize);i++)
      for(let j=Math.floor((minZ-.28)/cellSize);j<=Math.floor((maxZ+.28)/cellSize);j++){
        const key=i+','+j;
        if(!collisionCells.has(key))collisionCells.set(key,[]);
        collisionCells.get(key).push(c);
      }
  }
  function isClearAt(x,z) {
    const cell=collisionCells.get(Math.floor(x/cellSize)+','+Math.floor(z/cellSize));
    if(!cell)return true;
    return !cell.some(c=>c.type==='building'?buildingBlocks(c,x,z,.28):(x-c.x)**2+(z-c.z)**2<(c.r+.28)**2);
  }
  function nearbyColliders(x,z){
    return collisionCells.get(Math.floor(x/cellSize)+','+Math.floor(z/cellSize))||[];
  }
  function isClearAtHeight(x,z,feet){
    return !nearbyColliders(x,z).some(c=>c.type==='building'?buildingBodyBlocks(c,x,z,feet):
      (x-c.x)**2+(z-c.z)**2<(c.r+.28)**2);
  }
  function objectSurfaceAt(x,z,ceiling){
    let floor=-Infinity;
    for(const c of nearbyColliders(x,z))if(c.type==='building')floor=Math.max(floor,buildingSurfaceAt(c,x,z,ceiling));
    return floor;
  }
  const grass=createGrass(group,{surfaceHeight,canGrow:(x,z,y)=>{
    const r=basinRadius(x,z);
    return r<735 && lakeRadius(x,z)>1.08 && y<9 && !campClear(x,z) &&
      !grassNearPath(x,z) && isClearAt(x,z);
  }});
  await grass.ready;
  let lodTimer=0;
  function updateLods(camera,dt) {
    lodTimer-=dt;if(lodTimer>0)return;lodTimer=.25;
    for(const item of treeLods) {
      const distance=Math.max(0,camera.distanceTo(item.centre)-Math.min(30,item.radius*.4));
      const level=treeDetailLevel(distance);
      if(level===item.level)continue;
      item.level=level;item.levels.forEach((mesh,i)=>{mesh.visible=i===level;});
    }
  }
  return {collisions,group,floor,forestSites,isClearAt,isClearAtHeight,objectSurfaceAt,updateLods,updateGrass:grass.update,updateOcclusion:occlusion.update};
}
