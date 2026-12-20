import * as THREE from 'three';

export function createSpellEffects(scene,{groundY,canMove,getHostiles,hit,heal}) {
  const effects=[],zones=[];
  function mesh(geometry,color,wireframe=false){
    return new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.85,wireframe,depthWrite:false}));
  }
  function add(m){scene.add(m);return m;}
  function dispose(m){scene.remove(m);m.geometry.dispose();m.material.dispose();}
  function burst(p,color,radius=3){
    const m=add(mesh(new THREE.TorusGeometry(1,.035,6,40),color));
    m.rotation.x=Math.PI/2;m.position.copy(p);m.position.y=groundY(p.x,p.z)+.18;
    effects.push({type:'burst',m,life:.55,max:.55,radius});
  }
  function projectile(id,p,direction){
    const color=id==='fireball'?0xff7838:0x9deaff;
    const m=add(mesh(id==='fireball'?new THREE.IcosahedronGeometry(.34,1):new THREE.OctahedronGeometry(.23),color));
    m.position.copy(p);m.position.y+=1.05;
    const dir=direction.clone();dir.y=0;if(dir.lengthSq()<.01){dispose(m);return false;}dir.normalize();
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir);
    if(id==='frost')m.scale.set(.65,3,.65);
    effects.push({type:id,m,dir,life:id==='fireball'?1.1:1.3});return true;
  }
  function wind(p,direction){
    const dir=direction.clone();dir.y=0;dir.normalize();
    for(const h of getHostiles()){
      const q=h.root.position,dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);
      if(d<.1||d>8||(dx*dir.x+dz*dir.z)/d<.45)continue;
      h.stun=Math.max(h.stun||0,1);
      for(let i=0;i<12;i++){
        const x=q.x+dx/d*.25,z=q.z+dz/d*.25;
        if(!canMove(x,z))break;q.x=x;q.z=z;
      }
    }
    const m=add(mesh(new THREE.TorusGeometry(1,.07,6,32,Math.PI*1.1),0xb3efd9));
    m.position.copy(p);m.position.y+=1;m.rotation.set(Math.PI/2,0,Math.atan2(dir.x,dir.z));
    effects.push({type:'burst',m,life:.45,max:.45,radius:7});
  }
  function zone(id,p){
    const old=zones.find(z=>z.id===id);
    if(old){dispose(old.m);zones.splice(zones.indexOf(old),1);}
    const radius=id==='grove'?5:4,color=id==='grove'?0x86ef91:0x82cfff;
    const m=add(mesh(new THREE.RingGeometry(radius-.09,radius,64),color));
    m.rotation.x=-Math.PI/2;m.position.set(p.x,groundY(p.x,p.z)+.15,p.z);
    const ticks=add(mesh(new THREE.TorusGeometry(radius*.72,.025,5,48),color));
    ticks.rotation.x=Math.PI/2;ticks.position.copy(m.position);
    zones.push({id,m,ticks,radius,life:id==='grove'?8:7,tick:1});
  }
  function inside(id,p){return zones.some(z=>z.id===id&&Math.hypot(p.x-z.m.position.x,p.z-z.m.position.z)<=z.radius);}
  function update(dt){
    for(let i=effects.length-1;i>=0;i--){
      const e=effects[i];e.life-=dt;
      if(e.type==='burst'){
        const t=1-Math.max(0,e.life)/e.max,s=.15+t*e.radius;
        e.m.scale.set(s,s,s);e.m.material.opacity=.85*(1-t);
      } else {
        const old=e.m.position.clone(),step=Math.min(dt,.05)*(e.type==='fireball'?22:30);
        e.m.position.addScaledVector(e.dir,step);
        const p=e.m.position;
        let target=null,best=Infinity;
        for(const h of getHostiles()){
          const q=h.root.position,dx=p.x-old.x,dz=p.z-old.z;
          const t=Math.max(0,Math.min(1,((q.x-old.x)*dx+(q.z-old.z)*dz)/(step*step)));
          const d=Math.hypot(q.x-old.x-t*dx,q.z-old.z-t*dz);
          if(d<1.05&&t<best){target=h;best=t;}
        }
        const blocked=!canMove(p.x,p.z);
        if(target||blocked||e.life<=0){
          if(e.type==='fireball'){
            for(const h of [...getHostiles()]){
              const q=h.root.position,d=Math.hypot(q.x-p.x,q.z-p.z);
              if(h===target||d<3.3)hit(h,h===target?38:18);
            }
            burst(p,0xff7838,3.3);
          } else {
            if(target){target.slowTime=Math.max(target.slowTime||0,4);hit(target,20);}
            burst(p,0x9deaff,1.8);
          }
          e.life=0;
        }
      }
      if(e.life<=0){dispose(e.m);effects.splice(i,1);}
    }
    for(let i=zones.length-1;i>=0;i--){
      const z=zones[i];z.life-=dt;z.tick-=dt;z.ticks.rotation.z+=dt*.35;
      if(z.id==='grove'&&z.tick<=0){z.tick=1;if(inside('grove',getPlayer()))heal(4);}
      if(z.life<=0){dispose(z.m);dispose(z.ticks);zones.splice(i,1);}
    }
  }
  let getPlayer=()=>({x:Infinity,z:Infinity});
  return {projectile,wind,zone,inside,update,setPlayerGetter(fn){getPlayer=fn;},
    clear(){for(const e of effects)dispose(e.m);effects.length=0;for(const z of zones){dispose(z.m);dispose(z.ticks);}zones.length=0;}};
}
