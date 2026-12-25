import {withAppearanceDefaults} from './character-options.js';

const fields=['type','race','raceVariant','classId','skinId','face','hair','facialHair',
  'eyebrows','skinColour','hairColour','boneColour','eyeColour','outfitColour',
  'accessory','orcColour'];
// Send only cosmetic settings. Never send the character's save or inventory.
export function peerAppearance(value) {
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const choice={};
  for(const key of fields)if(typeof value[key]==='string'&&value[key].length<=64)choice[key]=value[key];
  if(typeof value.showHat==='boolean')choice.showHat=value.showHat;
  for(const key of ['glassesOffset','hatOffset','animations']){
    if(value[key]&&typeof value[key]==='object'&&!Array.isArray(value[key]))
      choice[key]=Object.fromEntries(Object.entries(value[key]).filter(([k,v])=>k.length<=40&&
        (typeof v==='string'&&v.length<=64||Number.isFinite(v))).slice(0,40));
  }
  return withAppearanceDefaults(choice);
}
