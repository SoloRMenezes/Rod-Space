import * as THREE from 'three';

export function makeSummoningCircle(){
 const group=new THREE.Group();
 const material=new THREE.MeshBasicMaterial({color:0x89dcff,transparent:true,opacity:.8,depthWrite:false,side:THREE.DoubleSide});
 const ring=(radius,width)=>{
  const m=new THREE.Mesh(new THREE.RingGeometry(radius-width,radius,96),material);
  m.rotation.x=-Math.PI/2;group.add(m);
 };
 ring(1.95,.045);ring(1.78,.025);ring(.9,.03);
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(.055,i%2?.15:.27),material);
  m.rotation.x=-Math.PI/2;m.rotation.z=-a;
  m.position.set(Math.sin(a)*1.59,0,Math.cos(a)*1.59);group.add(m);
 }
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4;
  const m=new THREE.Mesh(new THREE.RingGeometry(.10,.145,4),material);
  m.rotation.x=-Math.PI/2;m.position.set(Math.sin(a)*1.15,0,Math.cos(a)*1.15);group.add(m);
 }
 return group;
}
