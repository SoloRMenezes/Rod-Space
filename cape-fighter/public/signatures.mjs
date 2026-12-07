import {stationsPerShell,stationPoint} from './hive-shell.mjs';
import {attackOrigin,portPosition,rangeMultiplier,weaponBasis} from './armament.mjs?v=20261207-shield';
import {airspaceExit,ground,HALF} from './geography.mjs';
import {belowSurface} from './water-flight.mjs';
import {levelProtected,hiveSystem,loadouts,trackQuality,sightPoint,curveToward} from './weapons.mjs?v=20261207-shield';

const xyz=p=>[p.x,p.y,p.z];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t});
const forward=p=>[-Math.sin(p.yaw)*Math.cos(p.pitch),Math.sin(p.pitch),-Math.cos(p.yaw)*Math.cos(p.pitch)];
const basis=p=>weaponBasis(p,forward(p));
const point=(p,b,x,y,z)=>portPosition(p,b,[x,y,z]);
const hull={part:'hull',x:0,y:.1,z:0};
const eligible=(p,owner)=>!levelProtected(owner.level,p.level)&&p.id!==owner.id&&!p.dead&&p.safe<=0&&!p.cloaked&&!belowSurface(p);

function nearSegment(a,b,q,width){
 const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z;
 const t=((q.x-a.x)*x+(q.y-a.y)*y+(q.z-a.z)*z)/(x*x+y*y+z*z||1);
 return t>=0&&t<=1&&distance(mix(a,b,t),q)<width;
}
function traces(arena,p,w,lines,all,terrain,width,scale=1){
 const originWeapon=attackOrigin(p,w),hit=new Set();
 const shells=droneContacts(arena).shells;
 for(const [lane,path] of lines.entries()){
  const a=path[path.length-2],b=path[path.length-1];
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
  if(dx||dy||dz){
   const t=airspaceExit(a,dx,dy,dz);
   path[path.length-1]={x:a.x+dx*t,y:a.y+dy*t,z:a.z+dz*t};
  }
  const points=[xyz(path[0])];
  for(let i=1;i<path.length;i++){
   const start=path[i-1],clear=terrain(start,path[i]);
   const guard=arena.blockBeam(start,clear,p.id,shells),end=guard?.impact??clear;
   points.push(xyz(end));
   for(const enemy of all){
    if(enemy.id===guard?.owner||!eligible(enemy,p)||hit.has(enemy)||!nearSegment(start,end,enemy,width)||terrain(start,enemy)!==enemy)continue;
    if(!shells.has(enemy.id)||!arena.blockBeam(start,enemy,p.id,shells))hit.add(enemy);
   }
   if(end!==path[i])break;
  }
  const continuous=w.pattern==='fork'&&p.skillUntil>arena.t;
  const detail=continuous?{owner:p.id,lane,origin:xyz(p),rotation:[p.pitch,p.yaw,p.bank],until:p.skillUntil}:{owner:p.id};
  if(w.pattern==='lance')detail.power=scale;
  arena.combat(continuous?'fork-stream':'ray',w.energy,points,0,w.pattern==='lance'?.16:.32,detail);
 }
 const damage=w.damage*scale*(1+.015*p.mods[1]);
 for(const enemy of hit){
  if(w.pattern==='lance')arena.combat('beam-hit',w.energy,[xyz(enemy)],13,.28,{owner:p.id,target:enemy.id});
  arena.strike(enemy,p,hull,damage*rangeMultiplier(distance(p,enemy)),0,originWeapon);
 }
 if(hit.size)p.hits++;
}
function pose(p){return {x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:p.pitch,bank:p.bank};}
// Each wave distributes escort stations over the hull. Both the room and the renderer
// use the same release curve so an interceptor starts at its visible escort station.
export function hiveFormation(slot,age,id,unit=0,stationId=unit*4+slot,time=age){
 const station=stationId%stationsPerShell,[sx,latitude,sz]=stationPoint(stationId);
 const phase=time*.34,cos=Math.cos(phase),sin=Math.sin(phase),x=sx*cos+sz*sin,z=sz*cos-sx*sin;
 const t=Math.max(0,age-.008*station),rise=Math.min(1,t/.40);
 const spread=Math.min(1,Math.max(0,(t-.32)/.88));
 const angle=Math.acos(z)*spread*spread*(3-2*spread);
 const scale=Math.sin(angle)/Math.max(.001,Math.hypot(x,latitude));
 const radius=4+14*rise*(2-rise);
 return [x*scale*radius+(slot%2?1:-1)*3*(1-spread),latitude*scale*radius+.6,Math.cos(angle)*radius];
}

export function strikeWingPose(slot,age){
 const side=slot?1:-1,t=Math.max(0,Math.min(1,age)),open=t*t*(3-2*t);
 const exit=Math.max(0,Math.min(1,age-5));
 return {side,open,x:side*(4+open*(18+3*Math.sin(age*1.6))+exit*exit*48),y:open*(3+1.5*Math.sin(age*2+slot))+exit*exit*22,z:-2+open*(23+6*Math.sin(age*1.2+slot))+exit*exit*430};
}
export function beamContacts(p,w,all,terrain){
 const axis=forward(p),threshold=Math.cos(w.aimAngle*Math.PI/180),contacts=[];
 for(const enemy of all){
  if(!eligible(enemy,p))continue;
  const range=distance(p,enemy);
  if(range<1||range>w.range)continue;
  const dot=((enemy.x-p.x)*axis[0]+(enemy.y-p.y)*axis[1]+(enemy.z-p.z)*axis[2])/range;
  if(dot>=1-(1-threshold)*trackQuality(p,enemy)&&terrain(p,enemy)===enemy)contacts.push({enemy,dot});
 }
 return contacts.sort((a,b)=>b.dot-a.dot).slice(0,w.beamTargets).map(c=>c.enemy);
}
export function launchHive(arena,p,count){
 const w=hiveSystem,b=basis(p),occupied=new Set();
 for(const d of arena.devices)if(d.kind==='hive'&&d.owner===p.id&&d.life===p.deaths){
  for(let i=0;i<d.units;i++)occupied.add(d.stations?.[i]??i*4+d.slot);
 }
 let nextFree=0;
 for(let slot=0;count>0;slot++){
  const units=Math.min(w.flightSize,count),id=++arena.id;
  const stations=[];
  for(let i=0;i<units;i++){
   let n=slot+4*i;if(occupied.has(n)){while(occupied.has(nextFree))nextFree++;n=nextFree++}occupied.add(n);stations.push(n);
  }
  arena.devices.push({id,stations,owner:p.id,life:p.deaths,level:p.level,kind:'hive' ,start:arena.t,...pose(p),
   ...point(p,b,...hiveFormation(slot,0,id,units-1)),slot,units,mode:'escort',next:arena.t+1.50+slot*.19});
  count-=units;
 }
 let extent=stationsPerShell;for(const n of occupied)extent=Math.max(extent,n+1);
 for(const d of arena.devices)if(d.owner===p.id&&d.kind==='hive')d.extent=extent;
}
export function fireSignature(arena,p,w,all,terrain,contacts=[],quick=false){
 const b=basis(p),at=(x,y,z)=>point(p,b,x,y,z);
 function deploy(extra={}){
  arena.devices.push({id:++arena.id,owner:p.id,life:p.deaths,level:p.level,kind:w.pattern,
   start:arena.t,originWeapon:attackOrigin(p,w),...pose(p),...extra});
 }
 switch(w.pattern){
 case 'wingpair':
  for(let slot=0;slot<2;slot++)deploy({slot,hp:520,next:arena.t+.85+slot*.20});
  break;
 case 'fork':
 case 'cross':{
  const cross=w.pattern==='cross';
  const ports=cross?[[-1,-1],[-1,1],[1,-1],[1,1]]:[[-1,0],[1,0]];
  const paths=ports.map(([x,y],i)=>{
   const convergence=contacts.length?sightPoint(p,contacts[i%contacts.length]):at(0,0,cross?130:200);
   const end=beamEnd(p,b,convergence,w.range);
   return [at(x*(cross?4.5:1.38),y*(cross?1.6:0),cross?.8:4.1),convergence,
    point(end,b,-x*(cross?72:13),-y*72,0)];
  });
  traces(arena,p,w,paths,all,terrain,cross?38:29);break;
 }
 case 'tide':{
  const openPath=(a,b)=>{
   const steps=Math.max(1,Math.ceil(distance(a,b)/14));
   for(let i=1;i<=steps;i++){
    const q=mix(a,b,i/steps);
    if(q.y<=ground(q.x,q.z))return mix(a,b,(i-1)/steps);
   }
   return b;
  };
  const reach=airspaceExit(p,...b.f),tip=at(0,0,reach);
  let hit=designated(p,all,w.range,openPath,w.aimAngle,p,true);
  if(hit&&!nearSegment(p,beamEnd(p,b,sightPoint(p,hit),w.range),hit,22))hit=null;
  if(!hit){
   let nearest=Infinity;
   for(const enemy of all){
    if(levelProtected(p.level,enemy.level)||enemy===p||enemy.dead||enemy.safe>0||enemy.cloaked||!nearSegment(p,tip,enemy,8))continue;
    const range=distance(p,enemy);
    if(range<nearest&&openPath(p,enemy)===enemy){nearest=range;hit=enemy}
   }
  }
  const end=hit??openPath(p,tip);
  const links=[p,end];
  if(hit){
   const next=all.filter(v=>!levelProtected(p.level,v.level)&&v!==hit&&v.id!==p.id&&!v.dead&&!v.cloaked&&v.safe<=0&&distance(hit,v)<=280&&openPath(hit,v)===v)
    .sort((a,b)=>distance(hit,a)-distance(hit,b))[0];
   if(next)links.push(next);
  }
  let reached=0;
  for(let i=1;i<links.length;i++){
   const guard=arena.blockBeam(links[i-1],links[i],p.id);
   if(guard){links.splice(i,links.length-i,guard.impact);break}
   reached=i;
  }
  arena.combat('chain',w.energy,links.map(xyz),0,.38,{owner:p.id});
  for(let i=1;i<links.length;i++){
   const a=links[i-1],b=links[i];
   if((a.y<0)!==(b.y<0)){
    const surface=mix(a,b,-a.y/(b.y-a.y));
    arena.waterHit('guided',surface.x,surface.z,0,180,0);
   }
  }
  if(hit&&reached){
   const damage=w.damage*(1+.015*p.mods[1])*rangeMultiplier(distance(p,hit));
   if(reached===2)arena.strike(links[2],p,hull,damage*.60,0,attackOrigin(p,w));
   arena.strike(hit,p,hull,damage,0,attackOrigin(p,w));p.hits++;
  }
  break;
 }
 case 'orb':{
  const target=contacts[0],origin=at(0,0,6);
  deploy({...origin,tracked:target?.id,targetLife:target?.deaths,visited:[],forward:b.f,
   searchUntil:arena.t+.85,speed:p.speed+850,remaining:airspaceExit(origin,...b.f),lastPoint:xyz(origin)});
  break;
 }
 case 'ram':{
  const level=p.level;
  p.rushLeft=w.window;
  const nose=at(0,0,w.range);
  const contactsHit=[xyz(p)];
  arena.combat('ram-cut',w.energy,contactsHit,distance(p,terrain(p,nose)),.28,{owner:p.id,yaw:p.yaw,pitch:p.pitch,bank:p.bank});
  for(const enemy of all){
   if(!eligible(enemy,p))continue;
   const range=distance(p,enemy);
   const dot=(enemy.x-p.x)*b.f[0]+(enemy.y-p.y)*b.f[1]+(enemy.z-p.z)*b.f[2];
   if(range>w.range||dot<range*.42||terrain(p,enemy)!==enemy)continue;
   contactsHit.push(xyz(enemy));
   arena.strike(enemy,p,hull,w.damage*.56*(1+.015*p.mods[1]),0,attackOrigin(p,w));p.hits++;
  }
  if(p.level===level)deploy({until:arena.t+w.window});break;
 }
 case 'lance':{
  const target=contacts[0];
  p.chargeUntil=arena.t+w.charge;
  p.quickCharge=true;
  deploy({trigger:quick?'secondary':'primary',tracked:target?.id,targetLife:target?.deaths});break;
 }

 }
}
function beamEnd(origin,axes,target,range){
 if(!target)return point(origin,axes,0,0,range);
 return mix(origin,target,range/Math.max(1,distance(origin,target)));
}
function designated(owner,all,range,terrain,degrees=Math.acos(.94)*180/Math.PI,origin=owner,amphibious=false){
 const axis=forward(origin),threshold=Math.cos(degrees*Math.PI/180);
 let best=null,score=threshold;
 for(const v of all){
  if(!v||levelProtected(owner.level,v.level)||v.id===owner.id||v.dead||v.safe>0||v.cloaked||(!amphibious&&belowSurface(v)))continue;
  const d=distance(origin,v);if(d>range||d<1)continue;
  const dot=((v.x-origin.x)*axis[0]+(v.y-origin.y)*axis[1]+(v.z-origin.z)*axis[2])/d;
  if(dot>=score&&dot>=1-(1-threshold)*trackQuality(owner,v)&&terrain(origin,v)===v){score=dot;best=v}
 }
 return best;
}
function incomingRound(s,p){
 if(s.spent||s.owner===p.id||s.kind!=='gun'||distance(s,p)>240)return false;
 const nose=forward(p),v=s.v.map((n,i)=>n-nose[i]*p.speed);
 const gap=[p.x-s.x,p.y-s.y,p.z-s.z];
 const time=gap.reduce((sum,n,i)=>sum+n*v[i],0)/(v.reduce((sum,n)=>sum+n*n,0)||1);
 return time>0&&time<.4&&Math.hypot(...gap.map((n,i)=>n-v[i]*time))<14;
}
function advanceOrb(arena,d,p,w,all,dt,terrain){
 const available=q=>eligible(q,p)&&!d.visited.includes(q.id);
 const nearest=()=>all.filter(q=>available(q)&&distance(d,q)<=w.jumpRange&&terrain(d,q)===q)
  .sort((a,b)=>distance(d,a)-distance(d,b))[0];
 let target=arena.planes[d.tracked];
 if(!target||target.deaths!==d.targetLife||!available(target)){
  target=d.visited.length?nearest():null;
  if(!d.visited.length&&arena.t<=d.searchUntil){
   let best=Math.cos(w.aimAngle*Math.PI/180);
   for(const q of all){
    if(!available(q))continue;
    const range=distance(d,q);if(!range||range>w.range)continue;
    const dot=((q.x-d.x)*d.forward[0]+(q.y-d.y)*d.forward[1]+(q.z-d.z)*d.forward[2])/range;
    if(dot>best&&terrain(d,q)===q){target=q;best=dot}
   }
  }
  if(!target&&d.visited.length)return false;
  d.tracked=target?.id;d.targetLife=target?.deaths;
 }
 const start={x:d.x,y:d.y,z:d.z},speed=d.speed;
 if(target){
  const turn={...d,v:d.forward,steer:3.6};curveToward(turn,target,dt);d.forward=turn.v;
 }
 const end={x:d.x+d.forward[0]*speed*dt,y:d.y+d.forward[1]*speed*dt,z:d.z+d.forward[2]*speed*dt};
 const clear=terrain(start,end);
 const hit=all.filter(q=>available(q)&&(distance(d,q)<=w.arcRadius||distance(clear,q)<=w.arcRadius||nearSegment(d,clear,q,w.arcRadius))&&terrain(d,q)===q)
  .sort((a,b)=>distance(d,a)-distance(d,b))[0];
 if(hit){
  Object.assign(d,{x:hit.x,y:hit.y,z:hit.z});d.visited.push(hit.id);
  const position=xyz(d);
  const along=(hit.x-start.x)*d.forward[0]+(hit.y-start.y)*d.forward[1]+(hit.z-start.z)*d.forward[2];
  const tip=mix(start,clear,Math.max(0,Math.min(1,along/(distance(start,clear)||1))));
  arena.combat('chain','ion',[d.lastPoint,xyz(tip),position],0,.30,{owner:p.id,target:hit.id});
  arena.strike(hit,p,hull,w.damage*(1+.015*p.mods[1]),0,d.originWeapon??attackOrigin(p,w));p.hits++;
  const next=nearest();if(!next)return false;
  d.forward=xyz(next).map((n,i)=>(n-position[i])/(distance(hit,next)||1));d.remaining=w.jumpRange*2;d.lastPoint=position;d.tracked=next.id;d.targetLife=next.deaths;return true;
 }
 if(clear!==end)return false;
 d.remaining-=distance(start,end);Object.assign(d,end);
 return d.remaining>0;
}
export function stepDevices(arena,all,dt,terrain){
 const hiveContacts=new Map(),formations=new Map();
 for(const d of arena.devices)if(d.kind==='hive'){
  const group=formations.get(d.owner)??{units:0,away:0};
  group.units+=d.units;if(d.mode!=='escort')group.away++;
  formations.set(d.owner,group);
 }
 arena.devices=arena.devices.filter(d=>{
  const p=arena.planes[d.owner];
  if(!p||p.dead||p.deaths!==d.life)return false;
  if(d.kind==='orb')return advanceOrb(arena,d,p,loadouts[d.level][1],all,dt,terrain);
  if(p.level!==d.level)return false;
  const w=d.kind==='hive'?hiveSystem:loadouts[d.level][1],now=arena.t,age=now-d.start,b=basis(p);
  if(d.kind==='wingpair'){
   if(d.hp<=0)return false;
   if(age<=1||!d.patrol){
    const wing=strikeWingPose(d.slot,Math.min(age,1));
    Object.assign(d,pose(p),point(p,b,wing.x,wing.y,wing.z));
    if(age>=1)d.patrol={x:d.x,y:d.y,z:d.z};
    return true;
   }
   let target=arena.planes[d.tracked];
   if(!target||!eligible(target,p)||distance(target,d)>w.range*1.9)target=null;
   if(now>=d.next){
    const candidates=all.filter(q=>eligible(q,p)&&distance(q,d)<w.range*1.9&&terrain(d,q)===q);
    const score=q=>distance(d,q)*(q===target?0.8:1);
    target=candidates.sort((a,b)=>score(a)-score(b))[0]??null;
    d.tracked=target?.id;
    if(target&&distance(d,target)<w.range){
     const guard=arena.blockBeam(d,target,p.id),end=guard?.impact??target;
     arena.combat(guard?'hive-shot':'hive-hit',w.energy,[xyz(d),xyz(end)],8,.60,{owner:p.id,target:guard?null:target.id});
     if(!guard){arena.strike(target,p,hull,w.damage*(1+.015*p.mods[1]),0,d.originWeapon??attackOrigin(p,w));p.hits++}
    }
    d.next=now+(target?.78:.6);
   }
   const side=d.slot?-1:1,phase=d.id*2.4+side*age*(target?1.8:.65);
   if(target){
    d.patrol={x:target.x,y:target.y,z:target.z};d.sweepAt=now+5;
   }else if(now>=(d.sweepAt??(d.start+6))){
    const heading=d.id*2.4+Math.floor(age/6)*1.57;
    d.patrol.x=Math.max(900-HALF,Math.min(HALF-900,d.patrol.x+1150*Math.cos(heading)));
    d.patrol.z=Math.max(900-HALF,Math.min(HALF-900,d.patrol.z+1150*Math.sin(heading)));
    d.sweepAt=now+6;
   }
   const center=target??d.patrol,radius=target?240:780;
   const lead=target?forward(target).map(n=>n*target.speed*.45):[0,0,0];
   const bound=n=>Math.max(120-HALF,Math.min(HALF-120,n));
   const x=bound(center.x+lead[0]+radius*Math.cos(phase)),z=bound(center.z+lead[2]+radius*Math.sin(phase));
   const dest={x,y:Math.min(3150,Math.max(ground(x,z)+110,center.y+lead[1]+75+38*Math.sin(phase*.7))),z};
   const next=mix(d,dest,Math.min(1,dt*(target?710:510)/Math.max(.001,distance(d,dest))));
   next.y=Math.max(next.y,ground(next.x,next.z)+70);
   d.yaw=Math.atan2(d.x-x,d.z-z);d.pitch=Math.atan2(dest.y-d.y,Math.hypot(x-d.x,z-d.z));
   Object.assign(d,next);return true;
  }
  if(d.kind==='lance'){
   if(p.blackout)return false;
   Object.assign(d,point(p,b,0,1.35,-.65));
   const heldInput=d.trigger==='secondary'?p.input.secondaryHeld:p.input.weapon===1&&p.input.fire;
   if(p.bot?age<w.charge:heldInput)return true;
   const fraction=Math.min(1,age/w.charge),tracked=arena.planes[d.tracked];
   const marked=tracked&&tracked.deaths===d.targetLife&&designated(p,[tracked],w.range,terrain,w.followAngle);
   const target=marked||designated(p,all,w.range,terrain,w.aimAngle);
   const aim=target?mix(point(d,b,0,0,distance(d,target)),target,trackQuality(p,target)):null;
   const power=(w.minDamage+(w.damage-w.minDamage)*fraction)/w.damage;
   traces(arena,p,w,[[d,beamEnd(d,b,aim,w.range)]],all,terrain,12+32*fraction,power);
   p.quickCharge=false;p.chargeUntil=0;p.specialReady=now+w.delay;
   return false;
  }
  if(d.kind==='ram'){
   if(now<d.until)return true;
   const contactsHit=[xyz(p)];
   arena.combat('ram-wave',w.energy,contactsHit,w.ringRadius,.52,{owner:p.id,yaw:p.yaw,pitch:p.pitch,bank:p.bank});
   for(const enemy of all){
    if(eligible(enemy,p)&&distance(p,enemy)<=w.ringRadius&&terrain(p,enemy)===enemy){
     contactsHit.push(xyz(enemy));
     arena.strike(enemy,p,hull,w.damage*(1+.015*p.mods[1]),0,d.originWeapon??attackOrigin(p,w));p.hits++;
    }
   }
   return false;
  }
  if(d.kind!=='hive'||d.units<=0)return false;
  const home=point(p,b,...hiveFormation(d.slot,age,d.id,d.units-1,d.stations?.[d.units-1],now)),group=formations.get(p.id);
  if(!hiveContacts.has(p.id)){
   const enemies=all.filter(v=>eligible(v,p)&&distance(v,p)<=w.range);
   const inbound=arena.shots.filter(s=>!s.spent&&s.owner!==p.id&&
    (s.track===p.id&&distance(p,s)<530||incomingRound(s,p)));
   hiveContacts.set(p.id,{focus:designated(p,enemies,w.range,terrain,w.focusAngle),enemies,inbound});
  }
  const {focus,enemies,inbound}=hiveContacts.get(p.id);
  if(d.mode==='escort'){
   Object.assign(d,home);
   if(age>.40){
    const threat=inbound.find(s=>!s.spent&&terrain(d,s)===s);
    if(threat){
     threat.spent=true;group.units--;d.units--;d.stations?.pop();d.next=now+.46;
     arena.combat('hive-guard','ion',[xyz(d),xyz(threat)],10,.36,{owner:p.id});
     return d.units>0;
    }
   }
   const reserve=Math.max(3,Math.ceil(group.units*(inbound.some(s=>!s.spent)?.82:.47)));
   if(now<d.next||group.units-group.away<=reserve)return true;
   const offset=(d.id+d.units)%Math.max(1,enemies.length);
   let target=focus;
   for(let i=0;!target&&i<enemies.length;i++){
    const candidate=enemies[(offset+i)%enemies.length];
    if(terrain(d,candidate)===candidate)target=candidate;
   }
   if(!target){d.next=now+.28;return true}
   d.tracked=target.id;d.targetLife=target.deaths;d.mode='spool';d.next=now+.22;group.away++;
  }
  const target=arena.planes[d.tracked];
  if(d.mode!=='return'&&(!target||target.deaths!==d.targetLife||!eligible(target,p)||distance(target,p)>w.range*1.35))d.mode='return';
  if(d.mode==='spool'){
   Object.assign(d,home);
   d.yaw=Math.atan2(d.x-target.x,d.z-target.z);d.pitch=Math.atan2(target.y-d.y,Math.hypot(target.x-d.x,target.z-d.z));
   if(now<d.next)return true;
   d.mode='attack';d.origin=xyz(d);
  }
  if(d.mode==='attack'&&distance(d,target)<155){
   const firingAxis=forward(d),range=distance(d,target)+45;
   const tip={x:d.x+range*firingAxis[0],y:d.y+range*firingAxis[1],z:d.z+range*firingAxis[2]};
   const end=terrain(d,tip),hit=nearSegment(d,end,target,12)&&terrain(d,target)===target;
   arena.combat(hit?'hive-hit':'hive-shot','plasma',[xyz(d),xyz(hit?target:end)],12,.60,{owner:p.id,target:hit?target.id:null});
   if(hit){arena.strike(target,p,hull,w.damage*(1+.015*p.mods[1]),0,attackOrigin(p,hiveSystem));p.hits++}
   d.units--;d.stations?.pop();group.units--;group.away--;d.mode='escort';d.next=now+.56;return d.units>0;
  }
  const attacking=d.mode==='attack',dest=attacking?target:home;
  const length=distance(d,dest),travel=(attacking?1100:1380)*dt;
  const next=mix(d,dest,Math.min(1,(attacking?Math.min(travel,Math.max(0,length-90)):travel)/Math.max(.001,length)));
  if(attacking&&terrain(d,next)!==next){d.mode='return';return true}
  d.yaw=Math.atan2(d.x-dest.x,d.z-dest.z);
  d.pitch=Math.atan2(dest.y-d.y,Math.hypot(dest.x-d.x,dest.z-d.z));
  const previous=xyz(d);Object.assign(d,next);
  if(attacking&&d.origin){
   arena.combat('hive-launch','plasma',[d.origin,xyz(next)],0,.42,{owner:p.id});
   d.origin=null;
  }
  if(!attacking&&length<=travel){
   d.mode='escort';group.away--;d.next=now+.56;
  }
  return d.units>0;
 });
}
export function droneContacts(arena){
 const contacts=[],shells=new Map();
 for(const d of arena.devices){
  if(d.kind!=='hive')continue;
  const owner=arena.planes[d.owner];if(!owner||owner.dead)continue;
  d.stations??=Array.from({length:d.units},(_,i)=>d.slot+4*i);
  const b=basis(owner);
  for(let i=0;i<d.units;i++){
   const station=d.stations[i],away=i===d.units-1&&(d.mode==='attack'||d.mode==='return');
   const pos=away?d:point(owner,b,...hiveFormation(d.slot,arena.t-d.start,d.id,i,station,arena.t));
   const node={x:pos.x,y:pos.y,z:pos.z,d,station};contacts.push(node);
   if(!away&&arena.t-d.start>1.45){
    if(!shells.has(owner.id))shells.set(owner.id,{owner,radius:20,nodes:[],extent:d.extent??stationsPerShell});
    shells.get(owner.id).nodes[station]=node;
   }
  }
 }
 return {contacts,shells};
}
export function deviceViews(devices){
 return devices.map(({id,owner,kind,x,y,z,yaw,pitch,bank,start,until,vertices,mode,units,slot,stations,extent})=>({id,owner,kind,x,y,z,yaw,pitch,bank,start,until,vertices,mode,units,slot,stations,extent}));
}
