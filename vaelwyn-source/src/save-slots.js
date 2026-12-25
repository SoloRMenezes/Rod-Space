import { withAppearanceDefaults } from './character-options.js';

export const slotsKey='vaelwyn-mini-saves-v1';
export const legacyJourneyKey='vaelwyn-mini-journey-v1';
export const defaultAppearance=()=>withAppearanceDefaults({type:'male',face:'rogue',classId:'Mage',skinId:'Mage'});
const validJourney=s=>s && Number.isFinite(s.x) && Number.isFinite(s.z);
export function readSlots(storage,legacyAppearance=defaultAppearance()) {
  try {
    const data=JSON.parse(storage.getItem(slotsKey));
    if(data?.version===1 && Array.isArray(data.slots))
      return data.slots.filter(s=>typeof s.id==='string' && typeof s.name==='string' && s.appearance)
        .map(s=>({...s,appearance:withAppearanceDefaults(s.appearance)}));
  } catch {}
  // Import the old journey once. Keep the original keys as a recovery copy.
  try {
    const journey=JSON.parse(storage.getItem(legacyJourneyKey));
    if(validJourney(journey)) {
      const appearance=withAppearanceDefaults(legacyAppearance);
      const slots=[{id:'legacy',name:appearance.classId,appearance,journey,updatedAt:Date.now()}];
      writeSlots(storage,slots);return slots;
    }
  } catch {}
  return [];
}
export function writeSlots(storage,slots) {
  try {storage.setItem(slotsKey,JSON.stringify({version:1,slots}));return true;} catch {return false;}
}
export function makeSlot(name,appearance,id) {
  return {id,name:name.trim().slice(0,40)||appearance.classId,appearance:withAppearanceDefaults(appearance),journey:null,updatedAt:Date.now()};
}

export function adjacentSlot(slots,id,delta) {
 if(!slots.length)return null;
 const index=slots.findIndex(s=>s.id===id);
 if(index<0)return slots[0];
 return slots[(index+delta+slots.length)%slots.length];
}
