import {hollowmereHomes} from './hollowmere-village.js';
// Projected from the centre of the marked area in the title-screen view.
export const memorial={x:-17.6,z:14.4};
const route=[[-5,5],[-13,7],[-19,10],[-17.6,14.4]];
const samples=Array.from({length:101},(_,i)=>{
 const t=i/100,u=1-t,w=[u*u*u,3*u*u*t,3*u*t*t,t*t*t];
 return [0,1].map(axis=>route.reduce((n,p,j)=>n+p[axis]*w[j],0));
});
export function nearMemorialPath(x,z,radius=1.05){
 if(x< -20-radius||x> -5+radius||z<5-radius||z>15+radius)return false;
 return samples.some(([px,pz])=>(x-px)**2+(z-pz)**2<=radius*radius);
}
export function memorialPathCells(side,cell){
 const result=[];
 for(let z=0;z<side;z++)for(let x=0;x<side;x++){
  const wx=(x+.5-side/2)*cell,wz=(z+.5-side/2)*cell;
  if(wx>=-22&&wx<=-3&&wz>=3&&wz<=18&&nearMemorialPath(wx,wz,1.25)&&
     !hollowmereHomes.some(h=>Math.hypot(wx-h.x,wz-h.z)<h.radius+1.1))result.push(z*side+x);
 }
 return result;
}
