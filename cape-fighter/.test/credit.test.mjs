// Kill credit: a pilot who damages another keeps the claim for one minute, so a
// crash, a collision, a fuel burst or the target simply leaving still counts as
// their kill.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Arena, DT, KILL_CREDIT_SECONDS, KILL_CREDIT_MS, creditedWithin, killerIdOf} from '../public/sim.mjs';
import {modeById} from '../public/modes.mjs';

// Two pilots far apart, so nothing happens between our calls.
function pair(mode = 'elim') {
  const arena = new Arena({mode: modeById(mode)});
  arena.add('a', 'Attacker', true, 'cape', 1, 'red');
  arena.add('b', 'Target', true, 'cape', 1, 'blue');
  const a = arena.planes.a, b = arena.planes.b;
  a.safe = 0; b.safe = 0;
  return {arena, a, b};
}

const contact = () => ({x: 0, y: 100, z: 0, part: 'hull', t: 0});

test('the credit window is one minute', () => {
  assert.equal(KILL_CREDIT_SECONDS, 60);
  assert.equal(KILL_CREDIT_MS, 60000);
});

test('a hit records who did it and when', () => {
  const {arena, a, b} = pair();
  arena.t = 12;
  arena.strike(b, a, contact(), 5, 0);
  assert.equal(b.lastHitBy, 'a');
  assert.equal(b.lastHitAt, 12);
});

test('damage is still the attacker\'s during the window', () => {
  const {arena, a, b} = pair();
  arena.t = 100;
  arena.strike(b, a, contact(), 5, 0);
  assert.equal(creditedWithin(b, 100 + 59), true);
  assert.equal(creditedWithin(b, 100 + 60), true);
  assert.equal(creditedWithin(b, 100 + 61), false);
  assert.equal(killerIdOf(b, 100 + 30), 'a');
  assert.equal(killerIdOf(b, 100 + 90), null);
});

test('a crash inside the window is credited to the last attacker', () => {
  const {arena, a, b} = pair();
  arena.t = 40;
  arena.strike(b, a, contact(), 60, 0);
  assert.equal(b.dead, 0, 'the target should survive this hit');
  // The target flies into the ground ten seconds later.
  arena.t = 50;
  arena.die(b, null, 'obstacle');
  assert.equal(a.kills, 1, 'the attacker gets the kill for the crash');
  assert.equal(b.deaths, 1);
});

test('a crash outside the window is nobody\'s kill', () => {
  const {arena, a, b} = pair();
  arena.t = 40;
  arena.strike(b, a, contact(), 10, 0);
  arena.t = 40 + KILL_CREDIT_SECONDS + 5;
  arena.die(b, null, 'obstacle');
  assert.equal(a.kills, 0, 'the claim should have lapsed');
  assert.equal(b.deaths, 1);
});

test('a fuel burst and a midair collision both credit the last attacker', () => {
  for (const cause of ['fuel', 'collision']) {
    const {arena, a, b} = pair();
    arena.t = 5;
    arena.strike(b, a, contact(), 10, 0);
    arena.t = 6;
    arena.die(b, null, cause);
    assert.equal(a.kills, 1, `${cause} should be credited`);
  }
});

test('the most recent attacker gets the kill, not the first', () => {
  const {arena, a, b} = pair();
  arena.add('c', 'Latecomer', true, 'cape', 1, 'red');
  const c = arena.planes.c;
  c.safe = 0;
  arena.t = 10;
  arena.strike(b, a, contact(), 10, 0);
  arena.t = 20;
  arena.strike(b, c, contact(), 10, 0);
  arena.t = 25;
  arena.die(b, null, 'obstacle');
  assert.equal(c.kills, 1, 'the last pilot to hit should be credited');
  assert.equal(a.kills, 0, 'an earlier hit is superseded');
});

test('a direct kill still credits the shooter immediately', () => {
  const {arena, a, b} = pair();
  arena.t = 8;
  arena.strike(b, a, contact(), 9000, 0);
  assert.equal(b.dead > 0, true);
  assert.equal(a.kills, 1);
});

test('a teammate does not inherit the kill, even after a hit', () => {
  const {arena, b} = pair('duo');
  arena.add('friend', 'Friend', true, 'cape', 1, 'blue');
  const friend = arena.planes.friend;
  friend.safe = 0;
  arena.t = 10;
  arena.strike(b, friend, contact(), 10, 0);
  assert.equal(b.lastHitBy, null, 'friendly fire is not recorded at all');
});

test('leaving the airspace inside the window awards the kill', () => {
  const {arena, a, b} = pair();
  arena.t = 30;
  arena.strike(b, a, contact(), 10, 0);
  arena.t = 45;
  assert.equal(arena.depart('b'), true, 'the departure should award a kill');
  assert.equal(a.kills, 1);
  assert.equal(arena.planes.b, undefined, 'the plane should be gone');
});

test('leaving long after the window awards nothing', () => {
  const {arena, a, b} = pair();
  arena.t = 30;
  arena.strike(b, a, contact(), 10, 0);
  arena.t = 30 + KILL_CREDIT_SECONDS + 1;
  assert.equal(arena.depart('b'), false);
  assert.equal(a.kills, 0);
  assert.equal(arena.planes.b, undefined);
});

test('leaving untouched is not a kill for anyone', () => {
  const {arena, a} = pair();
  arena.t = 10;
  assert.equal(arena.depart('b'), false);
  assert.equal(a.kills, 0);
});

test('a fresh airframe starts with no claim against it', () => {
  const {arena, a, b} = pair();
  arena.t = 10;
  arena.strike(b, a, contact(), 10, 0);
  assert.equal(b.lastHitBy, 'a');
  // Respawn after death clears the claim, so a later crash is an accident.
  arena.t = 20;
  arena.die(b, null, 'obstacle');
  arena.spawn(b);
  assert.equal(b.lastHitBy, null);
  arena.t = 30;
  arena.die(b, null, 'obstacle');
  assert.equal(a.kills, 1, 'only the first crash counted');
});

test('a moderate hit that the target survives does not score on its own', () => {
  const {arena, a, b} = pair();
  arena.t = 5;
  arena.strike(b, a, contact(), 5, 0);
  assert.ok(b.dead === 0);
  assert.equal(a.kills, 0);
  assert.equal(b.deaths, 0);
});

test('over time a real fight ends with kills matching downed aircraft', () => {
  const arena = new Arena({mode: modeById('team10')});
  for (let i = 0; i < 8; i++) {
    arena.add('r' + i, 'Red ' + i, true, 'cape', 1, 'red');
    arena.add('b' + i, 'Blue ' + i, true, 'cape', 1, 'blue');
  }
  for (let i = 0; i < 3600; i++) arena.step(DT);
  const all = Object.values(arena.planes);
  const kills = all.reduce((n, p) => n + p.kills, 0);
  const creditable = all.reduce((n, p) => n + p.deaths, 0);
  assert.ok(kills > 0, 'a fight should produce kills');
  assert.ok(kills <= creditable, 'no more kills than aircraft that went down');
});
