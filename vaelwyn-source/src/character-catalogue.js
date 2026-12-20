// Each skin belongs to one class. Native presets retain their original meshes.
export const races=[
  {id:'human',label:'Human'},{id:'skeleton',label:'Skeleton'},
  {id:'orc',label:'Orc'},{id:'tiefling',label:'Tiefling'},
  {id:'beast',label:'Beast'},{id:'construct',label:'Construct'},
  {id:'plant',label:'Plant'},{id:'avian',label:'Avian'},
  {id:'vampire',label:'Vampire'},{id:'monster',label:'Monster'}
];
const editable=(id,label,outfit,race='human')=>({id,label,outfit,race});
const native=(file,label,race='human')=>({id:['Mage','Rogue','Knight','Barbarian','Ranger'].includes(file)?file+'Original':file,label,native:file,race});
export const classes=[
  {id:'Mage',label:'Mage',skins:[
    editable('Mage','Mage','Mage'),native('Mage','Mage original'),native('Skeleton_Mage','Skelly Mage original','skeleton'),editable('SkeletonMage','Skelly Mage','Bone_Mage','skeleton'),
    {id:'Jack',label:'Jack',outfit:'Mage',legacyHead:'LegacyJack',race:'human'},
    native('Witch','Witch'),native('Lorekeeper','Lorekeeper'),native('MagicalGirl','Magical Girl'),
    native('Tiefling','Tiefling','tiefling'),native('Vampire','Vampire','vampire'),
    native('Necromancer','Necromancer','skeleton')
  ]},
  {id:'Rogue',label:'Rogue',skins:[
    editable('Rogue','Rogue','Rogue'),native('Rogue','Rogue original'),native('Rogue_Hooded','Hooded Rogue original'),native('Skeleton_Rogue','Skelly Rogue original','skeleton'),editable('Hooded','Hooded Rogue','Rogue_Hooded'),
    editable('SkeletonRogue','Skelly Rogue','Bone_Rogue','skeleton'),
    native('Ninja','Ninja'),native('4GTN','4GTN','construct'),native('4GTN_Forgotten','Forgotten 4GTN','construct')
  ]},
  {id:'Knight',label:'Knight',skins:[
    editable('Knight','Knight','Knight'),native('Knight','Knight original'),native('Skeleton_Warrior','Skelly Warrior original','skeleton'),editable('BoneWarrior','Skelly Warrior','Bone_Warrior','skeleton'),
    native('BlackKnight','Black Knight'),native('ToySoldier','Toy Soldier','construct'),
    native('Skeleton_Golem','Skeleton Golem','skeleton')
  ]},
  {id:'Barbarian',label:'Barbarian',skins:[
    editable('Barbarian','Barbarian','Barbarian'),native('Barbarian','Barbarian original'),native('Skeleton_Minion','Skelly Minion original','skeleton'),editable('BoneMinion','Skelly Minion','Bone_Minion','skeleton'),
    native('Barbarian_Large','Large Barbarian'),native('OrcRaider','Orc Raider','orc'),
    native('OrcBrute','Orc Brute','orc'),native('Caveman','Caveman'),native('Monstrosity','Monstrosity','monster')
  ]},
  {id:'Ranger',label:'Ranger',skins:[
    editable('Ranger','Ranger','Ranger'),native('Ranger','Ranger original'),native('Marksman','Marksman'),native('Hiker','Hiker'),
    native('Survivalist','Survivalist'),native('SpaceRanger','Space Ranger'),
    native('SpaceRanger_FlightMode','Space Ranger Flight'),native('AvianSwordsman','Avian Swordsman','avian')
  ]},
  {id:'Druid',label:'Druid',skins:[
    native('Druid','Druid'),native('PlantWarrior','Plant Warrior','plant'),
    native('Werewolf_Man','Werewolf Man'),native('Werewolf_Wolf','Werewolf','beast')
  ]},
  {id:'Paladin',label:'Paladin',skins:[
    native('Paladin','Paladin'),native('Paladin_with_Helmet','Helmed Paladin')
  ]},
  {id:'Cleric',label:'Cleric',skins:[native('Cleric','Cleric')]},
  {id:'Engineer',label:'Engineer',skins:[
    native('Engineer','Engineer'),native('Driver','Driver'),
    native('Robot_One','Robot One','construct'),native('Robot_Two','Robot Two','construct'),
    native('Clanker','Clanker','construct'),native('CombatMech','Combat Mech','construct'),
    native('Helper_A','Helper A','construct'),native('Helper_B','Helper B','construct'),
    native('ActionFigure','Action Figure','construct'),native('Animatronic_Normal','Animatronic','construct'),
    native('Animatronic_Creepy','Creepy Animatronic','construct'),native('FrostGolem','Frost Golem','construct')
  ]},
  {id:'Adventurer',label:'Adventurer',skins:[
    native('Protagonist_A','Protagonist A'),native('Protagonist_B','Protagonist B'),
    native('Superhero','Superhero'),native('Farmer_A','Farmer A'),native('Farmer_B','Farmer B'),
    native('Hoarder','Hoarder'),native('Clown','Clown'),native('MonsterCostume','Monster Costume')
  ]},
  {id:'Monster',label:'Monster',skins:[native('Monster','Monster','monster')]},
  {id:'Training',label:'Training',skins:[
    native('Mannequin_Medium','Medium Mannequin','construct'),native('Mannequin_Large','Large Mannequin','construct')
  ]}
];
export function selectedSkin(choice) {
  const aliases={SkellyWarrior:'Knight',SkellyMinion:'Barbarian'};
  const cls=classes.find(c=>c.id===(aliases[choice.classId]||choice.classId))||classes[0];
  return cls.skins.find(s=>s.id===choice.skinId)||cls.skins[0];
}
export function findRaceSkin(race,preferredClass) {
  const cls=classes.find(c=>c.id===preferredClass && c.skins.some(s=>s.race===race))||
    classes.find(c=>c.skins.some(s=>s.race===race));
  if(!cls)return null;
  const skin=cls.skins.find(s=>s.race===race&&!s.native)||cls.skins.find(s=>s.race===race);
  return {classId:cls.id,skinId:skin.id};
}
