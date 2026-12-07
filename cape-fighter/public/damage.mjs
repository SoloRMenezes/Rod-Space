import {canopyShape,frameDesign,hasPropeller,models,wingStations} from './aircraft.mjs';
import {energyStyle} from './weapons.mjs?v=20261207-shield';

export const DAMAGE_PENALTY=5;
export const ENGINE_STUTTER_AT=.12;
export const DAMAGE_CAUTION=.04;
export const severeDamage=(part,value)=>value>=(part==='engine'?ENGINE_STUTTER_AT:.20);
export function freshDamage(){return {engine:0,leftWing:0,rightWing:0,tail:0,hull:0}}

// Local renderer axes are right, up and aft. Undo its Y-X-Z rotation in reverse.
function local(dx,dy,dz,p){
 const cy=Math.cos(p.yaw),sy=Math.sin(p.yaw),cp=Math.cos(p.pitch),sp=Math.sin(p.pitch),cb=Math.cos(p.bank),sb=Math.sin(p.bank);
 const x=cy*dx-sy*dz,z=sy*dx+cy*dz,y=cp*dy+sp*z;
 return {x:cb*x+sb*y,y:-sb*x+cb*y,z:-sp*dy+cp*z};
}
function ellipsoid(a,d,x,y,z,rx,ry,rz){
 const ax=(a.x-x)/rx,ay=(a.y-y)/ry,az=(a.z-z)/rz,dx=d.x/rx,dy=d.y/ry,dz=d.z/rz;
 const constant=ax*ax+ay*ay+az*az-1;
 if(constant<=0)return 0;
 const quadratic=dx*dx+dy*dy+dz*dz,linear=ax*dx+ay*dy+az*dz;
 const discriminant=linear*linear-quadratic*constant;
 if(discriminant<0||quadratic<1e-12)return Infinity;
 const t=(-linear-Math.sqrt(discriminant))/quadratic;
 return t>=0&&t<=1?t:Infinity;
}
// Clip the segment to one convex volume, including its front and back.
function entry(a,d,planes,pad){
 let enter=0,exit=1;
 for(const [nx,ny,nz,limit] of planes){
  const gap=limit+pad*Math.hypot(nx,ny,nz)-nx*a.x-ny*a.y-nz*a.z;
  const rate=nx*d.x+ny*d.y+nz*d.z;
  if(Math.abs(rate)<1e-9){if(gap<0)return Infinity;continue}
  if(rate<0)enter=Math.max(enter,gap/rate);else exit=Math.min(exit,gap/rate);
  if(enter>exit)return Infinity;
 }
 return enter;
}
function wingSections(model){
 const volumes=[],ribs=wingStations(model);
 for(const side of [-1,1])for(let i=1;i<ribs.length;i++){
  const [x0,f0,r0]=ribs[i-1],[x1,f1,r1]=ribs[i];
  const front=(f1-f0)/(x1-x0),rear=(r1-r0)/(x1-x0);
  volumes.push({part:side<0?'leftWing':'rightWing',planes:[
   [-side,0,0,-x0],[side,0,0,x1],[front*side,0,-1,front*x0-f0],[-rear*side,0,1,r0-rear*x0],[0,1,0,.09],[0,-1,0,.16]
  ]});
 }
 return volumes;
}
const wings=models.map(wingSections);

function traceAirframe(a,d,level,pad){
 const model=models[level],design=frameDesign(level),noseShift=((design.nose??5.8)-5.8)*.5;
 let best=ellipsoid(a,d,0,.12,-.18-noseShift,.94*(design.width??1)+pad,1.04*(design.height??1)+pad,5.65+noseShift+pad);
 let part='hull';
 if(best!==Infinity){
  const z=a.z+best*d.z;
 if(hasPropeller(level)?z<-2.65:z>2.4)part='engine';
  else if(z>3.45)part='tail';
 }
 const test=(result,name)=>{if(result<best){best=result;part=name}};
 for(const wing of wings[level])test(entry(a,d,wing.planes,pad),wing.part);
 if(model.twinEngine)for(const x of [-.82,.82])test(ellipsoid(a,d,x,-.04,1,.52+pad,.53+pad,3.65+pad),'engine');
 for(const pod of design.pods??[])for(const side of [-1,1])test(ellipsoid(a,d,pod.x*side,pod.y,pod.z,pod.rx+pad,pod.ry+pad,pod.rz+pad),side<0?'leftWing':'rightWing');
 if(!model.tailless)test(ellipsoid(a,d,0,.20,3.87,2.65+pad,.18+pad,1.0+pad),'tail');
 if(model.canard)for(const side of [-1,1])test(ellipsoid(a,d,side*1.25,.25,-2.9,1.12+pad,.15+pad,.39+pad),side<0?'leftWing':'rightWing');
 for(const x of model.finOffset?[-model.finOffset,model.finOffset]:[0]){
  const lean=x?Math.sign(x)*(model.finCant??.25):0;
  test(ellipsoid(a,d,x+lean*1.1,1.31,3.95,.24+pad,.99+pad,.68+pad),'tail');
 }
 return {best,part};
}

// The broad phase rejects distant aircraft before transforming any vertices.
export function aircraftIntersection(shot,end,p,oldCenter){
 const start=oldCenter??p;
 const sx=shot.x-start.x,sy=shot.y-start.y,sz=shot.z-start.z;
 const ex=end.x-p.x,ey=end.y-p.y,ez=end.z-p.z,dx=ex-sx,dy=ey-sy,dz=ez-sz;
 const length2=dx*dx+dy*dy+dz*dz;
 const t=Math.max(0,Math.min(1,-(sx*dx+sy*dy+sz*dz)/(length2||1)));
 const reach=Math.max(9.17,models[p.level].span+.9);
 if((sx+t*dx)**2+(sy+t*dy)**2+(sz+t*dz)**2>reach**2)return null;
 const a=local(sx,sy,sz,p),d=local(dx,dy,dz,p);
 const pad=shot.kind==='gun'?(energyStyle[shot.energy]?.padding??.33):.83;
 let {best,part}=traceAirframe(a,d,p.level,pad);
 if(shot.kind!=='contact'){
  const {x,y,z,rx,ry,rz}=canopyShape;
  const glass=ellipsoid(a,d,x,y,z,rx,ry,rz);
  // Compare the glass with the solid aircraft before applying the assist padding.
  if(Number.isFinite(glass)&&(glass<best||glass<=traceAirframe(a,d,p.level,0).best)){
   best=glass;part='cockpit';
  }
 }
 if(!Number.isFinite(best))return null;
 const x=a.x+best*d.x,y=a.y+best*d.y,z=a.z+best*d.z;
 const critical=part==='cockpit'?'pilot':part==='hull'&&z>=.15&&z<2.2?'fuel':null;
 return {t:best,part:part==='cockpit'?'hull':part,x,y,z,critical};
}

// Swept contact between opposite airframes. Probe the rendered wing outline and
// fuselage in both directions so bank, height and crossing speed affect contact.
const collisionProbes=models.map(model=>{
 const probes=[[0,0,-4.8],[0,.15,0],[0,.1,4.5]];
 const ribs=wingStations(model);
 for(const side of [-1,1])for(let i=1;i<ribs.length;i++){
  const [startX,startFront,startRear]=ribs[i-1],[endX,endFront,endRear]=ribs[i];
  const steps=Math.ceil((endX-startX)/1.2);
  for(let j=1;j<=steps;j++){
   const t=j/steps,x=side*(startX+(endX-startX)*t);
   const front=startFront+(endFront-startFront)*t,rear=startRear+(endRear-startRear)*t;
   probes.push([x,0,front*.74+rear*.26],[x,0,front*.26+rear*.74]);
  }
 }
 return probes
});
function worldOffset([x,y,z],p){
 const cb=Math.cos(p.bank),sb=Math.sin(p.bank),cp=Math.cos(p.pitch),sp=Math.sin(p.pitch),cy=Math.cos(p.yaw),sy=Math.sin(p.yaw);
 const a=x*cb-y*sb,b=x*sb+y*cb,c=b*sp+z*cp;
 return [a*cy+c*sy,b*cp-z*sp,c*cy-a*sy]
}
export function airframeContact(a,b,a0,b0){
 const rx=a0.x-b0.x,ry=a0.y-b0.y,rz=a0.z-b0.z;
 const vx=a.x-b.x-rx,vy=a.y-b.y-ry,vz=a.z-b.z-rz;
 const span2=vx*vx+vy*vy+vz*vz;
 const t=Math.max(0,Math.min(1,-(rx*vx+ry*vy+rz*vz)/(span2||1)));
 const reach=Math.max(16,models[a.level].span+models[b.level].span+.83);
 if((rx+vx*t)**2+(ry+vy*t)**2+(rz+vz*t)**2>reach**2)return Infinity;
 function probe(from,to,start,targetStart){
  let closest=Infinity;
  for(const point of collisionProbes[from.level]){
   const [x,y,z]=worldOffset(point,from);
   const hit=aircraftIntersection({x:start.x+x,y:start.y+y,z:start.z+z,kind:'contact'},
    {x:from.x+x,y:from.y+y,z:from.z+z},to,targetStart);
   if(hit)closest=Math.min(closest,hit.t);
  }
  return closest
 }
 return Math.min(probe(a,b,a0,b0),probe(b,a,b0,a0));
}

const capacity={engine:.57,leftWing:.51,rightWing:.51,tail:.50,hull:.95};
export function damageAt(p,hit,damage,maxHp,time){
 p.damage??=freshDamage();
 p.damage[hit.part]=Math.min(1,p.damage[hit.part]+damage/(maxHp*capacity[hit.part]));
 p.lastHit={part:hit.part,x:hit.x,y:hit.y,z:hit.z,t:time};
 p.hp-=damage;
}
