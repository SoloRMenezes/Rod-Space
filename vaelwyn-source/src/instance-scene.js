import {loadInBatches} from './boot-assets.js';
import {makeSummoningCircle} from './summoning-circle.js';
import {TREASURY_PRESET} from './dungeon-treasury.js';
import {flatTreasure} from './treasury-display.js';
import {loadWeapon} from './dungeon-weapons.js';
import {OUTPOST_PRESET} from './dungeon-outpost.js';
import {RELIQUARY_PRESET} from './dungeon-reliquary.js';
import {SHRINE_PRESET} from './dungeon-shrine.js';
import {SUPPLY_PRESET} from './dungeon-supply.js';
import {ARCHIVE_PRESET} from './dungeon-archive.js';
import {BARRACKS_PRESET} from './dungeon-barracks.js';
import {RETINUE_PRESET} from './dungeon-retinue.js';
import {MINING_PRESET,miningContains} from './dungeon-mining-chamber.js';
import {UPPER_PRESET,upperLocal} from './dungeon-upper-chamber.js';
import roomLibrary from './dungeon-room-presets.json';
import {selectRoomPreset} from './dungeon-room-layout.js';
import {JAIL_PRESET,jailWorldPose} from './dungeon-jail.js';
import {TREASURE_PRESET,treasureRoomBounds} from './dungeon-treasure-room.js';
import {rockFloorPlacement} from './dungeon-floor.js';
import {showFloorUndersides} from './floor-materials.js';
import {createTorchLighting} from './dungeon-lighting.js';
import {createDungeonVisibility,dungeonChunkKey} from './dungeon-visibility.js';
import {instanceModelSource} from './dungeon-kit.js';
import {DUNGEON_WALL_LAYER} from './dungeon-atmosphere.js';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {tavernLayout,TAVERN_BOUNDS,TAVERN_EXIT} from './hollowmere-tavern.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {TILE, ENTRY_HEIGHT, room2StairClear, arenaLocked, chestState, gateOpen, dungeonStairs, dungeonGroundHeight, dungeonEntryFlights, dungeonEntryTiles, dungeonEntryFloorParts} from './instance-state.js';
const loader=new GLTFLoader(),cache=new Map();
const key=(x,z)=>x+','+z;
const directions=[[0,-1],[1,0],[0,1],[-1,0]];
const models=['wall','wall_door','wall_window','tileBrickA_large','floorDecoration_wood','door','stairs','stairs_wide','tableMedium','chair','bench','bookcaseFilled','barrel','crate','potA_decorated','torch','torchWall','chest_common','chest_common_empty','chest_rare_mimic','banner','bookA','mug','plate','lootSackA','wall_gateDoor','bookcaseWideFilled','tableSmall','potionMedium_green','bookOpenA','potB_decorated','lootSackB','coinsMedium','stairs_walled','stairs_wall_left','stairs_wall_right','barrier'];
const dungeonModels=['reference_door_open','wallScaffold','wallShelves','wallCracked','wallPillar','wallWindowScaffold','wallDoorScaffold','floorRocks','floorWood','bannerRed','bannerBlue'];
export function loadInstanceModel(name,remastered=false){
 const source=instanceModelSource(name,remastered,roomLibrary.catalog);
 const key=source.pack+'/'+source.file;
 const path=import.meta.env.BASE_URL+'packs/'+source.pack+'/Models/gltf/'+source.file;
 if(!cache.has(key))cache.set(key,loader.loadAsync(path).catch(error=>{throw Error("Instance asset "+path,{cause:error});}).then(g=>{
  if(/^(layout_(stone|wood)|piece_floor_|floorRocks$|floorWood$|tileBrickA_large$|floorDecoration_wood$)/.test(name))showFloorUndersides(g.scene);
  const box=new THREE.Box3().setFromObject(g.scene),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  return {scene:g.scene,size,center,minY:box.min.y,openDoor:source.file==='reference_door_open.glb'};
 }).catch(error=>{cache.delete(key);throw error;}));
 return cache.get(key);
}
export function preloadInstanceModels(){
 const names=new Set([...models,...dungeonModels,'kit_key','kit_chest_gold',
   ...roomLibrary.presets.filter(p=>p.enabled).flatMap(p=>p.props.map(v=>v.model))]);
 const jobs=[...names].map(name=>[name,true]);
 // Houses and world entrances also use the original pack.
 for(const name of models)jobs.push([name,false]);
 return loadInBatches(jobs,([name,remastered])=>loadInstanceModel(name,remastered));
}
function fit(asset,x,y,z,w,h,d,angle=0){
 const root=new THREE.Group(),obj=clone(asset.scene),s=asset.size;
 if(asset.openDoor){
  obj.position.set(0,0,0);
  root.scale.set(w/4,h/4,d);
 }else{
  obj.position.set(-asset.center.x,-asset.minY,-asset.center.z);
  root.scale.set(w/Math.max(.001,s.x),h/Math.max(.001,s.y),d/Math.max(.001,s.z));
 }
 root.add(obj);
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
async function createTavernScene(){
 const plan=tavernLayout(),group=new THREE.Group(),floor=new THREE.Group(),props=new THREE.Group(),lights=new THREE.Group();
 group.add(floor,props,lights);
 const names=[...new Set(plan.assets.map(a=>a.name))];
 const loaded=new Map(await Promise.all(names.map(async name=>[name,await loadInstanceModel(name,name!=='door')])));
 const obstacles=[];
 for(const a of plan.assets){
  const m=roomLibrary.catalog[a.name],w=a.w??m?.w,h=a.h??m?.h,d=a.d??m?.d;
  const obj=fit(loaded.get(a.name),a.x,a.y,a.z,w,h,d,a.angle);
  (a.name==='layout_wood'?floor:props).add(obj);
  if(a.solid)obstacles.push({x:a.x,z:a.z,rx:(Math.abs(Math.cos(a.angle))*w+Math.abs(Math.sin(a.angle))*d)/2,
   rz:(Math.abs(Math.sin(a.angle))*w+Math.abs(Math.cos(a.angle))*d)/2});
 }
 // The tavern is a closed interior during play. Use the same native planks
 // overhead, with the original top surface facing into the room.
 for(const a of plan.assets.filter(a=>a.name==='layout_wood')){
  const ceiling=fit(loaded.get(a.name),a.x,3.6,a.z,a.w,a.h,a.d);
  ceiling.rotation.x=Math.PI;
  props.add(ceiling);
 }
 const colors={body:0x85513e,panel:0xa6664e,top:0xb47558,topLight:0xbf8060,trim:0x704838,metal:0x80766b};
 const materials=Object.fromEntries(Object.entries(colors).map(([k,color])=>[k,new THREE.MeshStandardMaterial({color,roughness:k==='metal'?.5:.84,metalness:k==='metal'?.45:0})]));
 const batches=new Map();
 for(const b of plan.wood){
  const id=[b.tone,b.w,b.h,b.d].join(':');
  if(!batches.has(id))batches.set(id,[]);
  batches.get(id).push(b);
  if(b.solid)obstacles.push({x:b.x,z:b.z,rx:b.w/2,rz:b.d/2});
 }
 for(const list of batches.values()){
  const b=list[0],geometry=new RoundedBoxGeometry(b.w,b.h,b.d,2,Math.min(.035,b.w/4,b.h/4,b.d/4));
  const mesh=new THREE.InstancedMesh(geometry,materials[b.tone],list.length),matrix=new THREE.Matrix4();
  list.forEach((v,i)=>mesh.setMatrixAt(i,matrix.makeTranslation(v.x,v.y,v.z)));
  mesh.receiveShadow=true;props.add(mesh);
 }
 const ringGeometry=new THREE.TorusGeometry(.065,.016,8,16);
 const rings=new THREE.InstancedMesh(ringGeometry,materials.metal,plan.handles.length);
 plan.handles.forEach((v,i)=>rings.setMatrixAt(i,new THREE.Matrix4().makeTranslation(v.x,v.y,v.z)));
 props.add(rings);
 lights.add(new THREE.HemisphereLight(0xe4eaff,0xb8a395,1.65));
 const fill=new THREE.DirectionalLight(0xffe6d5,.95);fill.position.set(-3,7,4);lights.add(fill);
 for(const [x,y,z] of plan.lights){
  const l=new THREE.PointLight(0xffc991,5,6,2);l.position.set(x,y,z);lights.add(l);
 }
 const targets=[{id:'exit',type:'exit',...TAVERN_EXIT,label:'Exit to Hollowmere'}];
 function walkable(x,z,r=.31){
  return Math.abs(x)<TAVERN_BOUNDS.x-.33-r&&Math.abs(z)<TAVERN_BOUNDS.z-.33-r&&
   !obstacles.some(o=>Math.abs(x-o.x)<o.rx+r&&Math.abs(z-o.z)<o.rz+r);
 }
 return {group,floor,targets,mapFloors:plan.assets.filter(a=>a.name==='layout_wood').map(({x,z,w,d})=>({x,z,w,d})),walkable,cameraClear:walkable,updateChests(){},
  dispose(){group.removeFromParent();props.traverse(o=>{if(o.isInstancedMesh){o.geometry.dispose();o.material.dispose();}});}};
}
export async function createInteriorScene(entrance,layout=null,floorData=null){
 if(entrance.kind==='house'&&entrance.style==='tavern')return createTavernScene();
 const houseModels=['wall','wall_door','wall_window','tileBrickA_large','floorDecoration_wood','door','tableMedium','chair','bench','bookcaseFilled','barrel','potA_decorated','torch','chest_common','banner','mug','plate'];
 const assets=new Map(await Promise.all([...new Set([...(entrance.kind==='house'?houseModels:models),...(entrance.kind==='dungeon'?[...dungeonModels,...(layout?.entryKey||layout?.pickupKeys?.length?['kit_key']:[]),...(layout?.chests?.some(c=>c.gold)?['kit_chest_gold']:[]),...(layout?.rooms||[]).flatMap((r,i)=>selectRoomPreset(roomLibrary,r,i)?.props.map(p=>p.model)||[])]:[])])].map(async n=>[n,await loadInstanceModel(n,entrance.kind==='dungeon')])));
 const displayModels=new Map();
 if(layout?.rooms.some(r=>r.presetId===TREASURY_PRESET)){
  const preset=roomLibrary.presets.find(p=>p.id===TREASURY_PRESET);
  await Promise.all([...new Set(preset.props.map(p=>p.gearDisplay).filter(Boolean))]
   .map(async id=>displayModels.set(id,await loadWeapon('treasure_'+id))));
 }
 const group=new THREE.Group(),floor=new THREE.Group(),props=new THREE.Group(),lights=new THREE.Group();
 group.add(floor,props,lights);const obstacles=[],targets=[],chestMeshes=new Map(),placed=[],gates=[];
 const stairs=layout?dungeonStairs(layout):[],flights=layout?dungeonEntryFlights(layout):[];
 let entryKeyMesh=null,entryKeyTarget=null;
 const pickupKeyMeshes=[],upperDoors=[],arenaDoors=[];
 const house=entrance.kind==='house',wide=['tavern','church','market'].includes(entrance.style);
 const radius=wide?2:1,tiles=layout?dungeonEntryTiles(layout):new Set(Array.from({length:(radius*2+1)*3},(_,i)=>key(i%(radius*2+1)-radius,Math.floor(i/(radius*2+1))-1)));
 function add(name,x,y,z,w,h,d,angle=0,parent=props,collide=false){
  const obj=fit(assets.get(name),x,y,z,w,h,d,angle);parent.add(obj);placed.push(obj);
  if(collide)obstacles.push({x,z,rx:Math.abs(Math.cos(angle))*w/2+Math.abs(Math.sin(angle))*d/2,rz:Math.abs(Math.sin(angle))*w/2+Math.abs(Math.cos(angle))*d/2});
  return obj;
 }
 const torchLighting=!house&&layout?createTorchLighting(props,lights):null;
 const gap=.02;
 // Separate batches by location so Three's mesh frustum tests can reject
 // distant sections independently. Props share the same visibility chunks.
 const chunks=new Map(),lowWallTiles=new Set();
 function chunkAt(x,z){
  const key=dungeonChunkKey(x,z,TILE);
  if(!chunks.has(key)){
   const f=new THREE.Group(),p=new THREE.Group();
   p.userData.dungeonChunk=true;floor.add(f);props.add(p);chunks.set(key,[f,p]);
  }
  return chunks.get(key);
 }
 // Instance repeated floors/walls by model + dimensions and share GPU buffers.
 const batches=new Map();
 function batch(name,x,y,z,w,h,d,angle=0){
  const a=assets.get(name),chunk=layout?dungeonChunkKey(x,z,TILE):'';
  const k=name+':'+w+':'+h+':'+d+':'+chunk;
  if(!batches.has(k))batches.set(k,{a,w,h,d,chunk,entries:[]});batches.get(k).entries.push([x,y,z,angle]);
 }
 for(const tile of tiles){
  const [ix,iz]=tile.split(',').map(Number),x=ix*TILE,z=iz*TILE;
  const entry=!!layout?.raisedEntrance&&Math.abs(x-layout.rooms[0].x)<2.5*TILE&&Math.abs(z-layout.rooms[0].z)<2.5*TILE;
  const base=entry?-ENTRY_HEIGHT:0;
  if(entry)lowWallTiles.add(tile);
  const room=layout?.rooms.find(r=>{
   if([SHRINE_PRESET,RELIQUARY_PRESET].includes(r.presetId)){
    const c=Math.abs(Math.cos(r.presetAngle)),s=Math.abs(Math.sin(r.presetAngle));
    return Math.abs(x-r.x)<(c*5+s*7)*TILE/2&&Math.abs(z-r.z)<(s*5+c*7)*TILE/2;
   }
   if(r.presetId===OUTPOST_PRESET){
    const c=Math.abs(Math.cos(r.presetAngle)),s=Math.abs(Math.sin(r.presetAngle));
    return Math.abs(x-r.x)<(c*7+s*5)*TILE/2&&Math.abs(z-r.z)<(s*7+c*5)*TILE/2;
   }
   if([RETINUE_PRESET,SUPPLY_PRESET].includes(r.presetId)){
    const c=Math.abs(Math.cos(r.presetAngle)),s=Math.abs(Math.sin(r.presetAngle));
    return Math.abs(x-r.x)<(c*9+s*5)*TILE/2&&Math.abs(z-r.z)<(s*9+c*5)*TILE/2;
   }
   if(r.presetId===MINING_PRESET)return miningContains(r,x,z);
   const bounds=treasureRoomBounds(r,TILE);
   return Math.abs(x-r.x)<bounds.x&&Math.abs(z-r.z)<bounds.z;
  });
  const variation=Math.abs(ix*31+iz*17)%19;
  const preset=room?selectRoomPreset(roomLibrary,room,layout.rooms.indexOf(room)):null;
  const floorModel=house?'floorDecoration_wood':preset?.floor==='wood'||(!preset&&room?.kind==='treasure')?'floorWood':!room&&variation===0?'floorRocks':'tileBrickA_large';
  const entryParts=layout&&!entry?dungeonEntryFloorParts(layout,x,z):null;
  if(entryParts){
   for(const part of entryParts)batch('tileBrickA_large',part.x,base-.20,part.z,part.w,.20,part.d);
  }else if(room?.presetId===UPPER_PRESET||room?.presetId===MINING_PRESET){
   // The authored chamber supplies its own floor tiles.
  }else if(floorModel==='floorRocks'){
   const placement=rockFloorPlacement(base,TILE,assets.get('floorRocks'),assets.get('tileBrickA_large'));
   batch(floorModel,x,placement.y,z,TILE,placement.height,TILE);
  }else batch(floorModel,x,base-.20,z,TILE,.20,TILE);
  for(const [dx,dz] of directions){
   if(tiles.has(key(ix+dx,iz+dz)))continue;
   if(room?.presetId===JAIL_PRESET||room?.presetId===TREASURE_PRESET||room?.presetId===UPPER_PRESET||room?.presetId===MINING_PRESET)continue;
   const door=house&&ix===0&&iz===1&&dz===1;
   const wx=x+dx*TILE/2,wz=z+dz*TILE/2,angle=dx?Math.PI/2:0;
   // Continue masonry beneath the stairwell side walls down to the entrance floor.
   const stairSide=flights.some(f=>{
    const along=(x-f.x)*f.dx+(z-f.z)*f.dz;
    const across=(wx-f.x)*f.dz-(wz-f.z)*f.dx;
    return dx*f.dx+dz*f.dz===0&&Math.abs(across)<=TILE/2+.02&&along>=f.high&&along<=f.low+TILE/2;
   });
   if(stairSide)batch('wall',wx,-ENTRY_HEIGHT,wz,TILE+gap,ENTRY_HEIGHT,.42,angle);
   if(torchLighting&&!room&&variation%5===0&&!stairSide){
    const tx=wx-dx*.32,tz=wz-dz*.32;
    const facing=dx?Math.PI/2*(dx>0?-1:1):dz>0?Math.PI:0;
    add('torchWall',tx,base+1.65,tz,.35,.85,.35,facing);
    torchLighting.flame(tx,base+2.48,tz,-dx,-dz);
   }
   const stairDoor=!house&&stairs.some(s=>Math.hypot(wx-s.doorX,wz-s.doorZ)<.01);
   if(stairDoor){
    const doorBase=stairs.find(s=>Math.hypot(wx-s.doorX,wz-s.doorZ)<.01)?.base||0;
    batch('wall',wx,doorBase,wz,TILE+gap,3.8,.42,angle);
    batch('wallDoorScaffold',wx,doorBase+3.8,wz,TILE+gap,3,.42,angle);
    continue;
   }
   const corner=room&&Math.abs(x-room.x)>((room.size||5)-2)*TILE/2&&Math.abs(z-room.z)>((room.size||5)-2)*TILE/2;
   const lower=house?(door?'wall_door':(ix+iz)%3===0&&dz===-1?'wall_window':'wall'):
    corner?'wallScaffold':room&&variation%5===0?'wallShelves':variation%4===0?'wallCracked':'wall';
   
   batch(lower,wx,base,wz,TILE+gap,house?3.15:DUNGEON_WALL_LAYER,.42,angle);
   if(!house)batch(corner?'wallScaffold':variation%4===1?'wallCracked':'wall',
    wx,base+DUNGEON_WALL_LAYER,wz,TILE+gap,DUNGEON_WALL_LAYER,.42,angle);
   if(!house&&room&&!corner&&variation%7===2){
    batch(variation%2?'bannerRed':'bannerBlue',wx-dx*.29,base+.55,wz-dz*.29,
     .85,1.9,.12,angle+(dx<0||dz<0?Math.PI:0));
   }
  }
 }
 for(const p of layout?.decorations||[]){
  const size=p.model==='coinsMedium'?[.9,.35,.75]:p.model==='potA_decorated'?[.65,.85,.65]:[.7,.65,.7];
  batch(p.model,p.x,0,p.z,...size);
 }
 for(const {a,w,h,d,chunk,entries} of batches.values()){
  a.scene.updateMatrixWorld(true);
  a.scene.traverse(mesh=>{
   if(!mesh.isMesh)return;
   const inst=new THREE.InstancedMesh(mesh.geometry,mesh.material,entries.length),transform=new THREE.Matrix4(),local=new THREE.Matrix4().makeScale(w/a.size.x,h/a.size.y,d/a.size.z).multiply(new THREE.Matrix4().makeTranslation(-a.center.x,-a.minY,-a.center.z)).multiply(mesh.matrixWorld);
   entries.forEach(([x,y,z,angle],i)=>{transform.makeRotationY(angle);transform.setPosition(x,y,z);inst.setMatrixAt(i,transform.multiply(local));});
   // The sphere covers only this spatial batch, including all its instances.
   inst.receiveShadow=true;inst.computeBoundingSphere();
   (layout?chunkAt(entries[0][0],entries[0][2])[0]:floor).add(inst);
  });
 }
 // Interior lighting is independent of the overworld day/night cycle.
 lights.add(new THREE.HemisphereLight(house?0xffead0:0xc2d0e6,house?0xc6a17d:0x656779,house?2.0:.75));
 const light=new THREE.DirectionalLight(house?0xffd7a2:0xb6c8ed,house?1.7:.48);light.position.set(-3,6,2);lights.add(light,light.target);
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
  for(const f of flights){
   // The side walls come from the narrowed corridor tiles.
   add('stairs',f.x+f.dx*(f.high+f.low)/2,-ENTRY_HEIGHT,f.z+f.dz*(f.high+f.low)/2,2.15,4.85,f.low-f.high,f.angle+Math.PI);
  }
  for(const stair of stairs){
   // KayKit stairs rise toward local -Z.
   const base=stair.base||0;
   // The double-walled model includes its full-height top landing;
   // single-walled models have a taller rail above the top tread.
   const meshHeight=stair.model==='stairs_walled'?3.8:4.85;
   add(stair.model,stair.x,base,stair.z,stair.model==='stairs_walled'?3.05:2.8,meshHeight,6.4,stair.angle+Math.PI);
   const landingLength=stair.landingEnd-3.2+.45,landingOffset=3.2+landingLength/2;
   add('tileBrickA_large',stair.x+stair.dx*landingOffset,base+3.6,stair.z+stair.dz*landingOffset,
    2.15,.2,landingLength,stair.angle);
   if(stair.sideX||stair.sideZ){
    const lx=stair.x+stair.dx*landingOffset-stair.sideX*1.08;
    const lz=stair.z+stair.dz*landingOffset-stair.sideZ*1.08;
    add('wall',lx,base,lz,landingLength,3.6,.3,stair.angle+Math.PI/2,props,true);
    add('barrier',lx,base+3.8,lz,landingLength,.8,.25,stair.angle+Math.PI/2);
   }
   const dark=new THREE.Mesh(new THREE.PlaneGeometry(1.7,2.65),
    new THREE.MeshBasicMaterial({color:0x151720,side:THREE.DoubleSide}));
   dark.rotation.y=stair.angle;dark.position.set(stair.doorX+stair.dx*.25,base+5.12,stair.doorZ+stair.dz*.25);props.add(dark);
  }
  for(const [index,r] of layout.rooms.entries()){
   const half=(r.size||5)*TILE/2,radius=((r.size||5)-1)/2;
   const stair=stairs.find(s=>Math.hypot(s.x-r.x,s.z-r.z)<6);
   for(const dx of [-1,1])for(const dz of [-1,1]){
    if(r.presetId===JAIL_PRESET||r.presetId===TREASURE_PRESET||r.presetId===UPPER_PRESET||r.presetId===MINING_PRESET||r.presetId===SHRINE_PRESET)continue;
    const x=r.x+dx*(half-1.6),z=r.z+dz*(half-.35);
    const wallX=Math.round(r.x/TILE)+dx*radius,wallZ=Math.round(r.z/TILE)+dz*(radius+1);
    if(tiles.has(key(wallX,wallZ))||stair&&Math.hypot(x-stair.x,z-stair.z)<2.1)continue;
    const base=layout.raisedEntrance&&index===0?-ENTRY_HEIGHT:0;
    add('torchWall',x,base+1.65,z,.35,.85,.35,dz>0?Math.PI:0);
    torchLighting.flame(x,base+2.48,z-dz*.08,0,-dz);
   }
   const wall=(dx,dz)=>!tiles.has(key(Math.round(r.x/TILE)+dx*(radius+1),Math.round(r.z/TILE)+dz*(radius+1)));
   if([RETINUE_PRESET,BARRACKS_PRESET,ARCHIVE_PRESET,SUPPLY_PRESET,SHRINE_PRESET,TREASURY_PRESET,RELIQUARY_PRESET,OUTPOST_PRESET].includes(r.presetId)){
    if(r.presetId===RELIQUARY_PRESET){const circle=makeSummoningCircle();circle.position.set(r.x,.025,r.z);circle.rotation.y=r.presetAngle||0;props.add(circle);}
    const preset=selectRoomPreset(roomLibrary,r,index);
    for(const p of preset.props){
     if(p.exterior||p.supplyRewardChest||p.treasuryChest||p.model.startsWith('layout_'))continue;
     if(p.gearDisplay){
      const pose=jailWorldPose(r,p),obj=new THREE.Group();
      obj.add(flatTreasure(displayModels.get(p.gearDisplay)));
      obj.position.set(pose.x,.17,pose.z);obj.rotation.y=pose.angle;props.add(obj);
      continue;
     }
     const m=roomLibrary.catalog[p.model];if(!m)continue;
     const pose=jailWorldPose(r,p);
     add(p.model,pose.x,p.y||0,pose.z,m.w,m.h,m.d,pose.angle,props,!!m.collide&&!p.y);
    }
    continue;
   }
   if(r.presetId==='numbered-room-6'){
    const preset=selectRoomPreset(roomLibrary,r,index);
    for(const p of preset.props){
     if(p.exterior||p.model==='layout_door'||p.model==='layout_stone'||(p.model.startsWith('piece_floor_')&&!p.model.startsWith('piece_floor_dirt_')))continue;
     const m=roomLibrary.catalog[p.model];if(!m)continue;
     const pose=jailWorldPose(r,p);
     add(p.model,pose.x,p.y||0,pose.z,m.w,m.h,m.d,pose.angle,props,!!m.collide&&!p.y);
    }
    continue;
   }
   if(r.presetId==='numbered-room-3'){
    const preset=selectRoomPreset(roomLibrary,r,index);
    for(const p of preset.props){
     if(p.exterior||p.model.startsWith('layout_')||p.model.startsWith('piece_floor_'))continue;
     const m=roomLibrary.catalog[p.model];if(!m)continue;
     const pose=jailWorldPose(r,p);
     // Keep the keeper's end of the hall clear.
     if(Math.abs(p.x)<2.4&&p.z< -4)continue;
     add(p.model,pose.x,p.y||0,pose.z,m.w,m.h,m.d,pose.angle,props,!!m.collide&&!p.y);
    }
    continue;
   }
   if(r===layout.bossRoom&&r.presetId==='numbered-room-2'){
    const preset=selectRoomPreset(roomLibrary,r,index);
    for(const p of preset.props){
     if(p.room2Loot||p.model.startsWith('layout_')||p.model.startsWith('piece_wall_'))continue;
     const m=roomLibrary.catalog[p.model];if(!m)continue;
     const x=r.x+p.x,z=r.z+p.z;
     const descent=stairs.find(s=>s.id==='descend');
     if(!room2StairClear(descent,x,z,Math.max(m.w,m.d)/2)||
      layout.chests.some(c=>c.id.startsWith(r.id+'-vault-')&&Math.hypot(c.x-x,c.z-z)<1.3))continue;
     add(p.model,r.x+p.x,p.y||0,r.z+p.z,m.w,m.h,m.d,p.angle||0,props,!!m.collide);
    }
    continue;
   }
   if(r===layout.bossRoom){
    if(wall(-1,0)){add('banner',r.x-6.12,1,r.z,1.05,2,.18,Math.PI/2);
     add('coinsMedium',r.x-4.7,0,r.z+2.8,1,.4,.85);}
    if(wall(1,0))add('coinsMedium',r.x+4.7,0,r.z-2.8,1,.4,.85);
    continue;
   }
   if(index===0||r.kind==='trap')continue;
   const preset=selectRoomPreset(roomLibrary,r,index);
   if(preset)for(const p of preset.props){
    const model=roomLibrary.catalog[p.model];
    if(!model)continue;
    const jail=r.presetId===JAIL_PRESET;
    const treasure=r.presetId===TREASURE_PRESET;
    const upper=r.presetId===UPPER_PRESET||r.presetId===MINING_PRESET;
    if((jail||treasure)&&p.model==='layout_stone'&&!(treasure&&p.y>0))continue;
    if(treasure&&((!p.y&&p.z===6.5&&Math.abs(p.x)<3.9)||(p.room8Treasure&&p.model==='reference_chest_open')))continue;
    const pose=jail||treasure||upper?jailWorldPose(r,p):{x:r.x+p.x,z:r.z+p.z,angle:p.angle||0};
    const treasureWall=treasure&&!p.y&&['layout_wall','layout_shelves','layout_window','layout_pillar','layout_door'].includes(p.model);
    const collide=!upper&&!p.y&&!p.openPassage&&(p.blocking||treasureWall||(jail&&p.exterior&&!p.wallCorner)||model.collide);
    // The stair mesh's highest tread is 78% of its bounding height.
    // These chambers rise 3.2 units to the gallery.
    const visualHeight=p.model==='layout_stairs'&&(upper||treasure)?3.2/.78:model.h;
    const obj=add(p.model,pose.x,p.y||0,pose.z,model.w,visualHeight,model.d,pose.angle,props,collide);
    if(upper){
     const isTrigger=r.presetId===MINING_PRESET
      ?p.model==='layout_door'&&Math.abs(p.x+1.3)<.01&&Math.abs(p.z-6.5)<.01
      :p.model==='layout_door'&&p.y>3&&Math.abs(p.x-1.3)<.01&&Math.abs(p.z+3.9)<.01;
     if(isTrigger){
      const leaf=obj;
      const opened=add('reference_door_open',pose.x,p.y,pose.z,model.w,model.h,.8,pose.angle);
      opened.visible=false;
      const target={id:r.id,type:'openEncounter',x:pose.x,z:pose.z,y:(p.y||0)+1.2,label:r.presetId===MINING_PRESET?'Open mining chamber':'Open upper chamber',enabled:true};
      targets.push(target);upperDoors.push({room:r.id,leaf,opened,target,angle:pose.angle,upperLayer:(p.y||0)>=3});
     }else if(!['layout_stone','layout_stairs','layout_door','layout_frame','layout_openScaffold','layout_scaffoldDoor'].includes(p.model)&&
      (p.model.startsWith('layout_')||model.collide)){
      const c=Math.abs(Math.cos(pose.angle)),sn=Math.abs(Math.sin(pose.angle));
      obstacles.push({x:pose.x,z:pose.z,rx:(c*model.w+sn*model.d)/2,
       rz:(sn*model.w+c*model.d)/2,upperLayer:(p.y||0)>=3});
     }
    }
    if(p.pitch||p.roll){
     obj.rotation.set(p.pitch||0,pose.angle,p.roll||0);
     if(collide){
      obj.updateMatrix();
      const bounds=new THREE.Box3(new THREE.Vector3(-model.w/2,0,-model.d/2),new THREE.Vector3(model.w/2,model.h,model.d/2)).applyMatrix4(obj.matrix);
      const center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
      Object.assign(obstacles[obstacles.length-1],{x:center.x,z:center.z,rx:size.x/2,rz:size.z/2});
     }
    }
   }
  }
  for(const k of layout.pickupKeys||[]){
   const mesh=add('kit_key',k.x,k.y,k.z,.62,.28,.12,Math.PI/5);
   const target={id:k.id,type:'takeKey',x:k.x,z:k.z,y:k.y+.2,label:k.label,keyGroup:k.id,enabled:true};
   targets.push(target);pickupKeyMeshes.push({mesh,target});
  }
  if(layout.entryKey){
   const k=layout.entryKey;
   entryKeyMesh=add('kit_key',k.x,k.y,k.z,.62,.28,.12,Math.PI/5);
   entryKeyTarget={id:k.id,type:'takeKey',x:k.x,z:k.z,y:k.y+.2,label:'Entrance key',enabled:true};
   targets.push(entryKeyTarget);
  }
  for(const g of layout.gates||[]){
   const angle=g.axis==='x'?Math.PI/2:0,sideWidth=(TILE*3-3.5)/2;
   let mesh;
   if(g.treasureDoor){
    add('wall_door',g.x,0,g.z,3.5,3.1,.45,angle);
    mesh=add('door',g.x,.03,g.z,1.8,2.75,.28,angle);
   }else mesh=add('wall_gateDoor',g.x,0,g.z,3.5,3.1,.45,angle);
   for(const side of [-1,1]){
    const offset=side*(1.75+sideWidth/2);
    add('wallScaffold',g.x+Math.cos(angle)*offset,0,g.z-Math.sin(angle)*offset,
     sideWidth,DUNGEON_WALL_LAYER*2,.45,angle,props,true);
   }
   add('wall',g.x,3.1,g.z,3.5,DUNGEON_WALL_LAYER*2-3.1,.45,angle);
   let lock=null,target=null;
   if(g.lock){
    lock=new THREE.Group();
    const material=new THREE.MeshStandardMaterial({color:{bronze:0xb97844,silver:0xb6c4d2,gold:0xe9b84c}[g.lock],metalness:.45,roughness:.48});
    for(const face of [-1,1]){
     const plate=new THREE.Mesh(new THREE.BoxGeometry(.4,.36,.15),material);
     plate.position.set(0,1.35,face*.31);lock.add(plate);
     const shackle=new THREE.Mesh(new THREE.TorusGeometry(.14,.035,8,16,Math.PI),material);
     shackle.position.set(0,1.55,face*.31);lock.add(shackle);
    }
    lock.position.set(g.x,0,g.z);lock.rotation.y=angle;props.add(lock);
    target={id:g.id,type:'lock',x:g.x,z:g.z,y:1.4,label:g.lock[0].toUpperCase()+g.lock.slice(1)+' lock',enabled:true};
    targets.push(target);
   }
   gates.push({gate:g,mesh,lock,target});
  }
  for(const d of layout.arenaDoors||[]){
   const angle=d.axis==='x'?Math.PI/2:0,sideWidth=(TILE*3-3.5)/2;
   add('wall_door',d.x,0,d.z,3.5,3.1,.45,angle);
   for(const side of [-1,1]){
    const offset=side*(1.75+sideWidth/2);
    add('wallScaffold',d.x+Math.cos(angle)*offset,0,d.z-Math.sin(angle)*offset,
     sideWidth,DUNGEON_WALL_LAYER*2,.45,angle,props,true);
   }
   add('wall',d.x,3.1,d.z,3.5,DUNGEON_WALL_LAYER*2-3.1,.45,angle);
   const mesh=add('door',d.x,.03,d.z,1.8,2.75,.28,angle);
   arenaDoors.push({door:d,mesh});
  }
  // Traps remain invisible until a reveal spell is implemented.
  for(const c of layout.chests){
   const closed=add(c.gold?'kit_chest_gold':'chest_common',c.x,0,c.z,1.25,.78,.95,c.angle||0),open=add('chest_common_empty',c.x,0,c.z,1.25,.87,.95,c.angle||0);
   chestMeshes.set(c.id,{closed,open});targets.push({...c,type:'chest',y:.6,label:'Open chest'});
  }
 }
 function updateChests(f){
  for(const {door,mesh} of arenaDoors)mesh.visible=arenaLocked(door.room,layout,f);
  for(const d of upperDoors){d.leaf.visible=!f.encounters?.[d.room];d.opened.visible=!d.leaf.visible;d.target.enabled=d.leaf.visible;}
  for(const {mesh,target} of pickupKeyMeshes){mesh.visible=!f.keyOwners?.[target.keyGroup];target.enabled=mesh.visible;}
  if(entryKeyMesh){entryKeyMesh.visible=!f.keyOwners?.entry;entryKeyTarget.enabled=entryKeyMesh.visible;}
  for(const {gate,mesh,lock,target} of gates){
   mesh.visible=!gateOpen(gate,layout,f);
   if(lock)lock.visible=mesh.visible;
   if(target)target.enabled=mesh.visible;
  }
  for(const [id,m] of chestMeshes){const status=chestState(f,id).status;m.closed.visible=status==='sealed'||status==='ready'||status==='personal';m.open.visible=status==='looted';}
 }
 if(floorData)updateChests(floorData);
 function walkable(x,z,r=.31){
  const upperLayer=layout&&dungeonGroundHeight(layout,stairs,x,z)>=2.8;
  return tileWalkable(tiles,x,z,r+.21)&&
  !arenaDoors.some(({door:g,mesh})=>mesh.visible&&Math.abs(x-g.x)<(g.axis==='x'?.25:.95)+r&&Math.abs(z-g.z)<(g.axis==='z'?.25:.95)+r)&&
  !gates.some(({gate:g,mesh})=>mesh.visible&&Math.abs(x-g.x)<(g.axis==='x'?.23:TILE*1.5)+r&&Math.abs(z-g.z)<(g.axis==='z'?.23:TILE*1.5)+r)&&!upperDoors.some(d=>d.leaf.visible&&d.upperLayer===upperLayer&&Math.abs((x-d.target.x)*Math.cos(d.angle)-(z-d.target.z)*Math.sin(d.angle))<.9+r&&Math.abs((x-d.target.x)*Math.sin(d.angle)+(z-d.target.z)*Math.cos(d.angle))<.22+r)&&
  !obstacles.some(o=>(o.upperLayer===undefined||o.upperLayer===upperLayer)&&Math.abs(x-o.x)<o.rx+r&&Math.abs(z-o.z)<o.rz+r);}
 function cameraClear(x,z){return tileWalkable(tiles,x,z,.13);}
 if(layout&&floorData)updateChests(floorData);
 if(layout)for(const obj of [...props.children]){
  if(obj.userData.dungeonChunk)continue;
  // All static props are positioned in the same local space as the chunks.
  chunkAt(obj.position.x,obj.position.z)[1].add(obj);
 }
 const visibility=layout?createDungeonVisibility(tiles,chunks,TILE,lowWallTiles.size?lowWallTiles:null):null;
 return {group,floor,tiles,targets,layout,walkable,cameraClear,updateChests,
  updateVisibility:visibility?.update,updateLighting:torchLighting?.update,dispose(){group.removeFromParent();group.traverse(o=>{if(o.isInstancedMesh)o.dispose();});}};
}

export async function addDungeonEntrances(parent,entrances,ground){
 const a=await Promise.all(['stairs','wall_door','wall','torch'].map(n=>loadInstanceModel(n))),group=new THREE.Group();parent.add(group);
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
