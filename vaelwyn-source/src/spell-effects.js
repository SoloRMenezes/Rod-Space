import {arrowStats} from './weapon-combat.js';
import {projectileHitsHostile} from './hostile-collision.js';
import * as THREE from 'three';
import { createBinbunSpells } from './binbun-spells.js';

export function createSpellEffects(scene,{groundY,canMove,getHostiles,hit,heal,onWeaponImpact=()=>{},loadTexture=null}) {
  const effects=[],zones=[],textures=new Map();
  const binbun=createBinbunSpells(loadTexture);
  const frames={'campfire-flame':12,'fireball-blast':12,'frost-shatter':12,'healing-aura':16,
    'arcane-portal-ring':12,'plasma-nova':12,'smoke-bomb-puff':14};
  function sprite(name,size){
    if(!textures.has(name)){
      const url=`${import.meta.env?.BASE_URL??'./'}game-assets/vfx/${name}.png`;
      const tex=loadTexture?loadTexture(url):new THREE.TextureLoader().load(url);
      tex.magFilter=THREE.NearestFilter;textures.set(name,tex);
    }
    const map=textures.get(name).clone();
    map.repeat.set(1/frames[name],1);map.offset.x=0;map.needsUpdate=true;
    const m=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthWrite:false}));
    m.scale.set(size,size,1);m.userData.frames=frames[name];return m;
  }
  function animateSprite(m,t){
    const frame=Math.min(m.userData.frames-1,Math.floor(t*m.userData.frames));
    m.material.map.offset.x=frame/m.userData.frames;
  }
  function visual(name,p,size,life){
    const m=add(sprite(name,size));m.name=name;m.position.copy(p);
    effects.push({type:'visual',m,life,max:life,size});return m;
  }
  function mesh(geometry,color,wireframe=false){
    return new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.85,wireframe,depthWrite:false}));
  }
  function add(m){scene.add(m);return m;}
  function dispose(m){
    if(m.userData.binbun){binbun.release(m);return;}
    m.removeFromParent();
    m.traverse(o=>{
      if(!o.isSprite)o.geometry?.dispose();
      if(o.isSprite)o.material.map?.dispose();
      o.material?.dispose();
    });
  }
  function burst(p,color,radius=3){
    const m=add(mesh(new THREE.TorusGeometry(1,.035,6,40),color));
    m.rotation.x=Math.PI/2;m.position.copy(p);m.position.y=groundY(p.x,p.z)+.18;
    effects.push({type:'burst',m,life:.55,max:.55,radius});
  }
  function projectile(id,p,direction){
    const dir=direction.clone();if(dir.lengthSq()<.01)return false;dir.normalize();
    const m=id==='fireball'?binbun.fireball():binbun.javelin();
    m.userData.binbun=true;add(m);m.position.copy(p);m.position.y+=1.05;
    if(id==='frost'){
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir);m.scale.setScalar(.52);
    } else m.scale.setScalar(.8);
    effects.push({type:id,m,dir,life:id==='fireball'?1.1:1.3,age:0});return true;
  }
  function weaponShot(kind,p,direction,damage,charge=1){
    const dir=direction.clone().normalize(),m=new THREE.Group();
    if(kind==='bow'){
      const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.75,6),new THREE.MeshStandardMaterial({color:0xb28051}));
      const tip=new THREE.Mesh(new THREE.ConeGeometry(.075,.2,5),new THREE.MeshStandardMaterial({color:0xbacbd4}));
      tip.position.y=.43;m.add(shaft,tip);
      const wake=new THREE.Mesh(new THREE.ConeGeometry(.035,.55,5,1,true),
        new THREE.MeshBasicMaterial({color:0xffdb91,transparent:true,opacity:.45,depthWrite:false}));
      wake.rotation.x=Math.PI;wake.position.y=-.58;m.add(wake);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir);
    }else{
      const core=new THREE.Mesh(new THREE.IcosahedronGeometry(.15,1),new THREE.MeshBasicMaterial({color:0x9fe5ff}));
      m.add(core);
    }
    m.position.copy(p);m.position.y+=1.15;m.position.addScaledVector(dir,.65);scene.add(m);
    const stats=kind==='bow'?arrowStats(charge,damage):{speed:22,range:23,gravity:0,damage};
    effects.push({type:'weapon',kind,m,dir,damage:stats.damage,speed:stats.speed,
      gravity:stats.gravity,remaining:stats.range,life:3,age:0});
  }
  function binImpact(p,fire){
    const m=binbun.impact(fire);m.userData.binbun=true;m.name=fire?'fireball-blast':'frost-shatter';add(m);m.position.copy(p);
    effects.push({type:'binimpact',m,life:fire?.48:.42,max:fire?.48:.42});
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
    if(old){dispose(old.m);dispose(old.ticks);zones.splice(zones.indexOf(old),1);}
    const radius=id==='grove'?5:4,color=id==='grove'?0x86ef91:0x82cfff;
    const m=add(mesh(new THREE.RingGeometry(radius-.09,radius,64),color));
    m.rotation.x=-Math.PI/2;m.position.set(p.x,groundY(p.x,p.z)+.15,p.z);
    const ticks=add(mesh(new THREE.TorusGeometry(radius*.72,.025,5,48),color));
    ticks.rotation.x=Math.PI/2;ticks.position.copy(m.position);
    zones.push({id,m,ticks,radius,life:id==='grove'?8:7,tick:1});
  }
  function inside(id,p){return zones.some(z=>z.id===id&&Math.hypot(p.x-z.m.position.x,p.z-z.m.position.z)<=z.radius);}
  function update(dt){
    binbun.tick(dt);
    for(let i=effects.length-1;i>=0;i--){
      const e=effects[i];e.life-=dt;
      if(e.type==='burst'){
        const t=1-Math.max(0,e.life)/e.max,s=.15+t*e.radius;
        e.m.scale.set(s,s,s);e.m.material.opacity=.85*(1-t);
      } else if(e.type==='ember'){
        const t=Math.max(0,e.life)/e.max;e.m.scale.setScalar(t);e.m.material.opacity=t;
      } else if(e.type==='binimpact'){
        const t=1-Math.max(0,e.life)/e.max;
        e.m.scale.setScalar((.6+Math.sin(t*Math.PI*.7)*1.5)*(1-t*.88));
        binbun.animate(e.m,t);
      } else if(e.type==='visual'){
        const t=1-Math.max(0,e.life)/e.max;
        animateSprite(e.m,t);e.m.material.opacity=1-t*.6;
        e.m.scale.setScalar(e.size*(.75+t*.5));
      } else if(e.type==='weapon'){
        const travel=Math.min(dt*e.speed,e.remaining);
        const steps=Math.max(1,Math.ceil(travel/.2)),step=travel/steps;
        for(let i=0;i<steps;i++){
          e.dir.y-=e.gravity*(step/e.speed)/e.speed;
          e.m.position.addScaledVector(e.dir,step);e.remaining-=step;
          const p=e.m.position;
          if(!canMove(p.x,p.z)||p.y<=groundY(p.x,p.z)+.1){
            onWeaponImpact(p,e.kind);e.life=0;break;
          }
          const target=getHostiles().find(h=>projectileHitsHostile(p,h));
          if(target){hit(target,e.damage);onWeaponImpact(p,e.kind);e.life=0;break;}
        }
        if(e.kind==='bow')e.m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),e.dir.clone().normalize());
        if(e.remaining<=.001)e.life=0;
      } else {
        const speed=e.type==='fireball'?22:30;
        const travel=Math.min(dt,Math.max(0,e.life+dt))*speed;
        const steps=Math.max(1,Math.ceil(travel/.3));
        let target=null,blocked=false;
        for(let step=0;step<steps;step++){
          e.m.position.addScaledVector(e.dir,travel/steps);
          const p=e.m.position;
          blocked=!canMove(p.x,p.z)||p.y<=groundY(p.x,p.z)+.1;
          if(blocked)break;
          target=getHostiles().find(h=>{
            return projectileHitsHostile(p,h);
          });
          if(target)break;
        }
        e.age+=dt;binbun.animate(e.m,e.age);
        if(target||blocked){
          const p=e.m.position.clone();
          if(e.type==='fireball'){
            for(const h of [...getHostiles()]){
              const q=h.root.position;
              if(h===target||Math.hypot(q.x-p.x,q.z-p.z)<3.3)hit(h,h===target?38:18);
            }
            binImpact(p,true);burst(p,0xff7838,2.4);
          } else {
            if(target){target.slowTime=Math.max(target.slowTime||0,4);hit(target,20);}
            binImpact(p,false);burst(p,0x9deaff,1.8);
          }
          e.life=0;
        } else if(e.life<=0){
          // A spent projectile extinguishes without dealing splash damage.
          if(e.type==='fireball') {const puff=e.m.position.clone();visual('smoke-bomb-puff',puff,1.3,.55);}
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
  function castVisual(id,p){
    const art={pulse:'plasma-nova',heal:'healing-aura',blink:'arcane-portal-ring',
      barrier:'arcane-portal-ring',lantern:'campfire-flame',grove:'healing-aura',
      ward:'arcane-portal-ring',wind:'smoke-bomb-puff'}[id];
    if(!art)return;
    const q=p.clone();q.y+=1;
    visual(art,q,id==='pulse'||id==='grove'||id==='ward'?3.2:1.8,.65);
  }
  return {projectile,weaponShot,wind,zone,inside,update,castVisual,setPlayerGetter(fn){getPlayer=fn;},
    clear(){for(const e of effects)dispose(e.m);effects.length=0;for(const z of zones){dispose(z.m);dispose(z.ticks);}zones.length=0;},dispose(){for(const t of textures.values())t.dispose();binbun.dispose();}};
}
