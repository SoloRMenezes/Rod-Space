import test from 'node:test';
import assert from 'node:assert/strict';
import {Inventory} from './inventory.js';
import {dungeonWeapons} from './dungeon-weapons.js';
import {weaponProfile,rangedCooldown} from './weapon-combat.js';
import {tradeOffers,sellOffer} from './village-trade.js';

function inventory(){
 const i=Object.create(Inventory.prototype);i.render=()=>{};i.reset();i.state.bag.fill(null);return i;
}
test('legacy saves preserve all items when moving to five unrestricted slots',()=>{
 const i=inventory(),bag=Array(27).fill({id:'stone',count:1});
 i.restore({hot:[{id:'ironSword',count:1},...Array(7).fill(null),{id:'herb',count:2}],
  combat:{id:'raiderAxe',count:1},bag,gear:{offhand:{id:'vitalRelic',count:1}},selected:0});
 assert.equal(i.state.hot.length,5);assert.equal(i.state.hot[0].id,'raiderAxe');
 assert(i.state.bag.some(s=>s?.id==='herb'));assert.equal(i.state.relics[0].id,'vitalRelic');
 assert.equal(i.stats().health,8);
 i.set('relics:0',null);assert.equal(i.stats().health,0);
});
test('shift moves items between hotbar, backpack and relic slots',()=>{
 const i=inventory();i.set('bag:0',{id:'ironSword',count:1});
 i.clickSlot('bag:0',true);assert.equal(i.get('hot:0').id,'ironSword');
 i.clickSlot('hot:0',true);assert.equal(i.get('hot:0'),null);
 i.set('bag:0',{id:'windRelic',count:1});i.clickSlot('bag:0',true);
 assert.equal(i.get('relics:0').id,'windRelic');assert.equal(i.stats().speed,.04);
 assert.equal(i.move('relics:0','gear:head'),false);
});
test('trades are atomic and offers include materials, supplies and sales',()=>{
 const i=inventory();i.set('bag:0',{id:'stone',count:4});i.set('bag:1',{id:'timber',count:3});
 const offer=tradeOffers('merchant').find(o=>o.reward.id==='lockpick');
 assert(i.exchange(offer.cost,offer.reward));assert(!i.exchange(offer.cost,offer.reward));
 assert(i.findItem('lockpick'));assert(sellOffer('ironSword'));assert(sellOffer('boots'));
 assert(tradeOffers('smith').some(o=>o.reward.id==='hunterBow'));
});
test('item damage stays in range and higher damage adds recovery',()=>{
 for(const w of Object.values(dungeonWeapons))assert(w.damage>=20&&w.damage<=35);
 assert(weaponProfile({model:'sword_A',damage:35}).combo[0].recovery>
  weaponProfile({model:'sword_A',damage:20}).combo[0].recovery);
 assert(rangedCooldown(35)>rangedCooldown(20));
});
