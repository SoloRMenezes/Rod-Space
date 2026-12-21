import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultSpellLoadout,normalizeSpellLoadout,equipSpell,equippedSpellKeys} from '../src/spell-loadout.js';

test('five slots remain valid and unique across old or malformed saves',()=>{
  assert.equal(defaultSpellLoadout().length,5);
  const slots=normalizeSpellLoadout(['ward','ward','missing',null,'frost']);
  assert.equal(slots.length,5);assert.equal(new Set(slots).size,5);
  assert.deepEqual(slots.slice(0,2),['ward','frost']);
});
test('equipping replaces a slot and swaps existing spells without duplicates',()=>{
  const base=defaultSpellLoadout(),next=equipSpell(base,'fireball',2);
  assert.equal(next[2],'fireball');assert.ok(!next.includes('blink'));
  const swapped=equipSpell(next,'pulse',4);
  assert.equal(swapped[4],'pulse');assert.equal(swapped[0],'lantern');
  assert.equal(equippedSpellKeys(swapped).KeyB,'pulse');
  assert.equal(Object.keys(equippedSpellKeys(swapped)).length,5);
  assert.deepEqual(equipSpell(base,'missing',0),base);
});
