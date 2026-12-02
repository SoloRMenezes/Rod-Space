import * as T from './vendor/three.js';
import {fuselageStations,models,wingStations} from './aircraft.mjs';
import {wingAt} from './surfaces.mjs';

const geometryByLevel=new Map();
const pulseTime={value:0};
const material=new T.ShaderMaterial({
 transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,uniforms:{pulseTime},
 vertexShader:`attribute vec2 arc;varying vec2 pulse;
  void main(){pulse=arc;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform float pulseTime;varying vec2 pulse;
  void main(){
   float flow=0.5+0.5*sin(pulse.x*14.0-pulseTime*22.0+pulse.y*4.3);
   float flicker=0.5+0.5*sin(floor(pulseTime*18.0)*2.91+pulse.y*6.9);
   float bright=pow(flow,3.0);
   vec3 color=mix(vec3(.07,.49,1.0),vec3(.67,.96,1.0),bright);
   gl_FragColor=vec4(color,(.20+.70*bright)*(.52+.48*flicker));
   #include <colorspace_fragment>
  }`,
});

function createGeometry(level){
 const positions=[],arcs=[],ribs=wingStations(models[level]),body=fuselageStations(level),span=models[level].span;
 let pathId=0;
 function trace(segments,pose){
  let last=pose(0);
  for(let i=1;i<=segments;i++){
   const fraction=i/segments,point=pose(fraction);
   positions.push(...last,...point);arcs.push((i-1)/segments,pathId,fraction,pathId);last=point;
  }
  pathId++;
 }
 const mix=(a,b,t)=>a+(b-a)*t;
 function hull(z,angle){
  const i=body.findIndex(station=>station[0]>=z),a=body[i-1],b=body[i],t=(z-a[0])/(b[0]-a[0]);
  return [(mix(a[1],b[1],t)+.05)*Math.cos(angle),(mix(a[2],b[2],t)+.05)*Math.sin(angle),z];
 }
 const nose=body[0][0];
 for(let band=0;band<7;band++){
  trace(19,t=>{
   const angle=band*Math.PI*2/7+.18*Math.sin(t*31+band)+.12*Math.sin(t*83+band);
   return hull(mix(nose+.27+band*.19,4.80-band*.12,t),angle);
  });
 }
 for(const side of [-1,1])for(const surface of [-.147,.092])for(let path=0;path<3;path++){
  trace(13,t=>{
   const x=mix(.84+path*.26,span*(.80+.05*path),t);
   const chord=.23+.24*path+.085*Math.sin(t*29+path)+.055*Math.sin(t*76+path);
   return [x*side,surface,wingAt(ribs,x,chord)];
  });
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('arc',new T.Float32BufferAttribute(arcs,2));
 return geometry;
}

function podCurrent({scale,centerX,centerY,z}){
 const positions=[],arcs=[];
 const mount=(x,y,long)=>[(centerX-x)*scale,(y-centerY)*scale,z-long*scale];
 let id=0;
 function trace(count,point){
  let a=point(0);
  for(let i=1;i<=count;i++){
   const b=point(i/count);
   positions.push(...a,...b);arcs.push((i-1)/count,id,i/count,id);a=b;
  }
  id++;
 }
 for(const side of [-1,1])for(let i=0;i<5;i++){
  trace(24,t=>mount(side*(.345+(.107-i*.012)*Math.cos(t*6.28)),
   .047+i*.014+.006*Math.sin(t*84+i),-.213+(.219-i*.012)*Math.sin(t*6.28)));
  trace(15,t=>mount(side*(.052+i*.008+.011*Math.sin(t*28+i)),
   .113+.023*Math.sin(t*Math.PI)+.007*Math.cos(t*37+i),-.35+t*.62));
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('arc',new T.Float32BufferAttribute(arcs,2));
 return geometry;
}

// Clip only this aircraft's exterior. Shared fleet materials must stay untouched.
export function cloakSweep(mesh,progress){
 let state=mesh.userData.cloakSweep;
 if(progress<=0){
  if(state){for(const [part,original,clone] of state.parts){part.material=original;clone.dispose()}delete mesh.userData.cloakSweep}
  return;
 }
 if(!state){
  state={plane:new T.Plane(),parts:[]};mesh.userData.cloakSweep=state;
  mesh.traverseVisible(part=>{
   const original=part.material;
   if(!part.isMesh||!original?.isMeshStandardMaterial)return;
   const clone=original.clone();clone.onBeforeCompile=original.onBeforeCompile;clone.customProgramCacheKey=original.customProgramCacheKey;
   clone.clippingPlanes=[state.plane];part.material=clone;state.parts.push([part,original,clone]);
  });
 }
 const normal=state.plane.normal.set(0,0,1).applyQuaternion(mesh.quaternion);
 state.plane.constant=-normal.dot(mesh.position)+10-20*progress;
}

export function updateCloakCurrent(mesh,level,active,time){
 let current=mesh.userData.cloakCurrent;
 const frame=mesh.userData.surfaceFrame,key=frame?'asset-'+level:level;
 if(current&&current.userData.geometryKey!==key){current.removeFromParent();current=null;mesh.userData.cloakCurrent=null}
 if(!current&&active){
  if(!geometryByLevel.has(key))geometryByLevel.set(key,frame&&level===18?podCurrent(frame):createGeometry(level));
  current=new T.LineSegments(geometryByLevel.get(key),material);current.userData.geometryKey=key;
  current.name='lock-break-current';current.renderOrder=8.5;
  mesh.add(current);mesh.userData.cloakCurrent=current;
 }
 if(current)current.visible=active;
 if(active)pulseTime.value=time;
}

const fieldGeometry=new T.SphereGeometry(1,28,16);
const fieldMaterial=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,uniforms:{pulseTime},
 vertexShader:`varying vec3 local;varying float rim;void main(){
  local=position;vec4 view=modelViewMatrix*vec4(position,1.0);
  rim=1.0-abs(dot(normalize(normalMatrix*normal),normalize(view.xyz)));
  gl_Position=projectionMatrix*view;
 }`,
 fragmentShader:`varying vec3 local;varying float rim;uniform float pulseTime;void main(){
  float band=pow(.5+.5*sin(local.z*12.-pulseTime*9.),8.);
  gl_FragColor=vec4(.24,.62,1.,pow(clamp(rim,0.,1.),2.9)*(.008+.019*band));
  #include <colorspace_fragment>
 }`});
export function updateRingShield(mesh,active,time){
 let shield=mesh.userData.ringShield;
 if(!shield&&active){
  shield=new T.Mesh(fieldGeometry,fieldMaterial);shield.scale.set(models[16].span*1.04,3.25,7.15);
  shield.renderOrder=8.5;mesh.add(shield);mesh.userData.ringShield=shield;
 }
 if(shield)shield.visible=active;
 if(active)pulseTime.value=time;
}

const redPhase=new T.ShaderMaterial({
 transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:'varying vec3 n; varying vec3 eye; void main(){vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; eye=-p.xyz; gl_Position=projectionMatrix*p;}',
 fragmentShader:'varying vec3 n; varying vec3 eye; void main(){float rim=pow(1.-abs(dot(normalize(n),normalize(eye))),1.8); gl_FragColor=vec4(1.,.018+.12*rim,.027,.12+.7*rim);}'
});
export function phaseAppearance(root,active){
 const previous=root.userData.phaseParts;
 if(!active){
  if(previous){for(const [mesh,material] of previous)mesh.material=material;delete root.userData.phaseParts}
  return;
 }
 if(previous)return;
 const parts=[];
 root.traverseVisible(mesh=>{
  if(mesh.isMesh&&mesh.material?.isMeshStandardMaterial){parts.push([mesh,mesh.material]);mesh.material=redPhase}
 });
 if(parts.length)root.userData.phaseParts=parts;
}
