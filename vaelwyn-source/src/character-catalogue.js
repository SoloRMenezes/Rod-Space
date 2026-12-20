// Professions, ancestry and NPC roles are independent selections.
const editable=(id,label,outfit)=>({id,label,outfit,race:'human'});
const native=(id,label)=>({id,label,native:id,race:'human'});
export const races=[
  {id:'human',label:'Human'},
  {id:'avian',label:'Avian',model:'AvianSwordsman'},
  {id:'orc',label:'Orc',model:'OrcRaider'},
  {id:'plant',label:'Plant',model:'PlantWarrior'},
  {id:'werewolf',label:'Werewolf',model:'Werewolf_Man'},
  {id:'skeleton',label:'Skeleton',model:'Skeleton_Minion',variants:[
    {id:'minion',label:'Minion',model:'Skeleton_Minion'},
    {id:'mage',label:'Mage skull',model:'Skeleton_Mage'},
    {id:'rogue',label:'Rogue skull',model:'Skeleton_Rogue'},
    {id:'warrior',label:'Warrior skull',model:'Skeleton_Warrior'}]}
];
// Full headgear hides scalp hair while equipped. The hairstyle remains saved.
export function headgearCoversHair(choice={}) {
  return !!choice.showHat && ['Rogue','Paladin','Knight'].includes(choice.classId);
}
export function raceModel(choice={}) {
  const race=races.find(r=>r.id===choice.race);
  return race?.variants?.find(v=>v.id===choice.raceVariant)?.model||race?.model;
}
export const classes=[
  {id:'Mage',label:'Mage',main:true,role:'Magic damage and control',skins:[
    editable('Mage','Mage','Mage'),native('Witch','Witch'),native('Necromancer','Necromancer')
  ]},
  {id:'Cleric',label:'Cleric',main:true,role:'Healing and support',skins:[native('Cleric','Cleric')]},
  {id:'Paladin',label:'Paladin',main:true,role:'Armoured frontline and protection',skins:[native('Paladin','Paladin')]},
  {id:'Rogue',label:'Rogue',main:true,role:'Stealth and single-target damage',skins:[editable('Rogue','Rogue','Rogue')]},
  {id:'Knight',label:'Knight',role:'Armoured fighter',skins:[editable('Knight','Knight','Knight')]},
  {id:'Barbarian',label:'Barbarian',role:'Fights with brute strength',skins:[editable('Barbarian','Barbarian','Barbarian')]},
  {id:'Ranger',label:'Ranger',role:'Tracks and scouts',skins:[editable('Ranger','Ranger','Ranger'),native('Marksman','Marksman')]},
  {id:'Druid',label:'Druid',role:'Practises nature magic',skins:[native('Druid','Druid')]},
  {id:'Ninja',label:'Ninja',role:'Fast, evasive fighter',skins:[native('Ninja','Ninja')]}
];
// Non-class models supply individual appearance parts.
export const partSources=[
  {id:'ActionFigure',label:'Action figure'},
  {id:'Animatronic_Normal',label:'Animatronic'},
  {id:'Caveman',label:'Caveman'},
  {id:'Hoarder',label:'Hoarder'},
  {id:'Lorekeeper',label:'Lorekeeper'},
  {id:'MagicalGirl',label:'Magical girl'},
  {id:'Survivalist',label:'Survivalist'},
  {id:'ToySoldier',label:'Toy soldier'}
];
// Reserved for future NPCs and story scenes. These never appear as player classes.
export const npcCharacters=[
  {model:'Engineer',role:'Blacksmith'},
  {model:'Farmer_A',role:'Villager'},
  {model:'Farmer_B',role:'Villager'},
  {model:'Clown',role:'Royal jester'},
  {model:'Protagonist_A',role:'Protagonist',scene:'isekai-intro'},
  {model:'Protagonist_B',role:'Protagonist',scene:'isekai-intro'},
  {model:'Driver',role:'Driver',scene:'isekai-intro',storyRole:'Causes the protagonists’ deaths'},
  {model:'Hiker',role:'Traveller'},{model:'Survivalist',role:'Traveller'},
  {model:'Hoarder',role:'Merchant'},{model:'Superhero',role:'Story character'},
  {model:'MonsterCostume',role:'Costumed villager'},{model:'MagicalGirl',role:'Story character'},
  {model:'Lorekeeper',role:'Scribe'},{model:'Jack',role:'Story character',legacy:true},
  {model:'Ninja',role:'Story character'},{model:'Marksman',role:'Traveller'},
  {model:'Caveman',role:'Villager'},{model:'SpaceRanger',role:'Story character'},
  {model:'SpaceRanger_FlightMode',role:'Story character'}
];
const aliases={Engineer:'Knight',Adventurer:'Ranger',Monster:'Barbarian',Training:'Knight',SkellyWarrior:'Knight',SkellyMinion:'Barbarian'};
const raceAliases={beast:'werewolf'};
export function normalizeRace(race) {
  const id=raceAliases[race]||race;
  return races.some(r=>r.id===id)?id:'human';
}
export function normalizeClass(id) {
  const value=aliases[id]||id;
  return classes.some(c=>c.id===value)?value:'Mage';
}
export function selectedSkin(choice={}) {
  const cls=classes.find(c=>c.id===normalizeClass(choice.classId));
  return cls.skins.find(s=>s.id===choice.skinId)||cls.skins[0];
}
