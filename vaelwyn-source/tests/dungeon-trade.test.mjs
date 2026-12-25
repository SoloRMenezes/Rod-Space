import test from 'node:test';
import assert from 'node:assert/strict';
import {Inventory} from '../src/inventory.js';
function inventory(hot=[],bag=[]){
 const i=Object.create(Inventory.prototype);
 i.state={hot:[...hot,...Array(9-hot.length).fill(null)],bag:[...bag,...Array(27-bag.length).fill(null)],gear:{}};
 i.changed=()=>{};i.render=()=>{};return i;
}
test('village trades consume resources and preserve keys',()=>{
 const i=inventory([{id:'stone',count:8},{id:'timber',count:6}]);
 assert.ok(i.add({id:'goldKey',count:1,keyId:'run:1:door'}));
 assert.equal(i.tradeLockpick(),true);
 assert.equal(i.findItem('stone').count,4);
 assert.equal(i.findItem('timber').count,3);
 assert.equal(i.findItem('lockpick').count,1);
 assert.ok(i.findItem('goldKey','run:1:door'));
 assert.equal(i.remove('goldKey',1,'wrong'),false);
 assert.equal(i.remove('goldKey',1,'run:1:door'),true);
});
test('failed trades leave resources untouched',()=>{
 const i=inventory([{id:'stone',count:3},{id:'timber',count:3}]);
 const before=structuredClone(i.state);
 assert.equal(i.tradeLockpick(),false);assert.deepEqual(i.state,before);
 const full=inventory(Array(9).fill({id:'stone',count:64}),Array(27).fill({id:'timber',count:64}));
 const snapshot=structuredClone(full.state);
 assert.equal(full.tradeLockpick(),false);assert.deepEqual(full.state,snapshot);
});
