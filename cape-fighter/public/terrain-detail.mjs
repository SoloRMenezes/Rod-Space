import * as T from './vendor/three.js';
import {ground} from './geography.mjs';

const cells=50,stride=cells+1;
const triangles=[];
for(let z=0;z<cells;z++)for(let x=0;x<cells;x++){
 const a=z*stride+x,b=a+stride;triangles.push(a,b,b+1,a,b+1,a+1)
}
const fineIndices=new Uint16Array(triangles);

function subdivide(tile){
 const pos=new Float32Array(stride*stride*3),tint=new Float32Array(pos.length),uv=new Float32Array(stride*stride*2);
 const old=tile.g.attributes.position,colors=tile.g.attributes.color;
 const west=tile.x-500,north=tile.z-500;
 for(let z=0;z<=cells;z++)for(let x=0;x<=cells;x++){
  const i=z*stride+x,ix=Math.floor(x/2),iz=Math.floor(z/2),a=iz*26+ix;
  const b=a+(x%2),c=a+(z%2)*26,both=b+c-a;
  const xx=west+x*20,zz=north+z*20;
  // Shared boundaries keep the same straight edge shape as the neighbouring 40 m mesh.
  const edge=x===0||z===0||x===cells||z===cells;
  const height=edge?(old.getY(a)+old.getY(b)+old.getY(c)+old.getY(both))*.25:ground(xx,zz);
  pos[i*3]=xx;pos[i*3+1]=height;pos[i*3+2]=zz;
  for(let k=0;k<3;k++)tint[i*3+k]=(colors.array[3*a+k]+colors.array[3*b+k]+colors.array[3*c+k]+colors.array[3*both+k])*.25;
  uv[i*2]=xx/85;uv[i*2+1]=zz/85
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('color',new T.BufferAttribute(tint,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(fineIndices,1));g.computeVertexNormals();
 return g
}

export function refineTerrain(tiles){
 const ready=new Set();let queue=[];
 return {
  prioritize(position){
   const distance=tile=>Math.hypot(position.x-tile.x,position.z-tile.z);
   for(const tile of ready){
    if(distance(tile)>2450){tile.mesh.geometry=tile.g;tile.fine.dispose();tile.fine=null;ready.delete(tile)}
   }
   queue=tiles.filter(tile=>!tile.fine&&distance(tile)<1450).sort((a,b)=>distance(a)-distance(b))
  },
  advance(){
   const tile=queue.shift();if(!tile)return;
   tile.fine=subdivide(tile);tile.mesh.geometry=tile.fine;ready.add(tile)
  }
 }
}
