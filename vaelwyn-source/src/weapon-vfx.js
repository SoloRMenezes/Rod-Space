import * as THREE from 'three';
const colors={unarmed:0xd9ac74,fistweapon:0xf0ad61,dagger:0xc9f0ff,sword:0xbce8ff,katana:0x9beaff,
 greatsword:0xffcd86,axe:0xffc18c,hammer:0xff9f50,spear:0xb5eaff,halberd:0xffbe80,staff:0x90dfff,wand:0xba91ff,bow:0xffd890};
export function createWeaponVfx(scene){
 const segments=18,positions=new Float32Array((segments+1)*6),indices=[];
 for(let i=0;i<segments;i++){const n=i*2;indices.push(n,n+1,n+2,n+1,n+3,n+2);}
 const geo=new THREE.BufferGeometry();geo.setIndex(indices);geo.setAttribute('position',new THREE.BufferAttribute(positions,3));
 const trail=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({transparent:true,opacity:.7,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));
 trail.frustumCulled=false;trail.visible=false;scene.add(trail);
 const shardGeo=new THREE.OctahedronGeometry(1),particles=[];
 for(let i=0;i<36;i++){
  const m=new THREE.Mesh(shardGeo,new THREE.MeshBasicMaterial({transparent:true,depthWrite:false}));
  m.visible=false;scene.add(m);particles.push({m,v:new THREE.Vector3(),life:0,max:0});
 }
 const chargeOrb=new THREE.Mesh(new THREE.IcosahedronGeometry(.07,1),
  new THREE.MeshBasicMaterial({color:0xffd77e,transparent:true,opacity:.8,depthWrite:false,blending:THREE.AdditiveBlending}));
 const chargeHalo=new THREE.Mesh(new THREE.TorusGeometry(.13,.009,5,24),chargeOrb.material);
 chargeOrb.add(chargeHalo);chargeOrb.visible=false;scene.add(chargeOrb);
 let shake=0;
 function impact(p,kind,strength=1){
  const color=colors[kind]||0xffdc9a,heavy=['hammer','axe','greatsword','halberd'].includes(kind);
  shake=Math.max(shake,Math.min(.16,(heavy?.105:.045)*strength));
  for(let i=0;i<(heavy?20:10);i++){
   const part=particles.find(v=>v.life<=0);if(!part)break;
   const a=Math.random()*Math.PI*2,s=1+Math.random()*3;
   part.v.set(Math.cos(a)*s,1+Math.random()*(heavy?4:2),Math.sin(a)*s);
   part.life=part.max=.18+Math.random()*.28;part.m.position.copy(p);part.m.position.y+=.8;
   part.m.material.color.setHex(heavy&&i%3===0?0xb59b7b:color);
   part.m.scale.setScalar(heavy?.065:.038);part.m.visible=true;
  }
 }
 function update(dt,action,p){
  shake=Math.max(0,shake-dt*.42);
  trail.visible=!!action&&action.time>=action.attack.wind*.58&&action.time<action.attack.wind+action.attack.active+.09;
  if(trail.visible){
   const {attack:a,profile,yaw,time}=action;
   const t=Math.max(0,Math.min(1,(time-a.wind*.58)/(a.active+a.wind*.42+.09)));
   const vertical=['hammer','greatsword'].includes(profile.kind);
   trail.material.color.setHex(colors[profile.kind]||0xc9efff);trail.material.opacity=.7*(1-t*.55);
   for(let i=0;i<=segments;i++){
    const u=i/segments,angle=yaw+(u-.5)*a.arc*2,dist=a.reach*.8;
    const x=p.x+Math.sin(angle)*dist,z=p.z+Math.cos(angle)*dist;
    const y=p.y+(vertical? .7+u*1.45:1.15+Math.sin(u*Math.PI)*.22);
    const w=Math.sin(u*Math.PI)*.13;
    positions.set([x,y-w,z,x,y+w,z],i*6);
   }
   geo.attributes.position.needsUpdate=true;
  }
  for(const part of particles){
   if(part.life<=0)continue;
   part.life-=dt;part.v.y-=dt*8;part.m.position.addScaledVector(part.v,dt);
   part.m.material.opacity=Math.max(0,part.life/part.max);
   if(part.life<=0)part.m.visible=false;
  }
 }
 function charge(holder,amount){
  chargeOrb.visible=!!holder;
  if(!holder)return;
  holder.getWorldPosition(chargeOrb.position);
  chargeOrb.scale.setScalar(.6+amount*1.6);
  chargeHalo.rotation.set(performance.now()*.003,performance.now()*.005,0);
  chargeOrb.material.opacity=.35+amount*.55;
 }
 function clear(){trail.visible=false;chargeOrb.visible=false;shake=0;for(const p of particles){p.life=0;p.m.visible=false;}}
 return {impact,update,charge,clear,get shake(){return shake;}};
}
