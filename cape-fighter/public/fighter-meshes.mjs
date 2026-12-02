import {sockets} from './wing-sockets.mjs';
import * as T from './vendor/three.js';
import {GLTFLoader} from './vendor/GLTFLoader.mjs';
import {frameDesign,hasPropeller,MAX_LEVEL} from './aircraft.mjs';
import {exhaust} from './finish.mjs';
import {fitCanopy} from './fighter-glass.mjs';

const loader=new GLTFLoader();
const assets=new Map(), silhouettes=new Map(), visuals=new WeakMap();
const detailedDistance=125, preloadDistance=170, releaseDistance=205;
const idleLimit=4;
let light=1;

// Coordinates in the exported GLB, where +Z is the nose and +Y is up.
// Each row gives nozzle height, rear position, horizontal and vertical radii, and lateral offsets.
const nozzles=[
 null,
 [[.100,-.460,.035,.035,[0]]],
 [[.090,-.489,.045,.045,[0]]],
 [[.058,-.489,.036,.036,[0]]],
 [[.078,-.495,.029,.029,[-.055,.055]]],
 [[.079,-.484,.025,.025,[-.043,.043]]],
 [[.057,-.452,.076,.025,[0]]],
 [[.056,-.490,.031,.023,[0]]],
 [[.165,-.451,.037,.037,[-.135,.135]]],
 [[.096,-.322,.043,.039,[-.092,.092]]],
 [[.081,-.421,.028,.012,[-.079,.079]]],
 [[.110,-.493,.043,.043,[0]]],
 [[.071,-.305,.032,.030,[-.077,.077]]],
 [[.366,-.481,.040,.016,[-.075,.075]]],
 [[.122,-.486,.033,.033,[-.121,.121]]],
 [[.108,-.490,.057,.027,[-.127,.127]]],
 [[.160,-.489,.037,.037,[-.055,.055]]],
 [[.091,-.415,.028,.026,[-.087,.087]],[.100,-.417,.031,.028,[0]]],
];

// Bulkheads at the outer end of each hinge. Each side of the separation has
// its own closed surface so it can also be inspected from below.
function sealWingSockets(scene,segmented){
 const material=new T.MeshStandardMaterial({color:0x54616b,roughness:1,metalness:.45,side:T.DoubleSide});
 for(const slot of [0,1])for(const mobile of [0,1]){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(sockets[[Number(segmented),slot,mobile].join('-')],3));geo.computeVertexNormals();
  const seal=new T.Mesh(geo,material);seal.name=mobile?'detached-wing-cap':'carrier-wing-bulkhead';
  seal.userData.socketSlot=slot;seal.visible=false;
  if(mobile)seal.userData.wingSlot=slot;scene.add(seal);
 }
}

// Cross-sections measured from the three glazing primitives of the segmented model.
const cockpitRings=[[-0.08598,-0.03888,0.03821,0.13356],[-0.07973,-0.03888,0.03821,0.13356],[-0.07011,-0.04731,0.04738,0.11955],[-0.06031,-0.0538,0.05355,0.11063],[-0.05094,-0.05678,0.05647,0.10653],[-0.04097,-0.05457,0.05467,0.10574],[-0.03096,-0.06278,0.06271,0.1045],[-0.02085,-0.06339,0.06329,0.1039],[-0.01198,-0.05631,0.05598,0.1028],[-0.00177,-0.05498,0.05501,0.10216],[0.0076,-0.0604,0.06033,0.10135],[0.01772,-0.06067,0.06068,0.10042],[0.02755,-0.06081,0.06076,0.09922],[0.03733,-0.05982,0.05978,0.09892],[0.0471,-0.05806,0.05822,0.09759],[0.05683,-0.05645,0.05653,0.0971],[0.0665,-0.05484,0.05482,0.09629],[0.07633,-0.0533,0.05338,0.09498],[0.08618,-0.05155,0.05175,0.09447],[0.09555,-0.05006,0.05013,0.09365],[0.10565,-0.04834,0.04845,0.09291],[0.11543,-0.04687,0.04681,0.09186],[0.12529,-0.04539,0.0458,0.09121],[0.13503,-0.04453,0.04478,0.09018],[0.14467,-0.04313,0.04339,0.08937],[0.15481,-0.04119,0.04127,0.08862],[0.16423,-0.03842,0.03885,0.08788],[0.17403,-0.0357,0.03597,0.08705],[0.18322,-0.03384,0.03426,0.08608],[0.19409,-0.03263,0.03274,0.08531],[0.20382,-0.03097,0.03138,0.08399],[0.21276,-0.03079,0.0313,0.08374],[0.22283,-0.02974,0.03044,0.08325],[0.22984,-0.02974,0.03044,0.08325]];
function addCockpitTub(scene){
 const vertices=[],indices=[];
 for(const [z,left,right,sill] of cockpitRings){
  const floor=sill-.022;
  vertices.push(left,sill,z,left+.002,floor,z,right-.002,floor,z,right,sill,z);
 }
 for(let r=1;r<cockpitRings.length;r++)for(let j=0;j<3;j++){
  const a=(r-1)*4+j;indices.push(a,a+1,a+4,a+1,a+5,a+4);
 }
 const last=vertices.length/3-4;indices.push(0,1,2,0,2,3,last,last+2,last+1,last,last+3,last+2);
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geom.setIndex(indices);geom.computeVertexNormals();
 const lining=new T.MeshStandardMaterial({color:0x39464d,roughness:1,side:T.DoubleSide});
 const tub=new T.Mesh(geom,lining);tub.name='cockpit-interior';scene.add(tub);
 const seat=new T.Mesh(new T.BoxGeometry(.033,.023,.013),new T.MeshStandardMaterial({color:0x28343b,roughness:1}));
 seat.position.set(0,.099,-.016);seat.rotation.x=-.19;seat.name='cockpit-seat';tub.add(seat);
}

function prepareAsset(scene,envMap,level,lightAircraft,segmented){
 const geometries=new Set(), materials=new Set(), textures=new Set();
 const bounds=new T.Box3().setFromObject(scene);
 if(!segmented){
  fitCanopy(scene,level);
  if(level===18){
   const parts=[];scene.traverse(o=>{if(o.isMesh&&o.name.indexOf('cockpit-')!==0)parts.push(o)});
   for(const part of parts){
    const g=part.geometry,pos=g.attributes.position,ix=g.index,groups=[[],[],[]];
    for(let i=0;i<(ix?.count??pos.count);i+=3){
     const a=ix?ix.getX(i):i,b=ix?ix.getX(i+1):i+1,c=ix?ix.getX(i+2):i+2;
     const x=(pos.getX(a)+pos.getX(b)+pos.getX(c))/3;
     groups[x>.217?1:x<-.217?2:0].push(a,b,c);
    }
    g.setIndex(groups[0]);
    for(let side=1;side<=2;side++)if(groups[side].length){
     const sub=new T.BufferGeometry();for(const [k,v] of Object.entries(g.attributes))sub.setAttribute(k,v);
     sub.setIndex(groups[side]);sub.computeBoundingBox();const half=new T.Mesh(sub,part.material);
     half.userData.wingSlot=side-1;part.add(half);
    }
   }
  }
 }
 if(segmented)addCockpitTub(scene);
 if(level===18)sealWingSockets(scene,segmented);
 scene.traverse(part=>{
  if(!part.isMesh)return;
  if(segmented){
   if(part.material.name==='canopy-glazing'){
    part.name='cockpit-glass';part.renderOrder=2;part.material.depthWrite=false;
   }else{
    part.material.flatShading=true;part.material.roughness=1;
   }
  }
  geometries.add(part.geometry);materials.add(part.material);
  if(lightAircraft&&part.material.isMeshStandardMaterial)lightAircraft(part.material,part.name==='cockpit-glass');
  else part.material.envMap=envMap;
  part.material.envMapIntensity=light;
  for(const name of ['map','normalMap','metalnessMap','roughnessMap']){
   const texture=part.material[name];
   if(texture){texture.anisotropy=4;textures.add(texture)}
  }
 });
 return {scene,geometries,materials,textures,bounds};
}

function retireIdleAssets(){
 const idle=[...assets.entries()].filter(([,entry])=>entry.asset&&entry.refs===0&&!entry.pinned);
 idle.sort((a,b)=>a[1].used-b[1].used);
 for(const [key,{asset}] of idle.slice(0,Math.max(0,idle.length-idleLimit))){
  assets.delete(key);
  for(const geometry of asset.geometries)geometry.dispose();
  for(const material of asset.materials)material.dispose();
  const images=new Set();
  for(const texture of asset.textures){images.add(texture.image);texture.dispose()}
  for(const image of images)image?.close?.();
 }
}

function requestAsset(level,player,envMap,lightAircraft){
 const key=(player?'player:':'opponent:')+filename(level);
 let entry=assets.get(key);
 if(!entry){
  const file=filename(level)+'.glb';
  // Opponents use the same compressed models; the old `near/` set is not
  // shipped, and requesting it only produced 404s that fell back anyway.
  const directory='./models/';
  entry={refs:0,used:performance.now()};
  assets.set(key,entry);
  const segmented=player&&level===18;
  const path=segmented?'./models/player-18-flat/aircraft.gltf':directory+file;
  entry.ready=loader.loadAsync(new URL(path,import.meta.url).href).then(({scene})=>{
   entry.asset=prepareAsset(scene,envMap,level,lightAircraft,segmented);retireIdleAssets();return entry.asset;
  }).catch(error=>{
   entry.retryAt=performance.now()+8000;
   console.warn('Aircraft model download failed for tier '+level,error);
   return null;
  });
 }
 entry.refs++;
 entry.used=performance.now();
 return entry;
}

// Fetch a model before it is needed so tier changes do not stall on the network.
// Warm entries are pinned: they survive retirement until explicitly released.
export function warmFighter(level,envMap,lightAircraft){
 if(level<1||level>MAX_LEVEL)return;
 const key='player:'+filename(level);
 if(assets.has(key))return;
 requestAsset(level,true,envMap,lightAircraft);
 const entry=assets.get(key);
 entry.refs=0;
 entry.pinned=true;
 entry.used=performance.now();
}

function filename(level){
 return 'fighter-level-'+String(Math.max(1,level)).padStart(2,'0');
}

function fit(level,min,max){
 const nose=frameDesign(level).nose??5.8,scale=(nose+5.25)/(max[2]-min[2]);
 const centerX=(max[0]+min[0])*.5;
 const centerY=hasPropeller(level)?.147:(max[1]-min[1])*.34+min[1];
 return {scale,centerX,centerY,z:-nose+max[2]*scale};
}

function silhouette(level){
 if(!silhouettes.has(level)){
  const url=new URL('./models/far/'+filename(level)+'.json',import.meta.url);
  silhouettes.set(level,fetch(url).then(response=>{
   if(!response.ok)throw Error('HTTP '+response.status);
   return response.json();
  }).then(({min,max,positions,colors,indices})=>{
   const {scale,centerX,centerY,z}=fit(level,min,max),geometry=new T.BufferGeometry();
   geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
   geometry.setAttribute('color',new T.Uint8BufferAttribute(colors,3,true));
   geometry.setIndex(indices);
   geometry.rotateY(Math.PI);
   geometry.scale(scale,scale,scale);
   geometry.translate(centerX*scale,-centerY*scale,z);
   geometry.computeVertexNormals();
   return geometry;
  }).catch(()=>null));
 }
 return silhouettes.get(level);
}

export function updateFighterReflections(intensity){
 light=intensity;
 for(const {asset} of assets.values())if(asset){
  for(const material of asset.materials)material.envMapIntensity=intensity;
 }
}

export function registerFighterVisual(root,detail,level,player,envMap,distant,lightAircraft){
 if(level<0||level>MAX_LEVEL)return;
 const builtIn=new T.Group();
 for(const part of [...detail.children])builtIn.add(part);
 builtIn.visible=false;
 detail.add(builtIn);
 visuals.set(root,{detail,builtIn,level,player,envMap,lightAircraft,builtInPlumes:root.userData.plumes});
 if(distant){
  const material=distant.children[0].material;
  distant.clear();
  root.userData.sensorGeometry=null;
  silhouette(level).then(geometry=>{
   if(!geometry)return;
   root.userData.sensorGeometry=geometry;
   distant.clear();
   distant.add(new T.Mesh(geometry,material));
   const visual=visuals.get(root);
   if(visual){visual.preview=new T.Mesh(geometry,material);detail.add(visual.preview)}
  });
 }
}

function mountAsset(visual,asset){
 const {level,detail}=visual;
 const model=new T.Group(), shell=asset.scene.clone();
 const {min,max}=asset.bounds,{scale,centerX,centerY,z}=fit(level,min.toArray(),max.toArray());
 const engine=hasPropeller(level)?null:nozzles[level-1];
 shell.rotation.y=Math.PI;
 shell.scale.setScalar(scale);
 shell.position.set(centerX*scale,-centerY*scale,z);
 model.name='tripo-'+filename(level);
 model.userData.surfaceFrame={scale,centerX,centerY,z};
 model.add(shell);
 if(level===18){
  const groups=[new T.Group(),new T.Group()],parts=[];
  shell.traverse(part=>{
   const n=/^tripo_part_(\d+)$/.exec(part.name);
   let slot=part.userData.wingSlot;
   if(n){const i=Number(n[1]);if([2,9,15,16,19,21,25].includes(i))slot=0;
    if([3,8,10,11,17,20].includes(i))slot=1}
   if(slot!==undefined)parts.push([part,slot]);
  });
  groups.forEach((g,i)=>{g.position.set((i?1:-1)*.34*scale,(.067-centerY)*scale,.23*scale+z);model.add(g)});
  for(const [part,i] of parts)groups[i].attach(part);
  model.userData.wings=groups;model.userData.sockets=[];
  shell.traverse(p=>{if(p.name==='carrier-wing-bulkhead')model.userData.sockets[p.userData.socketSlot]=p});
 }
 if(engine){
  exhaust(model,level,engine.flatMap(([y,end,radiusX,radiusY,xs])=>xs.map(x=>[
   -x*scale+shell.position.x,(y-centerY)*scale,-end*scale+z+.025,radiusX*scale,radiusY*scale
  ])));
 }
 model.visible=false;
 detail.add(model);
 visual.loaded=model;
 visual.propeller=shell.getObjectByName('propeller');
 visual.glass=[];
 shell.traverse(part=>{if(part.name==='cockpit-glass')visual.glass.push(part)});
}

function releaseAsset(visual){
 if(!visual.entry)return;
 if(visual.loaded)visual.detail.remove(visual.loaded);
 if(visual.preview)visual.preview.visible=true;
 visual.loaded=visual.propeller=visual.glass=null;
 visual.entry.refs--;
 visual.entry.used=performance.now();
 visual.entry=null;
 retireIdleAssets();
}

export function releaseFighterVisual(root){
 const visual=visuals.get(root);
 if(visual)releaseAsset(visual);
}

export function updateFighterVisual(root,distanceSquared,seated,propellerStep,brokenCanopy){
 const visual=visuals.get(root);
 if(!visual)return;
 const {player}=visual;
 if(visual.entry?.retryAt<=performance.now()){
  const failed=visual.entry,key=(player?'player:':'opponent:')+filename(visual.level);
  if(assets.get(key)===failed)assets.delete(key);
  releaseAsset(visual);
 }
 if(!visual.entry&&(player||root.visible&&distanceSquared<preloadDistance**2)){
  const entry=requestAsset(visual.level,player,visual.envMap,visual.lightAircraft);
  visual.entry=entry;
  entry.ready.then(asset=>{if(asset&&visual.entry===entry)mountAsset(visual,asset)});
 }else if(!player&&distanceSquared>releaseDistance**2&&visual.entry){
  releaseAsset(visual);
 }
 const useImported=Boolean(visual.loaded&&!seated&&(player||distanceSquared<detailedDistance**2));
 if(player)root.userData.modelLoadState=visual.loaded?'ready':visual.entry?.retryAt?'retry':'loading';
 if(visual.preview)visual.preview.visible=!useImported;
 if(visual.loaded)visual.loaded.visible=useImported;
 if(visual.propeller)visual.propeller.rotation.z+=propellerStep;
 if(visual.glass)for(const panel of visual.glass)panel.visible=!brokenCanopy;
 root.userData.plumes=useImported?visual.loaded.userData.plumes:null;
 root.userData.sockets=visual.loaded?.userData.sockets;
 root.userData.strikeWings=visual.loaded?.userData.wings;
 root.userData.surfaceFrame=useImported?visual.loaded.userData.surfaceFrame:null;
}
