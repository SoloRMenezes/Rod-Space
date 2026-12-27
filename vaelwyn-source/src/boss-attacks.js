import * as THREE from 'three';

// Shapes are measured in world units. The same values drive the warning and hit test.
const slam=(radius,wind=1.05)=>({kind:'circle',radius,wind});
const sweep=(radius,arc,wind=.85)=>({kind:'cone',radius,arc,wind});
const charge=(length,width,wind=1)=>({kind:'lane',length,width,wind});
const bolts=(count,spread,wind=1)=>({kind:'bolts',count,spread,wind});
export const bossKits={
 golem:[slam(5),charge(8,1.8)],
 ice:[bolts(3,.45),slam(4)],
 demon:[sweep(5,1.1),bolts(3,.5),slam(3.8)],
 dracula:[charge(7,1.3,.8),bolts(2,.25,.9),sweep(3.8,1.35)],
 gulk:[sweep(4.5,1.3),slam(3.4,.95)],
 alpha:[charge(8,1.15,.85),sweep(3.5,1.15,.7)],
 boneMage:[bolts(3,.45,1.15),slam(3.5,1.3)],
 skeletonGolem:[slam(5.2,1.2),sweep(6,1.2,1),charge(9,2,1.15)],
 goblinChief:[sweep(4.5,1.3),slam(3.4,.95)],
 skeletonWarrior:[sweep(4.7,1.2),charge(6,1.5)],
 boneWarrior:[sweep(4.7,1.2),charge(6,1.5)],
 default:[slam(4),sweep(4.8,1.1)]
};
export function bossKitFor(h){
 if(h.instanceEnemy==='guardian')return bossKits[h.bossModel]||bossKits.skeletonGolem;
 if(h.elite)return bossKits[h.elite]||bossKits.default;
 if(h.instanceBoss)return bossKits[h.bossModel]||bossKits.default;
 return null;
}
export function bossAttackAt(kit,index,healthFraction){
 // Below half health the order changes, with the same readable windup.
 return kit[(index+(healthFraction<.5?1:0))%kit.length];
}
export function bossHits(a,dx,dz,yaw){
 const forward=dx*Math.sin(yaw)+dz*Math.cos(yaw);
 const side=dx*Math.cos(yaw)-dz*Math.sin(yaw);
 if(a.kind==='circle')return dx*dx+dz*dz<=a.radius*a.radius;
 if(a.kind==='lane')return forward>=0&&forward<=a.length&&Math.abs(side)<=a.width/2;
 if(a.kind==='cone')return dx*dx+dz*dz<=a.radius*a.radius&&forward>=0&&Math.abs(Math.atan2(side,forward))<=a.arc;
 return false;
}
export function makeBossWarning(a){
 let geometry;
 if(a.kind==='circle')geometry=new THREE.CircleGeometry(a.radius,48);
 else if(a.kind==='bolts'||a.kind==='cone'){
  const arc=a.kind==='bolts'?a.spread:a.arc,r=a.radius||9;
  const vertices=[0,0,0],indices=[];
  for(let i=0;i<=24;i++){
   const angle=-arc+2*arc*i/24;
   vertices.push(Math.sin(angle)*r,0,Math.cos(angle)*r);
   if(i)indices.push(0,i,i+1);
  }
  geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setIndex(indices);
 }else{
  geometry=new THREE.PlaneGeometry(a.width,a.length);
  geometry.rotateX(-Math.PI/2);geometry.translate(0,0,a.length/2);
 }
 if(a.kind==='circle')geometry.rotateX(-Math.PI/2);
 const material=new THREE.MeshBasicMaterial({color:0xff603e,transparent:true,opacity:.32,side:THREE.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
 const mesh=new THREE.Mesh(geometry,material);mesh.position.y=.055;return mesh;
}
export function clearBossWarning(h){
 if(!h.bossWarning)return;
 h.root.remove(h.bossWarning);h.bossWarning.geometry.dispose();h.bossWarning.material.dispose();h.bossWarning=null;
}
