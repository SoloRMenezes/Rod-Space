import test from 'node:test';
import assert from 'node:assert/strict';
import {gearCatalog} from './gear-catalog.js';
import {weaponProfile,attackDuration,weaponHits,createWeaponAction,bowCharge,arrowStats} from './weapon-combat.js';
import {gripSpec} from './weapon-grip.js';
test('every weapon model has a sized grip and appropriate hand',()=>{
 for(const g of gearCatalog){
  const grip=gripSpec(g.id);
  if(g.kind==='arrow')continue;
  assert(grip.size>0,g.id);
  assert.equal(grip.side,['bow','shield'].includes(g.kind)?'l':'r',g.id);
  const p=weaponProfile({model:g.id,kind:g.kind});
  if(!['bow','staff','wand','shield'].includes(g.kind)){
   assert(p.combo.length>0,g.id);
   for(const a of p.combo)assert(attackDuration(a)>a.wind&&a.reach>0&&a.arc>0,g.id);
  }
 }
 assert.notEqual(weaponProfile({model:'sword_C'}).combo[0].clip,weaponProfile({model:'hammer_A'}).combo[0].clip);
 assert(gripSpec('sword_E').twoHand);
});
test('impact occurs once at the contact frame and queues the next combo',()=>{
 const c=createWeaponAction(),p=weaponProfile({model:'sword_A'});let hits=0;
 c.start(p,0,0);c.update(.25,.25,()=>{hits++;return true;});
 c.start(p,.26,0);
 for(let t=.27;t<1.6;t+=.01)c.update(.01,t,()=>{hits++;return false;});
 assert.equal(hits,2);assert.equal(c.current,null);
});
test('thrust and sweep hit only inside their own reach and facing',()=>{
 const stab=weaponProfile({model:'spear_A'}).combo[0];
 assert(weaponHits(stab,0,3,0));assert(!weaponHits(stab,2,0,0));assert(!weaponHits(stab,0,-1,0));
});
test('bow charge scales speed, range and damage while reducing drop',()=>{
 assert.equal(bowCharge(9),1);assert.equal(bowCharge(-1),0);
 const a=arrowStats(0,30),b=arrowStats(1,30);
 assert(b.speed>a.speed&&b.range>a.range&&b.damage>a.damage&&b.gravity<a.gravity);
});
