import test from 'node:test';
import assert from 'node:assert/strict';
import { readSlots,writeSlots,makeSlot,defaultAppearance,slotsKey,legacyJourneyKey } from '../src/save-slots.js';
const storage=()=>{
  const data=new Map();
  return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
};
test('legacy journey and appearance are imported once without deleting originals',()=>{
  const db=storage(),journey={x:3,z:4};
  db.setItem(legacyJourneyKey,JSON.stringify(journey));
  const slots=readSlots(db,{classId:'Paladin'});
  assert.equal(slots[0].appearance.classId,'Paladin');
  assert.deepEqual(slots[0].journey,journey);
  assert.ok(db.getItem(slotsKey));assert.ok(db.getItem(legacyJourneyKey));
});
test('separate saves retain independent appearances and journeys',()=>{
  const db=storage(),a=makeSlot('Elara',defaultAppearance(),'a'),b=makeSlot('Borin',{classId:'Paladin'},'b');
  a.journey={x:1,z:2};b.journey={x:5,z:6};
  assert.ok(writeSlots(db,[a,b]));
  const slots=readSlots(db);
  assert.equal(slots[0].name,'Elara');assert.equal(slots[1].appearance.classId,'Paladin');
  slots[0].journey.x=9;assert.equal(slots[1].journey.x,5);
});
test('storage failures are reported',()=>{
  assert.equal(writeSlots({setItem(){throw Error('quota');}},[]),false);
});
test('pause character arrows wrap in both directions',async()=>{
 const {adjacentSlot}=await import('../src/save-slots.js');
 const slots=[{id:'a'},{id:'b'},{id:'c'}];
 assert.equal(adjacentSlot(slots,'a',-1).id,'c');
 assert.equal(adjacentSlot(slots,'c',1).id,'a');
 assert.equal(adjacentSlot(slots,'b',1).id,'c');
 assert.equal(adjacentSlot([],'a',1),null);
});
