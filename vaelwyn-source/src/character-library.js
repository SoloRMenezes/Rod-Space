import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { selectedSkin } from './character-catalogue.js';

const loader=new GLTFLoader();
const pending=new Map();
export async function ensureCharacterSkin(assets,choice) {
  const skin=selectedSkin(choice);
  if(!skin.native || assets.nativeSkins?.[skin.native])return;
  assets.nativeSkins ||= {};
  if(!pending.has(skin.native)) {
    const url=import.meta.env.BASE_URL+'packs/kaykit-characters/'+encodeURIComponent(skin.native)+'.glb';
    const promise=loader.loadAsync(url).catch(error=>{pending.delete(skin.native);throw error;});
    pending.set(skin.native,promise);
  }
  const model=await pending.get(skin.native);
  model.animations=assets.Mage.animations;
  assets.nativeSkins[skin.native]=model;
}
