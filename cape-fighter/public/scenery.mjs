import * as T from './vendor/three.js';

function painted(draw){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=192;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#ecebe4';ctx.fillRect(0,0,256,192);
 let seed=41463;
 for(let i=0;i<2100;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  ctx.fillStyle=i%3?'rgba(77,72,63,.075)':'rgba(255,255,255,.19)';
  ctx.fillRect(seed&255,(seed>>>13)%192,1+(seed>>>22)%4,1)
 }
 draw(ctx);
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex
}
function pitchedRoof(hipped=false){
 const positions=[],texcoords=[];
 const ridge=hipped?.27:.5;
 const a=[-.5,0,-.5],b=[.5,0,-.5],c=[.5,0,.5],d=[-.5,0,.5],e=[0,1,-ridge],f=[0,1,ridge];
 function triangle(p,q,r,u,v,w){positions.push(...p,...q,...r);texcoords.push(...u,...v,...w)}
 triangle(b,a,e,[1,0],[0,0],[.5,1]);triangle(d,c,f,[0,0],[1,0],[.5,1]);
 for(const [p,q,r,s] of [[a,d,f,e],[c,b,e,f]]){
  triangle(p,q,r,[0,0],[1,0],[1,1]);triangle(p,r,s,[0,0],[1,1],[0,1])
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(texcoords,2));g.computeVertexNormals();return g
}
function freighterHull(){
 const verts=[],idx=[];
 const stations=[[-.50,.025],[-.46,.25],[-.35,.47],[-.18,.5],[.32,.5],[.46,.44],[.50,.34]];
 for(const [z,half] of stations){
  verts.push(-half,.5,z,-half*.84,-.18,z,-half*.5,-.5,z,half*.5,-.5,z,half*.84,-.18,z,half,.5,z);
 }
 for(let j=0;j<stations.length-1;j++)for(let i=0;i<6;i++){
  const a=j*6+i,b=j*6+(i+1)%6;idx.push(a,b,a+6,b,b+6,a+6);
 }
 for(const n of [0,(stations.length-1)*6])for(let i=1;i<5;i++)idx.push(n,n+i,n+i+1);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals();return g
}
function barrelRoof(){
 const xyz=[],uv=[];
 for(let i=0;i<=14;i++){
  const a=Math.PI*i/14,x=Math.cos(a)*.5,y=Math.sin(a);
  for(const z of [-.5,.5]){xyz.push(x,y,z);uv.push(z+.5,i/14)}
 }
 const indices=[];for(let i=0;i<14;i++){let k=i*2;indices.push(k,k+2,k+1,k+1,k+2,k+3)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g
}
function broadleaf(){
 const lobe=new T.IcosahedronGeometry(1,0),src=lobe.attributes.position,vertices=[],colors=[];
 const crowns=[[-.36,-.10,.12,.65], [.33,-.13,-.08,.66],[-.1,-.19,-.42,.52],[.13,-.11,.35,.56],[-.12,.29,-.04,.7],[.21,.34,.07,.52]];
 for(const [cx,cy,cz,r] of crowns)for(let i=0;i<src.count;i++){
  const x=cx+r*src.getX(i),y=cy+r*src.getY(i),z=cz+r*src.getZ(i);
  vertices.push(x,y,z);const value=.69+.23*(y+.65)/1.65+.06*Math.sin(x*9+z*7);
  colors.push(value*.98,value,value*.89)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();lobe.dispose();return g
}
function fir(){
 const vertices=[],colors=[];const levels=[[-.49,.14],[-.38,.89],[-.18,.56],[-.22,.79],[-.02,.43],[-.07,.65],[.14,.29],[.10,.47],[.27,.16],[.24,.33],[.50,.01]];
 const idx=[],segments=15;
 for(const [y,r] of levels)for(let i=0;i<segments;i++){
  const a=i/segments*Math.PI*2,ragged=.87+.12*Math.cos(i*3.5+y*1.4);
  vertices.push(Math.sin(a)*r*ragged,y+(r>.6?.035*Math.sin(i*2.2):0),Math.cos(a)*r*ragged);
  const value=.66+.27*(y+.5)+.1*r;colors.push(value*.92,value,value*.92)
 }
 for(let j=0;j<levels.length-1;j++)for(let i=0;i<segments;i++){
  const a=j*segments+i,b=j*segments+(i+1)%segments;idx.push(a,b,a+segments,b,b+segments,a+segments);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();return g
}
function weatheredRock(){
 const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position,colors=[];
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),v=1+.15*Math.sin(3*x+4*z)*Math.cos(y*5-z);
  p.setXYZ(i,v*x+.12*y,Math.max(-.73,y*(v+.1*z)),v*z);
  const shade=.66+.19*y+.13*Math.cos(7*x-6*z);colors.push(shade*1.02,shade,shade*.92)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g
}
export function sceneryKit(lightTerrain){
 const box=()=>new T.BoxGeometry(1,1,1);
 function finish(g,draw){
  g.userData.surfaceMaterial=new T.MeshLambertMaterial({map:painted(draw),flatShading:true,side:T.DoubleSide});
  lightTerrain(g.userData.surfaceMaterial);return g
 }
 const wall=finish(box(),ctx=>{
  ctx.fillStyle='#b6b5af';ctx.fillRect(0,170,256,22);ctx.fillStyle='#cac5bf';ctx.fillRect(0,165,256,4);
  for(const y of [21,104])for(const x of [23,94,166,222]){
   const w=x===222?19:27;
   ctx.fillStyle='#96958b';ctx.fillRect(x-2,y-2,w+4,38);
   ctx.fillStyle='#52656a';ctx.fillRect(x,y,w,32);
   ctx.fillStyle='#9caeaa';ctx.fillRect(x+2,y+2,w-4,12);
   ctx.fillStyle='#c7cbba';ctx.fillRect(x+w*.49,y,2,33);ctx.fillRect(x,y+16,w,2);
   ctx.fillStyle='#bcc2b7';ctx.fillRect(x-4,y+33,w+8,3)
  }
 });
 const tiles=finish(pitchedRoof(),ctx=>{
  for(let y=0;y<192;y+=13){ctx.fillStyle='rgba(83,68,57,.3)';ctx.fillRect(0,y,256,2);
   for(let x=(y%2)*-13;x<256;x+=25){ctx.fillStyle='rgba(95,83,76,.37)';ctx.fillRect(x,y,2,13);ctx.fillStyle='rgba(255,253,239,.45)';ctx.fillRect(x+2,y+1,2,10)}
  }
 });
 const hip=pitchedRoof(true);hip.userData.surfaceMaterial=tiles.userData.surfaceMaterial;
 function corrugation(ctx){
  for(let x=0;x<256;x+=8){ctx.fillStyle='#bfc0bc';ctx.fillRect(x,0,2,192);ctx.fillStyle='#fcfaf2';ctx.fillRect(x+2,0,1,192)}
  for(const y of [9,93,179]){ctx.fillStyle='#aab0ab';ctx.fillRect(0,y,256,1)}
 }
 const industrial=finish(box(),corrugation);
 const shed=finish(barrelRoof(),corrugation);
 const container=finish(box(),ctx=>{
  corrugation(ctx);ctx.fillStyle='#b4b6af';ctx.fillRect(0,0,256,7);ctx.fillRect(0,185,256,7);
  for(const x of [0,247]){ctx.fillRect(x,0,8,192);for(const y of [3,178]){ctx.fillStyle='#727b76';ctx.fillRect(x+1,y,5,9)}}
  ctx.fillStyle='rgba(255,255,246,.76)';ctx.fillRect(153,19,57,8);ctx.fillRect(153,29,23,4)
 });
 const rough=finish(box(),ctx=>{
  let seed=7067;
  for(let i=0;i<2200;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;ctx.fillStyle='rgba(65,68,68,.08)';ctx.fillRect(seed&255,(seed>>>12)%192,3,2)}
  ctx.fillStyle='rgba(88,91,87,.23)';for(let x=0;x<256;x+=64)ctx.fillRect(x,0,1,192);ctx.fillRect(0,96,256,1)
 });
 const vegetation=new T.MeshLambertMaterial({color:0xffffff,vertexColors:true,flatShading:true});
 lightTerrain(vegetation);
 const crown=broadleaf(),conifer=fir(),stone=weatheredRock();
 for(const g of [crown,conifer,stone])g.userData.surfaceMaterial=vegetation;
 const hull=freighterHull();hull.userData.surfaceMaterial=new T.MeshLambertMaterial({color:0xffffff,side:T.DoubleSide,flatShading:true});lightTerrain(hull.userData.surfaceMaterial);
 return {wall,tiles,hip,industrial,shed,container,rough,crown,conifer,stone,hull}
}
