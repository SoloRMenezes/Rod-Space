// The eastern peninsula extends beyond the original circular wilderness.
export const OLD_WORLD_LIMIT=740;
export const EAST_EDGE=1240;
export const MAP_EXTENT=1300;
export const EAST_GRID_MAX=896; // terrain cells, 3 / 2.1 units each
const shorePoints=[[650,240],[800,180],[980,205],[1100,150],[1190,85],[1240,0]];
export function eastShoreWidth(x){
 if(x<650||x>=EAST_EDGE)return 0;
 const points=shorePoints;
 for(let i=1;i<points.length;i++){
  const [b,v]=points[i],[a,u]=points[i-1];
  if(x<=b){const t=(x-a)/(b-a);return u+(v-u)*t;}
 }
 return 0;
}
export function inEasternLand(x,z,padding=0){
 return x>=650-padding&&x<EAST_EDGE+padding&&Math.abs(z+55)<eastShoreWidth(Math.min(EAST_EDGE-.001,Math.max(650,x)))+padding;
}
export function inWorld(x,z){
 return Number.isFinite(x)&&Number.isFinite(z)&&(Math.hypot(x/1.05,z+5)<OLD_WORLD_LIMIT||inEasternLand(x,z));
}
