export const stationsPerShell=48;
const points=Array.from({length:stationsPerShell},(_,n)=>{
 const y=1-2*(n+.5)/stationsPerShell,r=Math.sqrt(1-y*y),a=n*2.399963;
 return [r*Math.sin(a),y,r*Math.cos(a)];
});
export const shellFaces=[],shellEdges=[];
const edges=new Set();
for(let a=0;a<points.length;a++)for(let b=a+1;b<points.length;b++)for(let c=b+1;c<points.length;c++){
 const p=points[a],u=points[b].map((x,i)=>x-p[i]),v=points[c].map((x,i)=>x-p[i]);
 const nx=u[1]*v[2]-u[2]*v[1],ny=u[2]*v[0]-u[0]*v[2],nz=u[0]*v[1]-u[1]*v[0];
 let lo=false,hi=false;
 for(const q of points){const h=nx*(q[0]-p[0])+ny*(q[1]-p[1])+nz*(q[2]-p[2]);lo||=h<-.0000001;hi||=h>.0000001;if(lo&&hi)break}
 if(lo&&hi)continue;
 shellFaces.push([a,b,c]);
 for(const [i,j] of [[a,b],[a,c],[b,c]]){const key=i*stationsPerShell+j;if(!edges.has(key)){edges.add(key);shellEdges.push([i,j])}}
}

// Split the longest edge shared by two faces. Existing stations stay in place.
const history=shellFaces.map(face=>({face,born:48,end:Infinity})),live=new Set(history);
const cache=new Map();
export function stationPoint(index){
 while(points.length<=index){
  let longest=0,a,b;
  for(const {face} of live)for(let k=0;k<3;k++){
   const i=face[k],j=face[(k+1)%3],p=points[i],q=points[j];
   const dist=(q[0]-p[0])**2+(q[1]-p[1])**2+(q[2]-p[2])**2;
   if(dist>longest){longest=dist;a=i;b=j}
  }
  const n=points.length,v=points[a].map((x,i)=>x+points[b][i]),len=Math.hypot(...v);
  points.push(v.map(x=>x/len));
  for(const old of [...live]){
   if(!old.face.includes(a)||!old.face.includes(b))continue;
   live.delete(old);old.end=n+1;
   const c=old.face.find(k=>k!==a&&k!==b);
   for(const face of [[a,n,c],[n,b,c]]){
    const record={face,born:n+1,end:Infinity};history.push(record);live.add(record);
   }
  }
 }
 return points[index];
}
export function hiveMesh(count){
 count=Math.max(stationsPerShell,count);
 if(cache.has(count))return cache.get(count);
 stationPoint(count-1);
 const faces=history.filter(f=>f.born<=count&&count<f.end).map(f=>f.face);
 const edges=new Map();
 for(const tri of faces)for(let k=0;k<3;k++){
  const i=tri[k],j=tri[(k+1)%3];edges.set(Math.min(i,j)*count+Math.max(i,j),[i,j]);
 }
 const mesh={faces,edges:[...edges.values()]};
 if(cache.size>=20)cache.delete(cache.keys().next().value);
 cache.set(count,mesh);return mesh;
}

// A panel absorbs a round only while all three of its escorts are present.
export function hitShellFace(start,end,a,b,c,limit){
 const x=end.x-start.x,y=end.y-start.y,z=end.z-start.z;
 const ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z;
 const hx=y*vz-z*vy,hy=z*vx-x*vz,hz=x*vy-y*vx,det=ux*hx+uy*hy+uz*hz;
 if(Math.abs(det)<1e-8)return;
 const sx=start.x-a.x,sy=start.y-a.y,sz=start.z-a.z,u=(sx*hx+sy*hy+sz*hz)/det;
 if(u<0||u>1)return;
 const qx=sy*uz-sz*uy,qy=sz*ux-sx*uz,qz=sx*uy-sy*ux,v=(x*qx+y*qy+z*qz)/det;
 if(v<0||u+v>1)return;
 const t=(vx*qx+vy*qy+vz*qz)/det;
 if(t>=0&&t<limit)return {t,node:1-u-v>=Math.max(u,v)?a:u>=v?b:c};
}
