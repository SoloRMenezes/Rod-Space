import test from 'node:test';
import assert from 'node:assert/strict';
import { spellIllustration } from '../src/spell-illustrations.js';

test('each grimoire spell has its own ink drawing',()=>{
  const drawings=['pulse','heal','blink','barrier','lantern'].map(spellIllustration);
  assert.equal(new Set(drawings).size,5);
  for(const svg of drawings) {
    assert.match(svg,/<svg/);
    assert.match(svg,/<path/);
    assert.doesNotMatch(svg,/undefined|NaN/);
  }
});
