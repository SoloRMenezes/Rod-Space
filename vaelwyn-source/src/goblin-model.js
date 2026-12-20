import * as THREE from 'three';

export function createGoblinAsset() {
  const scene=new THREE.Group();
  const mat=(color)=>new THREE.MeshStandardMaterial({color,roughness:1,flatShading:true});
  const skin=mat(0x789348),light=mat(0x9cae62),ear=mat(0x98674e);
  const leather=mat(0x67452d),cloth=mat(0x665b39),dark=mat(0x382e23);
  const eye=mat(0xe4b746),pupil=mat(0x28251c),bone=mat(0xd9c699);
  const ball=new THREE.IcosahedronGeometry(1,1),box=new THREE.BoxGeometry(1,1,1);
  const cone=new THREE.ConeGeometry(1,1,5),tube=new THREE.CylinderGeometry(.8,1,1,6);
  function part(parent,geo,material,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0) {
    const m=new THREE.Mesh(geo,material);
    m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.set(rx,ry,rz);
    m.castShadow=true;parent.add(m);return m;
  }
  function joint(name,x,y,z) {
    const g=new THREE.Group();g.name=name;g.position.set(x,y,z);scene.add(g);return g;
  }
  part(scene,tube,cloth,0,.83,0,.32,.5,.24);
  part(scene,tube,leather,0,.66,0,.33,.13,.25);
  part(scene,box,bone,0,.66,.245,.12,.11,.05);
  const head=joint('GoblinHead',0,1.08,0);
  part(head,ball,skin,0,.23,0,.42,.4,.35);
  part(head,ball,light,0,.08,.13,.3,.2,.24);
  part(head,ball,skin,0,.22,.33,.13,.14,.16);
  for(const s of [-1,1]) {
    part(head,cone,skin,s*.44,.25,0,.17,.48,.13,0,0,-s*Math.PI/2);
    part(head,ball,ear,s*.46,.26,.085,.14,.075,.04);
    part(head,ball,eye,s*.18,.3,.29,.12,.095,.07);
    part(head,ball,pupil,s*.18,.3,.35,.043,.07,.035);
    part(head,box,dark,s*.18,.405,.29,.24,.055,.08,0,0,s*.14);
    part(head,cone,bone,s*.19,.055,.32,.048,.15,.048);
  }
  for(const s of [-1,1]) {
    const side=s<0?'Left':'Right';
    const arm=joint('Goblin'+side+'Arm',s*.31,1.02,0);
    part(arm,ball,skin,0,-.17,0,.115,.23,.12);
    part(arm,tube,leather,0,-.33,0,.12,.17,.12);
    part(arm,ball,light,0,-.44,.015,.11,.12,.1);
    const leg=joint('Goblin'+side+'Leg',s*.15,.62,0);
    part(leg,tube,cloth,0,-.18,0,.13,.36,.13);
    part(leg,tube,leather,0,-.43,0,.13,.22,.13);
    part(leg,ball,dark,0,-.55,.075,.14,.09,.22);
  }
  function clip(name,duration,walk) {
    const times=[0,duration/4,duration/2,3*duration/4,duration],tracks=[];
    for(const side of ['Left','Right']) {
      const sign=side==='Left'?1:-1;
      for(const limb of ['Arm','Leg']) {
        const amp=walk?(limb==='Arm'?-.48:.58)*sign:limb==='Arm'?.045*sign:0;
        const values=[];
        for(const t of times) {
          const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(amp*Math.sin(t/duration*Math.PI*2),0,0));
          values.push(q.x,q.y,q.z,q.w);
        }
        tracks.push(new THREE.QuaternionKeyframeTrack('Goblin'+side+limb+'.quaternion',times,values));
      }
    }
    return new THREE.AnimationClip(name,duration,tracks);
  }
  return {scene,animations:[clip('Idle',1.2,false),clip('Walking_A',.8,true)]};
}
