import test from 'node:test';
import assert from 'node:assert/strict';
import {Inventory} from './inventory.js';

test('equipment stats are reused and invalidated on gear changes and reset',()=>{
  const inventory=Object.create(Inventory.prototype);
  inventory.state={gear:{head:{id:'hood'},offhand:{id:'book'}}};
  inventory.render=()=>{};
  const initial=inventory.stats();
  assert.equal(initial.armor,1);assert.equal(initial.regen,2);
  assert.equal(inventory.stats(),initial);
  inventory.set('gear:head',null);
  assert.equal(inventory.stats().armor,0);
  inventory.reset();
  assert.equal(inventory.stats().armor,7);
});
