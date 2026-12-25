// Search along the 3D aim ray, checking only the destination volume.
// Air is a valid destination. Gravity takes over after the teleport.
export function findBlinkLanding(origin,direction,range,{groundAt,surfaceAt=()=>-Infinity,clearAt,radius=.28,step=.1}){
  const length=Math.hypot(direction.x,direction.y??0,direction.z);
  if(!Number.isFinite(length)||length<1e-6||!Number.isFinite(range)||range<=0||step<=0)return null;
  const dx=direction.x/length,dy=(direction.y??0)/length,dz=direction.z/length;
  const count=Math.ceil(range/step);
  for(let i=0;i<count;i++){
    const distance=range-i*range/count,x=origin.x+dx*distance,z=origin.z+dz*distance;
    const ground=groundAt(x,z);
    if(!Number.isFinite(ground))continue;
    let y=Math.max(ground,origin.y+dy*distance);
    const support=surfaceAt(x,z,y+.025);
    if(Number.isFinite(support))y=Math.max(y,support);
    let supported=true;
    for(let n=0;n<8;n++){
      const a=n*Math.PI/4,neighbor=groundAt(x+Math.cos(a)*radius,z+Math.sin(a)*radius);
      if(!Number.isFinite(neighbor)||neighbor>y+.025){supported=false;break;}
    }
    if(supported&&clearAt(x,z,y))return {x,y,z};
  }
  return null;
}
