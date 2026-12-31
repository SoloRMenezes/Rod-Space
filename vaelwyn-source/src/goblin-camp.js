import {frontierCamps} from './frontier-world.js';
import * as THREE from 'three';

export const goblinCamp={x:-285,z:135,radius:28};
export const campCaches=[
  {id:'supplies',x:goblinCamp.x-7,z:goblinCamp.z-4,loot:{id:'herb',count:6}},
  {id:'salvage',x:goblinCamp.x+9,z:goblinCamp.z+2,loot:{id:'stone',count:10}},
  {id:'stash',x:goblinCamp.x-5,z:goblinCamp.z+11,loot:{id:'scoutBoots',count:1}},
  ...frontierCamps.map(c=>({id:c.id,x:c.x,z:c.z+5,loot:c.loot}))
];

// Every solid camp prop is placed from the KayKit Dungeon pack.
export const campModels={
  rail:'scaffold_small_low_railing_long', shelter:'scaffold_high',
  lookout:'scaffold_small_high_railing_long', roof:'floorDecoration_wood',
  crate:'crateDark', barrel:'barrel', sack:'lootSackA', table:'tableMedium',
  bench:'bench', torch:'torch', chest:'chest_common'
};

export function buildGoblinCamp(place,collide,ground) {
  const {x:cx,z:cz}=goblinCamp;
  for(let i=0;i<32;i++) {
    const a=i/32*Math.PI*2,x=cx+Math.cos(a)*22,z=cz+Math.sin(a)*19;
    if(z<cz && Math.abs(x-cx)<4.5)continue;
    place('rail',x,z,[4.25,1.9,.7],-a-Math.PI/2);
    for(const offset of [-.25,.25]) {
      const b=a+offset*Math.PI*2/32,px=cx+Math.cos(b)*22,pz=cz+Math.sin(b)*19;
      place('roof',px,pz,[.22,.13,2.15],-b-Math.PI/2,1.04,0,Math.PI/2);
    }
    collide(x,z,1.5);
  }
  for(const [dx,dz,angle] of [[-8,-5,.2],[7,-6,-.3],[-6,8,1.8],[8,8,-.7]]) {
    const x=cx+dx,z=cz+dz;
    place('shelter',x,z,[4.2,3.2,4.2],angle);
    place('roof',x,z,[4.7,.18,4.7],angle,3.25,.12);
    const cos=Math.cos(angle),sin=Math.sin(angle);
    const panel=(lx,lz,turn)=>{
      const px=x+cos*lx+sin*lz,pz=z-sin*lx+cos*lz;
      place('roof',px,pz,[3.8,.12,2.65],angle+turn,1.32,0,Math.PI/2);
    };
    panel(0,-1.85,0);
    panel(-1.85,0,Math.PI/2);
    panel(1.85,0,Math.PI/2);
    collide(x,z,2.2);
  }
  place('lookout',cx+15,cz-11,[4.2,4.8,2.3],.3);
  collide(cx+15,cz-11,1.8);
  place('torch',cx,cz,[1.1,2.2,1.1],0);
  collide(cx,cz,.8);
  for(const [key,dx,dz,size,angle] of [
    ['bench',-3,0,[2,.8,1],1.5],['bench',3,0,[2,.8,1],-1.5],
    ['table',-13,1,[2.8,1.1,1.6],.3],['table',12,3,[2.8,1.1,1.6],1],
    ['table',-1,13,[2.8,1.1,1.6],0],['barrel',-11,-3,[1,1.4,1],0],
    ['barrel',10,-4,[1,1.4,1],0],['crate',-12,-6,[1.2,1.2,1.2],.4],
    ['crate',11,8,[1.2,1.2,1.2],1],['sack',-9,6,[1,1.1,1],0],
    ['sack',12,7,[1,1.1,1],1],['torch',-4,-17,[.7,1.5,.7],0],
    ['torch',4,-17,[.7,1.5,.7],0]
  ])place(key,cx+dx,cz+dz,size,angle);
  for(const [i,c] of campCaches.entries()) {
    place('chest',c.x,c.z,[1.5,.9,1.15],[.2,-.7,1.5][i]);
    collide(c.x,c.z,.55);
  }
}

export function createCampEffects(parent,ground) {
  const {x,z}=goblinCamp,y=ground(x,z),group=new THREE.Group();
  parent.add(group);
  const geometry=new THREE.IcosahedronGeometry(1,1),puffs=[];
  for(let i=0;i<9;i++) {
    const material=new THREE.MeshBasicMaterial({color:0x827c70,transparent:true,depthWrite:false,opacity:0});
    const puff=new THREE.Mesh(geometry,material);group.add(puff);puffs.push(puff);
  }
  const fire=new THREE.PointLight(0xffa34f,0,12,2);
  fire.position.set(x,y+1.4,z);group.add(fire);
  return (time,focus)=>{
    group.visible=Math.hypot(focus.x-x,focus.z-z)<80;
    if(!group.visible)return;
    fire.intensity=16+3*Math.sin(time*8)+2*Math.sin(time*13);
    for(let i=0;i<puffs.length;i++) {
      const t=(time*.16+i/puffs.length)%1,p=puffs[i],r=.12+t*.65;
      p.position.set(x+t*1.7+Math.sin(time*1.7+i)*t*.25,y+1.7+t*5,z+t*.65);
      p.scale.set(r,r*.8,r);p.rotation.y=time*.2+i;
      p.material.opacity=Math.sin(t*Math.PI)*.13;
    }
  };
}

// Different fortifications use the same instanced prop library as the original camp.
export function buildFrontierCamps(place,collide){
 for(const c of frontierCamps){
  const rail=(dx,dz,a)=>{place('rail',c.x+dx,c.z+dz,[4.25,1.9,.7],a);collide(c.x+dx,c.z+dz,1.5);};
  if(c.layout==='ring'){
   for(let i=0;i<20;i++){const a=i*Math.PI/10;if(i===5||i===6)continue;rail(15*Math.cos(a),13*Math.sin(a),-a-Math.PI/2);}
  }else if(c.layout==='fork'){
   for(const side of [-1,1])for(let i=0;i<5;i++)rail(side*(5+i*2.7),-11+i*3.1,side*.8);
  }else if(c.layout==='line'){
   for(let i=-4;i<=4;i++)rail(i*3.5,-11,0);
  }else{
   for(let i=0;i<11;i++){const a=Math.PI+i*Math.PI/10;rail(16*Math.cos(a),13*Math.sin(a),-a-Math.PI/2);}
  }
  const tents=c.layout==='line'?[[-9,-4],[0,-4],[9,-4]]:c.layout==='fork'?[[-9,0],[9,0]]:[[-8,-5],[8,-5],[-8,6]];
  for(const [dx,dz] of tents){
   place('shelter',c.x+dx,c.z+dz,[4.2,3.2,4.2],.3);
   place('roof',c.x+dx,c.z+dz,[4.7,.18,4.7],.3,3.25,.12);
   collide(c.x+dx,c.z+dz,2.1);
  }
  for(const [key,dx,dz,size] of [
   ['torch',0,-8,[1,2.2,1]],['crate',-4,2,[1.2,1.2,1.2]],
   ['barrel',5,4,[1,1.4,1]],['chest',0,5,[1.5,.9,1.15]]
  ])place(key,c.x+dx,c.z+dz,size,0);
  collide(c.x,c.z+5,.55);
 }
}
export const campPatrolOffsets=[[-11,0],[-7,-8],[0,-5],[8,0],[10,8],[-4,10],[3,12],[-12,8]];
