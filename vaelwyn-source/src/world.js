import {simplifyTreeGeometry,treeDetailLevel} from './tree-lod.js';
import {trunkFootprint,treeCollisionAt} from './tree-collision.js';
import {createGrass,grassPalette} from './grass.js';
import { buildGoblinCamp, goblinCamp, campModels } from './goblin-camp.js';
import { dungeonPropPath } from './kaykit-packs.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createCameraOcclusion } from './camera-occlusion.js';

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
export const lakeRadius = (x,z) => Math.hypot((x-35)/15,(z+4)/23);
export function ridgeRadius(x,z) {
  const angle=Math.atan2(z+5,x/1.05);
  return 77+3*Math.sin(angle*5)+2*Math.cos(angle*9);
}
export const isSafe = (x,z) => basinRadius(x,z)<ridgeRadius(x,z)+13;
export function height(x,z) {
  const r=basinRadius(x,z), angle=Math.atan2(z+5,x/1.05);
  const ridge=ridgeRadius(x,z);
  const distance=Math.abs(r-ridge)/24;
  const crest=.35*(1-smooth(distance))+.65*Math.max(0,1-distance);
  const peak=1-Math.abs(Math.sin(angle*8+.6*Math.sin(angle*3)));
  const jagged=.65+.35*peak+.08*Math.sin(angle*6)
    +.11*noise(x*.12,z*.12)+.045*noise(x*.32,z*.32);
  // Four low passes connect the village roads to the land beyond the ridge.
  const pass=1-.86*(1-smooth(Math.min(Math.abs(x/1.05),Math.abs(z+5))/15));
  const mountains=36*crest*crest**.35*jagged*pass;
  const rolling=smooth((r-35)/30)*(1.2*Math.sin(x*.08)*Math.cos(z*.07)+1);
  const lake=2.8*(1-smooth((lakeRadius(x,z)-.70)/.38));
  const outside=smooth((r-200)/90);
  const hills=outside*(3.2*noise(x*.012,z*.012)+1.5*noise(x*.027,z*.027));
  const rim=24*smooth((r-710)/65)*(.85+.15*noise(x*.04,z*.04));
  return mountains+rolling-lake+hills+rim;
}
// Four roads leave the ward. The short fifth route branches to the goblin camp.
export const roadRoutes=[
  [[0,0],[0,-30],[-2,-60],[0,-85],[0,-130],[-15,-220],[12,-350],[-25,-520],[0,-705]],
  [[0,0],[0,30],[2,60],[0,85],[0,130],[14,220],[-18,350],[22,520],[0,700]],
  [[0,0],[13,-24],[35,-34],[56,-21],[68,-5],[130,-5],[220,-18],[350,8],[520,-20],[730,-5]],
  [[0,0],[-28,-2],[-55,2],[-84,-5],[-130,-5],[-210,14],[-350,-12],[-520,10],[-730,-5]],
  [[-210,14],[-210,20],[-210,30]]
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
function fineTile(x,z) {return x>=-240 && x<240 && z>=-245 && z<235;}
function terrainVertex(x,z) {
  // Match the eight-unit edge of adjacent coarse tiles.
  if((x===-240 || x===240) && z>=-245 && z<=235) {
    const a=Math.floor((z+245)/8)*8-245,t=(z-a)/8;
    return height(x,a)*(1-t)+height(x,a+8)*t;
  }
  if((z===-245 || z===235) && x>=-240 && x<=240) {
    const a=Math.floor((x+240)/8)*8-240,t=(x-a)/8;
    return height(a,z)*(1-t)+height(a+8,z)*t;
  }
  return height(x,z);
}
function terrainSurface(x,z) {
  const step=fineTile(x,z)?2:8;
  const gx=Math.floor((x+800)/step)*step-800,gz=Math.floor((z+805)/step)*step-805;
  const fx=(x-gx)/step,fz=(z-gz)/step;
  const a=terrainVertex(gx,gz),b=terrainVertex(gx,gz+step);
  const d=terrainVertex(gx+step,gz),c=terrainVertex(gx+step,gz+step);
  return fx+fz<=1?a*(1-fx-fz)+b*fz+d*fx:b*(1-fx)+d*(1-fz)+c*(fx+fz-1);
}
const roadRibbons=roadCurves.map((curve,routeIndex)=>{
  const vertices=[],segments=Math.ceil(curve.getLength()/2);
  for(let i=0;i<=segments;i++) {
    const p=curve.getPointAt(i/segments),tangent=curve.getTangentAt(i/segments);
    const r=basinRadius(p.x,p.z),width=(routeIndex===4?.85:1.65+4.95*smooth((r-115)/110))+.07*Math.sin(i*.7);
    for(const side of [-1,1]) {
      const x=p.x+side*tangent.z*width,z=p.z-side*tangent.x*width;
      vertices.push({x,y:terrainSurface(x,z)+.18,z});
    }
  }
  for(let i=0;i<segments;i++) {
    const k=i*2;
    for(const tri of [[vertices[k],vertices[k+2],vertices[k+1]],[vertices[k+1],vertices[k+2],vertices[k+3]]]) {
      const xs=tri.map(v=>v.x),zs=tri.map(v=>v.z);
      for(let x=Math.floor(Math.min(...xs)/roadCellSize);x<=Math.floor(Math.max(...xs)/roadCellSize);x++)
        for(let z=Math.floor(Math.min(...zs)/roadCellSize);z<=Math.floor(Math.max(...zs)/roadCellSize);z++) {
          const key=x+','+z;if(!roadCells.has(key))roadCells.set(key,[]);roadCells.get(key).push(tri);
        }
    }
  }
  return vertices;
});
export function surfaceHeight(x,z) {
  let y=terrainSurface(x,z);
  const triangles=roadCells.get(Math.floor(x/roadCellSize)+','+Math.floor(z/roadCellSize));
  if(triangles)for(const [a,b,c] of triangles) {
    const det=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z);
    if(Math.abs(det)<1e-8)continue;
    const u=((b.z-c.z)*(x-c.x)+(c.x-b.x)*(z-c.z))/det;
    const v=((c.z-a.z)*(x-c.x)+(a.x-c.x)*(z-c.z))/det;
    if(u>=-1e-6 && v>=-1e-6 && u+v<=1.000001)y=Math.max(y,u*a.y+v*b.y+(1-u-v)*c.y);
  }
  return y;
}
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
  const palette=grassPalette(),c=new THREE.Color();
  const rock=new THREE.Color(0x737d80),snow=new THREE.Color(0xcbd8db),sand=new THREE.Color(0xb6a475);
  const groundMaterial=standard(0xffffff,{vertexColors:true,flatShading:true});
  for(let x=-800;x<800;x+=80)for(let z=-805;z<795;z+=80) {
    const segments=fineTile(x+40,z+40)?40:10;
    const tile=new THREE.PlaneGeometry(80,80,segments,segments);
    tile.rotateX(-Math.PI/2);tile.translate(x+40,0,z+40);
    const pos=tile.attributes.position;
    for(let i=0;i<pos.count;i++)pos.setY(i,terrainVertex(pos.getX(i),pos.getZ(i)));
    tile.computeVertexNormals();
    const ground=tile.toNonIndexed(),gp=ground.attributes.position,normals=ground.attributes.normal,colors=[];
    for(let i=0;i<gp.count;i++) {
      const xx=gp.getX(i),zz=gp.getZ(i),y=gp.getY(i);
      palette(.5+noise(xx*.04,zz*.04)*.24+.055*Math.sin(xx*.67+zz*.51),c);
      c.lerp(sand,1-smooth((lakeRadius(xx,zz)-.94)/.15));
      c.lerp(rock,smooth((y-7)/9));
      c.lerp(snow,smooth((y-15+Math.sin(xx*.21)*1.3)/6)*(.35+.65*smooth((normals.getY(i)-.48)/.39)));
      colors.push(c.r,c.g,c.b);
    }
    ground.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    const patch=mesh(ground,groundMaterial,floor);patch.receiveShadow=true;
    tile.dispose();
  }

  const roadMat=standard(0xb7a075);
  for(const ribbon of roadRibbons) {
    const verts=ribbon.flatMap(v=>[v.x,v.y,v.z]),indices=[];
    for(let i=0;i<ribbon.length/2-1;i++) {
      const k=i*2;indices.push(k,k+2,k+1,k+1,k+2,k+3);
    }
    const roadGeo=new THREE.BufferGeometry();
    roadGeo.setIndex(indices); roadGeo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
    roadGeo.computeVertexNormals();
    const road=mesh(roadGeo,roadMat,group); road.receiveShadow=true;
  }
  const water=mesh(new THREE.CircleGeometry(1,64),standard(0x4297ac,{roughness:.27,metalness:.08}),group);
  water.rotation.x=-Math.PI/2; water.scale.set(15*1.08,23*1.08,1);
  water.position.set(35,-.12,-4); water.receiveShadow=true;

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
    rock:'Rock_1_A_Color1',rockC:'Rock_2_C_Color1',grass:'Grass_2_SingleSided_Mesh'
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
  const trunks={};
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
    rotation.setFromAxisAngle(up,angle);
    placement.compose(new THREE.Vector3(x,surfaceHeight(x,z),z),rotation,new THREE.Vector3(h,h,h));
    for(const part of parts[key])
      emit(part.geometry,part.material,new THREE.Matrix4().multiplyMatrices(placement,part.matrix));
    if(trunks[key])collisions.push(treeCollisionAt(trunks[key],x,z,h,angle));
    else if(collide)collisions.push({x,z,r:collide});
  }
  const campClear=(x,z)=>Math.hypot(x-goblinCamp.x,z-goblinCamp.z)<goblinCamp.radius;
  const buildings=[
    ['tavern',-8,3,7.2,1.1,3.8],['homeA',8,7,5.1,-1.2,2.7],
    ['homeB',-8,15,5.2,1.5,2.8],['homeA',8,20,5.2,-1.4,2.8],
    ['market',8,-5,4.4,-1.4,2.6],['homeA',-11,-9,5.1,1.1,2.8],
    ['church',-17,-20,9,1,4],['mill',-24,8,10,-.6,3.8],
    ['homeB',15,-11,5.3,-1.4,2.7],['well',0,1,2.4,0,1.1]
  ];
  buildings.forEach(([key,x,z,h,r,c])=>place(key,x,z,h,r,c));
  // KayKit Dungeon props furnish the village and its market.
  for(const [key,x,z,h,r] of [
    ['crate',-11.8,5.2,.9,.3],['barrel',-11.6,6.6,1.1,.2],
    ['bench',-5.3,6.7,.8,1.1],['pot',-5.6,13.2,.7,.4],
    ['crate',11,-5.5,.9,1.4],['barrel',11.8,-4.5,1.1,.1],
    ['pot',10.8,8.5,.7,1],['bookcase',-14.4,-9,2,1.1]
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
    for(let j=0;j<4;j++) {
      const x=px+(rand()-.5)*9,z=pz+(rand()-.5)*9;
      if(!clear(x,z,.2))continue;
      place('grass',x,z,.2+rand()*.45,rand()*Math.PI*2);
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
    const key=Math.floor(c.x/cellSize)+','+Math.floor(c.z/cellSize);
    if(!collisionCells.has(key))collisionCells.set(key,[]);
    collisionCells.get(key).push(c);
  }
  function isClearAt(x,z) {
    const cx=Math.floor(x/cellSize),cz=Math.floor(z/cellSize);
    for(let i=cx-1;i<=cx+1;i++) for(let j=cz-1;j<=cz+1;j++) {
      const cell=collisionCells.get(i+','+j);
      if(cell && cell.some(c=>(x-c.x)**2+(z-c.z)**2<(c.r+.28)**2))return false;
    }
    return true;
  }
  const grass=createGrass(group,{surfaceHeight,noise,canGrow:(x,z)=>{
    const r=basinRadius(x,z);
    return lakeRadius(x,z)>1.08 && height(x,z)<9 && !campClear(x,z) &&
      !nearRoad(x,z,2.1+4.9*smooth((r-115)/110)) && isClearAt(x,z);
  }});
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
  return {collisions,group,floor,forestSites,isClearAt,updateLods,updateGrass:grass.update,updateOcclusion:occlusion.update};
}
