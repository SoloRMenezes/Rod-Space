import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gearCatalog } from './gear-catalog.js';

const loader=new GLTFLoader();
const cache=new Map();
const requests=new WeakMap();
const sizes={arrow:.85,axe:1.15,bow:1.25,dagger:.65,fistweapon:.48,halberd:1.65,
  hammer:1.15,shield:.85,spear:1.65,staff:1.65,sword:1.2,wand:.65};

// The KayKit rigs include a hand slot with the same local coordinates as their props.
export function setHeldModel(root,id) {
  if(!root)return;
  const previous=requests.get(root);
  if(previous?.id===id)return;
  const request={id};requests.set(root,request);
  root.traverse(o=>{
    if(o.userData.heldModelInstance && o.parent)o.parent.remove(o);
  });
  const entry=gearCatalog.find(e=>e.id===id);
  if(!entry)return;
  let slot;
  root.traverse(o=>{
    if(o.name.toLowerCase().replace(/[^a-z]/g,'')==='handslotr')slot=o;
  });
  if(!slot)return;
  if(!cache.has(id)) {
    const url=import.meta.env.BASE_URL+'assets/kaykit-gear/'+id+'.gltf';
    cache.set(id,loader.loadAsync(url).catch(error=>{cache.delete(id);throw error;}));
  }
  cache.get(id).then(asset=>{
    if(requests.get(root)!==request)return;
    const model=asset.scene.clone(true);
    const bounds=new THREE.Box3().setFromObject(model);
    const size=bounds.getSize(new THREE.Vector3());
    const scale=(sizes[entry.kind]||1.2)/Math.max(size.x,size.y,size.z,.001);
    const holder=new THREE.Group();
    holder.name='equipped-kaykit-model';holder.userData.heldModelInstance=true;
    holder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0,0,-1),new THREE.Vector3(-1,0,0),new THREE.Vector3(0,1,0)));
    if(!['shield','fistweapon'].includes(entry.kind))
      holder.rotateZ(.3);
    holder.scale.setScalar(scale);
    holder.add(model);
    model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
    slot.add(holder);
  }).catch(error=>console.warn('Could not load held model',id,error));
}
