import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {mountGrip,gripSpec,registerGrip} from './weapon-grip.js';
import { gearCatalog } from './gear-catalog.js';

const loader=new GLTFLoader();
const cache=new Map();
const requests=new WeakMap();
// Each channel owns its attachment, so an off-hand shield can coexist with a sword.
export function setHeldModel(root,id,channel='combat') {
  if(!root)return;
  let channels=requests.get(root);
  if(!channels){channels=new Map();requests.set(root,channels);}
  if(channels.get(channel)?.id===id)return;
  const old=channels.get(channel);
  if(old?.holder)old.holder.removeFromParent();
  if(channel==='combat')registerGrip(root,null);
  const request={id,holder:null};channels.set(channel,request);
  const entry=gearCatalog.find(e=>e.id===id);
  if(!entry)return;
  const spec=gripSpec(id),side=channel==='offhand'?'l':spec.side;
  let slot;
  root.traverse(o=>{if(o.name.toLowerCase().replace(/[^a-z]/g,'')==='handslot'+side)slot=o;});
  if(!slot)return;
  // Use the unstrung bow and animate the string with the draw.
  const source=spec.kind==='bow'?id.replace('_withString',''):id;
  if(!cache.has(source)) {
    const url=import.meta.env.BASE_URL+'assets/kaykit-gear/'+source+'.gltf';
    cache.set(source,loader.loadAsync(url).catch(error=>{cache.delete(source);throw error;}));
  }
  cache.get(source).then(asset=>{
    if(channels.get(channel)!==request)return;
    const model=asset.scene.clone(true);
    model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
    request.holder=mountGrip(slot,model,id);
    request.holder.userData.channel=channel;
    if(channel==='combat')registerGrip(root,request.holder);
  }).catch(error=>console.warn('Could not load held model',id,error));
}
