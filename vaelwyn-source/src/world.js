import {inWorld} from './world-bounds.js';
import {createCollisionIndex} from './collision-index.js';
import {mobileDevice} from './device-quality.js';
import {frontierRoad,frontierSpurs,frontierHomes,nearFrontierVillage,nearFrontierCamp} from './frontier-world.js';
import {freezeStaticTransforms} from './static-scene.js';
import {yieldToBrowser} from './boot-assets.js';
import {WORLD_ENTRANCES} from './world-entrances.js';
import {joinTerrainPaths} from './terrain-join.js';
import hollowmereData from './hollowmere-world-data.js';
import {simplifyTreeGeometry,treeDetailLevel} from './tree-lod.js';
import {trunkFootprint,treeCollisionAt} from './tree-collision.js';
import {buildingCollider,buildingBlocks,buildingBodyBlocks,buildingSurfaceAt} from './building-collision.js';
import {createGrass} from './grass.js';
import {CELL,makeRoadCells,touchesPathCell} from './outer-terrain.js';
import { buildGoblinCamp, buildFrontierCamps, goblinCamp, campModels } from './goblin-camp.js';
import { dungeonPropPath } from './kaykit-packs.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createCameraOcclusion } from './camera-occlusion.js';
import {memorial,nearMemorialPath,memorialPathCells} from './hollowmere-memorial.js';
import {clone as cloneSkeleton} from 'three/addons/utils/SkeletonUtils.js';
import {hollowmereHomes} from './hollowmere-village.js';
import {addVillageFountain} from './hollowmere-fountain.js';
import {addHollowmereTerrain,addOuterTerrain,hollowmerePathCell,hollowmereHeight,hollowmereLake,inHollowmere} from './hollowmere-terrain.js';
import {updateTerrainCulling} from './terrain-culling.js';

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
export const isSafe = (x,z) => basinRadius(x,z)<ridgeRadius(x,z)+13 || nearFrontierVillage(x,z);
// The saved block terrain is the source of truth for rendering and movement.
export function height(x,z) {
  return hollowmereHeight(x,z);
}
// Four roads leave the ward and continue into the outer world.
export const roadRoutes=[
  [[0,0],[0,-30],[-2,-60],[0,-85],[0,-130],[-15,-220],[12,-350],[-25,-520],[0,-705]],
  [[0,0],[0,30],[2,60],[0,85],[0,130],[14,220],[-18,350],[22,520],[0,700]],
  [[0,0],[13,-24],[35,-34],[56,-21],[68,-5],...frontierRoad],
  [[0,0],[-28,-2],[-55,2],[-84,-5],[-130,-5],[-210,14],[-350,-12],[-520,10],[-730,-5]]
];
const roadCurves=[...roadRoutes,...frontierSpurs].map(points=>new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z))));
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
const outerRoadCells=joinTerrainPaths(hollowmereData.heights.length,[...hollowmereData.paths,...memorialPathCells(hollowmereData.heights.length,CELL)],
  makeRoadCells(roadSamples,(x,z)=>1.65+4.95*smooth((basinRadius(x,z)-115)/110)));
function pathCell(x,z) {
  return outerRoadCells.has(x+','+z);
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
  const hollowmereChunks=await addHollowmereTerrain(floor,outerRoadCells);
  const outerChunks=await addOuterTerrain(floor,outerRoadCells);
  const water=mesh(new THREE.CircleGeometry(1,64),standard(0x4297ac,{roughness:.27,metalness:.08}),group);
  water.rotation.x=-Math.PI/2; water.scale.set(hollowmereLake.rx*1.35,hollowmereLake.rz*1.25,1);
  water.position.set(hollowmereLake.x,1.4/2.1,hollowmereLake.z); water.receiveShadow=true;

  const loader=new GLTFLoader();
  const names={
    homeA:'building_home_A_yellow', homeB:'building_home_B_yellow', forge:'building_home_B_yellow',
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
  const collisions=[],batches=new Map(),parts={},modelSizes={},resources=[];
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
  const dungeonSites=WORLD_ENTRANCES.filter(e=>e.kind==='dungeon'&&e.public);
  function place(key,x,z,h,angle=0,collide=0,resourceId=null) {
    if((trunks[key]||key.startsWith('bush')||key.startsWith('rock'))&&(nearFrontierVillage(x,z,h*.5)||nearFrontierCamp(x,z,h*.5)))return;
    if((trunks[key]||key.startsWith('bush')||key.startsWith('rock'))&&
      dungeonSites.some(e=>Math.hypot(x-e.entry.x,z-e.entry.z)<7))return;
    if((trunks[key]||key.startsWith('bush')||key.startsWith('rock')) && nearMemorialPath(x,z,2.4))return;
    if((trunks[key] || key.startsWith('bush')) &&
      nearPath(x,z,trunks[key]?h*.16:h*.75))return;
    rotation.setFromAxisAngle(up,angle);
    placement.compose(new THREE.Vector3(x,surfaceHeight(x,z),z),rotation,new THREE.Vector3(h,h,h));
    if(resourceId){
      const root=new THREE.Group();group.add(root);
      for(const part of parts[key]){
        const obj=new THREE.Mesh(part.geometry,part.material);
        obj.matrixAutoUpdate=false;obj.matrix.multiplyMatrices(placement,part.matrix);
        obj.castShadow=true;obj.receiveShadow=true;root.add(obj);
      }
      resources.push({id:resourceId,x,z,y:surfaceHeight(x,z)+h*.45,radius:Math.max(.35,h*.45),root,item:'stone',count:2});return;
    }
    for(const part of parts[key])
      emit(part.geometry,part.material,new THREE.Matrix4().multiplyMatrices(placement,part.matrix));
    if(trunks[key]){collisions.push(treeCollisionAt(trunks[key],x,z,h,angle));treeSites.push({x,z});}
    else if(Object.hasOwn(names,key)||Object.hasOwn(dungeonProps,key)){
      const collider=buildingCollider(parts[key],placement,surfaceHeight(x,z));
      if(collider)collisions.push(collider);
    } else if(collide)collisions.push({x,z,r:collide});
  }
  const campClear=(x,z)=>Math.hypot(x-goblinCamp.x,z-goblinCamp.z)<goblinCamp.radius;
  hollowmereHomes.forEach(h=>{
    if(h.key==='well'){
      addVillageFountain(group,h.x,surfaceHeight(h.x,h.z),h.z);
      collisions.push({x:h.x,z:h.z,r:2.05});
    } else place(h.key,h.x,h.z,h.height,h.rotation);
  });
  const anvilAsset=await loader.loadAsync(import.meta.env.BASE_URL+'assets/kaykit-rpg-tools/anvil.glb');
  const anvil=anvilAsset.scene,anvilBounds=new THREE.Box3().setFromObject(anvil);
  const anvilSize=anvilBounds.getSize(new THREE.Vector3()),anvilCenter=anvilBounds.getCenter(new THREE.Vector3());
  const anvilRoot=new THREE.Group(),anvilModel=anvil.clone(true);
  anvilModel.position.set(-anvilCenter.x,-anvilBounds.min.y,-anvilCenter.z);
  anvilRoot.add(anvilModel);anvilRoot.scale.setScalar(1.05/Math.max(anvilSize.y,.01));
  anvilRoot.position.set(-27.8,surfaceHeight(-27.8,-10.1),-10.1);group.add(anvilRoot);

  frontierHomes.forEach(h=>place(h.key,h.x,h.z,h.height,h.rotation));
  // The existing KayKit knight becomes the village's stone memorial.
  const knight=await loader.loadAsync(import.meta.env.BASE_URL+'packs/kaykit-characters/Knight.glb');
  const monument=new THREE.Group(),stone=standard(0x89928d),baseY=surfaceHeight(memorial.x,memorial.z);
  monument.position.set(memorial.x,baseY,memorial.z);group.add(monument);
  for(const [width,height,y] of [[3,.22,.11],[2.5,.25,.345],[1.85,.85,.895],[2.15,.18,1.41]]){
    const block=mesh(new THREE.BoxGeometry(width,height,width),stone,monument);block.position.y=y;block.castShadow=true;block.receiveShadow=true;
  }
  const figure=cloneSkeleton(knight.scene);
  figure.traverse(o=>{if(o.isMesh){o.material=stone;o.castShadow=true;o.receiveShadow=true;}});
  const left=figure.getObjectByName('upperarm.l'),right=figure.getObjectByName('upperarm.r');
  if(left)left.rotation.z-=1.1;if(right)right.rotation.z+=1.1;
  figure.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(figure,true),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
  const scale=3.1/size.y,holder=new THREE.Group();holder.add(figure);holder.scale.setScalar(scale);
  holder.position.set(-center.x*scale,1.5-bounds.min.y*scale,-center.z*scale);monument.add(holder);
  function setMemorialFigure(root){
    root.traverse(o=>{if(o.isMesh){o.material=stone;o.castShadow=true;o.receiveShadow=true;}});
    const display=new THREE.Group();
    display.position.y=1.5;display.rotation.y=Math.atan2(-memorial.x,-memorial.z);
    display.scale.setScalar(3.1/1.8);display.add(root);
    monument.remove(holder);
    if(memorialDisplay)monument.remove(memorialDisplay);
    memorialDisplay=display;monument.add(display);
  }
  let memorialDisplay=null;

  collisions.push({x:memorial.x,z:memorial.z,r:1.55});

  // Furnish the village with the same supplied KayKit props.
  for(const [key,x,z,h,r] of [
    ['crate',-9,11,.9,.3],['barrel',-9,12.4,1.1,.2],
    ['crate',11,-.5,.9,1.4],['barrel',12,-1.5,1.1,.1],
    ['pot',6,10.5,.7,1],['bookcase',-14,-7,2,1.1]
  ])place(key,x,z,h,r);
  // Keep the road, village and the stones clear of vegetation.
  const clear = (x,z,r) => !nearRoad(x,z,4+r) &&
    basinRadius(x,z)<110 && height(x,z)<12 && lakeRadius(x,z)>1.18 && !campClear(x,z) &&
    !(Math.abs(x)<28 && z>-28 && z<31);
  // Jittered spacing keeps the woodland dense without overlapping trunks.
  const forestSites=[];
  let lastYield=performance.now();
  for(let gx=-205;gx<=205;gx+=5.5) {
   if(performance.now()-lastYield>12){await yieldToBrowser();lastYield=performance.now();}
   for(let gz=-210;gz<=200;gz+=5.5) {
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
  }
  // Wider-spaced woodland and clearings beyond the original ridge.
  for(let gx=-750;gx<=750;gx+=12) {
   if(performance.now()-lastYield>12){await yieldToBrowser();lastYield=performance.now();}
   for(let gz=-755;gz<=745;gz+=12) {
    const x=gx+(rand()-.5)*8,z=gz+(rand()-.5)*8,r=basinRadius(x,z);
    if(r<201 || r>730 || height(x,z)>12 || campClear(x,z) || nearRoad(x,z,10))continue;
    if(noise(x*.015,z*.015)<-.35 || rand()<.18)continue;
    const keys=['treeA','treeB','treeC','treeD','treeE','treeF'];
    place(keys[Math.floor(rand()*keys.length)],x,z,8+rand()*9,rand()*Math.PI*2);
    if(rand()<.24)place(rand()<.5?'bushA':'rock',x+2,z+2,.7+rand()*1.5,rand()*6.28);
   }
  }
  // Woodland across the second square, with clearings along the road.
  for(let gx=765;gx<2390;gx+=20){
   if(performance.now()-lastYield>12){await yieldToBrowser();lastYield=performance.now();}
   for(let gz=-790;gz<790;gz+=20){
    const x=gx+(rand()-.5)*8,z=gz+(rand()-.5)*8;
    if(!inWorld(x,z)||height(x,z)>12||nearRoad(x,z,10))continue;
    if(noise(x*.015,z*.015)<-.35||rand()<.18)continue;
    const keys=['treeA','treeB','treeC','treeD','treeE','treeF'];
    place(keys[Math.floor(rand()*keys.length)],x,z,8+rand()*9,rand()*Math.PI*2);
    if(rand()<.24)place(rand()<.5?'bushA':'rock',x+2,z+2,.7+rand()*1.5,rand()*6.28);
   }
  }
  // Fill the original square's corners beyond the old circular boundary.
  for(let gx=-790;gx<760;gx+=22)for(let gz=-790;gz<790;gz+=22){
    const x=gx+(rand()-.5)*8,z=gz+(rand()-.5)*8;
    if(basinRadius(x,z)<740||!inWorld(x,z)||height(x,z)>12||nearRoad(x,z,10))continue;
    if(noise(x*.015,z*.015)<-.35||rand()<.18)continue;
    const keys=['treeA','treeB','treeC','treeD','treeE','treeF'];
    place(keys[Math.floor(rand()*keys.length)],x,z,8+rand()*9,rand()*Math.PI*2);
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
  for(let x=-750;x<=750;x+=14) {
   if(performance.now()-lastYield>12){await yieldToBrowser();lastYield=performance.now();}
   for(let z=-755;z<=745;z+=14) {
    const sx=x+(rand()-.5)*3,sz=z+(rand()-.5)*3,r=basinRadius(sx,sz);
    if(!isSafe(sx,sz) && r<730 && height(sx,sz)<12 && lakeRadius(sx,sz)>1.2 && !campClear(sx,sz) && !nearRoad(sx,sz,8))
      forestSites.push({x:sx,z:sz});
   }
  }
  for(let x=780;x<2390;x+=22)for(let z=-790;z<790;z+=22){
    const sx=x+(rand()-.5)*3,sz=z+(rand()-.5)*3;
    if(inWorld(sx,sz)&&!isSafe(sx,sz)&&height(sx,sz)<12&&!nearRoad(sx,sz,8))
      forestSites.push({x:sx,z:sz});
  }
  for(let i=0;i<45;i++) {
    const x=(rand()-.5)*155,z=35-rand()*145;
    if(clear(x,z,1)) place(rand()>.5?'rock':'rockC',x,z,.5+rand()*1.8,rand()*6.28,0,'rock-'+i);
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
  buildFrontierCamps(placeCamp,(x,z,r)=>collisions.push({x,z,r}));
  // Roadside waymarkers and the Brackenford square.
  for(const [key,x,z,size,a] of [
    ['torch',109,-13,[.8,2,.8],0],['torch',129,-26,[.8,2,.8],0],
    ['torch',185,-19,[.8,2,.8],0],['torch',248,10,[.8,2,.8],0],
    ['torch',337,-42,[.8,2,.8],0],['torch',420,10,[.8,2,.8],0],
    ['torch',495,-61,[.8,2,.8],0],['torch',600,-37,[.8,2,.8],0],
    ['torch',730,-10,[.8,2,.8],0],['torch',845,-82,[.8,2,.8],0],
    ['torch',955,-69,[.8,2,.8],0],['torch',1050,-55,[.8,2,.8],0],
    ['torch',762,-59,[.8,2,.8],0],['torch',830,-80,[.8,2,.8],0],
    ['table',827,-78,[2,1,1.3],0],['bench',830,-78,[2,.8,1],1.57],
    ['crate',810,-115,[1,1,1],.2],['barrel',811,-117,[1,1.4,1],0],
    ['lookout',133,-48,[3,3.5,2],.5],['rail',132,-46,[4,1.8,.7],.5]
  ])placeCamp(key,x,z,size,a);
  // Small readable signs mark the fork and the village approach.
  const signWood=standard(0x71442b);
  for(const [x,z,text,angle] of [
    [106,-12,'Brackenford',.2],[276,0,'Cinderwatch',-.4],
    [337,-42,'Brackenford',.3],[730,-10,'Brackenford',.3],
    [750,-22,'Brackenford',.3],[799,-93,'Road Junction',.3],
    [841,-113,'North Road',.3],[853,-43,'South Road',.3]
  ]){
    const sign=new THREE.Group();sign.position.set(x,surfaceHeight(x,z),z);sign.rotation.y=angle;group.add(sign);
    const post=mesh(new THREE.BoxGeometry(.17,2.1,.17),signWood,sign);post.position.y=1.05;post.castShadow=true;
    const board=mesh(new THREE.BoxGeometry(1.9,.55,.16),signWood,sign);board.position.y=1.75;board.castShadow=true;
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=72;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#71442b';ctx.fillRect(0,0,256,72);
    ctx.fillStyle='#f1d49b';ctx.font='bold 30px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,128,36,246);
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
    const face=mesh(new THREE.PlaneGeometry(1.8,.5),new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide}),sign);
    face.position.set(0,1.75,.085);collisions.push({x,z,r:.25});
  }

  const occlusion=createCameraOcclusion(group);
  const treeLods=[],simplified=new Map();
  for(const batch of batches.values()) {
    const instances=new THREE.InstancedMesh(batch.geometry,batch.material,batch.matrices.length);
    batch.matrices.forEach((m,i)=>instances.setMatrixAt(i,m));
    instances.castShadow=true; instances.receiveShadow=true; group.add(instances);
    if(!mobileDevice)occlusion.register(instances,batch.matrices);
    if(treeGeometries.has(batch.geometry)) {
      if(!simplified.has(batch.geometry))simplified.set(batch.geometry,(mobileDevice?[6]:[6,3]).map(n=>simplifyTreeGeometry(batch.geometry,n)));
      // Avoid retaining two extra instance buffers per tree batch on phones.
      if(mobileDevice){instances.geometry=simplified.get(batch.geometry)[0];instances.castShadow=false;continue;}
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

  const collisionCells=createCollisionIndex();
  for(const c of collisions) {
    // Index every occupied cell, including wide and rotated building footprints.
    const minX=c.type==='building'?c.volumeBounds.minX:c.x-c.r, maxX=c.type==='building'?c.volumeBounds.maxX:c.x+c.r;
    const minZ=c.type==='building'?c.volumeBounds.minZ:c.z-c.r, maxZ=c.type==='building'?c.volumeBounds.maxZ:c.z+c.r;
    collisionCells.add(c,minX,maxX,minZ,maxZ);
  }
  const nearbyColliders=collisionCells.at;
  function isClearAt(x,z) {
    for(const c of nearbyColliders(x,z)){
      if(c.type==='building'?buildingBlocks(c,x,z,.28):(x-c.x)**2+(z-c.z)**2<(c.r+.28)**2)return false;
    }
    return true;
  }
  function isClearAtHeight(x,z,feet){
    for(const c of nearbyColliders(x,z)){
      if(c.type==='building'?buildingBodyBlocks(c,x,z,feet):(x-c.x)**2+(z-c.z)**2<(c.r+.28)**2)return false;
    }
    return true;
  }
  function objectSurfaceAt(x,z,ceiling){
    let floor=-Infinity;
    for(const c of nearbyColliders(x,z))if(c.type==='building')floor=Math.max(floor,buildingSurfaceAt(c,x,z,ceiling));
    return floor;
  }
  const grass=createGrass(group,{mobile:mobileDevice,surfaceHeight,canGrow:(x,z,y)=>{
    const r=basinRadius(x,z);
    return inWorld(x,z) && lakeRadius(x,z)>1.08 && y<9 && !campClear(x,z) &&
      !grassNearPath(x,z) && isClearAt(x,z);
  }});
  await grass.ready;
  freezeStaticTransforms(group);
  let lodTimer=0;
  function updateLods(camera,dt) {
    updateTerrainCulling(hollowmereChunks,camera);
    updateTerrainCulling(outerChunks,camera);
    lodTimer-=dt;if(lodTimer>0)return;lodTimer=.25;
    for(const item of treeLods) {
      const distance=Math.max(0,camera.position.distanceTo(item.centre)-Math.min(30,item.radius*.4));
      const level=treeDetailLevel(distance);
      if(level===item.level)continue;
      item.level=level;item.levels.forEach((mesh,i)=>{mesh.visible=i===level;});
    }
  }
  return {collisions,group,floor,forestSites,resources,setMemorialFigure,isClearAt,isClearAtHeight,objectSurfaceAt,updateLods,updateGrass:grass.update,updateOcclusion:occlusion.update};
}
