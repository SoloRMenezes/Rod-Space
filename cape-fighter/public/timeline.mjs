import {wrapAngle} from './aircraft.mjs';

// Render on a continuous simulation clock. Snapshot arrival times may be uneven.
export class FlightTimeline{
 constructor(){this.reset()}
 reset(){this.frames=[];this.time=null}
 push(snapshot){
  const last=this.frames.at(-1);
  if(last&&snapshot.t<=last.t)return;
  this.frames.push({t:snapshot.t,planes:new Map(snapshot.planes.map(p=>[p.id,p]))});
  if(this.time===null)this.time=snapshot.t;
  if(this.frames.length>16)this.frames.shift()
 }
 advance(dt){
  if(!this.frames.length)return;
  const last=this.frames.at(-1).t,lag=last-this.time;
  if(lag>.75)this.time=last-.14;
  else this.time=Math.min(last,this.time+dt*Math.min(1.15,Math.max(.84,1+(lag-.14)*.85)));
  while(this.frames.length>2&&this.frames[1].t<=this.time)this.frames.shift();
 }
 pose(current){
  const a=this.frames[0],b=this.frames[1]||a;
  if(!a)return current;
  const from=a.planes.get(current.id),to=b.planes.get(current.id);
  if(!from||!to)return current;
  const t=Math.max(0,Math.min(1,(this.time-a.t)/(b.t-a.t||1)));
  if((from.dead&&!to.dead)||Math.hypot(from.x-to.x,from.y-to.y,from.z-to.z)>150)return t<1?from:to;
  const mix=(u,v)=>u+(v-u)*t;
  const angle=(u,v)=>u+wrapAngle(v-u)*t;
  return {x:mix(from.x,to.x),y:mix(from.y,to.y),z:mix(from.z,to.z),pitch:angle(from.pitch,to.pitch),yaw:angle(from.yaw,to.yaw),bank:angle(from.bank,to.bank),dead:from.dead}
 }
}
