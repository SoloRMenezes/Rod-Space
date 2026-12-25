// Horizontal portal visibility through the dungeon's open tile edges.
// Padding covers camera movement between updates and avoids popping at corners.
const TAU=Math.PI*2,EPS=1e-8;
export const VISIBILITY_PADDING=.3;
export const VISIBILITY_REFRESH=.2;
export const DUNGEON_CHUNK_TILES=4;
const key=(x,z)=>x+','+z;
const directions=[[1,0],[-1,0],[0,1],[0,-1]];
const normalise=a=>(a%TAU+TAU)%TAU;

function portalAngles(cx,cz,x,z,dx,dz,tile,padding){
 const half=tile/2,px=(x+dx*.5)*tile,pz=(z+dz*.5)*tile;
 const rx=(dx?0:half)+padding,rz=(dz?0:half)+padding;
 if(Math.abs(cx-px)<=rx&&Math.abs(cz-pz)<=rz)return [[0,TAU]];
 const angles=[];
 for(const a of [-1,1])for(const b of [-1,1])
  angles.push(normalise(Math.atan2(pz+b*rz-cz,px+a*rx-cx)));
 angles.sort((a,b)=>a-b);
 // The complement of the largest gap is the smallest arc covering the portal.
 let gap=-1,start=0;
 for(let i=0;i<angles.length;i++){
  const next=angles[(i+1)%angles.length]+(i===angles.length-1?TAU:0);
  if(next-angles[i]>gap){gap=next-angles[i];start=(i+1)%angles.length;}
 }
 const lo=angles[start],hi=lo+TAU-gap;
 return hi<=TAU?[[lo,hi]]:[[lo,TAU],[0,hi-TAU]];
}
function addInterval(intervals,lo,hi){
 if(hi<lo-EPS)return false;
 if(intervals.some(([a,b])=>a<=lo+EPS&&b>=hi-EPS))return false;
 let i=0;
 while(i<intervals.length&&intervals[i][1]<lo-EPS)i++;
 while(i<intervals.length&&intervals[i][0]<=hi+EPS){
  lo=Math.min(lo,intervals[i][0]);hi=Math.max(hi,intervals[i][1]);intervals.splice(i,1);
 }
 intervals.splice(i,0,[lo,hi]);return true;
}
export function visibleDungeonTiles(tiles,cx,cz,tile=2.6,padding=VISIBILITY_PADDING){
 if(!Number.isFinite(cx)||!Number.isFinite(cz))return null;
 const ix=Math.floor(cx/tile+.5),iz=Math.floor(cz/tile+.5);
 // Outside the walkable footprint, visibility is unknown. Draw everything.
 if(!tiles.has(key(ix,iz)))return null;
 const seen=new Map(),queue=[];
 function visit(x,z,lo,hi){
  const k=key(x,z);if(!tiles.has(k))return;
  let intervals=seen.get(k);
  if(!intervals){intervals=[];seen.set(k,intervals);}
  if(addInterval(intervals,lo,hi))queue.push([x,z,lo,hi]);
 }
 // The camera may cross an edge before the next refresh.
 const reach=Math.ceil(padding/tile)+1;
 for(let x=ix-reach;x<=ix+reach;x++)for(let z=iz-reach;z<=iz+reach;z++)
  if(Math.abs(cx-x*tile)<=tile/2+padding&&Math.abs(cz-z*tile)<=tile/2+padding)visit(x,z,0,TAU);
 for(let i=0;i<queue.length;i++){
  const [x,z,lo,hi]=queue[i];
  for(const [dx,dz] of directions){
   if(!tiles.has(key(x+dx,z+dz)))continue;
   for(const [a,b] of portalAngles(cx,cz,x,z,dx,dz,tile,padding)){
    const l=Math.max(lo,a),h=Math.min(hi,b);
    if(l<=h+EPS)visit(x+dx,z+dz,l,h);
   }
  }
 }
 return new Set(seen.keys());
}
export function dungeonChunkKey(x,z,tile=2.6){
 return Math.floor((x/tile+.5)/DUNGEON_CHUNK_TILES)+','+
  Math.floor((z/tile+.5)/DUNGEON_CHUNK_TILES);
}
// Include neighbouring tiles for walls, stairs and props crossing a chunk boundary.
export function visibleDungeonChunks(visible,margin=2){
 if(!visible)return null;
 const chunks=new Set();
 for(const k of visible){
  const [x,z]=k.split(',').map(Number);
  for(let dx=-margin;dx<=margin;dx++)for(let dz=-margin;dz<=margin;dz++)
   chunks.add(Math.floor((x+dx+.5)/DUNGEON_CHUNK_TILES)+','+
    Math.floor((z+dz+.5)/DUNGEON_CHUNK_TILES));
 }
 return chunks;
}
export function createDungeonVisibility(tiles,chunks,tile=2.6,lowWallTiles=null){
 let lastX=Infinity,lastZ=Infinity,lastEnabled=false,lastLow=false;
 // Raised entrance walls are lower. Treat their exterior as open when the
 // camera can see over them, so the conservative test never hides scenery.
 const elevatedTiles=new Set(tiles);
 if(lowWallTiles)for(const k of lowWallTiles){
  const [x,z]=k.split(',').map(Number);
  for(const [dx,dz] of directions)elevatedTiles.add(key(x+dx,z+dz));
 }
 function setVisible(chunk,value){for(const group of chunk)group.visible=value;}
 function update(camera,enabled=true){
  // If the lens is above the lowest wall top, walls cannot safely occlude.
  const use=enabled&&camera.position.y<=6.5;
  if(!use){
   if(lastEnabled)for(const chunk of chunks.values())setVisible(chunk,true);
   lastEnabled=false;return;
  }
  const {x,z}=camera.position;
  const low=!!lowWallTiles&&camera.position.y>2.9;
  if(lastEnabled&&low===lastLow&&(x-lastX)**2+(z-lastZ)**2<VISIBILITY_REFRESH**2)return;
  lastX=x;lastZ=z;lastEnabled=true;lastLow=low;
  const visible=visibleDungeonChunks(visibleDungeonTiles(low?elevatedTiles:tiles,x,z,tile));
  for(const [key,chunk] of chunks)setVisible(chunk,!visible||visible.has(key));
 }
 return {update};
}
