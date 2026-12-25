import {withAppearanceDefaults} from './character-options.js';

export const factionProfiles={
 human:{model:'Mage',faction:'humans',hp:100,damage:16,speed:3},
 goblin:{model:'goblin',faction:'goblins',hp:55,damage:8,speed:3.2},
 demonHunter:{model:'Rogue_Hooded',faction:'hunters',hp:150,damage:24,speed:3.8},
 demon:{model:'Tiefling',faction:'demons',hp:180,damage:22,speed:3.2},
 seaCreature:{model:'Monstrosity',faction:'sea',hp:400,damage:32,speed:2.6}
};
const enemies={
 humans:['goblins','demons','sea'],goblins:['humans','hunters','demons','sea'],
 hunters:['goblins','demons','sea'],demons:['humans','goblins','hunters','sea'],
 sea:['humans','goblins','hunters','demons']
};
export const hostileTo=(a,b)=>!!enemies[a]?.includes(b);
export function createFactionUnit(id,type,position,appearance={}){
 const p=factionProfiles[type];if(!p)throw Error('Unknown creature type.');
 return {id,type,...p,health:p.hp,x:position.x,z:position.z,cooldown:0,
  appearance:withAppearanceDefaults({...appearance,classId:appearance.classId||'Mage'})};
}
// Simulation accepts explicitly supplied units and wards. It never places settlements.
export function stepFactionCombat(units,wards,dt){
 const events=[];
 const inside=(u,w)=>Math.hypot(u.x-w.x,u.z-w.z)<w.radius;
 for(const u of units){
  if(u.health<=0)continue;
  const ward=wards.find(w=>inside(u,w)&&w.blocks.includes(u.faction));
  if(ward){if(ward.disintegrate){u.health=0;events.push({type:'disintegrate',id:u.id});}continue;}
  u.cooldown=Math.max(0,u.cooldown-dt);
  const target=units.filter(v=>v!==u&&v.health>0&&hostileTo(u.faction,v.faction))
   .map(v=>({v,d:Math.hypot(v.x-u.x,v.z-u.z)})).filter(t=>t.d<20)
   .sort((a,b)=>a.d-b.d)[0];
  if(!target)continue;
  if(target.d<=1.5){
   if(!u.cooldown){target.v.health=Math.max(0,target.v.health-u.damage);u.cooldown=.85;
    events.push({type:'hit',from:u.id,to:target.v.id,damage:u.damage});}
  }else{
   const step=Math.min(u.speed*dt,target.d-1.5),x=u.x+(target.v.x-u.x)/target.d*step,z=u.z+(target.v.z-u.z)/target.d*step;
   const next={x,z},blocked=wards.find(w=>inside(next,w)&&w.blocks.includes(u.faction));
   if(blocked){if(blocked.disintegrate){u.health=0;events.push({type:'disintegrate',id:u.id});}}
   else {u.x=x;u.z=z;}
  }
 }
 return events;
}
