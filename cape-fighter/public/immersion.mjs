import * as T from './vendor/three.js';
import {flightVelocity} from './sim.mjs?v=20261207-shield';
import {ground} from './geography.mjs';

const unit=x=>Math.min(1,Math.max(0,x));
const approach=(a,b,dt,rate)=>a+(b-a)*(-Math.expm1(-dt*rate));

// Sample authoritative motion. A bank angle alone does not measure a load.
export class FlightLoad{
 reset(){this.last=null;this.strain=0;this.buffet=0;this.skim=0;this.proximity=0;this.acceleration=0}
 constructor(){this.reset()}
 sample(p,t,rolling){
  const v=flightVelocity(p),speed=Math.hypot(...v),floor=ground(p.x,p.z);
  const height=Math.max(0,p.y-Math.max(0,floor));
  const last=this.last,dt=t-(last?.t??t);
  if(p.dead||!last||last.level!==p.level||last.life!==p.deaths||dt<=0||dt>.45||
     Math.hypot(p.x-last.x,p.y-last.y,p.z-last.z)>dt*(speed+500)+90)this.reset();
  else{
   const relativeAcceleration=(speed-last.speed)/(dt*Math.max(24,last.speed*.27));
   this.acceleration=approach(this.acceleration,Math.max(-1,Math.min(1,relativeAcceleration)),dt,4);
   const cp=Math.cos(p.pitch),sp=Math.sin(p.pitch),cb=Math.cos(p.bank),sb=Math.sin(p.bank);
   const up=[-Math.cos(p.yaw)*sb+Math.sin(p.yaw)*sp*cb,cp*cb,Math.sin(p.yaw)*sb+Math.cos(p.yaw)*sp*cb];
   // Subtract tangential acceleration so throttle changes cannot trigger high-G blur.
   const delta=v.map((n,i)=>n-last.v[i]),dir=v.map(n=>n/Math.max(1,speed));
   const along=delta.reduce((sum,n,i)=>sum+n*dir[i],0);
   const normal=delta.reduce((sum,n,i)=>sum+(n-along*dir[i])*up[i],0)/dt;
   const load=rolling||p.y<0?0:unit((normal/9.81+up[1]-2.5)/4.8);
   this.buffet=approach(this.buffet,load,dt,load>this.buffet?8:4);
   const sustained=unit((this.buffet-.32)/.68);
   this.strain=approach(this.strain,sustained,dt,sustained>this.strain?.62:1.3);

  }
  if(p.dead)return;
  this.proximity=unit(1-height/210)*unit((speed-68)/165);
  this.skim=floor<0&&p.y>=0?this.proximity**1.25:0;
  this.last={t,v,speed,life:p.deaths,level:p.level,x:p.x,y:p.y,z:p.z};
 }
}

export function edgeMotionBlur(){
 const uniforms={source:{value:null},depthMap:{value:null},cameraRange:{value:new T.Vector2()},
  aim:{value:new T.Vector2(.5,.5)},flutter:{value:new T.Vector2()},pace:{value:0},
  pixel:{value:new T.Vector2()},strain:{value:0},travel:{value:new T.Vector3()},focal:{value:new T.Vector2()},strength:{value:0},lock:{value:new T.Vector2(-2,-2)},inverseProjection:{value:new T.Matrix4()},orientation:{value:new T.Matrix3()},alt:{value:0}};
 const mat=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 vUv;uniform sampler2D source,depthMap;uniform vec2 cameraRange,lock,aim,flutter;uniform float pace;
   uniform mat4 inverseProjection;uniform mat3 orientation;uniform vec3 travel;uniform vec2 focal;uniform vec2 pixel;uniform float strength,strain,alt;
   void main(){
    vec2 offset=vUv-.5;float edge=smoothstep(.13,.49,length(offset));
    float z=texture2D(depthMap,vUv).r,n=cameraRange.x,f=cameraRange.y;
    float metres=n*f/(f-z*(f-n));
    vec4 farPoint=inverseProjection*vec4(vUv*2.-1.,1.,1.);
    vec3 ray=orientation*normalize(farPoint.xyz);
    float sea=ray.y<-.001&&alt>0.?alt/(-ray.y):f;
    float depth=min(metres,sea);
    float nearScene=max(1.-smoothstep(230.,1100.,depth),.68*(1.-smoothstep(1800.,6200.,depth)));
    float ownHull=(1.-smoothstep(28.,45.,metres))*(1.-smoothstep(.14,.28,abs(offset.x)));
    float periphery=edge*smoothstep(.055,.105,distance(vUv,lock))*smoothstep(.07,.17,distance(vUv,aim));
    float mask=periphery*(1.-ownHull)*smoothstep(3.,7.,metres);
    // A slight stretch along each edge keeps the apparent vibration local to the periphery.
    vec2 wobble=flutter+vec2(offset.x*flutter.y,-offset.y*flutter.x)*.8;
    vec2 uv=clamp(vUv+wobble*mask*pixel,0.,1.);
    vec3 color=texture2D(source,uv).rgb;
    if(mask*max(strength,pace)>.008){
     vec2 flow=(-travel.xy*focal*.5-offset*travel.z)/max(8.,depth);
     vec2 displacement=flow*.030*nearScene*strength/pixel;
     // Express shutter travel as a fraction of image height so it reads at any rendering resolution.
     float imageHeight=1./pixel.y;
     float shutter=min(length(displacement),imageHeight*.034);
     vec2 radial=offset/pixel;
     vec2 direction=length(displacement)>.05?normalize(displacement):radial/max(1.,length(radial));
     vec2 stride=direction*max(shutter,imageHeight*.023*pace)*mask*pixel;
     vec2 sampleMin=pixel*.5,sampleMax=1.-sampleMin;
     color=color*.23+texture2D(source,clamp(uv-stride*.17,sampleMin,sampleMax)).rgb*.21
                    +texture2D(source,clamp(uv-stride*.37,sampleMin,sampleMax)).rgb*.19
                    +texture2D(source,clamp(uv-stride*.59,sampleMin,sampleMax)).rgb*.16
                    +texture2D(source,clamp(uv-stride*.80,sampleMin,sampleMax)).rgb*.12
                    +texture2D(source,clamp(uv-stride,sampleMin,sampleMax)).rgb*.09;
    }
    float defocus=periphery*strain;
    if(defocus>.035){
     vec2 r=pixel*(1.9*defocus);
     vec3 surround=texture2D(source,vUv+vec2(r.x,0.)).rgb+texture2D(source,vUv-vec2(r.x,0.)).rgb
                  +texture2D(source,vUv+vec2(0.,r.y)).rgb+texture2D(source,vUv-vec2(0.,r.y)).rgb;
     color=mix(color,surround*.25,.62*defocus);
    }
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
   }`});
 const screen=new T.Scene(),lens=new T.Camera(),triangle=new T.BufferGeometry();
 triangle.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
 const quad=new T.Mesh(triangle,mat);quad.frustumCulled=false;screen.add(quad);
 let buffer;const size=new T.Vector2();
 return function render(renderer,scene,camera,amount,tracked,velocity,strain=0,pace=0,buffet=0,time=0,aim){
  if(Math.max(amount,strain,pace,buffet)<.02){renderer.render(scene,camera);return}
  renderer.getDrawingBufferSize(size);
  if(!buffer){
   buffer=new T.WebGLRenderTarget(size.x,size.y,{colorSpace:T.SRGBColorSpace,samples:Math.min(2,renderer.capabilities.maxSamples??0)});
   buffer.depthTexture=new T.DepthTexture(size.x,size.y,T.UnsignedIntType);
  }
  if(buffer.width!==size.x||buffer.height!==size.y)buffer.setSize(size.x,size.y);
  uniforms.pixel.value.set(1/size.x,1/size.y);uniforms.strain.value=strain;
  uniforms.pace.value=pace;
  if(aim)uniforms.aim.value.copy(aim);else uniforms.aim.value.set(.5,.5);
  const amplitude=buffet*size.y*.0068;
  uniforms.flutter.value.set(.67*Math.sin(time*38)+.33*Math.sin(time*61),
   .73*Math.sin(time*46+.5)+.27*Math.sin(time*71)).multiplyScalar(amplitude);
  uniforms.source.value=buffer.texture;uniforms.depthMap.value=buffer.depthTexture;
  uniforms.orientation.value.setFromMatrix4(camera.matrixWorldInverse);
  uniforms.travel.value.fromArray(velocity).applyMatrix3(uniforms.orientation.value);
  uniforms.focal.value.set(camera.projectionMatrix.elements[0],camera.projectionMatrix.elements[5]);
  uniforms.strength.value=amount;uniforms.lock.value.copy(tracked);
  uniforms.cameraRange.value.set(camera.near,camera.far);uniforms.alt.value=camera.position.y;
  uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse);uniforms.orientation.value.setFromMatrix4(camera.matrixWorld);
  renderer.setRenderTarget(buffer);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(screen,lens);
 };
}
