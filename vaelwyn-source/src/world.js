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
  return mountains+rolling-lake;
}
export const roadRoutes=[
  [[0,0],[0,-30],[-2,-60],[0,-85],[0,-130]],
  [[0,0],[0,30],[2,60],[0,85],[0,130]],
  [[0,0],[13,-24],[35,-34],[56,-21],[68,-5],[90,-5],[130,-5]],
  [[0,0],[-28,-2],[-55,2],[-84,-5],[-130,-5]]
];
const roadCurves=roadRoutes.map(points=>new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z))));
const roadSamples=roadCurves.flatMap(curve=>curve.getPoints(240));
// Share the rendered road triangles with ground queries.
const roadRibbons=roadCurves.map(curve=>{
  const vertices=[];
  for(let i=0;i<=240;i++) {
    const p=curve.getPoint(i/240), tangent=curve.getTangent(i/240);
    const width=1.65+.08*Math.sin(i*.7);
    for(const side of [-1,1]) {
      const x=p.x+side*tangent.z*width,z=p.z-side*tangent.x*width;
      vertices.push({x,y:height(x,z)+.18,z});
    }
  }
  return vertices;
});
const roadCells=new Map(),roadCellSize=8;
for(const vertices of roadRibbons)for(let i=0;i<240;i++) {
  const k=i*2;
  for(const tri of [[vertices[k],vertices[k+2],vertices[k+1]],
    [vertices[k+1],vertices[k+2],vertices[k+3]]]) {
    const xs=tri.map(v=>v.x),zs=tri.map(v=>v.z);
    for(let x=Math.floor(Math.min(...xs)/roadCellSize);x<=Math.floor(Math.max(...xs)/roadCellSize);x++)
      for(let z=Math.floor(Math.min(...zs)/roadCellSize);z<=Math.floor(Math.max(...zs)/roadCellSize);z++) {
        const key=x+','+z;
        if(!roadCells.has(key))roadCells.set(key,[]);
        roadCells.get(key).push(tri);
      }
  }
}
export function surfaceHeight(x,z) {
  // PlaneGeometry uses a two-unit grid with a diagonal from b to d.
  const gx=Math.floor((x+220)/2)*2-220,gz=Math.floor((z+225)/2)*2-225;
  const fx=(x-gx)/2,fz=(z-gz)/2;
  const a=height(gx,gz),b=height(gx,gz+2),d=height(gx+2,gz),c=height(gx+2,gz+2);
  let y=fx+fz<=1?a*(1-fx-fz)+b*fz+d*fx:b*(1-fx)+d*(1-fz)+c*(fx+fz-1);
  const triangles=roadCells.get(Math.floor(x/roadCellSize)+','+Math.floor(z/roadCellSize));
  if(triangles)for(const [a,b,c] of triangles) {
    const det=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z);
    if(Math.abs(det)<1e-8)continue;
    const u=((b.z-c.z)*(x-c.x)+(c.x-b.x)*(z-c.z))/det;
    const v=((c.z-a.z)*(x-c.x)+(a.x-c.x)*(z-c.z))/det;
    if(u>=-1e-6 && v>=-1e-6 && u+v<=1.000001)
      y=Math.max(y,u*a.y+v*b.y+(1-u-v)*c.y);
  }
  return y;
}

function nearRoad(x,z,range) {
  return roadSamples.some(p=>(p.x-x)**2+(p.z-z)**2<range*range);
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
  const terrain = new THREE.PlaneGeometry(440, 440, 220, 220);
  terrain.rotateX(-Math.PI/2); terrain.translate(0,0,-5);
  const pos = terrain.attributes.position;
  for(let i=0;i<pos.count;i++) pos.setY(i,height(pos.getX(i),pos.getZ(i)));
  terrain.computeVertexNormals();
  const ground = terrain.toNonIndexed();
  const gp = ground.attributes.position, colors = [];
  const a = new THREE.Color(0x739951), b = new THREE.Color(0x92ad64), c = new THREE.Color();
  const rock=new THREE.Color(0x737d80), snow=new THREE.Color(0xcbd8db), sand=new THREE.Color(0xb6a475);
  const normals=ground.attributes.normal;
  for(let i=0;i<gp.count;i++) {
    const x=gp.getX(i), z=gp.getZ(i);
    c.copy(a).lerp(b,clamp(.48+.19*Math.sin(x*.15)+.15*Math.cos(z*.18)+.06*Math.sin(x*.67+z*.51)));
    const y=gp.getY(i);
    c.lerp(sand,1-smooth((lakeRadius(x,z)-.94)/.15));
    c.lerp(rock,smooth((y-7)/9));
    const snowLine=smooth((y-15+Math.sin(x*.21)*1.3)/6);
    const slopeCover=.35+.65*smooth((normals.getY(i)-.48)/.39);
    c.lerp(snow,snowLine*slopeCover);
    colors.push(c.r,c.g,c.b);
  }
  ground.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const floor = mesh(ground,standard(0xffffff,{vertexColors:true,flatShading:true}),group);
  floor.receiveShadow=true;

  const roadMat=standard(0xb7a075);
  for(const ribbon of roadRibbons) {
    const verts=ribbon.flatMap(v=>[v.x,v.y,v.z]),indices=[];
    for(let i=0;i<240;i++) {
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
  const dungeonProps={crate:'crate',barrel:'barrel',bench:'bench',pot:'potA',bookcase:'bookcaseFilled'};
  const paths=[
    ...Object.entries(names).map(([key,name])=>[key,'medieval/'+name]),
    ...Object.entries(forestNames).map(([key,name])=>[key,'forest/'+name]),
    ...Object.entries(dungeonProps).map(([key,name])=>[key,null,name])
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
    normalized.updateMatrixWorld(true);
    models[key]=normalized;
  }));
  const collisions=[];
  const batches=new Map();
  function place(key,x,z,h,rotation=0,collide=0) {
    const item=models[key].clone(true);
    item.scale.multiplyScalar(h);
    item.rotation.y=rotation;
    item.position.set(x,surfaceHeight(x,z),z);
    item.updateMatrixWorld(true);
    item.traverse(o=>{
      if(!o.isMesh) return;
      const id=o.geometry.uuid+':'+o.material.uuid;
      if(!batches.has(id)) batches.set(id,{geometry:o.geometry,material:o.material,matrices:[]});
      batches.get(id).matrices.push(o.matrixWorld.clone());
    });
    if(collide) collisions.push({x,z,r:collide});
  }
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
    basinRadius(x,z)<110 && height(x,z)<12 && lakeRadius(x,z)>1.18 &&
    !(Math.abs(x)<28 && z>-28 && z<31);
  // Jittered spacing keeps the woodland dense without overlapping trunks.
  const forestSites=[];
  for(let gx=-205;gx<=205;gx+=5.5) for(let gz=-210;gz<=200;gz+=5.5) {
    const x=gx+(rand()-.5)*3.1,z=gz+(rand()-.5)*3.1;
    const r=basinRadius(x,z);
    const density=noise(x*.034,z*.034);
    if(!clear(x,z,2) && !(r<198 && height(x,z)<13 && lakeRadius(x,z)>1.18 &&
      !nearRoad(x,z,6) && !(Math.abs(x)<28 && z>-28 && z<31))) continue;
    if(r>198 || density<-.57 || rand()<.10)continue;
    const treeKeys=['treeA','treeB','treeC','treeD','treeE','treeF'];
    const key=treeKeys[Math.floor(rand()*treeKeys.length)];
    place(key,x,z,8+rand()*7,rand()*Math.PI*2,1.05);
    
  }
  // Encounter sites sit in clearings between trunks throughout the outer forest.
  for(let x=-200;x<=200;x+=7)for(let z=-205;z<=195;z+=7) {
    const sx=x+(rand()-.5)*3,sz=z+(rand()-.5)*3,r=basinRadius(sx,sz);
    if(!isSafe(sx,sz) && r<190 && height(sx,sz)<12 && lakeRadius(sx,sz)>1.2 && !nearRoad(sx,sz,3))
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
  const occlusion=createCameraOcclusion(group);
  for(const batch of batches.values()) {
    const instances=new THREE.InstancedMesh(batch.geometry,batch.material,batch.matrices.length);
    batch.matrices.forEach((m,i)=>instances.setMatrixAt(i,m));
    instances.castShadow=true; instances.receiveShadow=true; group.add(instances);
    occlusion.register(instances,batch.matrices);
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
  return {collisions,group,floor,forestSites,isClearAt,updateOcclusion:occlusion.update};
}
