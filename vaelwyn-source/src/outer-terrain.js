import {frontierBankLevel} from './frontier-world.js';
// The outer world uses the same grid and two-unit layers as Hollowmere.
export const CELL=3/2.1;
export const GROUND=2/2.1;
// Broad, continuous variation creates connected terraces across the outer world.
function smooth(t){return t*t*(3-2*t);}
function hash(x,z){
  let h=Math.imul(x,374761393)+Math.imul(z,668265263);
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967295;
}
function valueNoise(x,z){
  const ix=Math.floor(x),iz=Math.floor(z),u=smooth(x-ix),v=smooth(z-iz);
  const a=hash(ix,iz)*(1-u)+hash(ix+1,iz)*u;
  const b=hash(ix,iz+1)*(1-u)+hash(ix+1,iz+1)*u;
  return a*(1-v)+b*v;
}
export function outerLevel(x,z){
  // Leave the village boundary flat and ease into the surrounding terrain.
  const blend=smooth(Math.max(0,Math.min(1,(Math.max(Math.abs(x),Math.abs(z))-150)/70)));
  if(!blend)return 1;
  const variation=.78*valueNoise(x/200+2.7,z/200-1.4)+
    .22*valueNoise(x/105-4.1,z/105+8.3);
  const elevation=variation*blend;
  return Math.min(frontierBankLevel(x,z),1+Number(elevation>=.38)+Number(elevation>=.56)+Number(elevation>=.74));
}
export function outerHeight(x,z){
  const ix=Math.floor(x/CELL),iz=Math.floor(z/CELL);
  return outerLevel((ix+.5)*CELL,(iz+.5)*CELL)*GROUND;
}
// Include the distance to the cell rectangle so vegetation cannot overhang a path.
export function touchesPathCell(x,z,radius,hasCell){
  const ix=Math.floor(x/CELL),iz=Math.floor(z/CELL),n=Math.ceil(radius/CELL)+1;
  for(let i=ix-n;i<=ix+n;i++)for(let j=iz-n;j<=iz+n;j++){
    if(!hasCell(i,j))continue;
    const dx=Math.max(i*CELL-x,0,x-(i+1)*CELL);
    const dz=Math.max(j*CELL-z,0,z-(j+1)*CELL);
    if(dx*dx+dz*dz<=radius*radius)return true;
  }
  return false;
}
export const OUTER_HALF=560;
export function makeRoadCells(samples,widthAt){
  const cells=new Set();
  for(const path of samples)for(const p of path){
    const r=widthAt(p.x,p.z),ix=Math.floor(p.x/CELL),iz=Math.floor(p.z/CELL);
    const n=Math.ceil(r/CELL);
    for(let i=ix-n;i<=ix+n;i++)for(let j=iz-n;j<=iz+n;j++){
      if(((i+.5)*CELL-p.x)**2+((j+.5)*CELL-p.z)**2<=r*r)cells.add(i+','+j);
    }
  }
  return cells;
}
