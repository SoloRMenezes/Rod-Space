import {airspaceExit,ground} from './geography.mjs';
import {levelProtected,curveToward,gunAim,towards,trackQuality} from './weapons.mjs?v=20261207-shield';
import {belowSurface} from './water-flight.mjs';

const gunPort=[[.35,.08,4.2]], missilePorts=[[-2.2,-.25,1.1],[2.2,-.25,1.1]];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const unit=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n)};
const motors={
 glide:{delay:.33,rise:5.0},sprint:{delay:.045,rise:7.6},quick:{delay:.035,rise:5.05},
 steady:{delay:.13,rise:2.9},surface:{rise:5.4},
};

export function attackOrigin(p,w){
 return {pilot:{name:p.name,bot:p.bot},level:p.level,label:w.label,en:w.en};
}

export function rangeMultiplier(distance){
 return 1-.18*clamp((distance-1000)/4000,0,1);
}

export function gunPorts(w,round){
 const ports=w.ports??gunPort;
 return w.salvo?ports:[ports[(round-1)%ports.length]];
}

export function weaponBasis(p,f){
 const cb=Math.cos(p.bank),sb=Math.sin(p.bank),sp=Math.sin(p.pitch),cp=Math.cos(p.pitch),cy=Math.cos(p.yaw),sy=Math.sin(p.yaw);
 return {
  f,
  right:[cy*cb+sy*sp*sb,cp*sb,-sy*cb+cy*sp*sb],
  up:[-cy*sb+sy*sp*cb,cp*cb,sy*sb+cy*sp*cb],
 };
}

export function portPosition(p,{f,right,up},[x,y,z]){
 return {x:p.x+x*right[0]+y*up[0]+z*f[0],y:p.y+x*right[1]+y*up[1]+z*f[1],z:p.z+x*right[2]+y*up[2]+z*f[2]};
}

export function gunVolley(p,w,basis,eligible,locked,now,nextId){
 const ports=gunPorts(w,p.volleyIndex),fan=w.fan?[[-.084,.18],[0,.64],[.084,.18]]:[[0,1]];
 const speed=w.speed*(1+.02*(p.mods[5]??0))+p.speed,boost=1+.015*p.mods[1];
 const spread=w.focus?.033*Math.exp(-p.gunHold*4)+.003:.0;
 const aiming=w.converge&&eligible.length?gunAim(p,basis.f,speed,w.life,eligible,locked):basis.f;
 return ports.flatMap(port=>{
  const origin=portPosition(p,basis,port);
  const aim=w.converge?unit(aiming.map((v,i)=>v*w.converge-basis.right[i]*port[0])):gunAim(origin,basis.f,speed,w.life,eligible,locked);
  return fan.map(([offset,share])=>{
   const id=nextId(), jitter=(Math.sin(id*4.812)+.12)*spread;
   const direction=unit(aim.map((v,i)=>v+basis.right[i]*(offset+jitter)+basis.up[i]*jitter*.38));
   const v=direction.map(component=>component*speed);
   return {id,owner:p.id,originWeapon:attackOrigin(p,w),...origin,v,life:airspaceExit(origin,...v),kind:'gun',type:0,energy:w.energy,
    started:now,tracer:!!w.energy||(p.fired%4===0&&offset===0)||w.fan||w.ring,
    ring:Boolean(w.ring),close:Boolean(w.close),travel:0,damage:w.damage*boost*share/(ports.length*(w.burst??1))};
  });
 });
}

export function missileVolley(p,w,basis,target,now,nextId){
 const options=w.ports??missilePorts,ports=w.salvo?options:[options[(p.volleyIndex-1)%options.length]];
 const initial=Math.max(140,p.speed+w.speed*.25),cruise=p.speed+w.speed;
 return ports.map((port,index)=>{
  const origin=portPosition(p,basis,port);
  const wing=Math.sign(port[0]),rollSide=Math.sign(p.bank)||wing;
  const rise=w.flight==='dive'?.17:w.flight==='moon'?(index===0?.19:-.13):0;
  const out=w.flight==='flank'?.19*rollSide:w.salvo?.17*wing:.06*wing;
  const aim=unit(basis.f.map((v,i)=>v+basis.right[i]*out+(i===1?rise:0)));
  const started=now,ignition=now+(motors[w.flight]?.delay??.10);
  return {id:nextId(),owner:p.id,originWeapon:attackOrigin(p,w),...origin,v:aim.map(v=>v*initial),life:w.life+.26,kind:'guided',type:2,
   flight:w.flight,started,ignition,lit:false,cruise,steer:w.steer*(1+.05*(p.mods[3]??0)),track:target.id,targetLife:target.deaths,
   lateral:basis.right.map(v=>v*(w.flight==='quad'?wing:rollSide)),
   lane:w.flight==='quad'?Math.sign(port[1]):index===0?1:-1,small:ports.length===4,
   nearRange:w.flight==='quad'?9.5:13,
   damage:w.damage*(1+.015*p.mods[1])/ports.length};
 });
}

export function dropSurfaceMissile(p,w,basis,now,id){
 const [x,y,z]=basis.f,pace=clamp(p.speed*.41,17,110);
 const side=p.volleyIndex%2?-1:1;
 const origin=portPosition(p,basis,[side*2.35,-.32,.90]);
 return {id,owner:p.id,originWeapon:attackOrigin(p,w),...origin,v:[x*pace,-clamp(35-y*p.speed*.22,23,105),z*pace],
  kind:'guided',type:2,flight:w.flight,stage:'drop',life:32,started:now,
  cruise:w.speed,steer:w.steer,nearRange:13,range:w.range,maxAltitude:w.maxAltitude,hold:w.hold,maxDeployed:w.maxDeployed,
  track:null,lit:false,damage:w.damage*(1+.015*p.mods[1]),flightLife:w.life};
}

export function floatOnWater(s,where,now){
 const [vx,,vz]=s.v,speed=Math.hypot(vx,vz)||1;
 Object.assign(s,{x:where.x,y:.54,z:where.z,v:[vx/speed*4.6,0,vz/speed*4.6],stage:'float',life:s.hold,readyAt:now+.65});
}

export function updateSurfaceMissile(s,all,now,dt,visible){
 if(s.stage==='drop'){
  const drag=Math.exp(-dt*.18);
  const sink=-Math.min(315,38+Math.max(0,s.y)*.87);
  s.v[0]*=drag;s.v[1]+=(sink-s.v[1])*(-Math.expm1(-dt*(s.y>100?1.32:3.0)));s.v[2]*=drag;
  return false;
 }
 const [vx,,vz]=s.v,x=s.x+vx*dt,z=s.z+vz*dt;
 if(ground(x,z)>-.8){s.v[0]=0;s.v[2]=0}
 else{s.x=x;s.z=z}
 s.life-=dt;
 if(s.life<=0||now<s.readyAt)return false;
 let best=null,nearest=Infinity;
 for(const p of all){
  if(levelProtected(s.originWeapon?.level,p.level)||p.id===s.owner||p.dead||p.safe>0||p.cloaked||p.level===7&&p.skillUntil>now||belowSurface(p)||p.y>s.maxAltitude)continue;
  const horizontal=Math.hypot(p.x-s.x,p.z-s.z),distance=Math.hypot(horizontal,p.y-s.y);
  if(horizontal<=s.range&&distance<nearest&&visible(s,p)){nearest=distance;best=p}
 }
 if(!best)return false;
 const [dx,,dz]=towards(s,best);
 Object.assign(s,{stage:null,y:2.2,v:[dx*47,178,dz*47],started:now,ignition:now,
  life:s.flightLife,track:best.id,targetLife:best.deaths,lit:true});
 return true;
}

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const validTarget=(s,target,now)=>target&&!levelProtected(s.originWeapon?.level,target.level)&&!target.dead&&!target.cloaked&&!(target.level===7&&target.skillUntil>now)&&!belowSurface(target)&&s.targetLife===target.deaths;

function interceptPoint(s,target,forward,range){
 const [x,y,z]=forward(target),speed=target.speed??0;
 const [vx,vy,vz]=[x*speed,y*speed,z*speed],dx=target.x-s.x,dy=target.y-s.y,dz=target.z-s.z;
 const missileSpeed=Math.max(Math.hypot(...s.v),s.cruise*.80);
 const gap=missileSpeed**2-speed**2,dot=dx*vx+dy*vy+dz*vz;
 const denominator=Math.sqrt(Math.max(0,dot*dot+gap*range*range))-dot;
 const time=denominator>0?range*range/denominator:range/missileSpeed;
 const stronger=s.flight==='lead';
 const lead=Math.min(stronger?1.32:.93,time)*(stronger?.93:.74)*clamp(range/90,.26,1);
 const aimX=target.x+vx*lead,aimZ=target.z+vz*lead;
 return {x:aimX,y:Math.max(target.y+vy*lead,ground(aimX,aimZ)+3,1.15),z:aimZ};
}

export function guideMissile(s,planes,forward,now,dt){
 if(now>=s.ignition){
  s.lit=true;
  const speed=Math.hypot(...s.v);
  const next=speed+(s.cruise-speed)*(-Math.expm1(-dt*(motors[s.flight]?.rise??3.55)));
  s.v=s.v.map(v=>v*next/(speed||1));
 }
 if(s.resume&&now>=s.resume.at){
  const target=planes[s.resume.id],n=Math.hypot(...s.v)||1;
  if(validTarget(s,target,now)&&distance(s,target)<850&&towards(s,target).reduce((a,v,i)=>a+v*s.v[i]/n,0)>-.20){
   s.track=target.id;s.diverted=null;s.ignition=now;s.lit=true;
   s.relockNotice=true;
  }
  s.resume=null;
 }
 const target=planes[s.track];
 if(s.track&&!validTarget(s,target,now)){s.track=null;return}
 if(target?.decoyWindow){
  if(s.flight==='relock'&&!s.recovered){
   s.recovered=true;
   s.resume={id:s.track,at:target.decoyWindow.t+.05};
   s.diverted=target.decoyWindow;s.track=null;s.lit=false;s.ignition=s.resume.at;
  }else{
   s.resume=null;s.diverted=target.decoyWindow;s.track=null;s.life=Math.min(s.life,.7);
  }
 }
 if(s.diverted){curveToward(s,s.diverted,dt);return}
 if(!s.track||now<s.ignition)return;
 const age=now-s.started,range=distance(s,target);
 let aim=interceptPoint(s,target,forward,range);
 let steering=range<155?1.24:1;
 switch(s.flight){
  case 'dive':
   if(age<.75&&range>175)aim.y+=64*Math.sin(Math.PI*clamp(age/.75,.14,1))*clamp((range-175)/480,0,1);
   break;
  case 'flank':
   if(age<.87&&range>165){
    const side=89*(1-age/.87)*clamp((range-165)/490,0,1),[x,y,z]=s.lateral;
    aim={x:aim.x+x*side,y:aim.y+y*side,z:aim.z+z*side};
   }
   break;
  case 'turnback':{
   const alignment=towards(s,target).reduce((a,v,i)=>a+v*s.v[i],0)/(Math.hypot(...s.v)||1);
   if(!s.lastPass&&alignment<-.20&&age>.33){
    s.lastPass=now;s.turnbackNotice=true;s.life=Math.max(s.life,1.8);
   }
   if(s.lastPass&&alignment>.32)s.recoveredPass=true;
   if(s.recoveredPass&&alignment<-.24){s.track=null;return}
   if(s.lastPass)steering*=1.26;
   break;
  }
  case 'tail':
   if(range<185){
    const [x,y,z]=forward(target),offset=9*clamp((range-19)/90,0,1);
    aim.x-=x*offset;aim.z-=z*offset;
    aim.y=Math.max(aim.y-y*offset,ground(aim.x,aim.z)+3,1.15);
   }
   break;
  case 'steady':
   steering*=range>350?.78:1.15;
   break;
  case 'quick':
   if(range<420)steering*=1.20;
   break;
  case 'quad':
   if(age<.51&&range>210){
    const split=(1-age/.51)*clamp((range-210)/430,0,1),[x,y,z]=s.lateral;
    aim={x:aim.x+x*38*split,y:Math.max(1.15,aim.y+(y*38+s.lane*25)*split),z:aim.z+z*38*split};
   }
   break;
  case 'moon':
   if(age<.95&&range>180)aim.y=Math.max(aim.y+s.lane*56*(1-age/.95),ground(aim.x,aim.z)+3,1.15);
   break;
  case 'surface':
   if(age<.16)aim.y=Math.max(aim.y,s.y+48);
   break;
 }
 const shooter=planes[s.owner];
 if(shooter){
  const quality=trackQuality(shooter,target);
  steering*=.53+.47*quality;
  const speed=Math.hypot(...s.v)||1;
  const facing=towards(s,target).reduce((sum,n,i)=>sum+n*s.v[i]/speed,0);
  if(age>.38&&facing<-.15&&quality<.67){s.track=null;return}
 }
 curveToward(s,aim,dt,steering);
}
