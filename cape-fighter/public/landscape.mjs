import {houses,trees,bridgeParts,villages,rural,gardens,sceneryScale} from './map-solids.mjs?v=20261207-cover';
import * as T from './vendor/three.js';
import {ground,fields,fieldPoint,coast,river,roads,inAirfield} from './geography.mjs';
import {sceneryKit} from './scenery.mjs';
import {refineTerrain} from './terrain-detail.mjs';
import {elevationGLSL} from './weather.mjs';

function runwayLights(scene){
 const positions=[],colors=[],white=new T.Color(0xffe9bd),green=new T.Color(0x7affb9);
 function add(f,u,v,color){const [x,z]=fieldPoint(f,u,v);positions.push(x,f.h+1.9,z);colors.push(color.r,color.g,color.b)}
 for(const f of fields){
  const width=f.kind==='farm'?25:29;
  for(let v=-f.len/2+24;v<=f.len/2-22;v+=44)for(const side of [-1,1])add(f,side*width,v,white);
  for(const end of [-1,1])for(let j=-3;j<=3;j++)add(f,j*width*.25,end*(f.len/2-11),green);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
 const paint=canvas.getContext('2d'),halo=paint.createRadialGradient(16,16,0,16,16,16);
 halo.addColorStop(0,'#fff');halo.addColorStop(.25,'#ffffffff');halo.addColorStop(.48,'#ffffff66');halo.addColorStop(1,'#ffffff00');
 paint.fillStyle=halo;paint.fillRect(0,0,32,32);
 const material=new T.PointsMaterial({map:new T.CanvasTexture(canvas),size:11,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 const points=new T.Points(geometry,material);points.renderOrder=7.3;scene.add(points);
 return ({daylight,fog,rain,nightLight=1},optic)=>{
  material.opacity=Math.min(1,1-daylight+fog*.76+rain*.47)*(optic?.type==='lowlight'?.84:nightLight);
  points.visible=material.opacity>.05;
 };
}

export function buildLandscape(scene,lightTerrain,elevation){
 let seed=91823;
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const choose=a=>a[Math.floor(random()*a.length)];
 const tiles=[];
 function terrain(){
  const material=new T.MeshLambertMaterial({vertexColors:true});lightTerrain(material,true);
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d'),data=ctx.createImageData(128,128);
  for(let i=0;i<data.data.length;i+=4){let v=221+random()*34;data.data[i]=data.data[i+1]=data.data[i+2]=v;data.data[i+3]=255}ctx.putImageData(data,0,0);
  for(let i=0;i<680;i++){let x=random()*128,y=random()*128;ctx.fillStyle=i%4?'rgba(78,91,52,.075)':'rgba(255,255,233,.42)';ctx.fillRect(x,y,1+random()*6,1)}
  const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;material.map=tex;
  const swatches=[0x327b99,0x4ca4ae,0x96c6b8,0xd7c595,0x8eb36b,0x729560,0x576e5b,0x8e9994,0xd7ddd0].map(v=>new T.Color(v));
  const levels=[-32,-16,-3,5,26,180,410,760,1120];
  const tone=new T.Color(),rock=new T.Color(0x999b88);
  // Coarse cells keep every fine edge vertex, so adjacent detail levels share a seam.
  const coarse=[];const vertex=(x,z)=>z*26+x;
  for(let z=0;z<25;z+=5)for(let x=0;x<25;x+=5){
   const ring=[],center=vertex(x+2,z+2);
   for(let i=0;i<5;i+=x===0?1:5)ring.push(vertex(x,z+i));
   for(let i=0;i<5;i+=z===20?1:5)ring.push(vertex(x+i,z+5));
   for(let i=0;i<5;i+=x===20?1:5)ring.push(vertex(x+5,z+5-i));
   for(let i=0;i<5;i+=z===0?1:5)ring.push(vertex(x+5-i,z));
   for(let i=0;i<ring.length;i++)coarse.push(center,ring[i],ring[(i+1)%ring.length])
  }
  const low=new T.Uint16BufferAttribute(coarse,1);
  for(let tz=-10;tz<10;tz++)for(let tx=-10;tx<10;tx++){
   let pos=[],colors=[],uv=[],idx=[],steps=25;
   for(let iz=0;iz<=steps;iz++)for(let ix=0;ix<=steps;ix++){
    let x=tx*1000+ix*40,z=tz*1000+iz*40,h=ground(x,z);
    let gradient=Math.hypot(ground(x+12,z)-h,ground(x,z+12)-h)/12;
    let v=0;while(v<levels.length-2&&h>levels[v+1])v++;
    tone.copy(swatches[v]).lerp(swatches[v+1],Math.max(0,Math.min(1,(h-levels[v])/(levels[v+1]-levels[v]))));if(h>8&&h<860)tone.lerp(rock,Math.min(.92,gradient*.73));
    tone.multiplyScalar(1+.041*Math.sin(x/66+z/49)+.055*Math.sin(z/182)*Math.cos(x/242));
    pos.push(x,h,z);colors.push(tone.r,tone.g,tone.b);uv.push(x/85,z/85);
    if(ix&&iz){let n=iz*(steps+1)+ix;idx.push(n-steps-2,n-1,n,n-steps-2,n,n-steps-1)}
   }
   let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const mesh=new T.Mesh(g,material);scene.add(mesh);tiles.push({g,mesh,high:g.index,low,x:(tx+.5)*1000,z:(tz+.5)*1000})
  }
 }
 terrain();
 const kit=sceneryKit(lightTerrain),refinement=refineTerrain(tiles);
 const box=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(1,1,1,12),cone=new T.ConeGeometry(1,1,8),leaf=new T.IcosahedronGeometry(1,0);
 const tree=new T.LatheGeometry([[.08,-.49],[.85,-.38],[.49,-.09],[.72,-.14],[.32,.14],[.51,.08],[.02,.51]].map(([r,y])=>new T.Vector2(r,y)),7);
 // Contact and cast shadows share tiled batches for trees and buildings.
 const footprints=new Map(),shadowRegions=[];
 const crown=[[1,0],[.7,.73],[0,1],[-.74,.66],[-1,0],[-.67,-.8],[0,-1],[.72,-.7]];
 const corners=[[1,1],[-1,1],[-1,-1],[1,-1]];
 function shade(x,y,z,width,depth,height,angle,foliage=false){
  const key=Math.floor(x/1300)+','+Math.floor(z/1300);
  let batch=footprints.get(key);if(!batch){batch={xyz:[],ink:[],cast:[],indices:[]};footprints.set(key,batch)}
  const ring=foliage?crown:corners,start=batch.ink.length;
  const sine=Math.sin(angle),cosine=Math.cos(angle),opacity=foliage?.35:.42;
  const baseY=y+(foliage?.91:1.36),footprint=1+Math.min(.18,height*.016);
  function point(px,pz,alpha,side=0,rise=0,project=0){
   batch.xyz.push(px,baseY,pz);batch.ink.push(alpha);batch.cast.push(side,rise,project)
  }
  point(x,z,opacity);
  for(const spread of [.85,1.04])for(const [u,v] of ring){
   const rx=(u*width*cosine+v*depth*sine)*.53,rz=(-u*width*sine+v*depth*cosine)*.53;
   point(x+rx*spread*footprint,z+rz*spread*footprint,spread<1?opacity:0)
  }
  const n=ring.length;for(let i=0;i<n;i++){const a=start+1+i,b=start+1+(i+1)%n;batch.indices.push(start,a,b,a,a+n,b,b,a+n,b+n)}
  const stem=batch.ink.length,span=Math.sqrt(width*depth)*.45;
  const rows=foliage?[[0,.20,.30],[.34,.73,.60],[.71,.55,.44],[1.06,.08,0]]:
   [[0,1,.62],[.40,1,.58],[.89,.83,.56],[1.05,.60,0]];
  for(const [fraction,w,opacity] of rows){
   for(const across of [-1,-.60,.60,1])point(x,z,opacity*(Math.abs(across)===1?0:1),across*span*w,height*fraction,1);
  }
  for(let row=0;row<rows.length-1;row++)for(let column=0;column<3;column++){
   const a=stem+row*4+column;batch.indices.push(a,a+4,a+5,a,a+5,a+1)
  }
 }
 const roofShape=new T.Shape();roofShape.moveTo(-.56,0);roofShape.lineTo(.56,0);roofShape.lineTo(0,1);roofShape.closePath();
 const roof=new T.ExtrudeGeometry(roofShape,{depth:1,bevelEnabled:false});roof.translate(0,0,-.5);
 const groups=new Map(),temp=new T.Object3D(),material=new T.MeshLambertMaterial({color:0xffffff,flatShading:true});
 const nearBox=new T.BoxGeometry(1,1,1);nearBox.userData.range=1650;
 const nearCylinder=new T.CylinderGeometry(1,1,1,12);nearCylinder.userData.range=1900;
 const rock=new T.IcosahedronGeometry(1,0);rock.userData.close=kit.stone;
 tree.userData.close=kit.conifer;leaf.userData.close=kit.crown;
 function put(g,c,x,y,z,w,h,d,rot=0,tilt=0,lean=0){const size=g.userData.range?750:1100,key=g.uuid+':'+Math.floor(x/size)+':'+Math.floor(z/size);
  if(!groups.has(key))groups.set(key,{g,items:[]});temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.rotation.set(tilt,rot,lean,'YXZ');temp.updateMatrix();groups.get(key).items.push([c,temp.matrix.clone()])}
 function beam(color,x1,y1,z1,x2,y2,z2,w){
  const dx=x2-x1,dy=y2-y1,dz=z2-z1,span=Math.hypot(dx,dy,dz);
  put(nearBox,color,(x1+x2)*.5,(y1+y2)*.5,(z1+z2)*.5,w,w,span,Math.atan2(dx,dz),-Math.asin(dy/span))
 }
 function post(x,z,h,c,r=2){put(cyl,c,x,ground(x,z)+h/2,z,r,h,r)}
 function house(x,z,w,d,h,rot=0,industrial=false){
  const y=ground(x,z);if(y<2)return;
  shade(x,y,z,w,d,h,rot);
  let wall=choose([0xf0dfbd,0xe7d6b7,0xd6ceb7,0xf1edda]),cap=industrial?0x6b8791:choose([0xb7684f,0x98604a,0xc47b56,0x697b79]);
  function part(g,color,u,up,v,ww,hh,dd){put(g,color,x+u*Math.cos(rot)+v*Math.sin(rot),y+up,z-u*Math.sin(rot)+v*Math.cos(rot),ww,hh,dd,rot)}
  part(box,0x98947f,1,.3,1,w+3,.8,d+3);part(industrial?kit.industrial:kit.wall,wall,0,h*.5-1,0,w,h+2,d);
  const hipped=Math.cos(x*.67+z*1.08)>.12,roofHeight=h*(hipped?.34:.40);
  part(industrial?kit.industrial:hipped?kit.hip:kit.tiles,cap,0,h+.2,0,w+1.8,industrial?1.8:roofHeight,d+2);
  if(industrial){
   part(kit.industrial,0x53636a,0,h*.42,d*.50,w*.65,h*.83,.6);part(nearBox,0xb3bec0,0,h*.72,-d*.51,w*.7,h*.17,.65);
   for(const u of [-.33,0,.33])part(nearBox,0x707f80,u*w,h*.43,d*.52,.45,h*.86,.5);
   for(const u of [-.23,.23])part(nearBox,0x91a6a8,u*w,h+1.38,0,w*.16,.7,d*.65)
  }else{
   part(nearBox,0x796b59,.05*w,h*.22,d*.51,w*.13,h*.46,.45);
   part(nearBox,0xc0b7a6,.05*w,.38,d*.54,w*.23,.76,2);
   part(nearBox,0x8f8176,0,h+roofHeight+.21,0,.65,.48,(d+2)*(hipped?.55:1));
   part(box,0x876956,w*.17,h*1.28,-d*.22,1.5,3.8,1.8);part(nearBox,0x665a4f,w*.17,h*1.28+2,-d*.22,2,.45,2.3)
   if(hipped){
    part(nearBox,wall,w*.43,h*.22,-d*.47,w*.41,h*.45,d*.32);
    part(nearBox,0xa99a85,w*.43,h*.46,-d*.47,w*.45,.46,d*.36)
   }else if(h>11){
    part(nearBox,0x9c8e79,-w*.32,h*.49,d*.55,w*.25,.35,d*.12);
    part(nearBox,0x626e69,-w*.32,h*.58,d*.61,w*.25,.38,.24)
   }
  }
 }
 const surfaces=new Map();
 function ribbon(points,width,color,lift=1.5){let v=[],idx=[];
  for(let i=0;i<points.length;i++){
   let [x,z]=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;
   for(let sign of [-1,1]){let xx=x+dz/l*width*.5*sign,zz=z-dx/l*width*.5*sign;v.push(xx,Math.max(ground(xx,zz),2)+lift,zz)}
   if(i){let n=i*2;idx.push(n-2,n,n-1,n,n+1,n-1)}
  }
  const key=Math.floor(points[0][0]/1200)+','+Math.floor(points[0][1]/1200);
  if(!surfaces.has(key))surfaces.set(key,{v:[],c:[],idx:[]});
  const tile=surfaces.get(key),offset=tile.v.length/3,col=new T.Color(color);
  for(const i of idx)tile.idx.push(offset+i);
  for(let j=0;j<v.length;j+=3){tile.v.push(v[j],v[j+1],v[j+2]);tile.c.push(col.r,col.g,col.b)}

 }
 for(const path of roads){
  let pts=[];for(let i=1;i<path.length;i++){let a=path[i-1],b=path[i],n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/23);for(let j=0;j<n;j++)pts.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n])}pts.push(path.at(-1));
  const belowDeck=([x,z])=>Math.abs(x-100)<13&&z>river(100)-510&&z<river(100)+700;
  if(path===roads[0]){const first=pts.findIndex(belowDeck),last=pts.findLastIndex(belowDeck);ribbon(pts.slice(0,first),17,0x858a83);ribbon(pts.slice(last+1),17,0x858a83)}
  else ribbon(pts,17,0x858a83);
  for(let j=1;j<pts.length;j+=2){const a=pts[j-1],b=pts[j];if(path===roads[0]&&belowDeck(b))continue;ribbon([a,[(a[0]+b[0])/2,(a[1]+b[1])/2]],.8,0xc6c5b4,1.82)}
 }
 for(let f of fields){
  const grass=f.kind==='farm',port=f.kind==='port';
  function pad(g,c,u,h,v,w,thick,d){let [x,z]=fieldPoint(f,u,v);put(g,c,x,f.h+h,z,w,thick,d,f.a)}
  pad(box,grass?0x9baf6d:0x92978c,0,.24,0,grass?55:65,.7,f.len+12);
  pad(grass?box:kit.rough,grass?0xa9ab68:0x646c6e,0,.8,0,grass?43:53,.44,f.len);
  if(!grass)for(const end of [-1,1]){
   pad(box,0xc4c4b0,end*24.3,1.055,0,.65,.06,f.len-16);
   for(const wheel of [-1,1])for(let mark=0;mark<5;mark++){
    const length=64+((mark*31)%65);
    pad(box,mark%2?0x465155:0x50595b,wheel*(2.8+mark*.53),1.04,end*(f.len*.29+mark*3),.36,.025,length)
   }
   for(const side of [-1,1])pad(box,0xd4d4c2,side*12,1.065,end*(f.len*.29),4,.07,30)
  }
  for(let v=-f.len/2+60;v<f.len/2-40;v+=55)pad(box,0xf6ecc9,0,1.06,v,1.8,.09,22);
  for(let s of [-1,1]){for(let j=-3;j<=3;j++)pad(box,0xeee9d9,j*5.4,1.08,s*(f.len/2-32),2.6,.09,21);for(let v=-f.len/2+20;v<f.len/2;v+=95)pad(box,0xf1d698,s*26,1.12,v,2.1,.14,3.2)}
  pad(box,0x8e948c,-106,.3,0,111,.95,f.len*.62);pad(box,0x89918d,-61,.58,f.len*.29,100,.8,18);
  let [x,z]=fieldPoint(f,-107,f.len*.36),hh=(port?49:24)*sceneryScale.towerHeight,ts=sceneryScale.towerWidth;post(x,z,hh,0xc3c4b4,(port?5:3)*ts);put(box,0x45626c,x,f.h+hh,z,(port?22:14)*ts,6*ts,(port?17:10)*ts,f.a);put(box,0xebe2c8,x,f.h+hh+3.8*ts,z,(port?25:17)*ts,1.8*ts,(port?20:13)*ts,f.a);
  shade(x,f.h,z,(port?17:12)*ts,(port?15:10)*ts,hh+4*ts,f.a);
  const towerZ=f.len*.36,ww=(port?22:14)*ts,dd=(port?17:10)*ts;
  pad(nearBox,0xd4c8ae,-107,hh-3.7*ts,towerZ,ww+4,.9*ts,dd+4);
  for(const side of [-1,1])for(let i=-2;i<=2;i++)pad(nearBox,0x909b96,-107+i*ww*.22,hh,towerZ+side*dd*.5,.42,5.9*ts,.55);
  pad(nearCylinder,0x586467,-107,hh+8,towerZ,.20,8,.20);
  pad(nearBox,0xa38a62,35,.85,-f.len*.28,4,1.5,1.1);
  for(let i=0;i<(port?4:2);i++){
   const u=-113-i*9,v=f.len*.04+i*7;
   pad(nearBox,0x586467,u,1.65,v,2.9,.95,6.3);
   pad(nearBox,0xc2c7b4,u,2.45,v+1.7,2.7,1.55,2.2);
   pad(nearBox,0x576e75,u,2.65,v+2.83,2.15,.67,.10);
   for(const wheel of [-1,1])for(const axle of [-2.05,2.05])pad(nearBox,0x424b47,u+wheel*1.38,.9,v+axle,.35,1,1.04)
  }
 }
 // Paint the runway designators on the pavement, aligned with each approach.
 const runwayDesignators=[];
 for(const f of fields){for(const side of [-1,1]){
  const surface=document.createElement('canvas');surface.width=192;surface.height=160;
  const brush=surface.getContext('2d'),heading=(Math.round((-f.a*180/Math.PI+(side<0?180:0))/10)+36)%36||36;
  brush.fillStyle='#eee9ce';brush.font='bold 115px monospace';brush.textAlign='center';brush.fillText(String(heading).padStart(2,'0'),96,116);
  const map=new T.CanvasTexture(surface);map.colorSpace=T.SRGBColorSpace;
  const marker=new T.Mesh(new T.PlaneGeometry(24,29),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3}));
  const [x,z]=fieldPoint(f,0,side*(f.len/2-60));marker.rotation.order='YXZ';marker.rotation.set(-Math.PI/2,f.a+(side<0?Math.PI:0),0,'YXZ');marker.position.set(x,f.h+1.14,z);scene.add(marker);runwayDesignators.push(marker)
 }
 // Parallel taxiway, connecting exits and arched maintenance sheds.
 const to=(u,v)=>fieldPoint(f,u,v);
 let [x,z]=to(-72,0);put(box,0x788687,x,f.h+.78,z,13,.42,f.len*.68,f.a);
 if(f.kind!=='farm')put(box,0xcdb977,x,f.h+1.05,z,.45,.04,f.len*.65,f.a);
 for(let v of [-.32,0,.32]){[x,z]=to(-42,f.len*v);put(box,0x788687,x,f.h+.82,z,62,.42,14,f.a)}
 for(let j=0;j<3;j++){[x,z]=to(-252,-170+j*98);const sw=sceneryScale.hangarWidth,sd=sceneryScale.hangarDepth,sh=sceneryScale.hangarHeight,h=8*sh,y=f.h;
  put(box,0xb8c6c0,x,y+h/2,z,47*sw,h,48*sd,f.a);
  put(kit.shed,0x879a9e,x,y+h,z,49*sw,9*sh,51*sd,f.a);
  for(let k=-2;k<=2;k++){let [rx,rz]=to(-252,-170+j*98+k*10*sd);put(kit.shed,0xb4bab1,rx,y+h+.16,rz,49.2*sw,9.1*sh,.65,f.a)}
  const [doorX,doorZ]=to(-252,-170+j*98+24.2*sd);put(kit.industrial,0x56686b,doorX,y+h*.53,doorZ,40*sw,h,1,f.a);
  shade(x,y,z,47*sw,48*sd,12*sh,f.a);
 }}
 // Lighthouse village, container waterfront, alpine switchback hamlets and farm courtyards.
 for(const [cx,cz,n,m,d,a] of villages){
  function pavedLine(points){
   let run=[];
   for(const point of [...points,null]){
    if(point&&!inAirfield(...point)&&ground(...point)>4)run.push(point);
    else{if(run.length>1)ribbon(run,5.5,0xa5a49a,1.1);run=[]}
   }
  }
  for(let j=0;j<m;j++){const z=cz+(j-m/2)*d*1.2+d*.51;pavedLine(Array.from({length:n+1},(_,i)=>[cx+(i-n/2)*d,z]))}
  for(let i=0;i<n;i+=3){const x=cx+(i-n/2+.50)*d;pavedLine(Array.from({length:m},(_,j)=>[x,cz+(j-m/2)*d*1.2+d*.51]))}
 }
 for(const args of houses)house(...args);
 for(const {x,y,z,a,planted} of gardens){
  if(planted){put(leaf,0x849564,x,y+5,z,3.8,4.2,4.1,a);shade(x,y,z,5,5,7,0,true);put(nearBox,0x82906a,x,y+.95,z+7,1.05,1.8,9)}
  else put(nearBox,0xbab39f,x,y+.55,z,1.2,1.1,15,a);
 }
 function light(x,z){let y=ground(x,z);put(cyl,0xf2e9d1,x,y+21,z,7,42,7);put(cyl,0xba5642,x,y+26,z,7.1,8,7.1);put(cyl,0x45636a,x,y+43,z,8,5,8);put(cone,0xb85843,x,y+48,z,9,6,9);
  put(cyl,0xb9b5a5,x,y+40.7,z,9,.8,9);put(nearCylinder,0xd29a59,x,y+43,z,3,3.4,3);
  for(let j=0;j<8;j++){const a=j*Math.PI/4;put(nearBox,0x879898,x+7.9*Math.cos(a),y+43,z+7.9*Math.sin(a),.55,5,.55)}
  shade(x,y,z,11,11,45,0)}
 light(697,180);light(4660,-3100);
 for(const [color,x,y,z,w,h,d,tilt] of bridgeParts)put(box,color,x,y,z,w,h,d,0,tilt);
 const deck=bridgeParts[0];
 for(let z=deck[3]-deck[6]/2+12;z<deck[3]+deck[6]/2;z+=22)put(nearBox,0xd8cdb3,deck[1],deck[2]+1.54,z,.45,.06,9);
 const quayZ=-2810,quayX=coast(quayZ)-38;
 put(box,0x8d9890,quayX,6,quayZ,120,14,490);
 for(let i=0;i<8;i++)for(let j=0;j<4;j++){
  const color=choose([0xc16b4c,0x497f87,0xc19757,0x627a82]),x=quayX-36+j*17,z=quayZ-170+i*43;
  put(kit.container,color,x,16,z,13,7,32);if((i+j)%3===0)put(kit.container,0x809899,x,23,z,13,7,32)
 }
 for(let i=0;i<3;i++){let z=quayZ-160+i*146;put(box,0xc18e45,quayX+36,40,z,6,60,7);put(box,0xca9954,quayX+52,68,z,88,5,6);put(box,0x485c61,quayX+86,55,z,1,24,1)}
 for(let i=0;i<3;i++){
  const z=quayZ-160+i*146;
  for(const side of [-1,1]){
   beam(0xb58a52,quayX+23,14,z+side*15,quayX+37,60,z+side*2,2.1);
   beam(0xc2955e,quayX-10,68,z+side*2.8,quayX+36,79,z+side*2.8,1.7);
   beam(0xc2955e,quayX+36,79,z+side*2.8,quayX+96,68,z+side*2.8,1.7)
  }
  put(nearBox,0x5a6b72,quayX+71,64,z,7,5,6);put(nearBox,0x746e59,quayX+86,43,z,13,2,4)
 }
 // A moored freighter identifies the harbour even from several kilometres away.
 const sx=quayX+175,sz=quayZ;
 put(kit.hull,0x384f5a,sx,5,sz,40,15,185);put(kit.hull,0xae6853,sx,.9,sz,38,4.2,182);
 put(box,0xe8e4cd,sx,20,sz+48,31,18,24);put(box,0x4a6e7b,sx,29,sz+49,32,4,24);
 for(let i=0;i<4;i++)for(let j=0;j<2;j++)put(kit.container,i%2?0xb1694e:0x6a9291,sx-8+j*15,16,sz-58+i*22,13,8,19);
 put(cyl,0xae654e,sx+6,34,sz+53,2.5,12,2.5);put(cyl,0x404b4e,sx+6,40,sz+53,2.6,1.5,2.6);
 put(nearCylinder,0xb2ada0,sx,24,sz-56,.45,23,.45);put(nearBox,0x8f9894,sx,32,sz-56,9,.48,.48);
 const damX=-4950,damZ=5780;
 put(kit.rough,0xb9b5a3,damX,20,damZ,22,45,365,.25);
 for(let j=-3;j<=3;j++)put(box,0x909e98,damX+7,18,damZ+j*45,26,40,5,.25);
 const turbines=[];
 for(let i=0;i<6;i++){
  const x=-80-i*105,z=3200+i*113,y=ground(x,z);
  put(cyl,0xe4e1d4,x,y+41,z,2.8,82,2.8);put(box,0xc7c8bd,x,y+81,z,5,4.8,8.2);
  put(nearCylinder,0xabab9e,x,y+81,z+4.2,1.85,3.2,1.85,0,Math.PI/2);shade(x,y,z,4,4,81,0);
  turbines.push([x,y+81,z+5])
 }
 const bladeShape=new T.Shape();bladeShape.moveTo(-.8,0);bladeShape.lineTo(-1.8,7);bladeShape.lineTo(-.12,34);bladeShape.lineTo(.55,36);bladeShape.lineTo(1.5,10);bladeShape.lineTo(.7,0);bladeShape.closePath();
 const blades=new T.InstancedMesh(new T.ExtrudeGeometry(bladeShape,{depth:.38,bevelEnabled:false}),new T.MeshLambertMaterial({color:0xe5e3d7}),turbines.length*3);
 blades.instanceMatrix.setUsage(T.DynamicDrawUsage);blades.frustumCulled=false;scene.add(blades);
 // Crop fields are terrain-following ribbons with separate rows and hedges.
 for(let j=0;j<10;j++)for(let i=0;i<10;i++){let x=-5320+i*236,z=380+j*247;if(inAirfield(x,z)||ground(x,z)<18)continue;
 let pts=Array.from({length:11},(_,k)=>[x,z+k*20]);ribbon(pts,187,choose([0xb9ad63,0xc6b16e,0x94a35f,0x8da65e,0xaa9968]),2.2);
 for(let k=-2;k<=2;k++)ribbon(pts.map(([x,z])=>[x+k*35,z]),2.6,0xbfb17a,3)
 }
 for(const [ox,oz,ww,dd] of rural)for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++){
  let x=ox+i*(ww+15),z=oz+j*(dd+18);if(inAirfield(x,z)||ground(x,z)<15)continue;
  let row=Array.from({length:10},(_,k)=>[x+(k/9-.5)*14,z-dd/2+k*dd/9]);
  ribbon(row,ww,choose([0xabb473,0xc2b779,0xb6aa68,0x8ea15e,0xa8b17a]),2.3);
  for(let k=0;k<6;k++)ribbon(row.map(([u,v])=>[u-ww*.44+k*ww*.16,v]),1.45,0xc7b77b,2.75);
  for(let k=0;k<9;k++){let xx=x+ww*.52,zz=z-dd*.5+k*dd/8;put(leaf,0x789264,xx,ground(xx,zz)+2.1,zz,3.4,3.2,dd*.085)}
 }
 for(const {x,y,z,s,pine} of trees){
  put(cyl,0x756e52,x,y+s*.22,z,s*.12*sceneryScale.treeWidth,s*.6,s*.12*sceneryScale.treeWidth);
  put(pine?tree:leaf,choose([0x627c54,0x698453,0x54765d,0x78915d]),x,y+s*.85,z,s*.58*sceneryScale.treeWidth,s*(pine?1.5:.73),s*.61*sceneryScale.treeWidth);
  shade(x,y,z,s*sceneryScale.treeWidth,s*.95*sceneryScale.treeWidth,s*1.26,0,true);
 }
 for(let i=0;i<1450;i++){let z=(random()-.5)*18100,x=coast(z)+random()*100-10,y=ground(x,z);if(y>-6&&y<4){let s=3+random()*10;put(rock,0x9aa398,x,y-.4,z,s,2+random()*4,s*1.4,random()*6)}}
 // Exposed shelves on the cape and both shores of the small bay island.
 // Follow the coastline from the height field so rocks break the waterline.
 for(const shore of ['cape','east','west']){
  const island=shore!=='cape',count=island?23:39;
  for(let i=0;i<count;i++){
   const z=island?-336+i*28:-1160+i*70;
   let land=island?1910:coast(z)-330,water=island?(shore==='east'?2600:1290):coast(z)+160;
   if(ground(land,z)<1||ground(water,z)>-3)continue;
   for(let j=0;j<10;j++){
    const mid=(land+water)*.5;
    if(ground(mid,z)>-.6)land=mid;else water=mid;
   }
   const x=(land+water)*.5,orientation=Math.atan2(ground(x,z+3)-ground(x,z-3),ground(x+3,z)-ground(x-3,z));
   for(let j=0;j<4;j++){
    const px=x+(random()-.45)*17,pz=z+(random()-.5)*27,y=ground(px,pz);
    if(y< -4.5||y>3.5)continue;
    const span=2.8+random()*5.4;
    put(rock,choose([0x62685f,0x7d8074,0x737366]),px,y+.55,pz,span,1.1+span*.23,span*1.72,-orientation+(random()-.5)*.8);
   }
  }
 }
 // Continue the land beyond the flight boundary for a natural distant horizon.
 let horizonV=[],horizonI=[];
 for(let z=-18000;z<18000;z+=400)for(let x=-18000;x<18000;x+=400){
  if(x>=-10000&&x<10000&&z>=-10000&&z<10000)continue;
  const start=horizonV.length/3;for(const [dx,dz] of [[0,0],[0,400],[400,400],[400,0]]){let xx=x+dx,zz=z+dz;horizonV.push(xx,ground(xx,zz),zz)}
  horizonI.push(start,start+1,start+2,start,start+2,start+3)
 }
 const hg=new T.BufferGeometry();hg.setAttribute('position',new T.Float32BufferAttribute(horizonV,3));hg.setIndex(horizonI);hg.computeVertexNormals();
 const horizonMaterial=new T.MeshLambertMaterial({color:0x8d9f87});lightTerrain(horizonMaterial);scene.add(new T.Mesh(hg,horizonMaterial));
 const groundPaint=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2});
 for(let tile of surfaces.values()){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(tile.v,3));g.setAttribute('color',new T.Float32BufferAttribute(tile.c,3));g.setIndex(tile.idx);g.computeVertexNormals();scene.add(new T.Mesh(g,groundPaint))}
 lightTerrain(material);lightTerrain(groundPaint);
 const shadowMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.MultiplyBlending,
  uniforms:{mistDensity:{value:0},daylight:{value:1},direct:{value:0},sun:{value:new T.Vector3(1,.2,0)},capeHeight:{value:elevation}},
  vertexShader:`attribute float ink;attribute vec3 shadowVertex;varying float opacity;uniform float daylight,direct,mistDensity;uniform vec3 sun;
  ${elevationGLSL}
  void main(){
   vec3 p=position;
   if(shadowVertex.z>.5&&direct>.015){
    vec2 away=-sun.xz/max(.16,sun.y),across=normalize(vec2(-sun.z,sun.x));
    p.xz+=away*shadowVertex.y+across*shadowVertex.x;
    p.y+=clamp(groundHeight(p.xz)-groundHeight(position.xz),-18.,18.);
   }
   vec4 mv=modelViewMatrix*vec4(p,1.);
   opacity=ink*mix(.17+.49*daylight,direct*.94,shadowVertex.z)*(1.-smoothstep(1450.,3350.,-mv.z));
   float path=length(mv.xyz)*mistDensity;opacity*=exp(-path*path);
   gl_Position=projectionMatrix*mv;
  }`,
  fragmentShader:'varying float opacity;void main(){if(opacity<.003)discard;gl_FragColor=vec4(1.-vec3(.69,.60,.49)*opacity,1.);}'});
 for(const {xyz,ink,cast,indices} of footprints.values()){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('ink',new T.Float32BufferAttribute(ink,1));
  g.setAttribute('shadowVertex',new T.Float32BufferAttribute(cast,3));g.setIndex(indices);g.computeBoundingSphere();g.boundingSphere.radius+=470;
  const mesh=new T.Mesh(g,shadowMat);scene.add(mesh);shadowRegions.push(mesh)
 }
 const detail=[];
 for(const {g,items} of groups.values()){
  const inst=new T.InstancedMesh(g,g.userData.surfaceMaterial??material,items.length);
  items.forEach(([color,m],i)=>{inst.setMatrixAt(i,m);inst.setColorAt(i,new T.Color(color))});
  inst.computeBoundingSphere();scene.add(inst);detail.push({inst,g,range:g.userData.range??(g===tree||g===leaf||g===cyl||g===rock?4400:6600)})
 }
 const updateRunwayLights=runwayLights(scene);
 let lastX=Infinity,lastY=Infinity,lastZ=Infinity;
 return function update(position,time,weather,optic){
  updateRunwayLights(weather,optic);
  const runwayVisibility=optic?.type==='lowlight'?.84:weather.daylight*.91+.09*weather.nightLight;
  for(const marker of runwayDesignators){marker.material.opacity=runwayVisibility;marker.visible=runwayVisibility>.01}
  shadowMat.uniforms.mistDensity.value=scene.fog.density;shadowMat.uniforms.daylight.value=weather.daylight;
  shadowMat.uniforms.direct.value=weather.direct;
  const {x,y,z}=weather.sun;
  shadowMat.uniforms.sun.value.set(x,y,z);
  blades.visible=Math.hypot(position.x+330,position.y-180,position.z-3480)<5600;
  if(blades.visible){
   for(const [i,p] of turbines.entries())for(let j=0;j<3;j++){
    temp.position.set(...p);temp.scale.set(1,1,1);temp.rotation.set(0,0,time*(.34+i*.006)+i*.65+j*Math.PI*2/3);
    temp.updateMatrix();blades.setMatrixAt(i*3+j,temp.matrix)
   }
   blades.instanceMatrix.needsUpdate=true
  }
  refinement.advance();
  if(Math.hypot(position.x-lastX,position.y-lastY,position.z-lastZ)<150)return;
  lastX=position.x;lastY=position.y;lastZ=position.z;refinement.prioritize(position);
  for(const region of shadowRegions){const b=region.geometry.boundingSphere;region.visible=Math.hypot(position.x-b.center.x,position.z-b.center.z)<3250+b.radius}
  for(const tile of tiles)tile.g.setIndex(Math.hypot(position.x-tile.x,position.z-tile.z)<4100?tile.high:tile.low);
  for(const {inst,g,range} of detail){
   const b=inst.boundingSphere,d=Math.hypot(position.x-b.center.x,position.y-b.center.y,position.z-b.center.z)-b.radius;
   inst.visible=d<range;if(g.userData.close&&inst.visible){
    const lod=d<1450?g.userData.close:g;inst.geometry=lod;inst.material=lod.userData.surfaceMaterial??material
   }
  }
 }
}
