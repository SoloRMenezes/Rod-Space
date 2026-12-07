import * as T from './vendor/three.js';
import {wingAt,splitPanel} from './surfaces.mjs';
export {updateSurfaces} from './surfaces.mjs';
import {canopyShape,frameDesign,fuselageStations,hasPropeller,wingStations} from './aircraft.mjs';
import {atmosphere} from './weather.mjs';
import {environmentAt} from './environment.mjs';
import {energyStyle,loadouts} from './weapons.mjs?v=20261207-shield';
import {buildLandscape} from './landscape.mjs?v=20261207-cover';
import {models} from './sim.mjs?v=20261207-shield';
import {wingPaint,fuselagePaint,exhaust} from './finish.mjs';
import {registerFighterVisual,updateFighterReflections,warmFighter} from './fighter-meshes.mjs?v=20261207-cover';
export {T};
let reflections,lightAircraft;
function metalSky(){
 if(reflections)return reflections;
 const faces=Array.from({length:6},(_,i)=>{const cv=document.createElement('canvas');cv.width=cv.height=64;const ctx=cv.getContext('2d'),grad=ctx.createLinearGradient(0,0,0,64);
  if(i===2){grad.addColorStop(0,'#7fa6c2');grad.addColorStop(1,'#c4d5de')}
  else if(i===3){grad.addColorStop(0,'#53695f');grad.addColorStop(1,'#858c79')}
  else{for(const [y,c] of [[0,'#6994b5'],[.38,'#c9d7d6'],[.48,'#f5e7cd'],[.52,'#74897c'],[1,'#465b56']])grad.addColorStop(y,c)}
  ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);return cv});
 reflections=new T.CubeTexture(faces);reflections.colorSpace=T.SRGBColorSpace;reflections.needsUpdate=true;return reflections
}
const reflectionLight={value:1};
function mat(c){
 const material=new T.MeshPhongMaterial({color:c,specular:0x758388,shininess:55,flatShading:true,side:T.DoubleSide,
  envMap:metalSky(),combine:T.MixOperation,reflectivity:c===0x405f70?.55:.14});
 material.onBeforeCompile=shader=>{
  shader.uniforms.capeReflectionLight=reflectionLight;
  shader.fragmentShader='uniform float capeReflectionLight;\n'+shader.fragmentShader.replace('#include <envmap_fragment>',
   T.ShaderChunk.envmap_fragment.replaceAll('specularStrength * reflectivity','specularStrength * reflectivity * capeReflectionLight'));
 };
 return material
}
const cache=new Map();
function material(c){if(!cache.has(c))cache.set(c,mat(c));return cache.get(c)}
function skin(color,map){
 const key=color+'-'+map.uuid;
 if(!cache.has(key)){const m=mat(color);m.map=map;m.flatShading=false;cache.set(key,m)}
 return cache.get(key)
}
const cube=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(1,10,6),cylinder=new T.CylinderGeometry(1,1,1,12),cone=new T.ConeGeometry(1,1,7);
function mesh(parent,g,c,x,y,z,sx=1,sy=1,sz=1){let m=new T.Mesh(g,material(c));m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m}
function plate(coords,thick){let sh=new T.Shape();coords.forEach(([x,z],i)=>i?sh.lineTo(x,-z):sh.moveTo(x,-z));sh.closePath();let g=new T.ExtrudeGeometry(sh,{depth:thick,bevelEnabled:false});g.rotateX(-Math.PI/2);return g}
const liveries=[0xce473b,0x326c93,0xbc8e32,0x3e8479];
const glassGeometry=new T.SphereGeometry(1,24,14),seamMat=new T.LineBasicMaterial({color:0x39484a,transparent:true,opacity:.31});
let glass;
const energyMaterials=new Map();
function aircraftLight(mesh,style){
 if(!energyMaterials.has(style))energyMaterials.set(style,new T.MeshBasicMaterial({color:energyStyle[style].color,toneMapped:false}));
 mesh.material=energyMaterials.get(style);return mesh;
}
function fitCanopy(mesh){
 const {x,y,z,rx,ry,rz}=canopyShape;
 mesh.position.set(x,y,z);mesh.scale.set(rx,ry,rz);return mesh
}
function proceduralPlane(level,variant){
 if(!glass){glass=mat(0x345264);glass.flatShading=false;glass.reflectivity=.42;glass.shininess=115}
 const root=new T.Group(),model=models[level],{color:body,span}=model,trim=liveries[variant%4],jet=!hasPropeller(level);
 const design=frameDesign(level),nose=design.nose??5.8;
 const ribs=wingStations(model);
 const cut=splitPanel(ribs,span*.43,span*.94,.64);
 function wingGeometry(points,thickness){
  const shape=plate(points,thickness),positions=shape.attributes.position,uv=shape.attributes.uv;
  for(let i=0;i<positions.count;i++){
   const x=positions.getX(i),z=positions.getZ(i),front=wingAt(ribs,x,0),back=wingAt(ribs,x,1);
   uv.setXY(i,(x-ribs[0][0])/(span-ribs[0][0]),1-(z-front)/(back-front))
  }
  return shape
 }
 const wing=wingGeometry(cut.fixed,.18),aileron=wingGeometry(cut.flap,.135).translate(-cut.inner,0,-cut.z0);
 const rig={parts:[],previous:false,tailless:model.tailless};root.userData.surfaces=rig;
 function trailing(geometry,surfaceMaterial,section,side,y,kind){
  const part=new T.Mesh(geometry,surfaceMaterial);
  part.position.set(side*section.inner,y,section.z0);part.scale.x=side;root.add(part);
  const axis=new T.Vector3(section.outer-section.inner,0,side*(section.z1-section.z0)).normalize();
  rig.parts.push({mesh:part,axis,side,kind,angle:0})
 }
 const tailRibs=model.wing==='diamond'?[[.45,2.62,4.48],[2.48,3.66,4.95],[3.10,3.94,3.97]]:[[0,2.85,4.55],[2.5,3.75,4.42]];
 const tailSection=model.tailless?null:splitPanel(tailRibs,.38+(model.wing==='diamond'?.24:0),2.46,.58);
 const stabilizer=tailSection&&plate(tailSection.fixed,.11);
 const elevator=tailSection&&plate(tailSection.flap,.085).translate(-tailSection.inner,0,-tailSection.z0);
 // Longitudinal fuselage stations, with a narrow nose and tapering aft section.
 const stations=fuselageStations(level);
 const v=[],idx=[],hullUV=[],segments=20;
 for(const [z,width,height] of stations)for(let j=0;j<=segments;j++){
  const a=j*Math.PI*2/segments;v.push(Math.cos(a)*width,Math.sin(a)*height,z);hullUV.push((z+nose)/(nose+5.25),j/segments)
 }
 for(let i=0;i<stations.length-1;i++)for(let j=0;j<segments;j++){
  const a=i*(segments+1)+j,b=a+segments+1;idx.push(a,a+1,b,a+1,b+1,b)
 }
 const hull=new T.BufferGeometry();hull.setAttribute('position',new T.Float32BufferAttribute(v,3));hull.setAttribute('uv',new T.Float32BufferAttribute(hullUV,2));hull.setIndex(idx);hull.computeVertexNormals();
 root.add(new T.Mesh(hull,skin(body,fuselagePaint())));
 for(const side of [-1,1]){
  const panel=new T.Mesh(wing,skin(body,wingPaint(level,side)));panel.position.y=-.12;panel.scale.x=side;root.add(panel);
  trailing(aileron,panel.material,cut,side,-.08,'aileron');
  const band=span*.84,edge=band+.21;
  mesh(root,plate([[band,wingAt(ribs,band,.02)],[edge,wingAt(ribs,edge,.02)],[edge,wingAt(ribs,edge,.52)],[band,wingAt(ribs,band,.60)]],.012),trim,0,.062,0,side,1,1);
  if(tailSection){
   mesh(root,stabilizer,body,0,.12,0,side,1,1);trailing(elevator,material(body),tailSection,side,.14,'elevator')
  }
  if(model.twinEngine)mesh(root,sphere,0x687983,side*.82,-.04,1,.51,.49,3.65);
  for(const pod of design.pods??[]){
   if(level>=20)mesh(root,cone,body,side*pod.x,pod.y,pod.z,pod.rx,pod.rz*2,pod.ry).rotation.x=-Math.PI/2;
   else mesh(root,sphere,body,side*pod.x,pod.y,pod.z,pod.rx,pod.ry,pod.rz);
   if(pod.light)aircraftLight(mesh(root,sphere,body,side*pod.x,pod.y+.10,pod.z-.62*pod.rz,pod.rx*.55,.13,pod.rx*.68),model.energy);
  }
  if(model.canard)mesh(root,plate([[0,-3.5],[2,-2.8],[1.8,-2.45],[0,-2.7]],.1),body,0,.22,0,side*(model.tailless?1.32:1),1,1);
  if(model.wing==='naval'||model.wing==='carrier'){
   const fold=model.wing==='naval'?4.6:4.92,front=wingAt(ribs,fold,.05),back=wingAt(ribs,fold,.95);
   mesh(root,cube,0x4d5d66,side*fold,.082,(front+back)/2,.065,.028,back-front)
  }
  if(model.energy){
   const start=span*(model.emitter ? .32 : .19),end=span*(model.emitter??.56);
   const light=plate([[start,wingAt(ribs,start,.18)],[end,wingAt(ribs,end,.18)],[end,wingAt(ribs,end,.25)],[start,wingAt(ribs,start,.24)]],.021);
   mesh(root,light,energyStyle[model.energy].color,0,.071,0,side,1,1);
   aircraftLight(mesh(root,cylinder,body,side*.82,-.04,4.76,.22,.035,.22),model.energy).rotation.x=Math.PI/2;
  }
 }
 if(design.disc){
  mesh(root,cylinder,body,0,.39,1.56,design.disc,.41,design.disc);
  const ring=new T.TorusGeometry(design.disc*.83,.044,5,24).rotateX(-Math.PI/2);
  aircraftLight(mesh(root,ring,body,0,.61,1.56),model.energy);
 }
 if(model.spine)mesh(root,sphere,body,0,.62,1.46,.45,.47,2.62);
 function fin(x,lean){
 const vertices=[0,0,2.1,0,2.15,4.22,0,2,4.85,0,1.62,4.85,0,1.62,4.49,0,0,4.39],fg=new T.BufferGeometry();
 fg.setAttribute('position',new T.Float32BufferAttribute(vertices,3));fg.setIndex([0,1,4,1,2,4,2,3,4,0,4,5]);fg.computeVertexNormals();
 const m=mesh(root,fg,body,x,.26,0,1,design.fin??1,1);m.rotation.z=lean;
 const rudderGeom=new T.BufferGeometry();rudderGeom.setAttribute('position',new T.Float32BufferAttribute([0,0,.01,0,1.61,.11,0,1.61,.46,0,0,.46],3));rudderGeom.setIndex([0,1,2,0,2,3]);rudderGeom.computeVertexNormals();
 const rudder=mesh(m,rudderGeom,body,0,0,4.39);rig.parts.push({mesh:rudder,axis:new T.Vector3(0,1.62,.10).normalize(),kind:'rudder',side:0,angle:0});
 const tip=new T.BufferGeometry();tip.setAttribute('position',new T.Float32BufferAttribute([0,1.72,3.79,0,2.15,4.22,0,2,4.85,0,1.62,4.85],3));tip.setIndex([0,1,2,0,2,3]);tip.computeVertexNormals();
 const colored=material(trim),accent=colored.clone();accent.onBeforeCompile=colored.onBeforeCompile;accent.polygonOffset=true;accent.polygonOffsetFactor=-2;accent.polygonOffsetUnits=-1;m.add(new T.Mesh(tip,accent));
 let spine=mesh(root,sphere,body,x,.69,3.78,.14,.63,1.1);spine.rotation.z=lean}
 if(model.finOffset){const cant=model.finCant??.25;fin(-model.finOffset,cant);fin(model.finOffset,-cant)}else fin(0,0);
 const canopy=fitCanopy(new T.Mesh(glassGeometry,glass));root.add(canopy);root.userData.canopies=[canopy];
 const crossbar=mesh(root,cube,body,0,1.02,-.9,1.17,.13,.12);
 root.userData.exterior=[crossbar];
 if(!jet){let prop=new T.Group();root.add(prop);prop.position.z=-4.85;for(let i=0;i<3;i++){let blade=mesh(prop,cube,0x3b4341,Math.sin(i*2.094)*.92,Math.cos(i*2.094)*.92,0,.17,1.84,.08);blade.rotation.z=-i*2.094}root.userData.prop=prop;mesh(root,sphere,trim,0,0,-4.98,.42,.42,.5)}
 else if(model.twinEngine){for(const side of [-1,1])mesh(root,cylinder,0x343e45,side*.82,-.04,4.48,.34,.49,.34).rotation.x=Math.PI/2}
 else mesh(root,cylinder,0x343e45,0,.01,5.05,.33,.4,.33).rotation.x=Math.PI/2;
 // External missiles follow the same loadout as the flight computer.
 if(loadouts[level][1]?.kind==='guided'&&!model.internalBay)for(const side of [-1,1]){
  const x=side*3.02,z=wingAt(ribs,Math.abs(x),.42);
  mesh(root,cube,0x667178,x,-.24,z,.15,.35,.72);
  mesh(root,sphere,0xcbd1c6,x,-.48,z,.19,.19,1.22);
  mesh(root,plate([[-.41,.78],[0,.28],[.41,.78],[0,.93]],.07),0x81908f,x,-.46,z);
  mesh(root,sphere,0x536f70,x,-.48,z-1.02,.15,.15,.21);
 }
 if(!jet){
  for(let k=0;k<3;k++){let band=new T.Mesh(new T.TorusGeometry(.68-k*.065,.018,4,18),material(0x53656b));band.position.z=-3.6-k*.32;root.add(band)}
 }else{
  const recessed=model.recessedIntake||model.internalBay;
  for(const side of [-1,1]){const intake=mesh(root,sphere,0x33464a,side*(recessed?.72:.83),.02,-1.55,recessed?.15:.23,recessed?.20:.34,.79);intake.rotation.z=side*.22;
   mesh(root,cube,0x465355,side*.74,.12,-2.35,.10,.12,.61)}
 }
 // Small structural details survive the chase view without texture maps.
 for(let side of [-1,1]){
 if(level<=2){let mount=mesh(root,cube,0x4a5254,side*.69,-.63,.15,.13,.65,.16);mount.rotation.z=side*.17;mesh(root,sphere,0x333b3d,side*.76,-.99,.15,.16,.37,.37)}
 }
 for(let z of [-2.1,-.8]){let arch=new T.Mesh(new T.TorusGeometry(.58,.037,5,16,Math.PI),material(0xadb7b6));arch.position.set(0,.89,z);root.add(arch);root.userData.exterior.push(arch)}
 for(let part of root.children)if(part.isMesh&&part.geometry!==glassGeometry&&part.geometry!==hull&&part.geometry!==sphere&&part.geometry!==cube){let lines=new T.LineSegments(new T.EdgesGeometry(part.geometry,38),seamMat);part.add(lines)}
 if(jet)exhaust(root,level,(model.twinEngine?[-.82,.82]:[0]).map(x=>[x,x===0?.01:-.04,x===0?5.25:4.74,.30]));
 return root}
export function plane(level=1,variant=0){
 const root=proceduralPlane(level,variant);
 registerFighterVisual(root,root,level,true,metalSky(),null,lightAircraft);
 return root
}
const silhouettes=new Map();
const distanceMaterial=new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide});
export function opponent(level,variant){
 const detailed=proceduralPlane(level,variant),key=level+':'+variant;
 if(!silhouettes.has(key)){
  detailed.updateMatrixWorld(true);
  const vertices=[],colors=[],point=new T.Vector3();
  detailed.traverse(part=>{
   if(!part.isMesh||part.userData.transient||detailed.userData.canopies.includes(part))return;
   const {position}=part.geometry.attributes,index=part.geometry.index;
   const count=index?index.count:position.count;
   for(let i=0;i<count;i++){
    point.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(part.matrixWorld);
    vertices.push(point.x,point.y,point.z);
    const c=part.material.color;colors.push(c.r,c.g,c.b)
   }
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();silhouettes.set(key,g)
 }
 const distant=new T.Group(),canopy=fitCanopy(new T.Mesh(sphere,glass));
 distant.add(new T.Mesh(silhouettes.get(key),distanceMaterial),canopy);
 const lod=new T.LOD();lod.addLevel(detailed,0);lod.addLevel(distant,125,.1);
 lod.userData.canopies=[...detailed.userData.canopies,canopy];
 lod.userData.sensorGeometry=silhouettes.get(key);
 lod.userData.surfaces=detailed.userData.surfaces;lod.userData.prop=detailed.userData.prop;lod.userData.plumes=detailed.userData.plumes;
 registerFighterVisual(lod,detailed,level,false,metalSky(),distant,lightAircraft);
 return lod
}
export function preloadFighter(level){warmFighter(level,metalSky(),lightAircraft)}
export function world(canvas){const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.outputColorSpace=T.SRGBColorSpace;
 let scene=new T.Scene(),camera=new T.PerspectiveCamera(57,1,.35,22000);scene.background=new T.Color(0x84c9f0);scene.fog=new T.FogExp2(0xc1dce6,.000089);
 const ambient=new T.HemisphereLight(0xc5def9,0x948476,.98);
 const sunlight=new T.DirectionalLight(0xffe0ae,3.08),moonlight=new T.DirectionalLight(0xaabfff,.13);
 scene.add(ambient,sunlight,moonlight);
 const weather=atmosphere(scene,sunlight.color);
 lightAircraft=weather.lightAircraft;
 const updateRegions=buildLandscape(scene,weather.lightTerrain,weather.elevation);
 for(const object of scene.children){
  if(!object.isLight&&object.renderOrder!==6&&object.renderOrder!==7){object.updateMatrixWorld(true);object.matrixAutoUpdate=false;object.matrixWorldAutoUpdate=false}
 }
 const maxRatio=renderer.getPixelRatio();
 let frameTime=0,frameCount=0,fastWindows=0;
 function budget(dt){
  if(document.hidden||dt<=0||dt>.18)return;
  frameTime+=dt;frameCount++;
  if(frameTime<1.5||frameCount<12)return;
  const average=frameTime/frameCount,ratio=renderer.getPixelRatio();
  fastWindows=average<.018?fastWindows+1:0;
  let next=ratio;
  if(average>.029)next=Math.max(Math.min(.7,maxRatio),ratio*.84);
  if(fastWindows>=4){next=Math.min(maxRatio,ratio+.1);fastWindows=0}
  if(Math.abs(ratio-next)>.02)renderer.setPixelRatio(next);
  frameCount=0;frameTime=0
 }

 const daySky=new T.Color(0xc5def9),nightSky=new T.Color(0x82a7dc),visionSky=new T.Color(0x7bf6a6);
 const midday=new T.Color(0xfff3e1),sunset=new T.Color(0xffbf89),dawnSky=new T.Color(0xa3bcdf);
 function updateLandscape(position,time,seconds=time,conditions=environmentAt(seconds),optic=null,diveView=null){
  const {sun,daylight,goldenHour,direct,clouds,storm,moonless=0,nightLight=1}=conditions;
  const flash=weather.update(position,time,seconds,conditions,optic,diveView);
  sunlight.position.set(sun.x,sun.y,sun.z);
  sunlight.color.copy(midday).lerp(sunset,goldenHour*.92);
  sunlight.intensity=(3.65+1.00*goldenHour)*direct;
  moonlight.position.copy(sunlight.position).negate();
  const gain=optic?.type==='lowlight'?optic.gain:0;
  moonlight.intensity=(.13*(1-moonless)+gain*.31)*(1-daylight)*(1-.68*clouds);
  ambient.color.copy(nightSky).lerp(daySky,daylight).lerp(dawnSky,goldenHour*.63);
  if(gain)ambient.color.lerp(visionSky,.68);
  const ambientNight=.11*(.78+.22*nightLight);
  ambient.intensity=(.00038+ambientNight*(1-daylight)+(.78-.24*direct)*daylight)*(1-.26*storm)+gain*1.8*(1-daylight)*(1-.50*clouds)+flash*.98;
  reflectionLight.value=Math.min(1,.0008+.16*nightLight*(1-daylight)+daylight*(.74+.14*clouds)+gain*.38+flash*.6);
  updateFighterReflections(reflectionLight.value);
  updateRegions(position,time,conditions,optic)
 }
 const resize=()=>{renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()};resize();addEventListener('resize',resize);return {renderer,scene,camera,updateLandscape,budget,observeWater:weather.observeWater,skimWater:weather.skimWater,resetWater:weather.resetWater}}
