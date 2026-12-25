import test from 'node:test';
import assert from 'node:assert/strict';
import {DUNGEON_WALL_LAYER,DUNGEON_WALL_HEIGHT,DUNGEON_FOG_DENSITY} from '../src/dungeon-atmosphere.js';
test('dungeon walls exceed the orbit camera height and fog remains light nearby',()=>{
  assert.equal(DUNGEON_WALL_HEIGHT,DUNGEON_WALL_LAYER*2);
  assert.ok(DUNGEON_WALL_HEIGHT>6);
  const opacity=d=>1-Math.exp(-((DUNGEON_FOG_DENSITY*d)**2));
  assert.ok(opacity(5)<.05);
  assert.ok(opacity(30)>.5&&opacity(30)<.8);
});
