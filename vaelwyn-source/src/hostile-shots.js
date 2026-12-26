import * as THREE from 'three';

export function advanceHostileShot(shot,dt,{canMove,groundY,player}){
 const distance=Math.min(dt,shot.life)*shot.speed,steps=Math.max(1,Math.ceil(distance/.18));
 for(let i=0;i<steps;i++){
  shot.position.addScaledVector(shot.direction,distance/steps);
  const p=shot.position;
  if(!canMove(p.x,p.z)||p.y<groundY(p.x,p.z)+.1)return 'blocked';
  if(Math.hypot(p.x-player.x,p.z-player.z)<.43&&p.y>player.y-.05&&p.y<player.y+1.85)return 'hit';
 }
 shot.life-=dt;
 return shot.life<=0?'expired':null;
}

export function createHostileShots(scene,{canMove,groundY,getPlayer,onHit}){
 const shots=[];
 const shaft=new THREE.CylinderGeometry(.025,.025,.75,6),tip=new THREE.ConeGeometry(.075,.2,5);
 const orb=new THREE.IcosahedronGeometry(.19,1),halo=new THREE.TorusGeometry(.24,.025,5,16);
 const wood=new THREE.MeshStandardMaterial({color:0xb28051}),steel=new THREE.MeshStandardMaterial({color:0xbacbd4});
 const magic=new THREE.MeshBasicMaterial({color:0xff9b48}),glow=new THREE.MeshBasicMaterial({color:0xffdb82,transparent:true,opacity:.8});
 const up=new THREE.Vector3(0,1,0);
 function fire(kind,origin,target,damage){
  const position=origin.clone();position.y+=1.3;
  const direction=target.clone();direction.y+=1.05;direction.sub(position).normalize();
  const mesh=new THREE.Group();
  if(kind==='archer'){
   mesh.add(new THREE.Mesh(shaft,wood));
   const point=new THREE.Mesh(tip,steel);point.position.y=.43;mesh.add(point);
  }else{
   mesh.add(new THREE.Mesh(orb,magic));
   const ring=new THREE.Mesh(halo,glow);ring.rotation.x=Math.PI/2;mesh.add(ring);
  }
  mesh.quaternion.setFromUnitVectors(up,direction);mesh.position.copy(position);scene.add(mesh);
  shots.push({position,direction,mesh,damage,speed:kind==='archer'?15:11,life:2.2});
 }
 function update(dt){
  for(let i=shots.length-1;i>=0;i--){
   const s=shots[i],result=advanceHostileShot(s,dt,{canMove,groundY,player:getPlayer()});
   s.mesh.position.copy(s.position);
   if(result){
    if(result==='hit')onHit(s.damage,s.position);
    scene.remove(s.mesh);shots.splice(i,1);
   }
  }
 }
 function clear(){for(const s of shots)scene.remove(s.mesh);shots.length=0;}
 return {fire,update,clear};
}
