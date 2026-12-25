import test from 'node:test';
import assert from 'node:assert/strict';
import {Inventory} from '../src/inventory.js';

function inventory(){
 const i=Object.create(Inventory.prototype);
 i.state={combat:null,gear:{},hot:Array(9).fill(null),bag:Array(27).fill(null),selected:-1};
 i.changed=()=>{};i.render=()=>{};return i;
}
test('slot one accepts weapons and returns to fists when emptied',()=>{
 const i=inventory();i.state.bag[0]={id:'hunterBow',count:1};
 assert.equal(i.move('bag:0','combat:0'),true);
 assert.equal(i.state.combat.id,'hunterBow');
 assert.equal(i.move('combat:0','bag:1'),true);
 assert.equal(i.state.combat,null);
 i.state.bag[0]={id:'boots',count:1};
 assert.equal(i.move('bag:0','combat:0'),false);
});
test('weapon swap preserves the old weapon and other hotbar slots',()=>{
 const i=inventory();i.state.combat={id:'ironSword',count:1};
 i.state.bag[0]={id:'cryptStaff',count:1};i.state.hot[0]={id:'stone',count:8};
 assert.equal(i.move('bag:0','combat:0'),true);
 assert.equal(i.state.combat.id,'cryptStaff');assert.equal(i.state.bag[0].id,'ironSword');
 i.select(0);assert.equal(i.state.selected,0);i.select(-1);assert.equal(i.state.selected,-1);
 i.select(8);assert.equal(i.state.selected,-1);
});
test('legacy equipped weapon migrates into slot one',()=>{
 const i=inventory();
 i.restore({hot:Array(9).fill(null),bag:Array(27).fill(null),gear:{mainhand:{id:'vaultBlade',count:1}},selected:-1});
 assert.equal(i.state.combat.id,'vaultBlade');
});
