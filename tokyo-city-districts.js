import * as THREE from './assets/vendor/three.module.min.js';
import { GLTFLoader } from './assets/vendor/GLTFLoader-module.js';

export const cityNames = {
  kaykit: 'KAYKIT HEIGHTS', downtown: 'DOWNTOWN',
  japan: 'JAPAN ALLEYS', props: 'MOTOR DISTRICT',
  builder: 'GARDEN CITY', seoul: 'SEOUL GRID'
};
const configs = {
  kaykit: { streets: [-280,-140,0,140,280], width: 25, ground: '#68777a', road: '#30383e', seed: 11,
    buildings: [...'ABCDEFGH'].map(c=>'building_'+c+'_withoutBase'),
    props: ['streetlight','bench','car_sedan','car_taxi','bush'] },
  downtown: { streets: [-300,-205,-105,0,85,190,290], width: 25, ground: '#77716b', road: '#303238', seed: 28,
    buildings: ['Building_Large_2','Building_Medium_2_001','Building_Small_1'], props: [] },
  japan: { streets: [-280,-215,-155,-95,-40,0,55,115,180,245,300], width: 17, ground: '#777b76', road: '#34383d', seed: 43,
    buildings: ['0','1','2','3'], props: [] },
  props: { streets: [-290,-180,-80,0,110,220,305], width: 29, ground: '#69757c', road: '#29333b', seed: 67,
    buildings: ['44','45','46','47','48'], props: ['01','03','07','20','23','24','36'] },
  builder: { streets: [-270,-180,-90,0,90,180,270], width: 23, ground: '#71936b', road: '#41494b', seed: 83,
    buildings: [], props: [] }
};
const radius = 380, loop = 350;
const loader = new GLTFLoader();
const modelCache = new Map(), worldCache = new Map();
const rndFor = seed => () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const matte = color => new THREE.MeshStandardMaterial({color,roughness:.85});
const baseURL = new URL('./assets/tokyo-cities/',import.meta.url);
const url = path => new URL(path,baseURL).href;
function loadModel(id, key) {
  const cacheKey = id+'/'+key;
  if (!modelCache.has(cacheKey)) modelCache.set(cacheKey,(async()=>{
    if (id==='japan') {
      if(!modelCache.has('japan/scene')) {
        modelCache.set('japan/scene',loader.loadAsync(url('japan-alleys.glb')).then(g=>g.scene)
          .catch(error=>{modelCache.delete('japan/scene');throw error}));
      }
      const scene=await modelCache.get('japan/scene'), prefab=scene.getObjectByName('prefab_'+key);
      if(!prefab)throw Error('Missing Japan prefab '+key);
      return prefab.clone(true);
    }
    if(id==='props') {
      const name={ '01':'Sedan','03':'Taxi','07':'Bus','20':'StreetLamp','23':'Bench','24':'BusStop','36':'VendingMachine','44':'House','45':'Apartment','46':'Cafe','47':'GasStation','48':'Skyscraper' }[key];
      return (await loader.loadAsync(url('props/City_'+key+'_'+name+'.glb'))).scene;
    }
    const scene=(await loader.loadAsync(url(id+'/'+key+'.gltf'))).scene;
    if(id==='downtown')scene.traverse(mesh=>{
      if(!mesh.isMesh)return;
      for(const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
        if(mat.name.includes('FakeInterior') && mat.map){
          mat.emissive.setHex(0xffdfac);mat.emissiveMap=mat.map;mat.emissiveIntensity=.32;
        }
      }
    });
    return scene;
  })().catch(error=>{modelCache.delete(cacheKey);throw error}));
  return modelCache.get(cacheKey);
}
function surface(config) {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=2048;
  const c=canvas.getContext('2d'), r=rndFor(config.seed), s=2048/(radius*2);
  c.fillStyle=config.ground;c.fillRect(0,0,2048,2048);
  for(let i=0;i<18000;i++){c.fillStyle=i%2?'#ffffff0d':'#0000000d';c.fillRect(r()*2048,r()*2048,2,2)}
  c.translate(1024,1024);c.scale(s,s);
  c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.clip();
  c.lineCap='butt';c.strokeStyle=config.road;c.lineWidth=config.width;
  for(const p of config.streets) {
    const edge=Math.sqrt(loop*loop-p*p)+8;
    c.beginPath();c.moveTo(-edge,p);c.lineTo(edge,p);c.moveTo(p,-edge);c.lineTo(p,edge);c.stroke();
  }
  c.lineWidth=config.width+3;c.beginPath();c.arc(0,0,loop,0,Math.PI*2);c.stroke();
  c.lineWidth=.25;c.strokeStyle='#d8c78b';c.setLineDash([5,6]);
  for(const p of config.streets) {
    const edge=Math.sqrt(loop*loop-p*p);
    c.beginPath();c.moveTo(-edge,p);c.lineTo(edge,p);c.moveTo(p,-edge);c.lineTo(p,edge);c.stroke();
  }
  c.beginPath();c.arc(0,0,loop,0,Math.PI*2);c.stroke();c.setLineDash([]);
  c.fillStyle='#bdc4c0';
  for(const x of config.streets)for(const z of config.streets) {
    if(Math.hypot(x,z)>loop-25)continue;
    for(let n=-config.width/2+2;n<config.width/2;n+=3.5) {
      c.fillRect(x+n,z+config.width/2+1,1.3,3);
      c.fillRect(x+config.width/2+1,z+n,3,1.3);
    }
  }
  return canvas;
}
function addGround(group,canvas,y) {
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  const ground=new THREE.Mesh(new THREE.CircleGeometry(radius,128),new THREE.MeshStandardMaterial({map:texture,roughness:.94}));
  ground.rotation.x=-Math.PI/2;ground.position.y=y;group.add(ground);
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(3000,3000),matte(0x263e50));
  sea.rotation.x=-Math.PI/2;sea.position.y=y-.8;group.add(sea);
}
function addStreetSigns(group,id,width,y) {
  const labels={
    kaykit:['KAYKIT HEIGHTS','CENTRAL PARK','CITY LOOP'],
    downtown:['DOWNTOWN','FINANCIAL DISTRICT','RIVER AVENUE'],
    japan:['商店街  •  SHOTENGAI','湾岸  •  WANGAN','夜市  •  NIGHT MARKET'],
    props:['MOTOR DISTRICT','GARAGE ROW','SERVICE ROAD'],
    builder:['GARDEN CITY','PARKWAY','CIVIC CENTRE'],
    seoul:['서울  •  SEOUL','시장 거리  •  MARKET','도심 순환  •  CITY LOOP']
  }[id];
  if(!labels)return;
  const postMat=matte(0x69757a), geo=new THREE.BoxGeometry(1,1,1);
  const posts=new THREE.InstancedMesh(geo,postMat,8), dummy=new THREE.Object3D();
  const zs=[-230,-115,115,230];
  zs.forEach((z,i)=>{
    for(let side=0;side<2;side++){
      dummy.position.set((side?1:-1)*(width/2+1.5),y+4.5,z);
      dummy.scale.set(.32,9,.32);dummy.updateMatrix();posts.setMatrixAt(i*2+side,dummy.matrix);
    }
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
    const c=canvas.getContext('2d');c.fillStyle=id==='japan'?'#392d56':'#204c51';c.fillRect(0,0,512,128);
    c.strokeStyle='#c1e3d6';c.lineWidth=5;c.strokeRect(6,6,500,116);
    c.fillStyle='#f0f8e9';c.font='bold 39px sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.fillText(labels[i%labels.length],256,65,475);
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(width+2,22),4.6),new THREE.MeshBasicMaterial({map}));
    sign.position.set(0,y+8,z+.04);group.add(sign);
    const back=sign.clone();back.rotation.y=Math.PI;back.position.z=z-.04;group.add(back);
  });
  posts.computeBoundingSphere();group.add(posts);
}
function instantiate(group,template,placements,y) {
  if(!placements.length)return;
  template.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(template), size=bounds.getSize(new THREE.Vector3()), center=bounds.getCenter(new THREE.Vector3());
  if(size.x<.001||size.y<.001||size.z<.001)return;
  const normalize=new THREE.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z);
  const dummy=new THREE.Object3D(), matrix=new THREE.Matrix4(), local=new THREE.Matrix4();
  template.traverse(mesh=>{
    if(!mesh.isMesh)return;
    local.multiplyMatrices(normalize,mesh.matrixWorld);
    const inst=new THREE.InstancedMesh(mesh.geometry,mesh.material,placements.length);
    placements.forEach((p,i)=>{
      const scale=Math.min(p.w/size.x,p.d/size.z,p.h/size.y);
      dummy.position.set(p.x,y,p.z);dummy.rotation.set(0,p.rot,0);dummy.scale.setScalar(scale);dummy.updateMatrix();
      matrix.multiplyMatrices(dummy.matrix,local);inst.setMatrixAt(i,matrix);
      if(p.collider) {
        const w=size.x*scale,d=size.z*scale, swap=Math.abs(Math.sin(p.rot))>.5;
        p.collider.minX=p.x-(swap?d:w)/2;p.collider.maxX=p.x+(swap?d:w)/2;
        p.collider.minZ=p.z-(swap?w:d)/2;p.collider.maxZ=p.z+(swap?w:d)/2;
      }
    });
    inst.computeBoundingSphere();group.add(inst);
  });
}
async function gridCity(id,y) {
  const cfg=configs[id], random=rndFor(cfg.seed), group=new THREE.Group(), colliders=[{type:'boundary',radius}];
  group.name=cityNames[id];group.visible=false;
  const canvas=surface(cfg);
  addGround(group,canvas,y);
  const intervals=[-radius,...cfg.streets,radius], slots=new Map();
  const queue=(key,p)=>{if(!slots.has(key))slots.set(key,[]);slots.get(key).push(p)};
  const keys=cfg.buildings;
  for(let i=0;i<intervals.length-1;i++)for(let j=0;j<intervals.length-1;j++){
    const pad=cfg.width/2+4;
    const x0=intervals[i]+pad,x1=intervals[i+1]-pad,z0=intervals[j]+pad,z1=intervals[j+1]-pad;
    if(x1-x0<15||z1-z0<15)continue;
    const nx=id==='japan'?Math.max(1,Math.floor((x1-x0)/12)):id==='downtown'?1:2;
    const nz=id==='japan'?Math.max(1,Math.floor((z1-z0)/25)):id==='downtown'?1:2;
    for(let a=0;a<nx;a++)for(let b=0;b<nz;b++){
      const x=x0+(a+.5)*(x1-x0)/nx,z=z0+(b+.5)*(z1-z0)/nz;
      const w=(x1-x0)/nx-3,d=(z1-z0)/nz-3;
      if(Math.hypot(Math.abs(x)+w/2,Math.abs(z)+d/2)>loop-18)continue;
      const key=keys[Math.floor(random()*keys.length)];
      const collider={type:'box',minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2};colliders.push(collider);
      queue(key,{x,z,w,d,h:id==='downtown'?65+random()*35:id==='japan'?16:25+random()*25,rot:id==='japan'&&b%2===0?Math.PI:0,collider});
    }
  }
  if(cfg.props.length)for(const x of cfg.streets)for(let z=-310;z<=310;z+=36){
    if(Math.hypot(x,z)>loop-25||cfg.streets.some(v=>Math.abs(v-z)<20))continue;
    const key=cfg.props[Math.floor(random()*cfg.props.length)];
    queue(key,{x:x+cfg.width/2+2,z,w:3,d:4,h:5,rot:Math.PI/2});
  }
  await Promise.all([...slots].map(async([key,placements])=>{
    const template=await loadModel(id,key);
    instantiate(group,template,placements,y+.02);
  }));
  addStreetSigns(group,id,cfg.width,y);
  return {group,colliders,spawn:{x:0,z:-290,yaw:0},canvas, radius};
}
async function seoulCity(y) {
  const data=await (await fetch(url('seoul.json'))).json(), group=new THREE.Group(), colliders=[{type:'boundary',radius}];
  group.name=cityNames.seoul;group.visible=false;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=2048;
  const c=canvas.getContext('2d'), s=2048/(radius*2), scale=3.2;
  c.fillStyle='#777b71';c.fillRect(0,0,2048,2048);c.translate(1024,1024);c.scale(s,s);
  let spawn={x:0,z:0,yaw:0},best=Infinity;
  const bottles=[];
  for(const [points,type] of data.roads){
    c.strokeStyle='#343b42';c.lineWidth=({primary:10,secondary:8,tertiary:6,service:3}[type]||4)*scale;
    c.lineJoin='round';c.lineCap='round';c.beginPath();
    points.forEach(([x,z],i)=>i?c.lineTo(x*scale,z*scale):c.moveTo(x*scale,z*scale));c.stroke();
    for(let i=1;i<points.length;i++){
      const [ax,az]=points[i-1],[bx,bz]=points[i],x=(ax+bx)*scale/2,z=(az+bz)*scale/2;
      const score=Math.hypot(x,z)+ (type==='service'?100:0);
      if(score<best&&Math.hypot(bx-ax,bz-az)>5){best=score;spawn={x,z,yaw:Math.atan2(bx-ax,bz-az)}}
      if(Math.hypot(x,z)<320 && Math.hypot(bx-ax,bz-az)>5 && !bottles.some(p=>Math.hypot(p.x-x,p.z-z)<90))
        bottles.push({x,z,rotation:Math.atan2(bx-ax,bz-az),map:'seoul'});
    }
  }
  addGround(group,canvas,y);
  const windows=document.createElement('canvas');windows.width=windows.height=128;
  const wc=windows.getContext('2d');wc.fillStyle='#777b7e';wc.fillRect(0,0,128,128);
  for(let x=0;x<4;x++)for(let y=0;y<4;y++){
    wc.fillStyle=(x+y)%3?'#344b58':'#c6af82';wc.fillRect(x*32+5,y*32+5,22,22);
  }
  const windowMap=new THREE.CanvasTexture(windows);windowMap.colorSpace=THREE.SRGBColorSpace;
  windowMap.wrapS=windowMap.wrapT=THREE.RepeatWrapping;windowMap.repeat.set(.035,.035);
  const wallMats=[0xe8d8ba,0xffffff,0xdfc9b2,0xb8cdd5].map(color=>new THREE.MeshStandardMaterial({color,map:windowMap,roughness:.7,emissive:0x23313a,emissiveIntensity:.3})), roof=matte(0x566168);
  const random=rndFor(104);
  for(const [points,levels] of data.buildings){
    if(points.length<3||points.some(([x,z])=>Math.hypot(x*scale,z*scale)>radius-5))continue;
    const shape=new THREE.Shape();points.forEach(([x,z],i)=>i?shape.lineTo(x*scale,-z*scale):shape.moveTo(x*scale,-z*scale));shape.closePath();
    const h=levels*3.1*scale;
    const mesh=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false}),[roof,wallMats[Math.floor(random()*4)]]);
    mesh.rotation.x=-Math.PI/2;mesh.position.y=y;group.add(mesh);
    const xs=points.map(p=>p[0]*scale),zs=points.map(p=>p[1]*scale);
    colliders.push({type:'box',minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)});
  }
  return {group,colliders,spawn,radius,canvas,bottles};
}
async function gardenCity(y) {
  const [model,colliders]=await Promise.all([
    loader.loadAsync(url('garden-city.glb')),
    fetch(url('garden-colliders.json')).then(r=>r.json())
  ]);
  const group=new THREE.Group(), canvas=surface(configs.builder);
  group.name=cityNames.builder;group.visible=false;addGround(group,canvas,y);
  // The composed city shares meshes. Draw each shared mesh in one batch.
  model.scene.updateMatrixWorld(true);
  const batches=new Map();
  model.scene.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const key=mesh.geometry.uuid+':'+(Array.isArray(mesh.material)?mesh.material.map(m=>m.uuid).join(','):mesh.material.uuid);
    if(!batches.has(key))batches.set(key,{mesh,matrices:[]});
    batches.get(key).matrices.push(mesh.matrixWorld.clone());
  });
  for(const {mesh,matrices} of batches.values()){
    const inst=new THREE.InstancedMesh(mesh.geometry,mesh.material,matrices.length);
    matrices.forEach((m,i)=>inst.setMatrixAt(i,m));inst.computeBoundingSphere();inst.position.y=y+.02;group.add(inst);
  }
  return {group,colliders:[{type:'boundary',radius},...colliders],spawn:{x:0,z:-290,yaw:0},radius,canvas};
}
export function getCityWorld(id,y) {
  if(!worldCache.has(id))worldCache.set(id,(id==='seoul'?seoulCity(y):id==='builder'?gardenCity(y):gridCity(id,y)).catch(e=>{worldCache.delete(id);throw e}));
  return worldCache.get(id);
}
