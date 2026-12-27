import * as THREE from 'three';

// The outer terrain's center tile is a flat, subdivided grass surface.
// The grass shader supplies its detail in world space. Keep the same bounds
// and atlas sample while drawing the interior as two triangles.
export function plateauQuad(source) {
 source.computeBoundingBox();
 const {min,max}=source.boundingBox,p=source.getAttribute('position'),uv=source.getAttribute('uv');
 let centre=0,best=Infinity;
 for(let i=0;i<p.count;i++){
  const d=(p.getX(i)-(min.x+max.x)/2)**2+(p.getZ(i)-(min.z+max.z)/2)**2;
  if(d<best){best=d;centre=i;}
 }
 const geometry=new THREE.BufferGeometry(),y=max.y;
 geometry.setAttribute('position',new THREE.Float32BufferAttribute([
  min.x,y,min.z, min.x,y,max.z, max.x,y,max.z, max.x,y,min.z
 ],3));
 geometry.setAttribute('normal',new THREE.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0],3));
 const u=uv.getX(centre),v=uv.getY(centre);
 geometry.setAttribute('uv',new THREE.Float32BufferAttribute([u,v,u,v,u,v,u,v],2));
 geometry.setIndex([0,1,2,0,2,3]);
 geometry.computeBoundingSphere();
 return geometry;
}

// Combine adjacent, equal-height tiles within one terrain chunk. World-space
// shading still supplies the path and grass detail on the resulting rectangles.
export function mergePlateauTiles(tiles) {
 const remaining=new Map(tiles.map(([x,z,level])=>[x+','+z,level])),rectangles=[];
 for(const [x,z,level] of tiles){
  if(remaining.get(x+','+z)!==level)continue;
  let w=1,d=1;
  while(remaining.get((x+w)+','+z)===level)w++;
  rows:for(;;d++){
   for(let i=0;i<w;i++)if(remaining.get((x+i)+','+(z+d))!==level)break rows;
  }
  for(let j=0;j<d;j++)for(let i=0;i<w;i++)remaining.delete((x+i)+','+(z+j));
  rectangles.push([x,z,level,w,d]);
 }
 return rectangles;
}
