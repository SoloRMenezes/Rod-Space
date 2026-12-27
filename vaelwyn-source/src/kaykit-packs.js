// These paths point into the unmodified KayKit archives checked into public/packs.
const base=import.meta.env.BASE_URL+'packs/';
const adventurers='kaykit-adventurers/';
const dungeon='kaykit-dungeon/';
const adventurerIds=new Set(['Mage','Rogue','Rogue_Hooded','Knight','Barbarian','Ranger']);
export function isAdventurerOutfit(id){return adventurerIds.has(id);}
export function outfitPath(id) {
  return adventurerIds.has(id)?base+adventurers+'Characters/gltf/'+id+'.glb':
    import.meta.env.BASE_URL+'assets/characters/'+id+'.glb';
}
export function animationPath(name) {
  if(name==='General'||name==='MovementBasic')
    return base+adventurers+'Animations/gltf/Rig_Medium/Rig_Medium_'+name+'.glb';
  return import.meta.env.BASE_URL+'assets/animations/kaykit/Rig_Medium_'+name+'.glb';
}
const heads={
  'mageHeadA.glb':'mageHeadA.gltf','rogueHeadA.glb':'rogueHeadA.gltf',
  'knightHeadA.glb':'knightHeadA.gltf.glb','barbarianHeadA.glb':'barbarianHeadA.gltf.glb',
  'skull.glb':'skull.gltf.glb'
};
export function headPath(name) {
  return base+dungeon+'Models/Characters/gltf/extra%20heads/'+heads[name];
}
export function dungeonPropPath(name) {
  return base+dungeon+'Models/gltf/'+name+'.gltf.glb';
}
