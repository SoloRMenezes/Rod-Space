import test from 'node:test';
import assert from 'node:assert/strict';
import {Inventory} from '../src/inventory.js';

test('legacy equipped weapon migrates into the first unrestricted slot',()=>{
 const i=Object.create(Inventory.prototype);i.render=()=>{};i.reset();
 i.restore({hot:Array(9).fill(null),bag:Array(27).fill(null),gear:{mainhand:{id:'vaultBlade',count:1}},selected:-1});
 assert.equal(i.state.hot.length,5);assert.equal(i.state.hot[0].id,'vaultBlade');
 assert.equal(i.state.selected,0);
});
test('selection stays within the five available slots',()=>{
 const i=Object.create(Inventory.prototype);i.render=()=>{};i.reset();
 i.select(4);assert.equal(i.state.selected,4);
 i.select(5);i.select(-1);assert.equal(i.state.selected,4);
});
