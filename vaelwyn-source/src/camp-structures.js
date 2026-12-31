import * as THREE from 'three';
import {goblinCamp} from './goblin-camp.js';
import {frontierCamps} from './frontier-world.js';

const box=new THREE.BoxGeometry(1,1,1);
const log=new THREE.CylinderGeometry(1,1,1,7);
const stake=new THREE.CylinderGeometry(.03,1,1,6);
const rock=new THREE.DodecahedronGeometry(1);
const triangle=new THREE.BufferGeometry();
triangle.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0,1,0,0,0,1,0],3));
triangle.computeVertexNormals();
const material=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.9,flatShading:true,...extra});
const wood=material(0x69432c),cut=material(0x9d754a),dark=material(0x463321);
const hides=[material(0x8a5838,{side:THREE.DoubleSide}),material(0x78623b,{side:THREE.DoubleSide})];
const rope=material(0xb39461),stone=material(0x666354);
const flame=material(0xff8a26,{emissive:0xff570b,emissiveIntensity:1.6});
const up=new THREE.Vector3(0,1,0);
export const campSites=[goblinCamp,...frontierCamps];
export function buildCampStructures(emit,ground,collide){
 const transform=(geo,mat,x,y,z,sx,sy,sz,q=new THREE.Quaternion())=>{
  emit(geo,mat,new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),q,new THREE.Vector3(sx,sy,sz)));
 };
 const euler=(x,y,z)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z,'YXZ'));
 function beam(a,b,r,mat=wood){
  const v=new THREE.Vector3().subVectors(b,a),len=v.length();
  transform(log,mat,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,r,len,r,
    new THREE.Quaternion().setFromUnitVectors(up,v.normalize()));
 }
 const V=(x,y,z)=>new THREE.Vector3(x,y,z);
 campSites.forEach((c,site)=>{
  const y=ground(c.x,c.z),phase=site*.47;
  // Individually sharpened timber posts, with an open entrance on the south side.
  for(let i=0;i<144;i++){
   const a=i/144*Math.PI*2;
   if(Math.abs(a-Math.PI/2)<.19)continue;
   const wobble=1+.025*Math.sin(i*2.7+site),x=c.x+Math.cos(a)*21*wobble,z=c.z+Math.sin(a)*17*wobble;
   const base=ground(x,z)-.12,h=2.25+.32*(1+Math.sin(i*2.1+phase));
   transform(log,wood,x,base+h/2,z,.24,h,.24);
   transform(stake,cut,x,base+h+.23,z,.24,.46,.24);
   if(i%3===0)collide(x,z,.85);
   const b=(i+1)/144*Math.PI*2;
   if(Math.abs(b-Math.PI/2)<.19)continue;
   const nx=c.x+Math.cos(b)*21*wobble,nz=c.z+Math.sin(b)*17*wobble;
   beam(V(x,base+.85,z),V(nx,ground(nx,nz)+.73,nz),.095,dark);
   beam(V(x,base+1.65,z),V(nx,ground(nx,nz)+1.53,nz),.085,wood);
  }
  // Gate posts and raised lookout platforms.
  for(const side of [-1,1]){
   const x=c.x+side*5,z=c.z+16;
   for(const dx of [-1.25,1.25])for(const dz of [-1.25,1.25]){
    const b=ground(x+dx,z+dz);
    beam(V(x+dx,b-.1,z+dz),V(x+dx,b+4.4,z+dz),.19);
   }
   transform(box,wood,x,ground(x,z)+3.4,z,3.2,.27,3.2);
   for(const dx of [-1.25,1.25])
    beam(V(x+dx,ground(x,z)+.3,z-1.25),V(x+dx,ground(x,z)+3.3,z+1.25),.11);
   collide(x,z,1.8);
  }
  function tent(dx,dz,angle,hide){
   const x=c.x+dx,z=c.z+dz,b=ground(x,z),cos=Math.cos(angle),sin=Math.sin(angle);
   const local=(u,h,v)=>V(x+cos*u+sin*v,b+h,z-sin*u+cos*v);
   for(const v of [-2.4,2.4]){
    beam(local(0,-.1,v),local(0,2.95,v),.13);
    for(const side of [-1,1]){
     beam(local(side*1.95,.15,v),local(0,2.85,v),.09);
     beam(local(side*1.95,.2,v),local(side*2.6,.05,v*1.15),.035,rope);
    }
   }
   beam(local(0,2.85,-2.65),local(0,2.85,2.65),.11);
   for(const side of [-1,1]){
    const p=local(side*1.03,1.48,0);
    const q=euler(0,angle,-side*Math.atan2(2.7,2.05));
    transform(box,hide,p.x,p.y,p.z,Math.hypot(2.05,2.7)+.18,.065,5.25,q);
   }
   const back=local(0,.15,-2.42);
   transform(triangle,hide,back.x,back.y,back.z,1.95,2.7,1,euler(0,angle,0));
   collide(x,z,2.4);
  }
  const angle=(site%3-1)*.12;
  for(const [dx,dz,a] of [[-9,-6,.2],[8,-7,-.3],[-10,7,2.8],[10,7,-2.8]])
   tent(dx,dz,a+angle,hides[(site+(dx>0?1:0))%2]);
  for(let i=0;i<10;i++){
   const a=i*Math.PI/5,x=c.x+Math.cos(a)*1.45,z=c.z+Math.sin(a)*1.45;
   transform(rock,stone,x,ground(x,z)+.16,z,.38,.28,.36,euler(0,a,0));
  }
  for(const a of [-.65,.65]){
   beam(V(c.x-Math.cos(a),y+.23,c.z-Math.sin(a)),V(c.x+Math.cos(a),y+.23,c.z+Math.sin(a)),.18,dark);
  }
  transform(stake,flame,c.x,y+.92,c.z,.43,1.15,.43);
  collide(c.x,c.z,1.6);
 });
}
