// The capacity travels with the invitation so both transports enforce the same room.
export const duelHalf=1200,duelHeight=1850;
export function duelCapacity(code){
 const match=/^([2-8])-[A-F0-9]{8}$/.exec(code??'');
 return match?Number(match[1]):0;
}
export function duelSpawn(planes,pilot){
 const others=Object.values(planes).filter(p=>p!==pilot&&!p.dead);
 let best,clearance=-1;
 for(let i=0;i<16;i++){
  const angle=i*Math.PI/8,x=Math.sin(angle)*850,z=Math.cos(angle)*850;
  const distance=others.reduce((d,p)=>Math.min(d,Math.hypot(p.x-x,p.z-z)),Infinity);
  if(distance>clearance){best={x,y:duelHeight,z,yaw:angle};clearance=distance}
 }
 return best;
}
