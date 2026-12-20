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
// Headgear follows the selected appearance, including skins shared by a class.
export function headgearCoversHair(choice={}) {
  if(!choice.showHat)return false;
  const skin=selectedSkin(choice);
  return ['Rogue','Knight','Barbarian'].includes(skin.outfit) ||
    ['Paladin','Druid'].includes(skin.native);
}
export function raceModel(choice={}) {
  const race=races.find(r=>r.id===choice.race);
  return race?.variants?.find(v=>v.id===choice.raceVariant)?.model||race?.model;
}
export const classes=[
  {id:'Mage',label:'Mage',main:true,role:'Magic damage and control',skins:[
    editable('Mage','Mage','Mage'),native('Witch','Witch'),native('MagicalGirl','Magical Girl'),
    native('Necromancer','Necromancer')
  ]},
  {id:'Cleric',label:'Cleric',main:true,role:'Healing and support',skins:[native('Cleric','Cleric')]},
  {id:'Warrior',label:'Warrior',main:true,role:'Durable frontline fighter who absorbs pressure',skins:[
    editable('Warrior','Warrior','Barbarian')
  ]},
  {id:'Paladin',label:'Paladin',main:true,role:'Technical armoured fighter who relies on timing and precision',skins:[
    native('Paladin','Paladin'),editable('Knight','Knight','Knight')
  ]},
  {id:'Rogue',label:'Rogue',main:true,role:'Evasive fighter who uses positioning and quick strikes',skins:[
    editable('Rogue','Rogue','Rogue'),editable('Barbarian','Barbarian','Barbarian'),
    native('Caveman','Caveman'),native('Ninja','Ninja')
  ]},
  {id:'Ranger',label:'Ranger',role:'Tracks and scouts',skins:[editable('Ranger','Ranger','Ranger'),native('Marksman','Marksman')]},
  {id:'Druid',label:'Druid',role:'Practises nature magic',skins:[native('Druid','Druid')]}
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
  {model:'MonsterCostume',role:'Costumed villager'},
  {model:'Lorekeeper',role:'Scribe'},{model:'Jack',role:'Story character',legacy:true},
  {model:'Marksman',role:'Traveller'},
  {model:'SpaceRanger',role:'Story character'},
  {model:'SpaceRanger_FlightMode',role:'Story character'}
];
const aliases={Knight:'Paladin',Barbarian:'Rogue',Ninja:'Rogue',Engineer:'Paladin',Adventurer:'Ranger',
  Monster:'Warrior',Training:'Warrior',SkellyWarrior:'Warrior',SkellyMinion:'Warrior'};
export function isKnownClass(id) {
  return classes.some(c=>c.id===id)||Object.hasOwn(aliases,id);
}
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
