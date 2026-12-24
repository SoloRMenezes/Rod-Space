import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {dungeonPropPath} from './kaykit-packs.js';
import {TILE, chestState} from './instance-state.js';
const loader=new GLTFLoader(),cache=new Map();
const key=(x,z)=>x+','+z;
const directions=[[0,-1],[1,0],[0,1],[-1,0]];
const models=['wall','wall_door','wall_window','tileBrickA_large','floorDecoration_wood','door','stairs','stairs_wide','tableMedium','chair','bench','bookcaseFilled','barrel','crate','potA_decorated','torch','torchWall','chest_common','chest_common_empty','chest_rare_mimic','banner','bookA','mug','plate','lootSackA','wall_gateDoor'];
export function loadInstanceModel(name){
 if(!cache.has(name))cache.set(name,loader.loadAsync(dungeonPropPath(name)).then(g=>{
  const box=new THREE.Box3().setFromObject(g.scene),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  return {scene:g.scene,size,center,minY:box.min.y};
 }).catch(error=>{cache.delete(name);throw error;}));
 return cache.get(name);
}
export function preloadInstanceModels(){return Promise.all(models.map(loadInstanceModel));}
function fit(asset,x,y,z,w,h,d,angle=0){
 const root=new THREE.Group(),obj=clone(asset.scene),s=asset.size;
 obj.position.set(-asset.center.x,-asset.minY,-asset.center.z);
 root.add(obj);root.scale.set(w/Math.max(.001,s.x),h/Math.max(.001,s.y),d/Math.max(.001,s.z));
 // Rotate the scaled axes using a parent rather than rotating the geometry.
 const placed=new THREE.Group();placed.add(root);placed.position.set(x,y,z);placed.rotation.y=angle;
 placed.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true;}});
 return placed;
}
export async function makeMimic(){
 const a=await loadInstanceModel('chest_rare_mimic');return fit(a,0,0,0,1.8,1.4,1.1);
}
// Flat connected room/corridor floor plus bounded collision. Every external tile
// edge gets a KayKit wall; no invisible missing corridor blocks.
export function tileWalkable(tiles,x,z,r=.29){
 const set=tiles instanceof Set?tiles:new Set(tiles);
 const at=(a,b)=>set.has(key(Math.floor(a/TILE+.5),Math.floor(b/TILE+.5)));
 return [[0,0],[r,0],[-r,0],[0,r],[0,-r],[r*.7,r*.7],[-r*.7,r*.7],[r*.7,-r*.7],[-r*.7,-r*.7]].every(([dx,dz])=>at(x+dx,z+dz));
}
export async function createInteriorScene(entrance,layout=null,floorData=null){
 const assets=new Map(await Promise.all(models.map(async n=>[n,await loadInstanceModel(n)])));
 const group=new THREE.Group(),floor=new THREE.Group(),props=new THREE.Group(),lights=new THREE.Group();
 group.add(floor,props,lights);const obstacles=[],targets=[],chestMeshes=new Map(),placed=[];
 const house=entrance.kind==='house',wide=['tavern','church','market'].includes(entrance.style);
 const radius=wide?2:1,tiles=layout?new Set(layout.tiles):new Set(Array.from({length:(radius*2+1)*3},(_,i)=>key(i%(radius*2+1)-radius,Math.floor(i/(radius*2+1))-1)));
 function add(name,x,y,z,w,h,d,angle=0,parent=props,collide=false){
  const obj=fit(assets.get(name),x,y,z,w,h,d,angle);parent.add(obj);placed.push(obj);
  if(collide)obstacles.push({x,z,rx:Math.abs(Math.cos(angle))*w/2+Math.abs(Math.sin(angle))*d/2,rz:Math.abs(Math.sin(angle))*w/2+Math.abs(Math.cos(angle))*d/2});
  return obj;
 }
 const gap=.02;
 // Instance repeated floors/walls by model + dimensions and share GPU buffers.
 const batches=new Map();
 function batch(name,x,y,z,w,h,d,angle=0){
  const a=assets.get(name),k=name+':'+w+':'+h+':'+d;
  if(!batches.has(k))batches.set(k,{a,w,h,d,entries:[]});batches.get(k).entries.push([x,y,z,angle]);
 }
 for(const tile of tiles){
  const [ix,iz]=tile.split(',').map(Number),x=ix*TILE,z=iz*TILE;
  batch(house?'floorDecoration_wood':'tileBrickA_large',x,-.20,z,TILE,.20,TILE);
  for(const [dx,dz] of directions){
   if(tiles.has(key(ix+dx,iz+dz)))continue;
   const door=house&&ix===0&&iz===1&&dz===1;
   batch(door?'wall_door':house&&((ix+iz)%3===0)&&dz===-1?'wall_window':'wall',
     x+dx*TILE/2,0,z+dz*TILE/2,TILE+gap,3.15,.42,dx?Math.PI/2:0);
  }
 }
 for(const {a,w,h,d,entries} of batches.values()){
  a.scene.updateMatrixWorld(true);
  a.scene.traverse(mesh=>{
   if(!mesh.isMesh)return;
   const inst=new THREE.InstancedMesh(mesh.geometry,mesh.material,entries.length),transform=new THREE.Matrix4(),local=new THREE.Matrix4().makeScale(w/a.size.x,h/a.size.y,d/a.size.z).multiply(new THREE.Matrix4().makeTranslation(-a.center.x,-a.minY,-a.center.z)).multiply(mesh.matrixWorld);
   entries.forEach(([x,y,z,angle],i)=>{transform.makeRotationY(angle);transform.setPosition(x,y,z);inst.setMatrixAt(i,transform.multiply(local));});
   inst.receiveShadow=true;inst.computeBoundingSphere();floor.add(inst);
  });
 }
 // Interior lighting is independent of the overworld day/night cycle.
 lights.add(new THREE.HemisphereLight(house?0xffead0:0xc2d0e6,house?0xc6a17d:0x656779,house?2.0:1.45));
 const light=new THREE.DirectionalLight(house?0xffd7a2:0xb6c8ed,house?1.7:1.0);light.position.set(-3,6,2);lights.add(light,light.target);
 function lamp(x,z){add('torch',x,0,z,.32,1.6,.32);const l=new THREE.PointLight(0xffa653,14,9,2);l.position.set(x,1.8,z);lights.add(l);}
 if(house){
  const extent=(radius+.5)*TILE;
  add('door',0,0,3.72,1.5,2.4,.22);
  targets.push({id:'exit',type:'exit',x:0,z:3.1,y:1.1,label:'Exit to Hollowmere'});
  add('tableMedium',-1.6,0,-.8,1.65,.83,1.0,0,props,true);
  add('chair',-1.6,0,.4,.65,.95,.7,Math.PI,props,true);
  add('mug',-1.9,.83,-.8,.22,.24,.22);add('plate',-1.25,.83,-.8,.38,.07,.38);
  add('bookcaseFilled',extent-.65,0,-2.8,.9,2,.48,Math.PI/2,props,true);
  add('bench',-extent+.67,0,-2.8,1.7,.58,.7,0,props,true);
  add('barrel',extent-.65,0,2.55,.65,.9,.65,0,props,true);
  add('potA_decorated',-extent+.55,0,2.55,.5,.75,.5,0,props,true);
  add('chest_common',extent-.85,0,.8,1.1,.65,.78,Math.PI/2,props,true);
  lamp(-extent+.55,-2.1);lamp(extent-.55,-.7);
  if(wide){for(const x of [-4.3,4.0]){add('tableMedium',x,0,.2,1.6,.8,1.0,0,props,true);add('bench',x,0,1.5,1.3,.55,.65,0,props,true);}
   add('banner',0,.55,-3.65,1.2,2.25,.22);}
  if(entrance.claimable)targets.push({id:'claim',type:'claim',x:extent-.85,z:.8,y:.8,label:'Claim house'});
 }else{
  add('stairs',layout.exit.x,-.4,layout.exit.z,1.9,1.3,1.25,Math.PI);
  targets.push({...layout.exit,y:1,type:'exit',label:'Return to overworld',id:'exit'});
  add('stairs_wide',layout.descent.x,0,layout.descent.z,1.6,1.2,1.75,Math.PI);
  targets.push({...layout.descent,y:1,type:layout.final?'finish':'descend',label:layout.final?'Return portal':'Descend to next floor',id:'descend'});
  for(const r of layout.rooms){add('torch',r.x-2.85,0,r.z-2.85,.35,1.5,.35);
   // Limit live lights to a small pool; torch props remain visible in every room.
   if(r===layout.rooms[0]||r===layout.bossRoom){const l=new THREE.PointLight(0xff9a4f,17,10,2);l.position.set(r.x-2.8,1.85,r.z-2.8);lights.add(l);}
  }
  for(const c of layout.chests){
   const closed=add('chest_common',c.x,0,c.z,1.25,.78,.95),open=add('chest_common_empty',c.x,0,c.z,1.25,.87,.95);
   chestMeshes.set(c.id,{closed,open});targets.push({...c,type:'chest',y:.6,label:'Open chest'});
  }
 }
 function updateChests(f){
  for(const [id,m] of chestMeshes){const status=chestState(f,id).status;m.closed.visible=status==='sealed'||status==='ready';m.open.visible=status==='looted';}
 }
 if(floorData)updateChests(floorData);
 function walkable(x,z,r=.31){return tileWalkable(tiles,x,z,r+.21)&&!obstacles.some(o=>Math.abs(x-o.x)<o.rx+r&&Math.abs(z-o.z)<o.rz+r);}
 function cameraClear(x,z){return tileWalkable(tiles,x,z,.13);}
 return {group,floor,tiles,targets,layout,walkable,cameraClear,updateChests,dispose(){group.removeFromParent();group.traverse(o=>{if(o.isInstancedMesh)o.dispose();});}};
}

export async function addDungeonEntrances(parent,entrances,ground){
 const a=await Promise.all(['stairs','wall_door','wall','torch'].map(loadInstanceModel)),group=new THREE.Group();parent.add(group);
 for(const e of entrances){
  const x=e.entry.x,z=e.entry.z,y=ground(x,z),angle=e.yaw;
  const arch=fit(a[1],x,y,z,3.7,3.6,.9,angle);group.add(arch);
  const inward=new THREE.Vector3(Math.sin(angle),0,Math.cos(angle));
  if(e.type==='stairs'){
   // Descending stone approach into the dark entry aperture.
   group.add(fit(a[0],x+inward.x*1.35,y-.1,z+inward.z*1.35,2.6,.55,2.8,angle));
  }
  const dark=new THREE.Mesh(new THREE.PlaneGeometry(1.7,2.45),new THREE.MeshBasicMaterial({color:e.type==='portal'?0x6552bd:0x181b24,side:THREE.DoubleSide}));
  dark.position.set(x+inward.x*.22,y+1.23,z+inward.z*.22);dark.rotation.y=angle;group.add(dark);
  if(e.type==='portal'){
   const glow=new THREE.Mesh(new THREE.RingGeometry(.65,.83,32),new THREE.MeshBasicMaterial({color:0xb39bff,side:THREE.DoubleSide}));glow.scale.y=1.6;glow.rotation.y=angle;glow.position.copy(dark.position);group.add(glow);
  }
  for(const side of [-1,1])group.add(fit(a[3],x+Math.cos(angle)*side*2,y,z-Math.sin(angle)*side*2,.4,1.7,.4,angle));
 }
 return group;
}
