// Measure the lower trunk in normalized model space. Canopies do not block movement.
export function trunkFootprint(points,baseHeight=.12) {
  const base=points.filter(p=>p.y>=-.0001 && p.y<=baseHeight);
  if(!base.length)return null;
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(const p of base) {
    minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);
    minZ=Math.min(minZ,p.z);maxZ=Math.max(maxZ,p.z);
  }
  const x=(minX+maxX)/2,z=(minZ+maxZ)/2;
  let radius=0;
  for(const p of base)radius=Math.max(radius,Math.hypot(p.x-x,p.z-z));
  return {x,z,r:radius};
}

export function treeCollisionAt(trunk,x,z,height,angle) {
  const c=Math.cos(angle),s=Math.sin(angle);
  return {x:x+height*(c*trunk.x+s*trunk.z),
    z:z+height*(-s*trunk.x+c*trunk.z),r:height*trunk.r};
}
