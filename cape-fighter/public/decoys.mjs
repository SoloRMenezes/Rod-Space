import * as T from './vendor/three.js';
import {DECOY_LEVEL} from './weapons.mjs?v=20261207-shield';
import {t as text} from './language.mjs?v=20261207-stall';

const alerts=['','正在被导弹锁定','敌方导弹已锁定','来袭导弹'];
export function defenseDisplay(onDeploy){
 const warning=document.getElementById('missileWarning'),status=document.getElementById('defenseStatus'),button=document.getElementById('deployDecoy');
 button.onclick=onDeploy;
 return (p,t)=>{
  const fitted=p?.level>=DECOY_LEVEL&&Number.isFinite(p.decoys)&&!p.dead;
  const surface=p?.missileNotice==='surface'&&!p.dead;
  status.hidden=!fitted;warning.hidden=!(fitted||surface)||!p.threat;
  if(!warning.hidden){
   warning.dataset.threat=p.threat;
   warning.textContent=surface?text('水面导弹来袭','Surface launch incoming'):p.missileNotice==='turnback'?text('导弹折返','Missile turning back'):
    p.missileNotice==='relock'?text('导弹重新锁定','Missile reacquired'):text(alerts[p.threat]);
  }
  if(!fitted)return;
  const remain=Math.max(0,p.decoyReady-t);
  const cooldown=remain>0?' · '+remain.toFixed(1)+text(' 秒',' s'):' · F';
  const label=p.decoys===0?text('诱饵弹耗尽'):text('诱饵弹','Flare salvos')+' '+p.decoys+text(' 组','')+cooldown;
  if(button.textContent!==label)button.textContent=label;
  button.disabled=!p.decoys||remain>0
 }
}

// The same paths drive the incandescent heads and the smoke they leave in the air.
function flarePath(e,i){
 const v=e.velocity??[0,0,0],side=e.outward??[e.dx,0,e.dz],up=e.up??[0,1,0];
 const pair=Math.floor(i/2),sign=i%2===0?1:-1,phase=e.id*2.39+i*1.72;
 const lane=(pair*3%10)/9,delay=pair*.082+(i%2)*.024;
 const burn=1.48+.38*(.5+.5*Math.sin(phase));
 const eject=22+43*lane+3*Math.sin(phase),down=9+22*(1-lane),drag=1.35+.52*lane;
 return {delay,burn,phase,position(t,out){
  const carry=-Math.expm1(-drag*t)/drag,travel=-Math.expm1(-.86*t)/.86;
  const spread=sign*(2.2+eject*travel),drop=down*travel;
  return out.set(v[0]*(delay+carry)+side[0]*spread-up[0]*drop,
   v[1]*(delay+carry)+side[1]*spread-up[1]*drop-5*t*t,
   v[2]*(delay+carry)+side[2]*spread-up[2]*drop)
 }}
}

function smokeTrail(paths){
 const pos=[],tangent=[],params=[],indices=[],steps=64;
 const p=new T.Vector3(),dir=new T.Vector3();
 for(const path of paths){
  const start=pos.length/3;
  for(let j=0;j<=steps;j++){
   const t=path.burn*j/steps;
   path.position(t,p);path.position(t+.004,dir).sub(p).normalize();
   for(const side of [-1,1]){
    pos.push(p.x,p.y,p.z);tangent.push(dir.x,dir.y,dir.z);params.push(t+path.delay,side,path.phase,t/path.burn);
   }
   const a=start+j*2;if(j)indices.push(a-2,a-1,a,a,a-1,a+1)
  }
 }
 const g=new T.BufferGeometry();
 for(const [name,data,size] of [['position',pos,3],['axis',tangent,3],['trace',params,4]])
  g.setAttribute(name,new T.Float32BufferAttribute(data,size));
 g.setIndex(indices);
 const m=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
  uniforms:{age:{value:0},wind:{value:.3},light:{value:1}},
  vertexShader:`
   attribute vec3 axis;attribute vec4 trace;uniform float age,wind;
   varying vec4 v;
   void main(){
    float elapsed=age-trace.x,a=clamp(elapsed,0.,4.5),phase=trace.z+trace.x*14.;
    vec3 drift=vec3(wind*1.8+.65*sin(phase),.75+.42*sin(phase*1.7),wind*.85+.51*cos(phase))*a;
    vec4 view=modelViewMatrix*vec4(position+drift,1.);
    vec3 along=mat3(modelViewMatrix)*axis;
    vec3 sideways=cross(along,normalize(view.xyz));
    view.xyz+=sideways/max(.02,length(sideways))*trace.y*(.38+a*(1.9+.38*sin(phase)));
    v=vec4(elapsed,trace.y,phase,trace.w);gl_Position=projectionMatrix*view;
   }`,
  fragmentShader:`
   uniform float light;varying vec4 v;
   float hash(vec2 p){return fract(sin(dot(p,vec2(23.41,61.73)))*4375.13);}
   float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
   }
   void main(){
    if(v.x<0.||v.x>4.5)discard;
    float curl=.12*sin(v.z*2.7+v.x)+.09*sin(v.z*5.3-v.x*1.3);
    vec2 q=vec2(v.z*1.65,v.y*1.6)+vec2(-.22,.19)*v.x;
    float billow=.68*noise(q)+.32*noise(q*2.7);
    float crossSection=abs(v.y+curl)+(billow-.5)*.49;
    float density=exp(-3.2*crossSection*crossSection)*(1.-smoothstep(.64,1.,crossSection));
    float opacity=density*(.39+.53*billow+.12*sin(v.z*3.1))*(1.-smoothstep(.10,4.5,v.x))*smoothstep(0.,.04,v.w);
    vec3 color=mix(vec3(.09,.12,.17),vec3(.84,.855,.84),light);
    gl_FragColor=vec4(color,opacity);
    #include <colorspace_fragment>
   }`});
 const trail=new T.Mesh(g,m);trail.visible=false;trail.frustumCulled=false;trail.renderOrder=8.36;
 return trail
}

// One instanced draw for every burning head in a salvo.
function flareHeads(count){
 const g=new T.InstancedBufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3));
 g.setIndex([0,1,2,0,2,3]);g.instanceCount=count;
 g.setAttribute('center',new T.InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage));
 g.setAttribute('heat',new T.InstancedBufferAttribute(new Float32Array(count),1).setUsage(T.DynamicDrawUsage));
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
  vertexShader:`
   attribute vec3 center;attribute float heat;varying vec2 disc;varying float hot;
   void main(){
    hot=heat;disc=position.xy*2.;vec4 view=modelViewMatrix*vec4(center,1.);
    view.xy+=position.xy*(3.7+min(8.,length(view.xyz)*.005))*(.65+.35*heat);
    gl_Position=projectionMatrix*view;
   }`,
  fragmentShader:`
   varying vec2 disc;varying float hot;
   void main(){
    float r=length(disc);if(r>=1.||hot<=0.)discard;
    vec3 col=mix(vec3(1.,.34,.075),vec3(1.,.98,.85),1.-smoothstep(.15,.43,r));
    float glow=.34*exp(-3.6*r*r)*(1.-smoothstep(.62,1.,r));
    gl_FragColor=vec4(col,hot*max(1.-smoothstep(.19,.42,r),glow));
    #include <colorspace_fragment>
   }`});
 const mesh=new T.Mesh(g,material);mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=8.44;
 return mesh
}

export function decoyVisual(scene){
 const flares=new Map(),tmp=new T.Vector3();
 function observe(events,t,viewer){
  for(const event of events??[]){
   if(t-event.t>2||flares.has(event.id)||Math.hypot(event.x-viewer.x,event.y-viewer.y,event.z-viewer.z)>2600)continue;
   const paths=Array.from({length:20},(_,i)=>flarePath(event,i)),trail=smokeTrail(paths);
   trail.position.set(event.x,event.y,event.z);scene.add(trail);
   const heads=flareHeads(paths.length);heads.position.copy(trail.position);scene.add(heads);
   flares.set(event.id,{event,paths,trail,heads})
  }
 }
 function remove(id,entry){
  entry.heads.removeFromParent();entry.heads.geometry.dispose();entry.heads.material.dispose();
  entry.trail.removeFromParent();entry.trail.geometry.dispose();entry.trail.material.dispose();flares.delete(id)
 }
 function frame(now,weather){
  for(const [id,entry] of flares){
   const {event,paths,trail,heads}=entry,age=now-event.t;
   if(age>7.3){remove(id,entry);continue}
   const u=trail.material.uniforms;
   trail.visible=age>=0;u.age.value=age;u.light.value=weather.daylight;u.wind.value=weather.wind;
   const {center,heat}=heads.geometry.attributes;
   heads.visible=age>=0&&age<2.7;
   if(!heads.visible)continue;
   for(const [i,path] of paths.entries()){
    const t=age-path.delay;
    if(t<0||t>=path.burn){heat.setX(i,0);continue}
    path.position(t,tmp);center.setXYZ(i,tmp.x,tmp.y,tmp.z);
    heat.setX(i,(1-T.MathUtils.smoothstep(t,path.burn-.44,path.burn))*(.97+.03*Math.sin(t*46+path.phase)));
   }
   center.needsUpdate=heat.needsUpdate=true;
  }
 }
 return {observe,frame,reset(){for(const [id,entry] of flares)remove(id,entry)}}
}
