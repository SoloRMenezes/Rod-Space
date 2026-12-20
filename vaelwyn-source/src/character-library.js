import { TextureLoader, SRGBColorSpace } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { selectedSkin, races, normalizeRace } from './character-catalogue.js';

const loader=new GLTFLoader();
const pending=new Map();
let orcTexture;
async function loadOrcTexture(model) {
  orcTexture ||= new TextureLoader().loadAsync(import.meta.env.BASE_URL+'packs/kaykit-characters/orc_texture_A.png')
    .catch(error=>{orcTexture=null;throw error;});
  const texture=await orcTexture;
  texture.colorSpace=SRGBColorSpace;texture.flipY=false;
  model.scene.traverse(o=>{
    if(!o.isMesh)return;
    for(const material of Array.isArray(o.material)?o.material:[o.material]) {
      material.map=texture;material.needsUpdate=true;
    }
  });
}
async function loadModel(name) {
  if(!pending.has(name)) {
    const url=import.meta.env.BASE_URL+'packs/kaykit-characters/'+encodeURIComponent(name)+'.glb';
    pending.set(name,loader.loadAsync(url).catch(error=>{pending.delete(name);throw error;}));
  }
  const model=await pending.get(name);
  if(name==='OrcRaider')await loadOrcTexture(model);
  return model;
}
export async function ensureCharacterSkin(assets,choice) {
  const skin=selectedSkin(choice);
  if(skin.native) {
    assets.nativeSkins ||= {};
    if(!assets.nativeSkins[skin.native]) {
      const model=await loadModel(skin.native);
      // Keep animation clips separate from the cached source model.
      assets.nativeSkins[skin.native]={scene:model.scene,animations:assets.Mage.animations};
    }
  }
  const raceModel=races.find(r=>r.id===normalizeRace(choice.race))?.model;
  if(raceModel) {
    assets.raceModels ||= {};
    if(!assets.raceModels[raceModel])assets.raceModels[raceModel]=await loadModel(raceModel);
  }
  if(choice.accessory==='glasses'||choice.accessory==='sunglasses') {
    const source=choice.accessory==='glasses'?'Protagonist_A':'Driver';
    assets.accessories ||= {};
    if(!assets.accessories[choice.accessory])assets.accessories[choice.accessory]=await loadModel(source);
  }
}
