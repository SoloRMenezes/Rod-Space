import * as T from './vendor/three.js';
import {ground} from './geography.mjs';
import {wakeBands} from './wake-bands.mjs';

// Independent patches retain their world coordinates while a flight crosses the map.
const N=48,cols=3,rows=2,slots=cols*rows,stride=N*cols,interval=1/30;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const glancing=e=>1-clamp(Math.abs(e.vy??0)/(e.kind==='aircraft'?105:560),0,1);
const wakeSpacing=9,wakeHeight=620,wakeMinSpeed=32;
export function wakeStrength(height,speed,depth){
 const altitude=Math.max(0,height);
 const proximity=clamp(1-altitude/wakeHeight,0,1)**1.12/(1+altitude/510);
 const pace=1.55*Math.max(0,speed-wakeMinSpeed)/(Math.max(wakeMinSpeed,speed)+80);
 return proximity*pace*clamp(depth/2.2,0,1)
}
export function seaSurfaceHeight(x,z,t,{wind,storm}){
 return waveHeight(x,z,t,.09*wind+storm*(.77+.30*wind));
}
function waveHeight(x,z,t,energy){
 return .48*Math.sin(x*.036+z*.021-t*.59)+.26*Math.sin(-x*.022+z*.065-t*.88)+.13*Math.sin(x*.098-z*.013-t*1.07)
  +energy*(1.32*Math.sin(x*.025+z*.015-t*.62)+.58*Math.sin(-x*.019+z*.041-t*.86));
}

export const swellGLSL=`
 uniform float seaEnergy,seaClock;
 float seaHeight(vec2 p){
  float t=seaClock;
  return .48*sin(dot(p,vec2(.036,.021))-t*.59)
        +.26*sin(dot(p,vec2(-.022,.065))-t*.88)
        +.13*sin(dot(p,vec2(.098,-.013))-t*1.07)
        +seaEnergy*(1.32*sin(dot(p,vec2(.025,.015))-t*.62)+.58*sin(dot(p,vec2(-.019,.041))-t*.86));
 }
 vec2 seaSlope(vec2 p){
  float t=seaClock;
  return .48*vec2(.036,.021)*cos(dot(p,vec2(.036,.021))-t*.59)
        +.26*vec2(-.022,.065)*cos(dot(p,vec2(-.022,.065))-t*.88)
        +.13*vec2(.098,-.013)*cos(dot(p,vec2(.098,-.013))-t*1.07)
        +seaEnergy*(1.32*vec2(.025,.015)*cos(dot(p,vec2(.025,.015))-t*.62)+.58*vec2(-.019,.041)*cos(dot(p,vec2(-.019,.041))-t*.86));
 }`;

// Channels store wave height, horizontal gradients and aerated surface foam.
export const impactGLSL=`
 uniform sampler2D splashAtlas;
 uniform vec3 splashTiles[${slots}];
 uniform int splashCount;
 vec4 impactField(vec2 p){
  vec4 field=vec4(0.);
  for(int i=0;i<${slots};i++){
   if(i>=splashCount)break;
   vec3 tile=splashTiles[i];
   vec2 uv=(p-tile.xy)*tile.z+.5;
   if(tile.z>0.&&all(lessThan(abs(uv-.5),vec2(.49)))){
    vec2 cell=clamp(uv*(${N}.0-1.)+.5,vec2(.5),vec2(${N}.0-.5));
    vec2 offset=vec2(mod(float(i),${cols}.0),floor(float(i)/${cols}.0));
    vec4 value=texture2D(splashAtlas,(offset+cell/${N}.0)/vec2(${cols}.0,${rows}.0));
    field.xyz+=(value.rgb*255.-128.)*vec3(.027,.0055,.0055);
    field.a=max(field.a,value.a);
   }
  }
  return field;
 }`;

function wavePatches(){
 const bytes=new Uint8Array(stride*N*rows*4);
 const atlas=new T.DataTexture(bytes,stride,N*rows);
 atlas.minFilter=atlas.magFilter=T.LinearFilter;atlas.needsUpdate=true;
 const descriptors=Array.from({length:slots},()=>new T.Vector3());
 const count={value:0};
 const patches=descriptors.map(()=>({life:0,height:new Float32Array(N*N),velocity:new Float32Array(N*N),foam:new Float32Array(N*N)}));
 let carry=0,dirty=false;
 function clear(p){p.height.fill(0);p.velocity.fill(0);p.foam.fill(0)}
 function stamp(e,scale){
  const wake=e.kind==='wake'||e.kind==='float-wake',width=e.kind==='float-wake'?43:wake?118:e.kind==='aircraft'?155:e.kind==='gun'?36:72;
  let idx=patches.findIndex(p=>p.life>0&&p.wake===wake&&p.width>=width*.7&&p.width<=width*2.2&&Math.max(Math.abs(p.x-e.x),Math.abs(p.z-e.z))+scale*2<p.width*.40);
  if(idx<0){
   idx=patches.findIndex(p=>p.life<=0);
   if(idx<0){
    let weakest=Infinity;
    for(let i=0;i<slots;i++){
     const p=patches[i];
     if(wake&&!p.wake||!p.wake&&p.width>width*1.2&&p.life>1.5)continue;
     const value=p.life*p.width*(p.wake?.22:1);if(value<weakest){weakest=value;idx=i}
    }
    if(idx<0)return
   }
   const p=patches[idx];clear(p);p.wake=wake;p.width=width;p.x=e.x;p.z=e.z;
   p.step=p.width/(N-1);p.coefficient=(width>100?15:width>50?9:5.5)**2/p.step**2;
   descriptors[idx].set(p.x,p.z,1/width)
  }
  count.value=Math.max(count.value,idx+1);
  const p=patches[idx],cx=(N-1)*(.5+(e.x-p.x)/p.width),cz=(N-1)*(.5+(e.z-p.z)/p.width);
  const radius=Math.max(wake?1.46:1.1,scale*.86/p.step),reach=radius*3.5,stretch=wake?.58:.12+.61*glancing(e);
  for(let z=Math.max(1,Math.floor(cz-reach));z<Math.min(N-1,cz+reach+1);z++)for(let x=Math.max(1,Math.floor(cx-reach));x<Math.min(N-1,cx+reach+1);x++){
   const dx=(x-cx)/radius,dz=(z-cz)/radius,along=dx*e.dx+dz*e.dz;
   const r2=Math.max(0,dx*dx+dz*dz-stretch*along*along),weight=Math.exp(-r2);
   const i=z*N+x;
   if(wake){
    const edge=1-Math.exp(-Math.abs(dx*e.dz-dz*e.dx)*3.2);
    p.velocity[i]+=weight*(r2-.70)*scale*.9;
    p.height[i]+=weight*(r2-.61)*scale*.064;
    p.foam[i]=Math.min(.81,p.foam[i]+weight*edge*scale*.17)
   }else{
    p.velocity[i]+=weight*(r2-1)*scale*4.8;
    p.height[i]+=weight*(r2-.7)*scale*.095;
    p.foam[i]=Math.min(1,p.foam[i]+weight*(1+.45*r2))
   }
  }
  p.life=Math.max(p.life,wake?3:width>100?8.5:width>50?5.4:3.6);dirty=true
 }
 function evolve(p){
  const h=p.height,v=p.velocity,f=p.foam,coeff=p.coefficient*interval;
  for(let z=1;z<N-1;z++)for(let x=1;x<N-1;x++){
   const i=z*N+x,lap=h[i+1]+h[i-1]+h[i-N]+h[i+N]-4*h[i];
   const edge=Math.min(x,z,N-1-x,N-1-z);
   v[i]=(v[i]+coeff*lap)*(edge<4?.83+edge*.035:.991)
  }
  for(let i=N+1;i<N*(N-1)-1;i++){
   h[i]+=v[i]*interval;f[i]=Math.min(1,f[i]*.982+Math.max(0,Math.abs(v[i])-.38)*.009)
  }
 }
 function transfer(p,idx){
  const ox=(idx%cols)*N,oy=Math.floor(idx/cols)*N,h=p.height;
  for(let z=0;z<N;z++)for(let x=0;x<N;x++){
   const i=z*N+x,k=((oy+z)*stride+ox+x)*4;
   const nx=x>0&&x<N-1?(h[i+1]-h[i-1])/(2*p.step):0,nz=z>0&&z<N-1?(h[i+N]-h[i-N])/(2*p.step):0;
   bytes[k]=clamp(Math.round(128+h[i]/.027),0,255);bytes[k+1]=clamp(Math.round(128+nx/.0055),0,255);bytes[k+2]=clamp(Math.round(128+nz/.0055),0,255);
   bytes[k+3]=Math.round(clamp(p.foam[i]*Math.min(1,p.life),0,1)*255)
  }
 }
 function step(dt){
  if(!count.value)return;
  carry+=Math.min(.13,dt);const ticks=Math.floor(carry/interval);if(!ticks&&!dirty)return;carry-=ticks*interval;
  let last=0;
  for(let i=0;i<count.value;i++){const p=patches[i];if(p.life<=0)continue;p.life-=ticks*interval;
   if(p.life<=0){descriptors[i].z=0;continue}
   for(let n=0;n<ticks;n++)evolve(p);
   transfer(p,i);last=i+1
  }
  count.value=last;atlas.needsUpdate=true;dirty=false
 }
 function reset(){for(let i=0;i<slots;i++){patches[i].life=0;descriptors[i].z=0}count.value=0;carry=0;dirty=false}
 return {uniforms:{splashAtlas:{value:atlas},splashTiles:{value:descriptors},splashCount:count},stamp,step,reset}
}

function spray(scene,time,surfaceLight){
 const limit=1450,pos=new Float32Array(limit*3),vel=new Float32Array(limit*3),meta=new Float32Array(limit*4);
 const g=new T.BufferGeometry();
 for(const [name,array,size] of [['position',pos,3],['launch',vel,3],['lifeData',meta,4]])g.setAttribute(name,new T.BufferAttribute(array,size).setUsage(T.DynamicDrawUsage));
 const px={value:900};
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time,px,surfaceLight},
  vertexShader:`uniform float time,px;attribute vec3 launch;attribute vec4 lifeData;varying vec3 appearance;varying vec2 heading;varying float variation;
  void main(){float age=time-lifeData.x,life=lifeData.y,radius=lifeData.z,mist=lifeData.w;
   if(life<=0.||age<0.||age>life){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
   float t=age/life,drag=mix(.72,2.2,mist),travel=(1.-exp(-age*drag))/drag;
   vec3 speed=launch*exp(-age*drag);float grav=mix(20.,3.5,mist);speed.y-=grav*age;
   vec3 world=position+launch*travel;world.y-=.5*grav*age*age;
   vec4 eye=viewMatrix*vec4(world,1.);vec3 drift=mat3(viewMatrix)*speed;
   heading=normalize(drift.xy+vec2(.01,.01));
   vec2 size=vec2(radius*(1.+mist*t*2.5),min(.72,length(drift.xy)*.027));
   gl_PointSize=clamp(px*(size.x+size.y*(1.-mist))/max(1.,-eye.z),1.4,94.);
   appearance=vec3((1.-smoothstep(.48,1.,t))*smoothstep(-.65,.3,world.y),mist,clamp(size.x/(size.x+size.y+.001),.23,1.));
   variation=fract(dot(launch,vec3(.23,.19,.68)))*24.;gl_Position=projectionMatrix*eye;
  }`,
  fragmentShader:`uniform float surfaceLight;varying vec3 appearance;varying vec2 heading;varying float variation;
  void main(){vec2 p=(gl_PointCoord-.5)*2.;p.y=-p.y;float mist=appearance.y;
   vec2 q=vec2(dot(p,heading),dot(p,vec2(-heading.y,heading.x))/mix(appearance.z,1.,mist));
   float r=dot(q,q);if(r>=1.)discard;
   float grain=.5+.5*sin(variation+q.x*12.+2.*sin(q.y*8.))*cos(q.y*11.+sin(q.x*7.+variation));
   float a=(1.-smoothstep(.06,1.,r+mist*.3*(grain-.45)))*appearance.x*mix(.69,.31,mist);
   vec3 tint=mix(vec3(.40,.60,.64),vec3(.91,.96,.90),clamp(.72-r*.4+p.y*.2+mist*(grain-.5)*.4,0.,1.));
   gl_FragColor=vec4(tint,a*surfaceLight);
   #include <colorspace_fragment>
  }`});
 const cloud=new T.Points(g,mat);cloud.frustumCulled=false;cloud.renderOrder=8.2;cloud.visible=false;scene.add(cloud);
 let cursor=0,end=0;
 function wash(e,force,start,sea){
  for(let j=0;j<Math.ceil(5+force*10);j++){
   const i=cursor++%limit,k=i*3,t=i*4,side=j%2?1:-1,mist=j%3!==1,r=Math.random;
   const across=side*(6+r()*5+force*2),along=(r()-.5)*8;
   pos[k]=e.x+e.dz*across+e.dx*along;pos[k+1]=sea+.32;pos[k+2]=e.z-e.dx*across+e.dz*along;
   const sideSpeed=side*(8+r()*15)*force,drift=(r()-.65)*11;
   vel[k]=e.dz*sideSpeed+e.dx*drift;vel[k+2]=-e.dx*sideSpeed+e.dz*drift;
   vel[k+1]=(6+r()*8.2)*force;
   meta[t]=start-.035+r()*.025;meta[t+1]=(mist?.65:.40)+r()*.33;
   meta[t+2]=mist?(1.1+r()*1.5)*force:.055+force*.060;meta[t+3]=Number(mist);
  }
  for(const a of Object.values(g.attributes))a.needsUpdate=true;
  end=Math.max(end,start+1.08);cloud.visible=true
 }
 function burst(e,scale,start){
  const large=e.kind==='aircraft',small=e.kind==='gun';
  const count=large?235:small?16:75;
  let seed=(e.id*2654435761)>>>0;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const sea=.48*Math.sin(e.x*.036+e.z*.021-start*.59)+.26*Math.sin(-e.x*.022+e.z*.065-start*.88)+.13*Math.sin(e.x*.098-e.z*.013-start*1.07);
  const speed=small?5.5:large?20:12,skim=glancing(e);
  for(let j=0;j<count;j++){
   const i=cursor++%limit,k=i*3,t=i*4,mist=j%(large?3:5)===0,central=j%4===1,phi=rand()*Math.PI*2,local=(central?.24:.95)*scale*rand();
   pos[k]=e.x+Math.cos(phi)*local;pos[k+1]=sea+.26;pos[k+2]=e.z+Math.sin(phi)*local;
   const radial=speed*(central?.17:.50+rand()*.45),drift=speed*(.11+.70*skim);
   vel[k]=Math.cos(phi)*radial+e.dx*drift;vel[k+2]=Math.sin(phi)*radial+e.dz*drift;
   vel[k+1]=speed*(central?1.4+rand()*.60:.64+rand()*1.12)*(1.15-.28*skim)*(mist?.83:1);
   meta[t]=start+(central?(large?.14:.04):0)+rand()*(large?.24:.055);meta[t+1]=mist?(large?1.7:.65):small?.68:large?2.35:1.4;
   meta[t+2]=scale*(mist?.42+.41*rand():.013+.035*rand());meta[t+3]=Number(mist)
  }
  for(const a of Object.values(g.attributes))a.needsUpdate=true;
  end=Math.max(end,start+3);cloud.visible=true
 }
 return {burst,wash,update(clock){cloud.visible=clock<end;px.value=globalThis.innerHeight||768},reset(){meta.fill(0);g.attributes.lifeData.needsUpdate=true;cloud.visible=false;end=0;cursor=0}}
}

function crowns(scene,time,{sunDirection,daylight,seaEnergy,seaClock,surfaceLight}){
 const capacity=26,sides=64,layers=7,vertices=[],indices=[];
 for(let j=0;j<=layers;j++)for(let i=0;i<=sides;i++)vertices.push(Math.cos(i/sides*Math.PI*2),j/layers,Math.sin(i/sides*Math.PI*2));
 for(let j=0;j<layers;j++)for(let i=0;i<sides;i++){const a=j*(sides+1)+i,b=a+sides+1;indices.push(a,b,a+1,b,b+1,a+1)}
 const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.instanceCount=capacity;
 const location=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
 const entry=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
 g.setAttribute('strike',location);g.setAttribute('entry',entry);
 const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{time,sunDirection,daylight,seaEnergy,seaClock,surfaceLight},
  vertexShader:`uniform float time;attribute vec4 strike,entry;varying vec3 wp;varying vec4 sheet;
  ${swellGLSL}
  void main(){float age=(time-strike.z)/max(.01,entry.z);
   if(strike.w<=0.||age<0.||age>1.){gl_Position=vec4(2.,2.,2.,1.);return;}
   vec2 dir=position.xz;float v=position.y,a=atan(dir.y,dir.x),key=entry.w,scale=strike.w;
   float teeth=.57+.17*sin(a*7.+key)+.10*cos(a*11.-key*.7)+.06*sin(a*19.+key);
   float rise=pow(max(0.,sin(3.14159*pow(age,.65))),.75);
   float skim=fract(key),leading=dot(dir,entry.xy),speedStretch=leading*(.05+.31*skim);
   float radial=scale*(.48+1.60*age+v*v*(.43+.26*teeth))* (1.+speedStretch);
   vec2 xz=strike.xy+dir*radial+entry.xy*(scale*age*(.25+1.25*skim)+scale*.15*v);
   float lift=scale*rise*v*(.72+1.15*teeth+.33*leading)*(1.09-.22*skim);
   wp=vec3(xz.x,seaHeight(xz)-.14+lift,xz.y);sheet=vec4(a,key,v,(1.-smoothstep(.52,1.,age))*smoothstep(-.02,.07,age));
   gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
  }`,
  fragmentShader:`uniform vec3 sunDirection;uniform float daylight,surfaceLight;varying vec3 wp;varying vec4 sheet;
  void main(){float a=sheet.x,k=sheet.y,v=sheet.z,fade=sheet.w;
   float seam=.5+.5*sin(a*23.+k+1.6*sin(v*5.-a*6.));
   float ragged=sin(a*18.+k)*cos(v*18.+k*.42);
   vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));float spec=abs(dot(n,normalize(normalize(cameraPosition-wp)+sunDirection)));
   float foam=smoothstep(.38,.94,v+seam*.29);
   vec3 tint=mix(vec3(.12,.30,.35),vec3(.73,.88,.86),.18+foam*.70)*(.19+.81*daylight)+vec3(.34,.28,.19)*pow(spec,17.)*daylight;
   float rag=1.-smoothstep(.61,1.26,ragged*.31+v+.23*sin(a*47.+v*35.+k));
   float alpha=fade*(.16+.21*seam+.23*foam)*smoothstep(0.,.14,v)*rag*(1.-.65*smoothstep(.76,1.,v));
   gl_FragColor=vec4(tint,alpha*surfaceLight);
   #include <colorspace_fragment>
  }`});
 const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;mesh.renderOrder=8.1;mesh.visible=false;scene.add(mesh);
 let head=0,end=0;
 return {burst(e,scale,start){
  const i=head++%capacity,duration=e.kind==='aircraft'?1.45:e.kind==='gun'?.39:.83;
  location.setXYZW(i,e.x,e.z,start,scale);entry.setXYZW(i,e.dx,e.dz,duration,(e.id*7)%91+.01+.97*glancing(e));
  location.needsUpdate=entry.needsUpdate=true;end=Math.max(end,start+duration);mesh.visible=true
 },update(clock){mesh.visible=clock<end},reset(){location.array.fill(0);location.needsUpdate=true;head=0;end=0;mesh.visible=false}}
}

export function waterImpacts(scene,time,lighting){
 const waves=wavePatches(),droplets=spray(scene,time,lighting.surfaceLight),sheets=crowns(scene,time,lighting);
 const wake=wakeBands(scene,time,{...waves.uniforms,seaEnergy:lighting.seaEnergy,seaClock:lighting.seaClock,surfaceLight:lighting.surfaceLight},swellGLSL+impactGLSL);
 let lastId=-1,previousTime=null;
 const pending=[];
 let skimmed=new Map();
 const floating=new Map();
 function skim(planes,meshes,camera,clock,shots=[]){
  const candidates=[];
  for(const p of planes){
   const m=meshes.get(p.id);if(!m?.visible||p.dead||m.position.y<0||m.position.y>=wakeHeight||p.speed<=wakeMinSpeed)continue;
   const distance=m.position.distanceToSquared(camera);
   if(distance<920**2)candidates.push({p,position:m.position,distance});
  }
  const next=new Map();
  for(const {p,position,distance} of candidates.sort((a,b)=>a.distance-b.distance).slice(0,3)){
   const {x,y,z}=position,old=skimmed.get(p.id);
   let cursor=wakeSpacing;
   if(old){
    const dx=x-old.x,dz=z-old.z,span=Math.hypot(dx,dz);
    const elapsed=clock-old.clock;
    if(span>0&&elapsed>0&&elapsed<.5&&span<Math.max(85,p.speed*elapsed*2.5)){
     const fx=dx/span,fz=dz/span;
     // Keep the pressure front alongside the wings even between widely spaced render frames.
     const lead=clamp(6+p.speed*.075,9,36);
     cursor=Math.max(old.remaining,span-wakeSpacing*9);
     for(;cursor<=span;cursor+=wakeSpacing){
      const t=cursor/span,xx=old.x+dx*t+fx*lead,zz=old.z+dz*t+fz*lead,yy=old.y+(y-old.y)*t;
      const depth=-ground(xx,zz);if(depth<.4)continue;
      const force=wakeStrength(yy,p.speed,depth);
      if(force<=0)continue;
      const e={kind:'wake',x:xx,z:zz,dx:fx,dz:fz};
      const start=clock-(1-t)*elapsed;
      waves.stamp(e,force*6.6);
      wake.add(e,force,start);
      if(force>.14&&yy<240&&distance<740**2){
       const sea=waveHeight(xx,zz,lighting.seaClock.value,lighting.seaEnergy.value);
       droplets.wash(e,force,start,sea)
      }
     }
     cursor-=span
    }
   }
   next.set(p.id,{x,y,z,clock,remaining:cursor})
  }
  skimmed=next
  const live=new Set();
  for(const s of shots){
   if(s.stage!=='float'||(s.x-camera.x)**2+(s.z-camera.z)**2+(s.y-camera.y)**2>700**2)continue;
   live.add(s.id);
   const last=floating.get(s.id)??-Infinity;
   if(clock-last<.38)continue;
   const [vx,,vz]=s.v,pace=Math.hypot(vx,vz)||1;
   waves.stamp({kind:'float-wake',x:s.x,z:s.z,dx:vx/pace,dz:vz/pace},.48);
   floating.set(s.id,clock);
  }
  for(const id of floating.keys())if(!live.has(id))floating.delete(id)
 }
 function observe(snapshot,observer){
  // Every replica consumes each server-confirmed entry once, including shots that
  // appeared and expired between two snapshots.
  for(const e of snapshot.waterEvents??[]){
   if(e.id<=lastId)continue;lastId=e.id;
   const age=Math.max(0,snapshot.t-e.t);
   if(age>.65||Math.hypot(observer.x-e.x,observer.y,observer.z-e.z)>(e.kind==='aircraft'?4300:2400))continue;
   pending.push({e,age});
   if(pending.length>64)pending.shift()
  }
 }
 function update(clock){
  const dt=previousTime==null?0:Math.max(0,clock-previousTime);previousTime=clock;
  for(const {e,age} of pending){
   const energy=clamp(e.energy??.5,0,1),scale=(e.kind==='aircraft'?8.4:e.kind==='surface-launch'?7.2:e.kind==='dive'?5.4:e.kind==='gun'?1.12:3.7)*(.75+.6*energy);
   const start=clock-age;
   waves.stamp(e,scale);droplets.burst(e,scale,start);sheets.burst(e,scale,start);
   if(e.kind==='aircraft'&&glancing(e)>.35){
    // A shallow entry pushes displaced water along the hull's path.
    for(let i=1;i<=2;i++)waves.stamp({...e,x:e.x+e.dx*scale*i*.92,z:e.z+e.dz*scale*i*.92},scale*(.69-i*.12))
   }
  }
  pending.length=0;waves.step(dt);droplets.update(clock);sheets.update(clock);wake.update(clock)
 }
 function reset(){lastId=-1;previousTime=null;pending.length=0;skimmed.clear();floating.clear();waves.reset();droplets.reset();sheets.reset();wake.reset()}
 return {uniforms:waves.uniforms,observe,skim,update,reset}
}
