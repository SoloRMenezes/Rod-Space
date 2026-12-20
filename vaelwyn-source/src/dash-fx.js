import * as THREE from 'three';

// Shared instanced particles keep repeated dashes inexpensive.
export function createDashEffects(scene,groundY) {
  const capacity=96, particles=[];
  const streakGeo=new THREE.OctahedronGeometry(1,0);
  const dustGeo=new THREE.IcosahedronGeometry(1,0);
  const streakMat=new THREE.MeshBasicMaterial({transparent:true,opacity:.8,depthWrite:false});
  const dustMat=new THREE.MeshBasicMaterial({transparent:true,opacity:.65,depthWrite:false});
  const streaks=new THREE.InstancedMesh(streakGeo,streakMat,capacity);
  const dust=new THREE.InstancedMesh(dustGeo,dustMat,capacity);
  for(const mesh of [streaks,dust]) {
    mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=3;scene.add(mesh);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  const ringGeo=new THREE.RingGeometry(.87,1,32);
  const rings=Array.from({length:3},()=>{
    const material=new THREE.MeshBasicMaterial({color:0xb8ece0,transparent:true,depthWrite:false,side:THREE.DoubleSide});
    const mesh=new THREE.Mesh(ringGeo,material);mesh.rotation.x=-Math.PI/2;
    mesh.visible=false;scene.add(mesh);return {mesh,life:0};
  });
  const dummy=new THREE.Object3D(),up=new THREE.Vector3(0,1,0),direction=new THREE.Vector3();
  const colors=[0xa0e7dc,0xd3f5e9,0xc0ad83,0x9d8c6b].map(c=>new THREE.Color(c));
  let emission=0,ringIndex=0;
  const jitter=()=>Math.random()-.5;
  function spawn(p,dx,dz,kind) {
    if(particles.length>=capacity)return;
    const isDust=kind==='dust';
    const x=p.x+jitter()*(isDust?.75:.65),z=p.z+jitter()*(isDust?.75:.65);
    const y=isDust?groundY(x,z)+.08:p.y+.35+Math.random()*1.25;
    const life=isDust?.35+Math.random()*.22:.22+Math.random()*.17;
    particles.push({
      dust:isDust,position:new THREE.Vector3(x,y,z),life,maxLife:life,
      velocity:new THREE.Vector3(-dx*(isDust?1:2.4)+jitter()*2,
        isDust?.6+Math.random()*1.1:jitter()*.7,-dz*(isDust?1:2.4)+jitter()*2),
      size:isDust?.07+Math.random()*.1:.045+Math.random()*.035,
      color:colors[isDust?2+Math.floor(Math.random()*2):Math.floor(Math.random()*2)]
    });
  }
  function trigger(p,dx,dz) {
    for(let i=0;i<18;i++)spawn(p,dx,dz,i<10?'dust':'streak');
    const r=rings[ringIndex++%rings.length];
    r.mesh.position.set(p.x,groundY(p.x,p.z)+.06,p.z);
    r.life=.32;r.mesh.visible=true;
    emission=0;
  }
  function update(dt,p,dx,dz,dashing) {
    if(dashing) {
      emission+=dt*95;
      while(emission>=1) {
        spawn(p,dx,dz,Math.random()<.35?'dust':'streak');emission--;
      }
    } else emission=0;
    let ns=0,nd=0;
    for(let i=particles.length-1;i>=0;i--) {
      const q=particles[i];q.life-=dt;
      if(q.life<=0){particles.splice(i,1);continue;}
      q.position.addScaledVector(q.velocity,dt);
      q.velocity.multiplyScalar(Math.exp(-dt*(q.dust?3:2)));
      if(q.dust)q.velocity.y-=dt*2;
      const fade=Math.min(1,q.life/q.maxLife*1.6);
      dummy.position.copy(q.position);dummy.quaternion.identity();
      if(q.dust)dummy.scale.setScalar(q.size*fade);
      else {
        direction.copy(q.velocity).normalize();
        dummy.quaternion.setFromUnitVectors(up,direction);
        dummy.scale.set(q.size*.6*fade,q.size*4.5*fade,q.size*.6*fade);
      }
      dummy.updateMatrix();
      const mesh=q.dust?dust:streaks,index=q.dust?nd++:ns++;
      mesh.setMatrixAt(index,dummy.matrix);mesh.setColorAt(index,q.color);
    }
    streaks.count=ns;dust.count=nd;
    for(const mesh of [streaks,dust]) {
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
    for(const r of rings) {
      r.life=Math.max(0,r.life-dt);r.mesh.visible=r.life>0;
      if(!r.life)continue;
      const progress=1-r.life/.32;
      r.mesh.scale.setScalar(.3+progress*1.05);
      r.mesh.material.opacity=(1-progress)*.5;
    }
  }
  function clear() {
    particles.length=0;emission=0;streaks.count=dust.count=0;
    for(const r of rings){r.life=0;r.mesh.visible=false;}
  }
  return {trigger,update,clear};
}
