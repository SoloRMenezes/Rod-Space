import * as T from './vendor/three.js';
import {ground} from './geography.mjs';
import {CameraImpact,muzzleLight} from './feedback.mjs';
import {impactScars} from './scars.mjs';
import {energyStyle,loadouts} from './weapons.mjs?v=20261207-shield';
import {DAMAGE_CAUTION,severeDamage} from './damage.mjs?v=20261207-shield';
import {hasPropeller} from './aircraft.mjs';
import {gunPorts} from './armament.mjs?v=20261207-shield';
import {missileStyle} from './missile-styles.mjs';

export function crashEffects(scene){
 const limit=760,pos=new Float32Array(limit*3),col=new Float32Array(limit*3),sizes=new Float32Array(limit),alpha=new Float32Array(limit);
 const styles=new Float32Array(limit),seeds=Float32Array.from({length:limit},(_,i)=>(i*.618034)%1);
 const particles=Array.from({length:limit},()=>({life:0}));let cursor=0,emitClock=0;
 const g=new T.BufferGeometry();
 for(const [name,arr,n] of [['position',pos,3],['tint',col,3],['radius',sizes,1],['opacity',alpha,1]])g.setAttribute(name,new T.BufferAttribute(arr,n).setUsage(T.DynamicDrawUsage));
 g.setAttribute('style',new T.BufferAttribute(styles,1).setUsage(T.DynamicDrawUsage));g.setAttribute('seed',new T.BufferAttribute(seeds,1));
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{px:{value:500},smokeLight:{value:1},density:{value:0}},
  vertexShader:`attribute vec3 tint;attribute float radius,opacity,style,seed;uniform float px,density;
   varying vec3 rgb;varying float fade,shape,key;
   void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(radius*px/max(1.,-mv.z),1.,160.);rgb=tint;float path=length(mv.xyz)*density;fade=opacity*exp(-path*path);shape=style;key=seed;}`,
  fragmentShader:`uniform float smokeLight;varying vec3 rgb;varying float fade,shape,key;
   void main(){if(fade<.01)discard;vec2 uv=(gl_PointCoord-.5)*2.;float r=length(uv);
    float a;vec3 c=rgb;
    if(shape>.5){
     float twist=atan(uv.y,uv.x)+key*27.;
     float folds=.13*sin(twist*3.+4.*r)+.07*sin(twist*7.-3.*r);
     float shapeRadius=r*(1.+folds);
     float core=1.-smoothstep(.035,.67,shapeRadius);
     if(shape>1.5)c=mix(rgb,vec3(1.,.90,.58),core*.53);
     else c=mix(vec3(.32,.048,.009),mix(vec3(1.,.37,.045),vec3(1.,.90,.60),core),smoothstep(.10,.82,fade));
     a=(1.-smoothstep(.12,1.,shapeRadius))*fade;
    }
    else{float grain=.5+.5*sin(uv.x*11.+key*25.+2.*sin(uv.y*9.))*sin(uv.y*12.-key*31.+sin(uv.x*13.));
     float rim=r+.11*sin(uv.x*7.+key*46.)+.1*cos(uv.y*9.-key*22.)+.12*(grain-.5);
     a=(1.-smoothstep(.36,1.,rim))*fade*smokeLight;c*=.80+.28*grain-.14*uv.y;}
    if(a<.014)discard;gl_FragColor=vec4(c,a);
    #include <colorspace_fragment>
   }`});
 const blastLight=new T.PointLight(0xff9a53,0,95,2);scene.add(blastLight);
 function illuminate(x,y,z,camera,peak){
  if(camera.position.distanceToSquared(origin.set(x,y,z))>190**2||peak<blastLight.intensity)return;
  blastLight.position.copy(origin);blastLight.intensity=peak;
 }
 const cloud=new T.Points(g,mat);cloud.frustumCulled=false;cloud.renderOrder=8;scene.add(cloud);
 const seen=new Map(),shadowMap=new Map(),fragments=[];
 const motion=new CameraImpact(),flare=muzzleLight(),energyFlare=muzzleLight(true),flashes=new Map(),ignitions=[],burnSites=[],origin=new T.Vector3();
 const smokeSources=new Map(),trailHeads=new Map(),scars=impactScars(),particleColor=new T.Color();
 let lastCombatEffect=0;
 let previous=new Map();
 const scrap=new T.TetrahedronGeometry(1),paint=new T.MeshPhongMaterial({color:0x908780,specular:0xcac8ac});
 const glass=new T.BufferGeometry();glass.setAttribute('position',new T.Float32BufferAttribute([-.38,-.45,0,.53,-.22,.02,-.18,.62,-.03],3));glass.computeVertexNormals();
 const glassPaint=new T.MeshPhongMaterial({color:0xc1e7ee,emissive:0x395966,specular:0xffffff,shininess:90,transparent:true,opacity:.83,side:T.DoubleSide,depthWrite:false});
 const carry=new T.Vector3(),scatter=new T.Vector3();
 function fragment(geometry,material){
  let part=fragments.find(f=>f.life<=0);
  if(!part&&fragments.length<100){part={m:new T.Mesh(geometry,material)};scene.add(part.m);fragments.push(part)}
  if(!part)return;
  part.m.geometry=geometry;part.m.material=material;part.m.visible=true;
  part.m.rotation.set(Math.random()*6,Math.random()*6,Math.random()*6);
  return part
 }
 function debris(p){for(let j=0;j<5;j++){
  const part=fragment(scrap,paint);if(!part)break;
  part.life=1.2+Math.random()*.9;part.m.position.set(p.x,p.y+1,p.z);part.m.scale.set(1.3+Math.random(),.21,1.7);
  part.dx=(Math.random()-.5)*28;part.dz=(Math.random()-.5)*28;part.dy=Math.random()*18-2
 }}
 function glassDebris(p,m){
  const hit=p.wreck.canopy;
  origin.set(hit.x,hit.y,hit.z).applyQuaternion(m.quaternion).add(m.position);
  carry.set(0,0,-p.wreck.horizontal*.68).applyQuaternion(m.quaternion);
  for(let i=0;i<24;i++){
   const part=fragment(glass,glassPaint);if(!part)break;
   const r=Math.random;
   part.life=.24+r()*.63;part.m.position.copy(origin);part.m.scale.setScalar(.085+r()*.36);
   scatter.set((r()-.5)*24,4+r()*18,7+r()*19).applyQuaternion(m.quaternion).add(carry);
   part.dx=scatter.x;part.dy=scatter.y;part.dz=scatter.z;
  }
 }
 const cv=document.createElement('canvas');cv.width=cv.height=64;const ctx=cv.getContext('2d'),gr=ctx.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(27,39,42,.82)');gr.addColorStop(.45,'rgba(31,42,42,.50)');gr.addColorStop(1,'rgba(40,43,41,0)');ctx.fillStyle=gr;ctx.fillRect(0,0,64,64);
 const shadowTexture=new T.CanvasTexture(cv),disc=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
 function puff(x,y,z,kind,missile){
  const i=cursor++%limit,p=particles[i],r=Math.random,blast=kind==='blast',flash=blast||kind==='fire',dust=kind==='land',trail=kind==='trail';
  p.x=x+(r()-.5)*2;p.y=y;p.z=z+(r()-.5)*2;p.dx=(r()-.5)*(dust?35:7);p.dz=(r()-.5)*(dust?35:7);p.dy=dust?4+r()*14:4+r()*7;
  p.gravity=0;p.max=p.life=flash?.22+r()*.25:trail?.66+r()*.24:1.3+r()*.95;p.radius=flash?5:dust?5:trail?1.1:3.4;
  p.growth=flash?17:trail?4.7:11;
  const c=particleColor.set(flash?0xff963b:dust?0xac9576:trail?0xd2d8cf:0x566064);
  styles[i]=flash?1:0;
  if(kind==='spark'||kind==='ember'){
   const spark=kind==='spark',speed=spark?65:35;
   p.dx=(r()-.5)*speed;p.dz=(r()-.5)*speed;p.dy=(r()-.25)*speed;p.gravity=-24;
   p.max=p.life=spark?.13+r()*.21:.34+r()*.55;p.radius=spark?1.0:1.65;p.growth=-.6;
   c.set(spark?0xffcf6f:0xe97832);styles[i]=2
  }
  if(flash){p.dx*=2.6;p.dz*=2.6;p.dy*=1.4;p.radius=3+r()*4}
  if(blast){
   p.dx=(r()-.5)*48;p.dy=(r()-.35)*38;p.dz=(r()-.5)*48;
   p.radius=3+r()*5;p.growth=25;p.max=p.life=.18+r()*.30
  }
  c.toArray(col,i*3);p.strength=styles[i]?1:trail?.39:.7;
  if(trail&&missile){
   p.radius*=missile.trail;p.growth*=.83+.24*missile.trail;
   p.strength*=.52+.58*missile.trail;
   particleColor.set(missile.smoke).toArray(col,i*3);
  }
  if(kind==='steam'){
   p.dx*=1.2;p.dz*=1.2;p.dy=8+r()*21;
   p.radius=1.6+r()*2.2;p.growth=5.5;
   p.max=p.life=.55+r()*.70;p.strength=.82;
   particleColor.set(0xe4f0ed).toArray(col,i*3);
  }
  if(kind==='oil'||kind==='soot'){
   const heavy=kind==='soot';
   p.x=x+(r()-.5)*.7;p.z=z+(r()-.5)*.7;p.dx=2+r()*1.7;p.dz=r()*.9;p.dy=heavy?3.8:1.55;
   p.radius=heavy?1.9:.95;p.growth=heavy?4.8:3.1;
   p.max=p.life=(heavy?1.4:1)+r()*.35;p.strength=heavy?.70:.41;
   particleColor.set(heavy?0x413f3d:0x9da7a9).toArray(col,i*3)
  }
  return p;
 }
 function observe(planes,me,meshes){
  const next=new Map();
  for(const p of planes){
   const old=previous.get(p.id);next.set(p.id,p);if(!old)continue;
   const own=p.id===me.id,range=own?0:Math.hypot(p.x-me.x,p.y-me.y,p.z-me.z);
   const side=own?(p.fired%2?1:-1):Math.sign((p.x-me.x)*Math.cos(me.yaw)-(p.z-me.z)*Math.sin(me.yaw))||1;
   if(!p.dead&&p.fired>old.fired&&range<850){
    const weapon=loadouts[p.level][p.activeSlot],gun=weapon?.kind==='gun';
    if(own)motion.fire(gun);
    if(gun){
     const ports=gunPorts(weapon,p.volleyIndex||1),energy=energyStyle[weapon.energy];
     let flashesAtPorts=flashes.get(p.id);
     if(!flashesAtPorts){flashesAtPorts=[];flashes.set(p.id,flashesAtPorts)}
     for(const [i,port] of ports.entries()){
      let f=flashesAtPorts[i];
      if(!f){const sprite=new T.Sprite(flare.clone());sprite.renderOrder=9;scene.add(sprite);f={sprite};flashesAtPorts[i]=f}
      f.sprite.material.map=energy?energyFlare.map:flare.map;
      f.sprite.material.color.set(energy?.color??0xffedc4);
      f.age=0;f.port=port;
     }
    }
   }
   const m=meshes.get(p.id);
   if(!p.dead&&(old.dead||p.level!==old.level))scars.clear(m);
   if(!p.dead&&!old.dead&&old.hp>p.hp&&range<1800){
    const hit=p.lastHit;
    let point=m?.position??p;
    if(m&&hit&&hit.t!==old.lastHit?.t){
     point=origin.set(hit.x,hit.y,hit.z).applyQuaternion(m.quaternion).add(m.position);
     if(range<200)scars.add(m,hit)
    }
    for(let i=0;i<12;i++)puff(point.x,point.y+.55,point.z,'spark');
    if(own)motion.strike(Math.min(.9,.28+(old.hp-p.hp)*.007),hit?Math.sign(hit.x):0)
   }
   if(p.wreck&&(p.deaths!==old.deaths||p.wreck.stage!==old.wreck?.stage)){
    const proximity=Math.max(0,1-range/260);
    const strength=p.wreck.stage==='impact'&&p.wreck.surface==='water'?.62:p.wreck.burst?1.2:.96;
    motion.strike(proximity*proximity*strength,side)
   }
  }
  previous=next
 }
 function airTrail(p,m,dt){
  const damage=p.damage??{},engine=damage.engine??0,hull=damage.hull??0,level=p.level;
  const severe=severeDamage('engine',engine)||hull>.74;
  let source=null,kind='oil';
  if(engine>=DAMAGE_CAUTION){source=[0,.14,hasPropeller(level)?-3.7:4.5];kind=severe?'soot':'oil'}
  else if(hull>.22){source=[0,.65,1.2];kind=severe?'soot':'oil'}
  if(!source){smokeSources.delete(p.id);return}
  origin.fromArray(source).applyQuaternion(m.quaternion).add(m.position);
  let prev=smokeSources.get(p.id);
  if(!prev){prev={at:origin.clone(),life:p.deaths};smokeSources.set(p.id,prev)}
  const distance=prev.at.distanceTo(origin);
  if(prev.life!==p.deaths||distance>dt*p.speed*2+30)prev.at.copy(origin);
  const steps=Math.min(15,Math.max(1,Math.ceil(prev.at.distanceTo(origin)/1.9)));
  for(let i=1;i<=steps;i++){
   scatter.lerpVectors(prev.at,origin,i/steps);
   const particle=puff(scatter.x,scatter.y,scatter.z,kind);
   particle.strength*=.66;
  }
  prev.at.copy(origin);prev.life=p.deaths;

 }
 function removeFlashes(list){
  for(const {sprite} of list){scene.remove(sprite);sprite.material.dispose()}
 }
 function update(planes,shots,meshes,dt,camera,weather,optic,events,now){
  blastLight.intensity*=Math.exp(-dt*13);
  const {sun,direct}=weather;
  for(const e of events??[]){
   const ignition=e.kind==='water-ignition';
   const hive=e.kind==='hive-hit'||e.kind==='hive-guard';
   const groundHit=e.kind==='round-impact',wreck=e.kind==='wreck-impact';
   if((!groundHit&&!wreck&&!ignition&&!hive&&e.kind!=='missile-impact')||e.id<=lastCombatEffect)continue;
   lastCombatEffect=e.id;
   const [x,y,z]=e.points.at(-1);
   if(now-e.t>(wreck?.85:ignition?.42:.30)||camera.position.distanceToSquared(origin.set(x,y,z))>(ignition?3900:2400)**2)continue;
   if(groundHit){
    const hard=e.style==='bridge'||e.style==='building';
    const [nx,ny,nz]=e.normal??[0,1,0];
    for(let i=0;i<4;i++){
     const p=puff(x+nx*.22,y+ny*.22,z+nz*.22,hard&&i<2?'spark':'land'),speed=4+Math.random()*9;
     p.radius*=.19;p.growth*=.26;p.dx=p.dx*.24+nx*speed;p.dz=p.dz*.24+nz*speed;p.dy=p.dy*.18+ny*speed;
     p.gravity=hard?-18:-5;p.max=p.life=.24+Math.random()*.32;
    }
    continue;
   }
   if(wreck){
    const speed=Math.hypot(e.vx,e.vy,e.vz),strength=Math.min(1,.32+speed/390);
    illuminate(x,y+3,z,camera,4300*strength);
    if(burnSites.length>=12)burnSites.shift();
    burnSites.push({x,y,z,end:e.t+2.8+2.8*strength,next:now+.14,vx:e.vx*.028,vz:e.vz*.028});
    for(let i=0;i<32;i++){
     const along=Math.random()*.12,p=puff(x+e.vx*along,y+1,z+e.vz*along,i<10?'blast':i<20?'land':'soot');
     p.dx+=e.vx*.12;p.dz+=e.vz*.12;p.dy+=strength*(i<10?18:9);p.radius*=strength;
    }
    for(let i=0;i<14;i++){const p=puff(x,y+1,z,'ember');p.dx+=e.vx*.18;p.dz+=e.vz*.18}
    continue;
   }
   if(ignition){
    const rocket=shots.find(s=>s.id===e.shot);
    if(rocket){
     const dx=rocket.x-x,dy=rocket.y-y,dz=rocket.z-z,steps=Math.min(22,Math.ceil(Math.hypot(dx,dy,dz)/3.2));
     for(let i=1;i<=steps;i++){
      const progress=i/steps,p=puff(x+dx*progress,y+dy*progress,z+dz*progress,'steam');
      p.dy*=.31;p.max=p.life=.70+Math.random()*.32;
     }
    }
    for(let i=0;i<18;i++)puff(x,y+i*.37,z,'steam');
    for(let i=0;i<6;i++){
     const flash=puff(x,y+1.5+i*.80,z,'fire');
     flash.dx*=.25;flash.dz*=.25;flash.dy+=10;flash.radius*=1.24;flash.growth=4;
    }
    const beacon=new T.Sprite(flare.clone());
    beacon.material.color.setHex(0xffe6ba);beacon.position.set(x,y+2.2,z);beacon.renderOrder=8.7;scene.add(beacon);
    ignitions.push({beacon,t:e.t});
    continue;
   }
   const small=e.style==='small'||e.kind==='hive-guard';illuminate(x,y,z,camera,small?460:1800);
   for(let i=0;i<(small?3:8);i++)puff(x,y,z,'fire');
   for(let i=0;i<(small?6:15);i++)puff(x,y,z,'spark');
   for(let i=0;i<(small?3:7);i++)puff(x,y,z,'soot');
  }
  for(let i=burnSites.length-1;i>=0;i--){
   const site=burnSites[i],left=site.end-now;
   if(left<=0){burnSites.splice(i,1);continue}
   if(now<site.next)continue;
   site.next=now+.14;
   const along=Math.random(),x=site.x+along*site.vx,z=site.z+along*site.vz;
   const smoke=puff(x,site.y+1,z,'soot');smoke.dx+=weather.wind*7;smoke.dy+=5;smoke.max=smoke.life=2.1;
   smoke.strength*=Math.min(1,left);
   if(left>1.8){const fire=puff(x,site.y+.6,z,'fire');fire.radius*=.5;fire.growth*=.4}
  }
  for(let i=ignitions.length-1;i>=0;i--){
   const {beacon,t}=ignitions[i],age=Math.max(0,now-t);
   if(age>.62){beacon.removeFromParent();beacon.material.dispose();ignitions.splice(i,1);continue}
   beacon.scale.setScalar(17+age*12);beacon.material.opacity=(1-age/.62)**2;
  }
  emitClock+=dt;const emittedDt=emitClock,emit=emitClock>.052;if(emit)emitClock=0;const ids=new Set();
  for(const p of planes){
   ids.add(p.id);const m=meshes.get(p.id);if(!m)continue;const {x,y,z}=m.position;
   const floor=ground(x,z),alt=y-Math.max(floor,0);
   let sh=shadowMap.get(p.id);if(!sh){sh=new T.Mesh(disc,new T.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));sh.renderOrder=7.2;scene.add(sh);shadowMap.set(p.id,sh)}
   sh.visible=m.visible&&direct>.08&&sun.y>.13&&alt>=0&&alt<155&&!p.dead&&m.position.distanceToSquared(camera.position)<2000000;
   if(sh.visible){let lightHeight=alt,sx=x,sz=z;
    for(let step=0;step<2;step++){sx=x-lightHeight*sun.x/sun.y;sz=z-lightHeight*sun.z/sun.y;lightHeight=Math.max(0,y-Math.max(0,ground(sx,sz)))}
    sh.position.set(sx,Math.max(.35,ground(sx,sz)+.8),sz);sh.rotation.y=p.yaw;sh.scale.set(15+alt*.1,1,8+alt*.10);sh.material.opacity=.65*direct*(1-alt/155)*Math.exp(-1*(sh.position.distanceTo(camera.position)*scene.fog.density)**2)}
   if(!p.wreck){if(emit&&m.visible&&m.position.distanceToSquared(camera.position)<2400**2)airTrail(p,m,emittedDt);continue}
   const burst=p.wreck.burst,signature=p.deaths+':'+p.wreck.stage;
   if(p.wreck.canopy&&seen.get('glass:'+p.id)!==p.deaths){
    seen.set('glass:'+p.id,p.deaths);
    if(p.wreck.age<.57&&m.position.distanceToSquared(camera.position)<640**2)glassDebris(p,m);
   }
   if(burst&&seen.get('burst:'+p.id)!==p.deaths){
    seen.set('burst:'+p.id,p.deaths);
    if(p.wreck.age<.55){
     illuminate(burst.x,burst.y,burst.z,camera,2600);debris(burst);debris(burst);
     for(let i=0;i<27;i++)puff(burst.x,burst.y,burst.z,'blast');
     for(let i=0;i<28;i++)puff(burst.x,burst.y,burst.z,'ember');
     for(let i=0;i<13;i++)puff(burst.x,burst.y,burst.z,'soot')
    }
   }
   if(seen.get(p.id)!==signature){
    seen.set(p.id,signature);const kind=p.wreck.stage==='impact'?p.wreck.surface:'fire';
    if(kind==='water'||burst&&p.wreck.stage==='breakup'||p.wreck.cause==='pilot'&&p.wreck.stage==='fall')continue;
    debris(p);if(kind==='land')continue;
    for(let i=0;i<13;i++)puff(p.x,p.y+1,p.z,kind);
    for(let i=0;i<18;i++)puff(p.x,p.y+1,p.z,'ember');
    if(p.wreck.stage==='breakup')for(let i=0;i<20;i++)puff(x,y,z,'smoke');
   }
   if(emit&&p.wreck.stage==='fall'&&(p.wreck.cause!=='pilot'||(p.damage?.engine??0)>.22)){for(let i=0;i<3;i++)puff(x,y+1,z,'smoke');puff(x,y,z,'fire')}

  }
  for(const id of smokeSources.keys())if(!ids.has(id))smokeSources.delete(id);
  for(const [id,m] of shadowMap)if(!ids.has(id)){scene.remove(m);m.material.dispose();shadowMap.delete(id);seen.delete(id);seen.delete('burst:'+id);seen.delete('glass:'+id)}
  for(const [id,list] of flashes){
   const m=meshes.get(id);if(!m){removeFlashes(list);flashes.delete(id);continue}
   for(const f of list){
    f.sprite.visible=f.age<.046&&m.visible;
    if(f.sprite.visible){
     const [x,y,z]=f.port;
     origin.set(x,y,-z).applyQuaternion(m.quaternion).add(m.position);
     f.sprite.position.copy(origin);f.sprite.scale.setScalar(2.6*(1-f.age/.046));
    }
    f.age+=dt;
   }
  }
  if(emit){
   const active=new Set();
   for(const s of shots){
    if(s.kind==='gun'||s.energy||!s.lit||Math.hypot(s.x-camera.position.x,s.y-camera.position.y,s.z-camera.position.z)>2800)continue;
    active.add(s.id);const last=trailHeads.get(s.id),style=missileStyle(s);
    const makeWake=(x,y,z)=>{
     const p=puff(x,y,z,'trail',style);
     p.dx+=weather.wind*7;p.dz+=weather.wind*3;p.dy*=.31;
     if(s.small){p.radius*=.69;p.strength*=.74}
    };
    if(!last)makeWake(s.x,s.y,s.z);
    else if(last.x!==s.x||last.y!==s.y||last.z!==s.z){
     const dx=s.x-last.x,dy=s.y-last.y,dz=s.z-last.z,steps=Math.min(7,Math.ceil(Math.hypot(dx,dy,dz)/8));
     for(let i=1;i<=steps;i++)makeWake(last.x+dx*i/steps,last.y+dy*i/steps,last.z+dz*i/steps)
    }
    trailHeads.set(s.id,s)
   }
   for(const key of trailHeads.keys())if(!active.has(key))trailHeads.delete(key)
  }
  for(let i=0;i<limit;i++){const p=particles[i];if(p.life<=0){alpha[i]=0;continue}p.life-=dt;p.dy+=p.gravity*dt;p.x+=p.dx*dt;p.y+=p.dy*dt;p.z+=p.dz*dt;
   pos[i*3]=p.x;pos[i*3+1]=p.y;pos[i*3+2]=p.z;sizes[i]=p.radius+(p.max-p.life)*p.growth;alpha[i]=p.strength*Math.max(0,p.life/p.max)
  }
  for(const f of fragments){if(f.life<=0)continue;f.life-=dt;f.dy-=22*dt;f.m.position.x+=f.dx*dt;f.m.position.y+=f.dy*dt;f.m.position.z+=f.dz*dt;f.m.rotation.x+=dt*3;f.m.rotation.z+=dt*5;
   if(f.m.position.y<Math.max(0,ground(f.m.position.x,f.m.position.z)))f.life=0;f.m.visible=f.life>0}
  mat.uniforms.density.value=scene.fog.density;mat.uniforms.px.value=innerHeight;mat.uniforms.smokeLight.value=optic?1:weather.nightLight;
  for(const name of ['position','tint','radius','opacity','style'])g.attributes[name].needsUpdate=true
 }
 function reset(){
  blastLight.intensity=0;lastCombatEffect=0;smokeSources.clear();trailHeads.clear();motion.reset();previous.clear();
  for(const list of flashes.values())removeFlashes(list);flashes.clear();
  for(const {beacon} of ignitions){beacon.removeFromParent();beacon.material.dispose()}ignitions.length=0;burnSites.length=0;
  for(const f of fragments){f.life=0;f.m.visible=false}
  seen.clear();for(const p of particles)p.life=0;alpha.fill(0);
  for(const s of shadowMap.values()){scene.remove(s);s.material.dispose()}shadowMap.clear();
 }
 return {update,reset,observe,motion}
}
