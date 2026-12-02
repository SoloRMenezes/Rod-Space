// Team play: seating, sides, no friendly fire, no tier spread in free-for-all,
// and a scoreboard that matches the kills actually credited.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Arena, DT} from '../public/sim.mjs';
import {modeById} from '../public/modes.mjs';

function arenaFor(id, seating = {red: 8, blue: 8}) {
  const mode = modeById(id);
  const arena = new Arena({mode});
  for (const side of ['red', 'blue']) {
    for (let i = 0; i < (seating[side] ?? 0); i++) {
      arena.add(side[0] + i, side + ' ' + i, true, 'cape', 1, side);
    }
  }
  return arena;
}

const planes = arena => Object.values(arena.planes);

test('a team arena seats everybody on a side', () => {
  const arena = arenaFor('team10');
  assert.equal(planes(arena).length, 16);
  assert.ok(planes(arena).every(p => p.team === 'red' || p.team === 'blue'));
  assert.equal(arena.teamSize, 10);
});

test('without an explicit side, seats alternate so sides stay even', () => {
  const arena = new Arena({mode: modeById('duo')});
  for (let i = 0; i < 4; i++) arena.add('p' + i, 'Pilot ' + i);
  const red = planes(arena).filter(p => p.team === 'red').length;
  const blue = planes(arena).filter(p => p.team === 'blue').length;
  assert.equal(red, 2);
  assert.equal(blue, 2);
});

test('sides spawn apart, not on top of each other', () => {
  const arena = arenaFor('team10');
  const all = planes(arena);
  for (const a of all) {
    for (const b of all) {
      if (a === b) continue;
      const distance = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      assert.ok(distance > 60, `${a.id} and ${b.id} spawned ${Math.round(distance)} m apart`);
    }
  }
  const redZ = all.filter(p => p.team === 'red').map(p => p.z);
  const blueZ = all.filter(p => p.team === 'blue').map(p => p.z);
  assert.ok(Math.max(...redZ) < Math.min(...blueZ), 'red should start north of blue');
});

test('free-for-all pins everyone to the same tier', () => {
  const mode = modeById('ffa');
  const arena = new Arena({mode});
  arena.add('a', 'A', false, 'cape', 18);
  arena.add('b', 'B', false, 'cape', 7);
  assert.deepEqual(planes(arena).map(p => p.level), [1, 1]);
});

test('progressing modes still honour the chosen tier', () => {
  const arena = new Arena({mode: modeById('duel'), open: true});
  arena.add('a', 'A', false, 'cape', 12);
  assert.equal(arena.planes.a.level, 12);
});

test('a teammate cannot be hit or credited with a kill', () => {
  const arena = arenaFor('duo', {red: 1, blue: 1});
  const mate = arena.planes.r0;
  const shooter = arena.planes.r1 ?? (() => { arena.add('r1', 'Red 1', true, 'cape', 1, 'red'); return arena.planes.r1; })();
  const enemy = arena.planes.b0;
  const before = mate.hp;
  const contact = {x: mate.x, y: mate.y, z: mate.z};
  arena.strike(mate, shooter, contact, 500, 0);
  assert.equal(mate.hp, before, 'friendly fire must not damage a teammate');
  // ...but the same shot against the other side does.
  arena.strike(enemy, shooter, {x: enemy.x, y: enemy.y, z: enemy.z}, 500, 0);
  assert.ok(enemy.hp < 500, 'an enemy should still take damage');
});

test('sides score each other, and the scoreboard matches the kills', () => {
  const arena = arenaFor('team10');
  for (let i = 0; i < 3600; i++) arena.step(DT);
  const all = planes(arena);
  const bySide = all.reduce((count, p) => {
    count[p.team] = (count[p.team] ?? 0) + p.kills;
    return count;
  }, {red: 0, blue: 0});
  assert.ok(bySide.red + bySide.blue > 0, 'a six-minute team fight should produce kills');
  assert.equal(arena.teams.red, bySide.red, 'red score should equal red kills');
  assert.equal(arena.teams.blue, bySide.blue, 'blue score should equal blue kills');
});

test('bots find enemies in a team mode instead of idling', () => {
  const arena = arenaFor('team10');
  let fired = 0;
  for (let i = 0; i < 1800; i++) {
    arena.step(DT);
    fired = Math.max(fired, arena.shots.length);
  }
  assert.ok(fired > 0, 'bots should open fire on the opposing side');
  const hits = planes(arena).reduce((n, p) => n + p.hits, 0);
  assert.ok(hits > 0, 'some of that fire should connect');
});

test('a team snapshot carries the sides and the score', () => {
  const arena = arenaFor('duo', {red: 2, blue: 2});
  const snapshot = arena.snapshot();
  assert.equal(snapshot.mode, 'duo');
  assert.equal(snapshot.teamSize, 2);
  assert.deepEqual(snapshot.teams, {red: 0, blue: 0});
  assert.ok(snapshot.planes.every(p => p.team === 'red' || p.team === 'blue'));
});

test('the public airspace has no sides at all', () => {
  const arena = new Arena({mode: modeById('elim')});
  arena.add('a', 'A', true);
  assert.ok(planes(arena).every(p => p.team === null));
  assert.equal(arena.snapshot().teamSize, 0);
});
