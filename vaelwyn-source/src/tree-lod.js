import * as THREE from 'three';

// Cluster the original mesh vertices in local space. Keep UV regions separate
// so the KayKit gradient atlas retains its trunk and foliage colours.
export function simplifyTreeGeometry(source, divisions) {
  const pos=source.getAttribute('position'),uv=source.getAttribute('uv');
  if(!pos || pos.count<36 || !uv)return source;
  source.computeBoundingBox();
  const box=source.boundingBox,min=box.min,size=box.getSize(new THREE.Vector3());
  const cells=new Map(),vertices=[],remap=new Uint32Array(pos.count);
  const bin=(v,lo,span)=>span>1e-8?Math.min(divisions-1,Math.floor((v-lo)/span*divisions)):0;
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),u=uv.getX(i),v=uv.getY(i);
    const key=[bin(x,min.x,size.x),bin(y,min.y,size.y),bin(z,min.z,size.z),Math.floor(u*12),Math.floor(v*12)].join(',');
    let n=cells.get(key);
    if(n===undefined){n=vertices.length;cells.set(key,n);vertices.push([0,0,0,0,0,0]);}
    const a=vertices[n];a[0]+=x;a[1]+=y;a[2]+=z;a[3]+=u;a[4]+=v;a[5]++;remap[i]=n;
  }
  const index=source.index,triangles=index?index.count:pos.count,indices=[],seen=new Set();
  for(let i=0;i+2<triangles;i+=3) {
    const a=remap[index?index.getX(i):i],b=remap[index?index.getX(i+1):i+1],c=remap[index?index.getX(i+2):i+2];
    if(a===b||b===c||a===c)continue;
    const key=[a,b,c].sort((x,y)=>x-y).join(',');
    if(seen.has(key))continue;
    seen.add(key);indices.push(a,b,c);
  }
  if(indices.length===0 || indices.length>=triangles)return source;
  const geometry=new THREE.BufferGeometry(),positions=[],coords=[];
  for(const [x,y,z,u,v,n] of vertices){positions.push(x/n,y/n,z/n);coords.push(u/n,v/n);}
  geometry.setIndex(indices);
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(coords,2));
  geometry.computeVertexNormals();geometry.computeBoundingSphere();
  return geometry;
}

export function treeDetailLevel(distance) {
  return distance<110?0:distance<290?1:2;
}
