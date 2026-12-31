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

function placeSupplies(place,collide,c,caches){
  for(const [key,dx,dz,size,angle] of [
    ['table',-4,2,[2.8,1.1,1.6],.3],['bench',-4,4,[2,.8,1],.3],
    ['barrel',5,1,[1,1.4,1],0],['crate',6,3,[1.2,1.2,1.2],.4],
    ['sack',-5,0,[1,1.1,1],0]
  ])place(key,c.x+dx,c.z+dz,size,angle);
  for(const cache of caches){
    place('chest',cache.x,cache.z,[1.5,.9,1.15],.2);
    collide(cache.x,cache.z,.55);
  }
}
export function buildGoblinCamp(place,collide){
  placeSupplies(place,collide,goblinCamp,campCaches.slice(0,3));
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

export function buildFrontierCamps(place,collide){
  for(const c of frontierCamps)
    placeSupplies(place,collide,c,campCaches.filter(cache=>cache.id===c.id));
}
export const campPatrolOffsets=[[-11,0],[-7,-8],[0,-5],[8,0],[10,8],[-4,10],[3,12],[-12,8]];
