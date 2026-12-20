import {fitOffsets} from './equipment-fit.js';
import { classes, normalizeClass, normalizeRace, partSources } from './character-catalogue.js';
import { animationChoices } from './animation-options.js';
export const faces=[
  {id:'mage',label:'Face 1',file:'mageHeadA.glb'},
  {id:'rogue',label:'Face 2',file:'rogueHeadA.glb'},
  ...partSources.map(s=>({id:'part-'+s.id,label:s.label,source:s.id})),
];
export function faceForType(type) {
  return type==='skelly'?'skelly':type==='female'?'mage':'rogue';
}
export const hairs=[
  {id:'none',label:'No hair'},
  {id:'short',label:'Short',file:'knightHeadA.glb'},
  {id:'swept',label:'Swept',file:'rogueHeadA.glb'},
  {id:'long',label:'Long',file:'mageHeadA.glb'},
  {id:'afro',label:'Afro'},
  ...partSources.map(s=>({id:'part-'+s.id,label:s.label,source:s.id})),
];
export const facialHairs=[
  {id:'none',label:'Clean shaven'},
  {id:'moustache',label:'Moustache'},
  {id:'goatee',label:'Goatee'},
  {id:'beard',label:'Full beard'}
];
export const eyebrows=[
  {id:'natural',label:'Natural'},
  {id:'bold',label:'Bold'},
  {id:'angled',label:'Angled'},
  {id:'none',label:'None'},
  ...partSources.map(s=>({id:'part-'+s.id,label:s.label,source:s.id}))
];
export const skinColours=[
  {id:'porcelain',label:'Porcelain',colour:0xf8d9c7},
  {id:'fair',label:'Fair',colour:0xf1bf9c},
  {id:'peach',label:'Peach',colour:0xe9aa88},
  {id:'warm',label:'Warm',colour:0xd99b70},
  {id:'olive',label:'Olive',colour:0xc39a70},
  {id:'tan',label:'Tan',colour:0xb97850},
  {id:'caramel',label:'Caramel',colour:0xab704d},
  {id:'brown',label:'Brown',colour:0x925638},
  {id:'umber',label:'Umber',colour:0x78472f},
  {id:'deep',label:'Deep',colour:0x633d30},
  {id:'espresso',label:'Espresso',colour:0x44291f},
  {id:'cool',label:'Cool',colour:0xd7adab}
];
export const orcColours=[
  {id:'moss',label:'Moss',colour:0x829e42},
  {id:'olive',label:'Olive',colour:0x9ca74c},
  {id:'forest',label:'Forest',colour:0x507c39},
  {id:'sage',label:'Sage',colour:0x87a875},
  {id:'deep',label:'Deep green',colour:0x385d35},
  {id:'jade',label:'Jade',colour:0x44916c}
];
export const hairColours=[
  {id:'black',label:'Black',colour:0x29272b},
  {id:'brown',label:'Brown',colour:0x684431},
  {id:'auburn',label:'Auburn',colour:0xa75735},
  {id:'blond',label:'Blond',colour:0xd5a45e},
  {id:'silver',label:'Silver',colour:0xaeb8bb}
];
export const outfitColours=[
  {id:'original',label:'Original',colour:null},
  {id:'crimson',label:'Crimson',colour:0xb83f50},
  {id:'azure',label:'Azure',colour:0x367dbd},
  {id:'forest',label:'Forest',colour:0x32845a},
  {id:'violet',label:'Violet',colour:0x7952b5},
  {id:'gold',label:'Gold',colour:0xd39a32},
  {id:'slate',label:'Slate',colour:0x64778d}
];
export const boneColours=[
  {id:'ivory',label:'Ivory',colour:0xe7d8b8},
  {id:'chalk',label:'Chalk',colour:0xe5e8e4},
  {id:'frost',label:'Frost',colour:0xa8d9e7},
  {id:'ashen',label:'Ashen',colour:0x85898f}
];
export const eyeColours=[
  {id:'ice',label:'Ice blue',colour:0x39c8ff},
  {id:'green',label:'Green',colour:0x72ff22},
  {id:'violet',label:'Violet',colour:0xb669ff},
  {id:'amber',label:'Amber',colour:0xffa52f}
];
export const bodyTypes=[
  {id:'male',label:'Male'},
  {id:'female',label:'Female'}
];

export function withAppearanceDefaults(choice={}) {
  const legacy={Rowan:'mage',Mira:'rogue',Alden:'knight',Bran:'barbarian',Finn:'rogue',Ash:'skelly',Jack:'skelly',Witch:'mage'};
  const face=choice.face||legacy[choice.person]||'mage';
  const oldType=choice.type||(['skelly','jack','witch'].includes(face)?'skelly':choice.person==='Mira'?'female':'male');
  const type=oldType==='female'?'female':'male';
  const classId=normalizeClass(choice.classId);
  const oldRaces={SkeletonMage:'skeleton',SkeletonRogue:'skeleton',BoneWarrior:'skeleton',
    BoneMinion:'skeleton',Skeleton_Mage:'skeleton',Skeleton_Rogue:'skeleton',Skeleton_Warrior:'skeleton',
    Skeleton_Minion:'skeleton',Necromancer:'skeleton',AvianSwordsman:'avian',OrcRaider:'orc',
    PlantWarrior:'plant',Vampire:'vampire',Werewolf_Man:'werewolf',Tiefling:'tiefling'};
  const race=normalizeRace(choice.race||oldRaces[choice.skinId]||(oldType==='skelly'?'skeleton':'human'));
  const cls=classes.find(c=>c.id===classId);
  const legacySkin=['Knight','Barbarian','Caveman','Ninja'].includes(choice.classId)?choice.classId:null;
  const requestedSkin=choice.skinId||legacySkin;
  const skinId=cls.skins.some(s=>s.id===requestedSkin)?requestedSkin:cls.skins[0].id;
  return {
    hair:type==='female'?'long':'short',facialHair:'none',eyebrows:'natural',
    skinColour:'fair',hairColour:'brown',boneColour:'ivory',eyeColour:'ice',
    outfitColour:'original',showHat:true,accessory:'none',orcColour:'moss',raceVariant:'minion',...choice,classId,skinId,type,race,
    accessory:['none','glasses','sunglasses','loreGlasses','witchGlasses'].includes(choice.accessory)?choice.accessory:'none',
    glassesOffset:fitOffsets(choice.glassesOffset),hatOffset:fitOffsets(choice.hatOffset),
    face:face==='knight'?'rogue':faces.some(f=>f.id===face)?face:faceForType(type),
    animations:animationChoices(choice.animations)
  };
}
