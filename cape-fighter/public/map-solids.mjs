import {fields,fieldPoint,ground,inAirfield,river,roads} from './geography.mjs';

export const villages=[[-560,165,7,7,35,.12],[320,-720,5,7,32,-.04],[-920,-680,9,6,38,0],[-730,-2580,13,9,41,.06],[-2260,-3280,11,7,36,.38],[-4990,-4390,6,5,45,-.24],[-3740,1240,6,6,38,.19],[-1350,5140,8,5,37,-.14],[4300,-2620,6,5,42,.15],[110,2330,8,5,43,.15]];
export const rural=[[-1450,530,180,145],[-1750,-850,165,130],[4400,-2700,115,115],[-1800,4400,190,135]];
export const houses=[],trees=[],bridgeParts=[];
export const sceneryScale={houseWidth:1.20,houseHeight:1.55,hangarWidth:1.30,hangarDepth:1.25,hangarHeight:1.55,towerWidth:1.30,towerHeight:1.45,tree:2.25,treeWidth:1.25};
const cells=new Map(),cellSize=160;
let highest=0,seed=71343;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function solid(kind,x,y,z,w,h,d,yaw=0,tilt=0){
 const c=Math.cos(yaw),s=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
 const hz=(Math.abs(st)*h+Math.abs(ct)*d)/2;
 const rx=Math.abs(c)*w/2+Math.abs(s)*hz,rz=Math.abs(s)*w/2+Math.abs(c)*hz;
 const box={kind,x,y,z,c,s,ct,st,hx:w/2,hy:h/2,hz:d/2,top:y+(Math.abs(ct)*h+Math.abs(st)*d)/2};
 highest=Math.max(highest,box.top);
 for(let i=Math.floor((x-rx)/cellSize);i<=Math.floor((x+rx)/cellSize);i++)for(let j=Math.floor((z-rz)/cellSize);j<=Math.floor((z+rz)/cellSize);j++){
  const key=i+','+j;if(!cells.has(key))cells.set(key,[]);const cell=cells.get(key);cell.push(box);cell.top=Math.max(cell.top??-Infinity,box.top);
 }
}
function house(x,z,w,d,h,yaw=0,industrial=false){
 const y=ground(x,z);if(y<2)return;
 w*=industrial?sceneryScale.hangarWidth:sceneryScale.houseWidth;
 d*=industrial?sceneryScale.hangarDepth:sceneryScale.houseWidth;
 h*=industrial?sceneryScale.hangarHeight:sceneryScale.houseHeight;
 houses.push([x,z,w,d,h,yaw,industrial]);
 const height=industrial?h+1.4:h*1.35;
 solid('building',x,y+height/2,z,w+1,height,d+1,yaw);
}
function grove(x,z,s,pine){
 s*=sceneryScale.tree;
 const y=ground(x,z),h=s*(pine?1.50:1.04);
 trees.push({x,y,z,s,pine});
 solid('wood',x,y+s*.27,z,s*.24*sceneryScale.treeWidth,s*.56,s*.24*sceneryScale.treeWidth);
 solid('wood',x,y+s*.85,z,s*.90*sceneryScale.treeWidth,h,s*.92*sceneryScale.treeWidth);
}
for(const f of fields){
 const port=f.kind==='port';
 for(let i=0;i<(port?6:3);i++)house(...fieldPoint(f,-170,-f.len*.22+i*83),port?68:48,port?46:34,port?18:12,f.a,true);
 if(port)house(...fieldPoint(f,-232,150),53,230,21,f.a,true);
 for(let i=0;i<3;i++){const [x,z]=fieldPoint(f,-252,-170+i*98);solid('building',x,f.h+8*sceneryScale.hangarHeight,z,49*sceneryScale.hangarWidth,16*sceneryScale.hangarHeight,51*sceneryScale.hangarDepth,f.a)}
 const [x,z]=fieldPoint(f,-107,f.len*.36),h=(port?49:24)*sceneryScale.towerHeight;
 solid('building',x,ground(x,z)+h/2,z,(port?10:6)*sceneryScale.towerWidth,h,(port?10:6)*sceneryScale.towerWidth);
 solid('building',x,f.h+h,z,(port?25:17)*sceneryScale.towerWidth,8*sceneryScale.towerWidth,(port?20:13)*sceneryScale.towerWidth,f.a);
}
export const gardens=[];
for(const [cx,cz,n,m,d,a] of villages)for(let i=0;i<n;i++)for(let j=0;j<m;j++){
 const x=cx+(i-n/2)*d+random()*5,z=cz+(j-m/2)*d*1.2;
 if(inAirfield(x,z)||ground(x,z)<5)continue;
 house(x,z,13+random()*9,17+random()*12,7+random()*8,a);
 const gx=x+d*.38,gz=z-d*.21,y=ground(gx,gz),planted=(i+j)%3!==0;
 gardens.push({x:gx,y,z:gz,a,planted});
 if(planted)solid('wood',gx,y+5,gz,7,6,7);
}
for(const [x,z] of [[697,180],[4660,-3100]]){
 house(x-22,z+4,18,14,8);solid('building',x,ground(x,z)+24,z,13,48,13);
}
house(-5040,6010,46,30,13,.25,true);
const roadSegments=roads.flatMap(path=>path.slice(1).map((b,i)=>[path[i],b]));
function treeClear(x,z,y){
 if(y<10||y>1070||inAirfield(x,z)||fields.some(f=>{const dx=x-f.x,dz=z-f.z;return Math.abs(dx*f.cos-dz*f.sin)<355&&Math.abs(dx*f.sin+dz*f.cos)<f.len/2+105}))return false;
 if(villages.some(([a,b,n,m,d])=>Math.abs(a-x)<n*d/2+40&&Math.abs(b-z)<m*d*.6+40))return false;
 if(rural.some(([a,b,w,d])=>Math.abs(a-x)<4*(w+15)&&Math.abs(b-z)<3*(d+18)))return false;
 if(x>-5430&&x<-3070&&z>280&&z<2820)return false;
 return !roadSegments.some(([[ax,az],[bx,bz]])=>{
  const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-ax-t*dx,z-az-t*dz)<42;
 });
}
for(let i=0;i<630;i++){
 const cx=random()*18300-9150,cz=random()*18200-9100;if(ground(cx,cz)<10)continue;
 for(let j=0;j<35;j++){
  const x=cx+(random()-.5)*420,z=cz+(random()-.5)*420,y=ground(x,z);
  if(!treeClear(x,z,y))continue;
  grove(x,z,6+random()*11,y>240||i%3===0);
 }
}
// Dispersed trees between the original woodland clusters.
for(let x=-9000;x<9000;x+=130)for(let z=-9000;z<9000;z+=130){
 const xx=x+(random()-.5)*100,zz=z+(random()-.5)*100,y=ground(xx,zz);
 if(!treeClear(xx,zz,y))continue;
 grove(xx,zz,7+random()*11,y>240||random()<.35);
}
for(const [ox,oz,w,d] of rural)for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++){
 const x=ox+i*(w+15),z=oz+j*(d+18);if(inAirfield(x,z)||ground(x,z)<15)continue;
 for(let k=0;k<9;k++){const xx=x+w*.52,zz=z-d*.5+k*d/8;solid('wood',xx,ground(xx,zz)+2.1,zz,5.9,5.5,d*.13)}
}
// A single level deck extends into dry land on both banks; leave the navigation span open.
const bx=100,bz=river(bx),deck=24,from=-510,to=700;
function bridge(color,x,y,z,w,h,d,tilt=0){
 bridgeParts.push([color,x,y,z,w,h,d,tilt]);solid('bridge',x,y,z,w,h,d,0,tilt);
}
bridge(0x69767a,bx,deck,bz+(from+to)/2,24,3,to-from);
for(const side of [-1,1])bridge(0xc8c4ac,bx+side*11.7,deck+2,bz+(from+to)/2,.65,1.3,to-from);
for(const offset of [-400,-240,-105,115,270,440,575]){
 const z=bz+offset,y=Math.min(ground(bx,z),deck-4);
 for(const side of [-1,1])bridge(0x9c9b8e,bx+side*7,(y+deck)/2,z,4,deck-y,6);
 bridge(0x888d87,bx,deck-3,z,22,3,7);
}
for(const offset of [-105,115]){
 const z=bz+offset;
 for(const side of [-1,1]){
  const x=bx+side*10;
  bridge(0xbab9a7,x,deck+20,z,2.4,42,3.8);
  for(const span of [-75,-48,-24,24,48,75]){
   const height=39;bridge(0xafb6ad,x,deck+1+height/2,z+span/2,.27,Math.hypot(span,height),.27,-Math.atan2(span,height));
  }
 }
 bridge(0xbab9a7,bx,deck+39,z,22,2.4,3);
}

export function obstacleHit(a,b,padding=0){
 const low=Math.min(a.y,b.y)-padding;if(low>highest)return null;
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
 let nearest=Infinity,kind,normal;
 const ix=Math.floor((Math.min(a.x,b.x)-padding)/cellSize),jx=Math.floor((Math.max(a.x,b.x)+padding)/cellSize);
 const iz=Math.floor((Math.min(a.z,b.z)-padding)/cellSize),jz=Math.floor((Math.max(a.z,b.z)+padding)/cellSize);
 for(let i=ix;i<=jx;i++)for(let j=iz;j<=jz;j++){
  const cell=cells.get(i+','+j);if(!cell||low>cell.top)continue;
  for(const o of cell){
  if(low>o.top)continue;
  const x=a.x-o.x,y=a.y-o.y,z=a.z-o.z,v=x*o.s+z*o.c,dv=dx*o.s+dz*o.c;
  let enter=0,exit=Math.min(1,nearest),axis=-1,facing=1;
  const clip=(start,step,extent,index)=>{
   const e=extent+padding;
   if(Math.abs(step)<1e-8)return Math.abs(start)<=e;
   const t1=(-e-start)/step,t2=(e-start)/step;
   const entry=Math.min(t1,t2);if(entry>enter){enter=entry;axis=index;facing=-Math.sign(step)}
   exit=Math.min(exit,Math.max(t1,t2));return enter<=exit;
  };
  if(clip(x*o.c-z*o.s,dx*o.c-dz*o.s,o.hx,0)&&clip(y*o.ct+v*o.st,dy*o.ct+dv*o.st,o.hy,1)&&clip(v*o.ct-y*o.st,dv*o.ct-dy*o.st,o.hz,2)&&enter<nearest){
   nearest=enter;kind=o.kind;
   const n=axis===0?[o.c,0,-o.s]:axis===2?[o.s*o.ct,-o.st,o.c*o.ct]:[o.s*o.st,o.ct,o.c*o.st];
   normal=n.map(v=>v*facing);
  }
 }
 }
 return kind?{x:a.x+dx*nearest,y:a.y+dy*nearest,z:a.z+dz*nearest,t:nearest,kind,normal}:null;
}
