// Professions, ancestry and NPC roles are independent selections.
const editable=(id,label,outfit)=>({id,label,outfit,race:'human'});
const native=(id,label)=>({id,label,native:id,race:'human'});
export const races=[
  {id:'human',label:'Human'},
  {id:'avian',label:'Avian',model:'AvianSwordsman'},
  {id:'orc',label:'Orc',model:'OrcRaider'},
  {id:'plant',label:'Plant',model:'PlantWarrior'},
  {id:'vampire',label:'Vampire',model:'Vampire'},
  {id:'werewolf',label:'Werewolf',model:'Werewolf_Man'},
  {id:'skeleton',label:'Skeleton',model:'Skeleton_Mage'},
  {id:'tiefling',label:'Tiefling',model:'Tiefling'}
];
export const classes=[
  {id:'Mage',label:'Mage',role:'Practises magic',skins:[
    editable('Mage','Mage','Mage'),native('Witch','Witch')
  ]},
  {id:'Rogue',label:'Rogue',role:'Uses stealth and quick strikes',skins:[
    editable('Rogue','Rogue','Rogue'),editable('Hooded','Hooded Rogue','Rogue_Hooded')
  ]},
  {id:'Knight',label:'Knight',role:'Fights in armour',skins:[editable('Knight','Knight','Knight')]},
  {id:'Barbarian',label:'Barbarian',role:'Fights with brute strength',skins:[editable('Barbarian','Barbarian','Barbarian')]},
  {id:'Ranger',label:'Ranger',role:'Tracks and scouts',skins:[editable('Ranger','Ranger','Ranger')]},
  {id:'Druid',label:'Druid',role:'Practises nature magic',skins:[native('Druid','Druid')]},
  {id:'Paladin',label:'Paladin',role:'Defends with sacred power',skins:[native('Paladin','Paladin')]},
  {id:'Cleric',label:'Cleric',role:'Provides divine support',skins:[native('Cleric','Cleric')]}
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
