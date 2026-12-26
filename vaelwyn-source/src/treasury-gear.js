import {gearCatalog} from './gear-catalog.js';

const names={axe:'Axe',bow:'Bow',dagger:'Dagger',fistweapon:'Fist Weapon',halberd:'Halberd',
 hammer:'Hammer',spear:'Spear',staff:'Staff',sword:'Sword',wand:'Wand',shield:'Shield',arrow:'Arrow'};
const damage={axe:30,bow:28,dagger:27,fistweapon:26,halberd:36,hammer:35,spear:30,staff:35,sword:32,wand:32};
export const treasuryGear=Object.fromEntries(gearCatalog.map(g=>{
 const kind=g.kind,model=g.id,id='treasure_'+model;
 const variant=model.includes('_')?model.split('_')[1]:'';
 const item={id,model,name:(names[kind]||g.label)+(variant?' '+variant:''),kind};
 if(kind==='shield'){item.slot='offhand';item.armor=2;}
 else if(kind==='arrow'){item.stack=32;}
 else{item.damage=damage[kind]||28;if(kind==='bow'||kind==='staff'||kind==='wand')item.attack=kind==='bow'?'bow':'staff';}
 return [id,item];
}));
// KayKit RPG Tools Bits 1.0 Free, CC0. Each GLB embeds the original atlas.
export const treasuryTools=["anvil", "axe", "blueprint", "blueprint_stacked", "bucket_metal", "chisel", "compass_base", "drafting_compass", "file", "grindstone", "hammer", "handdrill", "handplane", "journal_closed", "journal_open", "knife", "lantern", "magnifying_glass", "mallet", "map", "map_empty", "map_rolled", "nail", "pencil_A_long", "pencil_A_short", "pencil_B_long", "pencil_B_short", "pickaxe", "rope_bundle_A", "rope_bundle_B", "saw", "scissors", "screw_A", "screw_B", "screwdriver_A_long", "screwdriver_A_long_color", "screwdriver_A_short", "screwdriver_A_short_color", "screwdriver_B_long", "screwdriver_B_long_color", "screwdriver_B_short", "screwdriver_B_short_color", "shovel", "tongs", "torch", "torch_burnt", "trowel", "wrench_A", "wrench_B"];
for(const model of treasuryTools){
 const id='treasure_tool_'+model;
 const name=model.split('_').map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(' ');
 treasuryGear[id]={id,model,name,tool:true};
}
export const treasuryLootIds=Object.keys(treasuryGear);
export function treasuryLoot(index,rank){
 // A quarter of the chests hold gold. The rest draw from the complete gear pack.
 if(index%4===0)return {id:'goldCoin',count:12+rank('coins-'+index)%19};
 return {id:treasuryLootIds[rank('gear-'+index)%treasuryLootIds.length],
  count:1};
}
