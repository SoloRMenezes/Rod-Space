import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mountGrip,registerGrip,fitSupportHand} from './weapon-grip.js';

test('two-handed grip moves the support wrist on sanitized and dotted rig names',()=>{
 for(const dotted of [true,false]){
  const root=new THREE.Group(),upper=new THREE.Bone(),lower=new THREE.Bone(),hand=new THREE.Bone();
  const name=n=>n+(dotted?'.l':'l');
  upper.name=name('upperarm');lower.name=name('lowerarm');hand.name=name('hand');
  lower.position.y=-.4;hand.position.y=-.4;root.add(upper);upper.add(lower);lower.add(hand);
  const holder=new THREE.Group();holder.userData.gripSpec={twoHand:true,kind:'hammer',supportY:-.22};
  holder.position.set(.5,-.4,0);root.add(holder);root.updateMatrixWorld(true);
  const goal=holder.localToWorld(new THREE.Vector3(0,-.22,0)),before=hand.getWorldPosition(new THREE.Vector3()).distanceTo(goal);
  registerGrip(root,holder);fitSupportHand(root);
  assert(hand.getWorldPosition(new THREE.Vector3()).distanceTo(goal)<before);
 }
});
test('bow string follows the draw without changing the model mount',()=>{
 const root=new THREE.Group(),slot=new THREE.Group();root.add(slot);
 const model=new THREE.Mesh(new THREE.BoxGeometry(1,1,1));
 const holder=mountGrip(slot,model,'bow_A');registerGrip(root,holder);
 fitSupportHand(root,0);const initial=holder.userData.strings[0].position.z;
 fitSupportHand(root,1);assert(holder.userData.strings[0].position.z<initial);
});
