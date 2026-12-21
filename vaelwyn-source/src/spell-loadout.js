import {spells} from './spell-catalog.js';

export const spellSlotKeys=['Z','X','C','V','B'];
export const defaultSpellLoadout=()=>spells.slice(0,5).map(([id])=>id);
const known=new Set(spells.map(([id])=>id));

export function normalizeSpellLoadout(value) {
  const result=[];
  if(Array.isArray(value))for(const id of value){
    if(known.has(id) && !result.includes(id))result.push(id);
    if(result.length===5)break;
  }
  for(const id of known)if(result.length<5 && !result.includes(id))result.push(id);
  return result;
}
export function equipSpell(loadout,id,slot) {
  const next=normalizeSpellLoadout(loadout);
  if(!known.has(id)||!Number.isInteger(slot)||slot<0||slot>=5)return next;
  const previous=next.indexOf(id);
  if(previous>=0)next[previous]=next[slot];
  next[slot]=id;
  return next;
}
export function equippedSpellKeys(loadout) {
  return Object.fromEntries(normalizeSpellLoadout(loadout).map((id,i)=>['Key'+spellSlotKeys[i],id]));
}
