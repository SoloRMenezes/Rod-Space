import * as THREE from 'three';

// Walkers are 1.8 world units tall; roof eaves above them are not walls.
export const buildingCollisionHeight=1.8;
const BUCKET=1, EPS=1e-9;
const key=(x,z)=>x+','+z;

function clipHeight(vertices,y,below) {
  const result=[];
  for(let i=0;i<vertices.length;i++){
    const a=vertices[i],b=vertices[(i+1)%vertices.length];
    const insideA=below?a.y<=y:a.y>=y;
    const insideB=below?b.y<=y:b.y>=y;
    if(insideA)result.push(a);
    if(insideA!==insideB){
      const t=(y-a.y)/(b.y-a.y);
      result.push({x:a.x+(b.x-a.x)*t,y,z:a.z+(b.z-a.z)*t});
    }
  }
  return result;
}

// Project the actual triangles intersecting the standing character's height.
// Using the same transforms as the rendered meshes preserves scale, rotation,
// recesses, porches and separate walls instead of adding a bounding rectangle.
export function buildingCollider(parts,placement,baseY,top=buildingCollisionHeight) {
  const bounds={minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity};
  const cells=new Map(), volumeCells=new Map(), volumeBounds={minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity}, matrix=new THREE.Matrix4(),v=new THREE.Vector3();
  let triangleCount=0;
  function addTriangle(a,b,c){
    const t={ax:a.x,az:a.z,bx:b.x,bz:b.z,cx:c.x,cz:c.z,
      minX:Math.min(a.x,b.x,c.x),maxX:Math.max(a.x,b.x,c.x),
      minZ:Math.min(a.z,b.z,c.z),maxZ:Math.max(a.z,b.z,c.z)};
    bounds.minX=Math.min(bounds.minX,t.minX);bounds.maxX=Math.max(bounds.maxX,t.maxX);
    bounds.minZ=Math.min(bounds.minZ,t.minZ);bounds.maxZ=Math.max(bounds.maxZ,t.maxZ);
    for(let i=Math.floor(t.minX/BUCKET);i<=Math.floor(t.maxX/BUCKET);i++)
      for(let j=Math.floor(t.minZ/BUCKET);j<=Math.floor(t.maxZ/BUCKET);j++){
        const k=key(i,j);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(t);
      }
    triangleCount++;
  }
  for(const part of parts){
    matrix.multiplyMatrices(placement,part.matrix);
    const pos=part.geometry.getAttribute('position'),index=part.geometry.getIndex();
    if(!pos)continue;
    const vertices=Array.from({length:pos.count},(_,i)=>{
      v.fromBufferAttribute(pos,i).applyMatrix4(matrix);
      return {x:v.x,y:v.y,z:v.z};
    });
    const length=index?index.count:pos.count;
    for(let i=0;i+2<length;i+=3){
      const tri=[vertices[index?index.getX(i):i],vertices[index?index.getX(i+1):i+1],vertices[index?index.getX(i+2):i+2]];
      const [a,b,c]=tri;
      const t={tri,ax:a.x,az:a.z,bx:b.x,bz:b.z,cx:c.x,cz:c.z,
        minX:Math.min(a.x,b.x,c.x),maxX:Math.max(a.x,b.x,c.x),
        minZ:Math.min(a.z,b.z,c.z),maxZ:Math.max(a.z,b.z,c.z),
        minY:Math.min(a.y,b.y,c.y),maxY:Math.max(a.y,b.y,c.y)};
      const normal=new THREE.Vector3(b.x-a.x,b.y-a.y,b.z-a.z).cross(new THREE.Vector3(c.x-a.x,c.y-a.y,c.z-a.z));
      t.up=normal.y>normal.length()*.6;t.normalY=normal.y;
      volumeBounds.minX=Math.min(volumeBounds.minX,t.minX);volumeBounds.maxX=Math.max(volumeBounds.maxX,t.maxX);
      volumeBounds.minZ=Math.min(volumeBounds.minZ,t.minZ);volumeBounds.maxZ=Math.max(volumeBounds.maxZ,t.maxZ);
      for(let i=Math.floor(t.minX/BUCKET);i<=Math.floor(t.maxX/BUCKET);i++)
        for(let j=Math.floor(t.minZ/BUCKET);j<=Math.floor(t.maxZ/BUCKET);j++){
          const k=key(i,j);if(!volumeCells.has(k))volumeCells.set(k,[]);volumeCells.get(k).push(t);
        }
      if(tri.every(p=>p.y>baseY+top)||tri.every(p=>p.y<baseY-.01))continue;
      const clipped=clipHeight(clipHeight(tri,baseY-.01,false),baseY+top,true);
      for(let j=1;j+1<clipped.length;j++)addTriangle(clipped[0],clipped[j],clipped[j+1]);
    }
  }
  if(!triangleCount)return null;
  return {type:'building',...bounds,cells,triangleCount,volumeCells,volumeBounds};
}

function segmentDistanceSquared(x,z,ax,az,bx,bz) {
  const dx=bx-ax,dz=bz-az,len=dx*dx+dz*dz;
  const t=len?Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/len)):0;
  return (x-ax-t*dx)**2+(z-az-t*dz)**2;
}
function cross(ax,az,bx,bz,x,z){return (bx-ax)*(z-az)-(bz-az)*(x-ax);}
function intersectsTriangle(t,x,z,r2,r){
  if(x+r<t.minX||x-r>t.maxX||z+r<t.minZ||z-r>t.maxZ)return false;
  const {ax,az,bx,bz,cx,cz}=t;
  const area=cross(ax,az,bx,bz,cx,cz);
  if(Math.abs(area)>EPS){
    const a=cross(ax,az,bx,bz,x,z),b=cross(bx,bz,cx,cz,x,z),c=cross(cx,cz,ax,az,x,z);
    if((a>=-EPS&&b>=-EPS&&c>=-EPS)||(a<=EPS&&b<=EPS&&c<=EPS))return true;
  }
  return Math.min(segmentDistanceSquared(x,z,ax,az,bx,bz),
    segmentDistanceSquared(x,z,bx,bz,cx,cz),segmentDistanceSquared(x,z,cx,cz,ax,az))<=r2+EPS;
}

// Actor radius is separate from the building geometry; no collider padding.
export function buildingBlocks(c,x,z,r=0) {
  if(x+r<c.minX||x-r>c.maxX||z+r<c.minZ||z-r>c.maxZ)return false;
  const r2=r*r;
  for(let i=Math.floor((x-r)/BUCKET);i<=Math.floor((x+r)/BUCKET);i++)
    for(let j=Math.floor((z-r)/BUCKET);j<=Math.floor((z+r)/BUCKET);j++)
      for(const t of c.cells.get(key(i,j))||[])if(intersectsTriangle(t,x,z,r2,r))return true;
  return false;
}

// The standing footprint is still used for ground-based NPCs and recovery.
// Player movement uses the full rendered geometry at the current foot height.
function* nearbyTriangles(c,x,z,r){
  const seen=new Set();
  for(let i=Math.floor((x-r)/BUCKET);i<=Math.floor((x+r)/BUCKET);i++)
    for(let j=Math.floor((z-r)/BUCKET);j<=Math.floor((z+r)/BUCKET);j++)
      for(const t of c.volumeCells.get(key(i,j))||[])if(!seen.has(t)){
        seen.add(t);if(x+r>=t.minX&&x-r<=t.maxX&&z+r>=t.minZ&&z-r<=t.maxZ)yield t;
      }
}
function nearestOnTriangle(t,x,z){
  const [a,b,c]=t.tri,area=cross(a.x,a.z,b.x,b.z,c.x,c.z);
  if(Math.abs(area)<EPS)return null;
  const u=cross(b.x,b.z,c.x,c.z,x,z)/area,v=cross(c.x,c.z,a.x,a.z,x,z)/area,w=1-u-v;
  if(u>=-EPS&&v>=-EPS&&w>=-EPS)return {y:u*a.y+v*b.y+w*c.y,d2:0};
  let best=null;
  for(const [p,q] of [[a,b],[b,c],[c,a]]){
    const dx=q.x-p.x,dz=q.z-p.z,len=dx*dx+dz*dz;
    const k=len?Math.max(0,Math.min(1,((x-p.x)*dx+(z-p.z)*dz)/len)):0;
    const d2=(x-p.x-k*dx)**2+(z-p.z-k*dz)**2;
    if(!best||d2<best.d2)best={y:p.y+k*(q.y-p.y),d2};
  }
  return best;
}
export function buildingSurfaceAt(c,x,z,ceiling,r=.28){
  let floor=-Infinity;
  for(const t of nearbyTriangles(c,x,z,r)){
    if(!t.up||t.minY>ceiling+EPS||t.maxY<floor)continue;
    const p=nearestOnTriangle(t,x,z);
    if(p&&p.d2<=r*r+EPS&&p.y<=ceiling+EPS)floor=Math.max(floor,p.y);
  }
  return floor;
}
export function buildingBodyBlocks(c,x,z,feet,r=.28,height=buildingCollisionHeight){
  // Ignore contact at the soles; any geometry above them still blocks the body.
  const lo=feet+.025,hi=feet+height-.01;
  for(const t of nearbyTriangles(c,x,z,r)){
    if(t.maxY<lo||t.minY>hi)continue;
    if(!intersectsTriangle(t,x,z,r*r,r))continue;
    const clipped=clipHeight(clipHeight(t.tri,lo,false),hi,true);
    for(let i=1;i+1<clipped.length;i++){
      const [a,b,c]=[clipped[0],clipped[i],clipped[i+1]];
      if(intersectsTriangle({ax:a.x,az:a.z,bx:b.x,bz:b.z,cx:c.x,cz:c.z,
        minX:Math.min(a.x,b.x,c.x),maxX:Math.max(a.x,b.x,c.x),
        minZ:Math.min(a.z,b.z,c.z),maxZ:Math.max(a.z,b.z,c.z)},x,z,r*r,r))return true;
    }
  }
  if(buildingBlocks(c,x,z)){
    let nearest=Infinity,exiting=false;
    for(const t of nearbyTriangles(c,x,z,0)){
      if(Math.abs(t.normalY)<EPS||t.maxY<lo)continue;
      const p=nearestOnTriangle(t,x,z);
      if(p&&p.d2<=EPS&&p.y>=lo&&p.y<nearest){
        nearest=p.y;exiting=t.normalY>0;
      }
    }
    if(exiting)return true;
  }
  return false;
}
