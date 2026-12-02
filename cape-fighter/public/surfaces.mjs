import * as T from './vendor/three.js';

export function wingAt(ribs,x,fraction){
 const i=ribs.findIndex(row=>row[0]>=x);
 if(i<1){const row=i<0?ribs[ribs.length-1]:ribs[0];return row[1]+fraction*(row[2]-row[1])}
 const a=ribs[i-1],b=ribs[i],t=(x-a[0])/(b[0]-a[0]);
 const front=a[1]+(b[1]-a[1])*t,back=a[2]+(b[2]-a[2])*t;return front+(back-front)*fraction
}
// The fixed panel and separate trailing surface share the same straight hinge.
export function splitPanel(ribs,inner,outer,fraction){
 const sections=[...new Set([...ribs.map(r=>r[0]),inner,outer])].sort((a,b)=>a-b);
 const z0=wingAt(ribs,inner,fraction),z1=wingAt(ribs,outer,fraction);
 const hinge=x=>z0+(z1-z0)*(x-inner)/(outer-inner);
 const fixed=sections.map(x=>[x,wingAt(ribs,x,0)]);
 for(const x of [...sections].reverse()){
  const rear=wingAt(ribs,x,1);
  if(x>=outer||x<inner)fixed.push([x,rear]);
  if(x<=outer&&x>=inner)fixed.push([x,hinge(x)-.009]);
  if(x===inner)fixed.push([x,rear])
 }
 const flap=[[inner,z0+.009],[outer,z1+.009],...sections.filter(x=>x>=inner&&x<=outer).reverse().map(x=>[x,wingAt(ribs,x,1)])];
 return {fixed,flap,inner,outer,z0,z1}
}

const bound=v=>Math.min(1,Math.max(-1,v));
const angularDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export function updateSurfaces(mesh,p,pose,dt=1/60){
 const rig=mesh.userData.surfaces;
 if(!rig||mesh.isLOD&&mesh.getCurrentLevel()!==0){if(rig)rig.previous=false;return}
 const step=Math.max(1/240,Math.min(.1,dt));
 let roll=0,pitch=0,yaw=0;
 if(rig.previous&&rig.life===p.deaths&&!p.dead){
  roll=bound(angularDelta(pose.bank,rig.bank)/step*.70);
  pitch=bound(angularDelta(pose.pitch,rig.pitch)/step*1.20);
  yaw=bound(angularDelta(pose.yaw,rig.yaw)/step*1.75)
 }
 const blend=rig.previous&&rig.life===p.deaths?-Math.expm1(-step*14):1;
 rig.bank=pose.bank;rig.pitch=pose.pitch;rig.yaw=pose.yaw;rig.life=p.deaths;rig.previous=true;
 for(const part of rig.parts){
  const wing=part.kind==='aileron',rudder=part.kind==='rudder';
  const loss=p.damage?.[wing?(part.side<0?'leftWing':'rightWing'):'tail']??0;
  let command=wing?part.side*roll*.43:rudder?-yaw*.37:-pitch*.45;
  if(wing&&rig.tailless)command-=pitch*.37*(1-.75*(p.damage?.tail??0));
  const droop=Math.max(0,(loss-.28)/.72);
  const desired=command*(1-.91*loss)+droop*droop*(rudder?.57:.86);
  part.angle+=(desired-part.angle)*blend;
  part.mesh.quaternion.setFromAxisAngle(part.axis,part.angle)
 }
}
