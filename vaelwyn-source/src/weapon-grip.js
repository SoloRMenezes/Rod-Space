import * as THREE from 'three';
import {weaponProfile} from './weapon-combat.js';

// KayKit weapon origins sit at the grip. Preserve that origin when mounting.
const mounts={
 sword:{turn:.12,roll:0},katana:{turn:.08,roll:0},greatsword:{turn:.12,roll:0},
 dagger:{turn:.18,roll:0},axe:{turn:.08,roll:0},hammer:{turn:0,roll:0},
 spear:{turn:0,roll:0},halberd:{turn:0,roll:0},staff:{turn:0,roll:0},wand:{turn:.12,roll:0},
 bow:{turn:0,roll:Math.PI/2},shield:{turn:0,roll:0},fistweapon:{turn:0,roll:0}
};
export function gripSpec(model){
 const p=weaponProfile({model}),m=mounts[p.kind]||mounts.sword;
 return {...m,kind:p.kind,size:p.size,twoHand:!!p.twoHand,side:p.kind==='bow'||p.kind==='shield'?'l':'r',
  tipX:model.includes('bow_B')?.92:.974,tipZ:model.includes('bow_B')?-.225:-.341,restZ:model.includes('bow_B')?-.225:-.341,
  supportY:p.kind==='spear'||p.kind==='halberd'?-.38:-.22};
}
const basis=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
 new THREE.Vector3(0,0,-1),new THREE.Vector3(-1,0,0),new THREE.Vector3(0,1,0)));
export function mountGrip(slot,model,id){
 const spec=gripSpec(id),holder=new THREE.Group();
 const size=new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
 const scale=spec.size/Math.max(size.x,size.y,size.z,.001);
 holder.name='equipped-kaykit-model';holder.userData.heldModelInstance=true;
 holder.userData.gripSpec=spec;
 holder.quaternion.copy(basis);
 const local=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,spec.roll+spec.turn));
 holder.quaternion.multiply(local);holder.scale.setScalar(scale);
 holder.add(model);slot.add(holder);
 if(spec.kind==='bow'){
  const material=new THREE.MeshBasicMaterial({color:0xe9d5a5});
  const geometry=new THREE.CylinderGeometry(.008,.008,1,5);
  holder.userData.strings=[-1,1].map(()=>{const m=new THREE.Mesh(geometry,material);holder.add(m);return m;});
 }
 return holder;
}
// Two-bone CCD in world space. The animated wrist remains the primary grip.
const goal=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3();
const q=new THREE.Quaternion(),parentQ=new THREE.Quaternion(),delta=new THREE.Quaternion();
const rigs=new WeakMap(),up=new THREE.Vector3(0,1,0),tip=new THREE.Vector3(),nock=new THREE.Vector3(),axis=new THREE.Vector3();
export function registerGrip(root,holder){
 if(!holder){rigs.delete(root);return;}
 const spec=holder.userData.gripSpec;
 if(!spec?.twoHand)return;
 const side=spec.kind==='bow'?'r':'l',bones={};
 root.traverse(o=>{const name=o.name.toLowerCase().replace(/[^a-z]/g,'');
  for(const n of ['upperarm','lowerarm','hand'])if(name===n+side)bones[n]=o;
 });
 rigs.set(root,{holder,spec,...bones});
}
export function fitSupportHand(root,charge=0){
 const rig=rigs.get(root);if(!rig)return;
 const {holder,spec,upperarm:upper,lowerarm:lower,hand}=rig;
 const draw=spec.kind==='bow'?spec.restZ-.52*charge:0;
 if(holder.userData.strings){
  nock.set(0,0,draw);
  holder.userData.strings.forEach((m,i)=>{
   tip.set((i?1:-1)*spec.tipX,0,spec.tipZ);
   axis.copy(nock).sub(tip);const length=axis.length();
   m.position.copy(tip).addScaledVector(axis,.5);
   m.quaternion.setFromUnitVectors(up,axis.normalize());m.scale.y=length;
  });
 }
 if(!upper||!lower||!hand)return;
 root.updateMatrixWorld(true);
 goal.set(0,spec.kind==='bow'?0:spec.supportY,draw);
 holder.localToWorld(goal);
 for(let i=0;i<3;i++)for(const bone of [lower,upper]){
  bone.getWorldPosition(a);hand.getWorldPosition(b);
  b.sub(a);const length=b.length();a.copy(goal).sub(bone.getWorldPosition(qpos));
  if(length<.0001||a.lengthSq()<.0001)continue;
  delta.setFromUnitVectors(b.normalize(),a.normalize());
  bone.getWorldQuaternion(q);bone.parent.getWorldQuaternion(parentQ);
  q.premultiply(delta).premultiply(parentQ.invert());bone.quaternion.copy(q);
  bone.updateWorldMatrix(true,true);
 }
}
const qpos=new THREE.Vector3();
