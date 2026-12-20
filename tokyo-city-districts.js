import * as THREE from './assets/vendor/three.module.min.js';
import { makeAtomicCircuit } from './atomic-circuit.js?v=20261220-wide';
import { makeKaykitCity } from './kaykit-city.js?v=20261219-road-layout';
import { GLTFLoader } from './assets/vendor/GLTFLoader-module.js';

export const cityNames = { builder: 'GARDEN CITY', kaykit: 'KAYKIT CITY', circuit: 'ATOMIC CIRCUIT' };
const configs = {
  builder: { streets: [-270,-180,-90,0,90,180,270], width: 23, ground: '#71936b', road: '#41494b', seed: 83 }
};
const radius = 380, loop = 350;
const loader = new GLTFLoader();
const matte = color => new THREE.MeshStandardMaterial({color,roughness:.85});
const rndFor = seed => () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const baseURL = new URL('./assets/tokyo-cities/',import.meta.url);
const url = path => new URL(path,baseURL).href;
let gardenWorld, kaykitWorld, circuitWorld;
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
  if(id==='circuit') {
    if(!circuitWorld) circuitWorld=makeAtomicCircuit(y).catch(error=>{circuitWorld=null;throw error});
    return circuitWorld;
  }
  if(id==='kaykit') {
    if(!kaykitWorld) kaykitWorld=makeKaykitCity(y).catch(error=>{kaykitWorld=null;throw error});
    return kaykitWorld;
  }
  if(id!=='builder') return Promise.reject(Error('Unknown city '+id));
  if(!gardenWorld) gardenWorld=gardenCity(y).catch(error=>{gardenWorld=null;throw error});
  return gardenWorld;
}
