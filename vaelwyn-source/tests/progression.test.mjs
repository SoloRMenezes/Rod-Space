import test from 'node:test';
import assert from 'node:assert/strict';
import {Inventory} from '../src/inventory.js';
import {gateOpen,generateFloor} from '../src/instance-state.js';
test('equipment bonuses stay bounded',()=>{
 const inv=Object.create(Inventory.prototype);
 inv.state={gear:{head:{id:'robe'},chest:{id:'robe'},legs:{id:'robe'},feet:{id:'scoutBoots'},offhand:{id:'vitalRelic'}}};
 assert.equal(inv.stats().armor,8);assert.equal(inv.stats().health,8);
});
test('gates open only after their room encounter is cleared',()=>{
 const l=generateFloor('gates',1,3,'normal'),g=l.gates.find(g=>!g.lock&&l.enemies.some(e=>e.id.startsWith(g.room+'-')));
 assert.ok(g);
 const f={hp:{},chests:{}};
 assert.equal(gateOpen(g,l,f),false);
 for(const e of l.enemies.filter(e=>e.id.startsWith(g.room+'-')))f.hp[e.id]=0;
 assert.equal(gateOpen(g,l,f),true);
});
