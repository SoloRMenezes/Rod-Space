import test from 'node:test';
import assert from 'node:assert/strict';
import {peerAppearance} from '../src/peer-appearance.js';
test('peer appearance preserves cosmetics without exposing save data',()=>{
 const result=peerAppearance({classId:'Mage',hair:'long',showHat:false,inventory:{gold:500},name:'Secret'});
 assert.equal(result.hair,'long');assert.equal(result.showHat,false);
 assert.equal(result.inventory,undefined);assert.equal(result.name,undefined);
 assert.equal(peerAppearance(null),null);
});
