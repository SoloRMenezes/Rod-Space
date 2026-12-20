import { basinRadius } from './world.js';

export const worldLimit=740;
export function regionAt(x,z) {
  if(basinRadius(x,z)<92)return null;
  if(Math.abs(x)>Math.abs(z+5))return x>0?'humanoids':'goblins';
  return z+5<0?'skeletons':'wildlife';
}
export const regions={
  skeletons:{
    label:'Frostwood Crypts',nightOnly:true,
    common:['skeleton','boneRogue','boneMage'],
    elites:[
      {id:'golem',label:'Skelly Golem',model:'boneWarrior',height:3.1,hp:260,damage:16,speed:2.1,distance:126},
      {id:'ice',label:'Ice Skelly',model:'boneMage',height:2.7,hp:340,damage:18,speed:2.5,distance:166,tint:0x84d8ff}
    ]
  },
  humanoids:{
    label:'Crimson Wood',common:['rogue','knight','mage'],
    elites:[
      {id:'demon',label:'Demon King',model:'boneWarrior',height:3,hp:260,damage:16,speed:2.6,distance:128},
      {id:'dracula',label:'Dracula',model:'rogue',height:2.5,hp:360,damage:19,speed:3.3,distance:166,tint:0xa96b89}
    ]
  },
  goblins:{
    label:'Skirmisher Thicket',common:['goblin'],
    elites:[{id:'gulk',label:'Gulk',model:'goblin',height:2.4,hp:250,damage:17,speed:2.7,distance:145}]
  },
  wildlife:{
    label:'Wraithwood',common:['boneRogue','boneMage'],
    elites:[{id:'alpha',label:'Timber Wraith',model:'boneWarrior',height:1.9,hp:190,damage:14,speed:4,distance:150}]
  }
};
export const commonModels={
  goblin:{height:1.35,hp:65,damage:8,speed:3.2},
  skeleton:{height:1.75,hp:100,damage:10,speed:3.1},
  boneRogue:{height:1.7,hp:85,damage:9,speed:3.5},
  boneMage:{height:1.8,hp:100,damage:11,speed:2.8},
  boneWarrior:{height:1.8,hp:120,damage:12,speed:2.7},
  rogue:{height:1.75,hp:90,damage:10,speed:3.5},
  knight:{height:1.85,hp:135,damage:13,speed:2.6},
  mage:{height:1.75,hp:95,damage:11,speed:2.8},

};
