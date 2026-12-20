// Atomic Realm's road modules use a 12 m grid and a 36 m curve radius.
export const circuitScale=2;
export const circuitExpansion=1.8;
const radius=36;
const corners=[[-240,-240],[144,-240],[144,-120],[252,-120],[252,180],
  [60,180],[60,60],[-72,60],[-72,228],[-240,228]];
const unit=(a,b)=>{
  const d=Math.hypot(b.x-a.x,b.z-a.z);
  return {x:(b.x-a.x)/d,z:(b.z-a.z)/d};
};
const offset=(p,d,n)=>({x:p.x+d.x*n,z:p.z+d.z*n});
export function createCircuitLayout() {
  const pts=corners.map(([x,z])=>({x,z}));
  const bends=pts.map((p,i)=>{
    const incoming=unit(pts[(i+pts.length-1)%pts.length],p);
    const outgoing=unit(p,pts[(i+1)%pts.length]);
    const start=offset(p,incoming,-radius),end=offset(p,outgoing,radius);
    const yaw=Math.atan2(incoming.x,incoming.z);
    const mirror=Math.sign(outgoing.x*Math.cos(yaw)-outgoing.z*Math.sin(yaw));
    return {start,end,incoming,outgoing,yaw,mirror};
  });
  const pieces=[], samples=[];
  const sample=(p,d)=>samples.push({x:p.x*circuitScale,z:p.z*circuitScale,dx:d.x,dz:d.z});
  for(let i=0;i<bends.length;i++){
    const b=bends[i],next=bends[(i+1)%bends.length];
    pieces.push({kind:'curve',...b.start,yaw:b.yaw,mirror:b.mirror});
    for(let n=0;n<16;n++){
      const t=n/16*Math.PI/2, a=radius*Math.sin(t),c=radius*(1-Math.cos(t));
      const p=offset(offset(b.start,b.incoming,a),b.outgoing,c);
      const d={x:b.incoming.x*Math.cos(t)+b.outgoing.x*Math.sin(t),z:b.incoming.z*Math.cos(t)+b.outgoing.z*Math.sin(t)};
      sample(p,d);
    }
    const length=Math.hypot(next.start.x-b.end.x,next.start.z-b.end.z);
    if(length<12 || Math.abs(length/12-Math.round(length/12))>1e-6)throw Error('Unaligned circuit straight');
    for(let n=12;n<length-.01;n+=12)pieces.push({kind:'straight',...offset(b.end,b.outgoing,n),yaw:Math.atan2(b.outgoing.x,b.outgoing.z),mirror:1});
    for(let n=0;n<length;n+=3)sample(offset(b.end,b.outgoing,n),b.outgoing);
  }
  // Start on the main straight, facing east.
  const spawn={x:-120,z:-480,yaw:Math.PI/2};
  let nearest=0;
  samples.forEach((p,i)=>{if(Math.hypot(p.x-spawn.x,p.z-spawn.z)<Math.hypot(samples[nearest].x-spawn.x,samples[nearest].z-spawn.z))nearest=i});
  const route=[...samples.slice(nearest),...samples.slice(0,nearest)];
  const distances=[0];
  for(let i=1;i<=route.length;i++){
    const a=route[i-1],b=route[i%route.length];
    distances.push(distances[i-1]+Math.hypot(b.x-a.x,b.z-a.z));
  }
  const total=distances.at(-1),gates=[];
  for(let n=1;n<=8;n++){
    const target=total*n/8;
    const i=distances.findIndex(d=>d>=target);
    gates.push(route[i%route.length]);
  }
  gates[gates.length-1]={x:-113,z:-480,dx:1,dz:0};
  return {pieces,route,gates,spawn,total};
}
// A gate must be crossed in the forward direction and within the track width.
export function crossedCircuitGate(previous,current,gate,halfWidth=12) {
  const side=p=>(p.x-gate.x)*gate.dx+(p.z-gate.z)*gate.dz;
  const a=side(previous),b=side(current);
  if(a>=0||b<0)return false;
  const t=-a/(b-a);
  const x=previous.x+(current.x-previous.x)*t,z=previous.z+(current.z-previous.z)*t;
  return Math.abs((x-gate.x)*gate.dz-(z-gate.z)*gate.dx)<=halfWidth;
}
