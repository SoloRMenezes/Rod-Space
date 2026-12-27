import {dungeonWeapons} from './dungeon-weapons.js';

const offer=(label,cost,reward)=>({label,cost,reward});
const buy=(id,name,price)=>offer('Buy '+name+' · '+price+' gold',[{id:'goldCoin',count:price}],{id,count:1});
export function tradeOffers(npc){
 const resources=[
  ...[['timber','timber',2],['stone','stone',2],['herb','healing herbs',3]].map(([id,name,price])=>
   offer('Sell 5 '+name+' · '+5*price+' gold',[{id,count:5}],{id:'goldCoin',count:5*price})),
  offer('Trade 4 stone + 3 timber for a lockpick',[{id:'stone',count:4},{id:'timber',count:3}],{id:'lockpick',count:1})
 ];
 const supplies=[buy('lockpick','Lockpick',12),buy('ironSword','Iron Sword',30),
  buy('hunterBow','Hunter Bow',32),buy('supplyMace','Sanctified Mace',38),
  buy('supplyDagger','Shadow Dagger',24),buy('scoutBoots','Swift Boots',25)];
 if(npc==='smith')return supplies;
 if(['merchant','trader','bracken-merchant'].includes(npc))return [...resources,...supplies,
  buy('vitalRelic','Vital Relic',35),buy('wardRelic','Ward Relic',35),
  buy('windRelic','Wind Relic',35),buy('focusRelic','Focus Relic',35)];
 return [];
}
export function sellPrice(id){
 if(dungeonWeapons[id])return Math.max(5,Math.round(dungeonWeapons[id].damage*.65));
 return ({boots:5,scoutBoots:12})[id]||0;
}
export function sellOffer(id){
 const price=sellPrice(id);
 return price?offer('Sell '+(dungeonWeapons[id]?.name||({boots:'Trail Boots',scoutBoots:'Swift Boots'})[id])+' · '+price+' gold',
  [{id,count:1}],{id:'goldCoin',count:price}):null;
}
