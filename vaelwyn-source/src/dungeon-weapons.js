import {treasuryGear} from './treasury-gear.js';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// Models are from Kay Lousberg's CC0 Fantasy Weapons Bits pack.
export const dungeonWeapons={
  ironSword:{name:'Iron Sword',model:'sword_A',damage:26},
  raiderAxe:{name:'Raider Axe',model:'axe_A',damage:30},
  runicBlade:{name:'Runic Blade',model:'sword_C',damage:34},
  graveHammer:{name:'Grave Hammer',model:'hammer_B',damage:39},
  boneHalberd:{name:'Bone Halberd',model:'halberd',damage:36},
  hunterBow:{name:'Hunter Bow',model:'bow_A_withString',damage:28,attack:'bow'},
  cryptStaff:{name:'Crypt Staff',model:'staff_B',damage:35,attack:'staff'},
  vaultBlade:{name:'Vault Greatblade',model:'sword_E',damage:46}
};
export const weaponIds=Object.keys(dungeonWeapons);
Object.assign(dungeonWeapons,{
 supplyMace:{name:'Sanctified Mace',model:'hammer_A',damage:33},
 supplyDagger:{name:'Shadow Dagger',model:'dagger_B',damage:27},
 supplyWand:{name:'Wildwood Wand',model:'wand_A',damage:32,attack:'staff'}
});
for(const [id,item] of Object.entries(treasuryGear)){
 if(item.damage)dungeonWeapons[id]=item;
}
// Keep item damage in a narrow band. Higher damage trades off against recovery.
for(const item of Object.values(dungeonWeapons)){
  item.damage=Math.max(20,Math.min(35,Math.round(20+(item.damage-26)*.75)));
}
const loader=new GLTFLoader(),models=new Map(),thumbs=new Map();
// Four free tool exports reference a missing second image. Reuse their
// embedded atlas instead of letting GLTFLoader abort the entire boot.
loader.register(parser=>({
  name:'vaelwyn-tool-atlas-repair',
  beforeRoot(){
    const {images=[],textures=[]}=parser.json;
    if(images.length)for(const texture of textures)
      if(texture.source!==undefined&&!images[texture.source])texture.source=0;
    return Promise.resolve();
  }
}));
export function loadWeapon(id){
  const w=dungeonWeapons[id]||treasuryGear[id];if(!w)return Promise.reject(Error('Unknown weapon'));
  if(!models.has(w.model)){
    const url=import.meta.env.BASE_URL+(w.tool?'assets/kaykit-rpg-tools/'+w.model+'.glb':'assets/kaykit-gear/'+w.model+'.gltf');
    models.set(w.model,loader.loadAsync(url).catch(error=>{throw Error("Weapon asset "+url,{cause:error});}).then(g=>g.scene).catch(e=>{models.delete(w.model);throw e;}));
  }
  return models.get(w.model);
}
export function weaponObject(scene,size=1.35){
  const root=new THREE.Group(),model=scene.clone(true);
  const box=new THREE.Box3().setFromObject(model),center=box.getCenter(new THREE.Vector3()),extent=box.getSize(new THREE.Vector3());
  model.position.sub(center);
  root.add(model);
  root.scale.setScalar(size/Math.max(extent.x,extent.y,extent.z,.001));
  return root;
}
let thumbnailRenderer,thumbnailScene,thumbnailCamera;
export function weaponThumbnail(id){
  if(!thumbs.has(id))thumbs.set(id,loadWeapon(id).then(model=>{
    if(!thumbnailRenderer){
      thumbnailRenderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
      thumbnailRenderer.setSize(128,128);
      thumbnailRenderer.outputColorSpace=THREE.SRGBColorSpace;
      thumbnailScene=new THREE.Scene();
      thumbnailScene.add(new THREE.AmbientLight(0xffffff,2.1));
      const key=new THREE.DirectionalLight(0xffe6c6,2.5);key.position.set(3,5,4);thumbnailScene.add(key);
      thumbnailCamera=new THREE.OrthographicCamera(-.88,.88,.88,-.88,.1,20);
      thumbnailCamera.position.set(0,0,5);thumbnailCamera.lookAt(0,0,0);
    }
    const root=weaponObject(model,1.35);
    const facing=new THREE.Group(),pivot=new THREE.Group();facing.add(root);pivot.add(facing);
    root.updateMatrixWorld(true);
    const extent=new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
    // Face the broad side of flat models, including bows.
    if(extent.y<extent.z&&extent.y<extent.x)facing.rotation.x=Math.PI/2;
    else if(extent.x<extent.z&&extent.x<extent.y)facing.rotation.y=Math.PI/2;
    facing.updateMatrixWorld(true);
    const b=new THREE.Box3().setFromObject(facing).getSize(new THREE.Vector3());
    pivot.rotation.z=b.y>b.x?-Math.PI/4:Math.PI/4;
    thumbnailScene.add(pivot);thumbnailRenderer.render(thumbnailScene,thumbnailCamera);
    const url=thumbnailRenderer.domElement.toDataURL();thumbnailScene.remove(pivot);return url;
  }).catch(e=>{thumbs.delete(id);throw e;}));
  return thumbs.get(id);
}
