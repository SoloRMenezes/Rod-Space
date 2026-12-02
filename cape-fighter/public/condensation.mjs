import * as T from './vendor/three.js';
import {SOUND_SPEED,models} from './aircraft.mjs';
import {coast} from './geography.mjs';

export function condensationStrength(speed,position,weather={}){
 const mach=speed/SOUND_SPEED;
 const transonic=T.MathUtils.smoothstep(mach,.90,.99)*(1-T.MathUtils.smoothstep(mach,1.035,1.18));
 if(transonic<=0)return 0;
 const marine=(1-T.MathUtils.smoothstep(position.y,180,845))*
  (1-T.MathUtils.smoothstep(coast(position.z)-position.x,1500,5400));
 const humidLayer=T.MathUtils.smoothstep(position.y,1110,1320)*
  (1-T.MathUtils.smoothstep(position.y,1760,1930))*.82;
 const humidity=Math.min(.94,.23+.44*(weather.clouds??0)+.20*(weather.fog??0)+.24*(weather.rain??0));
 return transonic*Math.max(humidity,marine,humidLayer)
}

// Integrate a soft density field back to front. Each slice depth-tests against the aircraft.
function envelope(){
 const layers=20,positions=[],indices=[];
 for(let i=0;i<layers;i++){
  const z=((i+.5)/layers*2-1)*1.12,start=i*4;
  positions.push(-1.12,-1.12,z, 1.12,-1.12,z, 1.12,1.12,z, -1.12,1.12,z);
  indices.push(start,start+1,start+2,start,start+2,start+3)
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setIndex(indices);return geometry
}
const vertexShader=`
 varying vec3 localPos;
 void main(){
  vec3 right=normalize(modelViewMatrix[0].xyz),up=normalize(modelViewMatrix[1].xyz),aft=normalize(modelViewMatrix[2].xyz);
  localPos=vec3(dot(position,right),dot(position,up),dot(position,aft));
  gl_Position=projectionMatrix*vec4(modelViewMatrix[3].xyz+position*length(modelViewMatrix[0].xyz),1.);
 }`;
const fragmentShader=`
 uniform float time,amount,day,direct;uniform vec3 sunlight;
 varying vec3 localPos;
 void main(){
  vec3 p=localPos;
  float radial=length(p.xy*vec2(1.,1.16));
  if(radial>1.10||abs(p.z)>.77)discard;
  float drift=time*.8;
  float billow=.46*sin(p.x*6.+p.y*4.+drift)*sin(p.y*6.-p.z*7.-drift)
              +.31*sin(p.y*10.+p.z*4.-drift)*sin(p.x*9.+drift*.7)
              +.16*sin(p.x*19.-p.y*13.+drift*1.6);
  float r=radial+.055*billow;
  float front=-.46+.72*r+.038*billow;
  float axial=p.z-front;
  float boundary=smoothstep(-.17,.11,axial)*(1.-smoothstep(.10,.52,axial));
  float density=boundary*(1.-smoothstep(.70,1.05,r))*(.23+.82*smoothstep(.12,.59,r));
  if(density<.003)discard;
  vec3 n=normalize(vec3(p.xy,-.45));
  float sun=dot(n,sunlight);
  float shade=clamp(.22+.39*sun*direct+.33*smoothstep(.22,.85,r)+.10*billow,0.,1.);
  vec3 tint=mix(vec3(.22,.27,.34),vec3(1.,.98,.94),shade)*mix(.09,1.,day);
  float alpha=1.-exp(-density*amount*.43);
  gl_FragColor=vec4(tint,alpha);
  #include <colorspace_fragment>
 }`;
export function condensation(){
 const geometry=envelope(),active=new Map(),time={value:0},inverse=new T.Quaternion();
 function remove(id,entry){
  entry.veil.removeFromParent();entry.veil.material.dispose();active.delete(id)
 }
 function update(planes,meshes,camera,ownInSeat,clock,dt,visibility=1,weather={}){
  time.value=clock;
  const remaining=new Set(active.keys());
  for(const plane of planes){
   const carrier=meshes.get(plane.id);
   let entry=active.get(plane.id);
   remaining.delete(plane.id);
   if(!carrier?.visible||plane.dead||plane.id===ownInSeat||carrier.position.distanceToSquared(camera.position)>450**2){
    if(entry)remove(plane.id,entry);
    continue
   }
   if(entry&&entry.veil.parent!==carrier){remove(plane.id,entry);entry=null}
   const strength=plane.level>=2?condensationStrength(plane.speed,carrier.position,weather):0;
   if(!entry&&strength>.04){
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.FrontSide,
     vertexShader,fragmentShader,uniforms:{time,amount:{value:0},sunlight:{value:new T.Vector3()},day:{value:1},direct:{value:1}}});
    const veil=new T.Mesh(geometry,material);
    veil.frustumCulled=false;veil.renderOrder=8.4;
    const span=models[plane.level].span;veil.scale.setScalar(span*1.17);veil.position.z=span*.28;
    carrier.add(veil);entry={veil,amount:0};active.set(plane.id,entry)
   }
   if(entry){
    entry.amount+=(strength-entry.amount)*(-Math.expm1(-dt*(strength>entry.amount?16:8)));
    const u=entry.veil.material.uniforms,sun=weather.sun;
    u.amount.value=entry.amount*visibility;
    carrier.getWorldQuaternion(inverse).invert();
    u.sunlight.value.set(sun?.x??0,sun?.y??1,sun?.z??0).applyQuaternion(inverse);u.day.value=weather.daylight??1;u.direct.value=weather.direct??1;
    if(entry.amount<.013&&strength<.04)remove(plane.id,entry)
   }
  }
  for(const id of remaining)remove(id,active.get(id))
 }
 return {update,reset(){for(const [id,entry] of active)remove(id,entry)}}
}
