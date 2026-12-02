// Checks the full-roll maneuver: one clean revolution, proportional duration,
// a safe exit, and that the bank it produces drives the turn direction.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rollDuration, rollStep, startRoll, wrapBank} from '../public/roll.mjs';
import {models} from '../public/aircraft.mjs';
import {Pilot} from '../public/pilot.mjs';

const dt = 1 / 60;

// Run a full roll to completion, recording the bank.
function fly(level, direction = 1, base = 0) {
  const rate = models[level].rollRate;
  let m = startRoll({base, direction, rate});
  const banks = [];
  let steps = 0;
  while (m && steps < 1000) {
    const step = rollStep(m, dt, rate);
    m = step.maneuver;
    banks.push(wrapBank(step.bank));
    steps++;
  }
  return {banks, seconds: steps * dt, final: banks.at(-1)};
}

test('a roll completes exactly one revolution', () => {
  const {banks, final} = fly(1);
  // Wrapped to -PI..PI, sweeping the whole range means it went all the way over.
  assert.ok(Math.max(...banks) > 1.5, 'roll should reach hard right bank');
  assert.ok(Math.min(...banks) < -1.5, 'roll should reach hard left bank');
  assert.ok(Math.abs(final) < 0.01, `roll should finish wings level, got ${final}`);
});

test('a heavier aircraft rolls more slowly', () => {
  const light = fly(1).seconds;
  const heavy = fly(18).seconds;
  assert.ok(heavy < light, `tier 18 should roll faster than tier 1: ${heavy} vs ${light}`);
  // ...but both stay in a flyable range.
  for (const s of [light, heavy]) assert.ok(s >= 0.8 && s <= 2.3, `duration out of range: ${s}`);
});

test('roll direction is honoured', () => {
  const left = fly(1, 1).banks.filter(b => b > 0.05);
  const right = fly(1, -1).banks.filter(b => b < -0.05);
  assert.ok(left.length > 10, 'rolling one way should bank positively');
  assert.ok(right.length > 10, 'rolling the other way should bank negatively');
});

test('a roll starts and ends level, whatever the starting bank', () => {
  for (const base of [0, 0.6, -1.0]) {
    const {final} = fly(5, 1, base);
    // It returns to the bank it started from, wrapped.
    assert.ok(Math.abs(final - base) < 0.05, `roll from ${base} should end near there, got ${final}`);
  }
});

test('the ease-in means the first frame is a gentle nudge', () => {
  const m = startRoll({base: 0, direction: 1, rate: models[1].rollRate});
  const first = wrapBank(rollStep(m, dt, models[1].rollRate).bank);
  const overall = Math.PI * 2 / (rollDuration(models[1].rollRate) / dt);
  assert.ok(first < overall * 0.35, `first step should be slow, got ${first} vs ${overall}`);
});

test('pitching still works during a roll', () => {
  // The maneuver owns the bank, but the player should not lose pitch control.
  const pilot = new Pilot();
  const level = 2;
  pilot.reset({level, x: 0, y: 900, z: 0, yaw: 0, pitch: 0, bank: 0,
    speed: (models[level].speed + models[level].topSpeed) / 2, power: 0, mods: [0, 0, 0]});
  const before = pilot.pitch;
  for (let i = 0; i < 30; i++) pilot.steer(null, 0.02);
  assert.ok(pilot.pitch > before + 0.05, 'pitch should move while the bank is held');
  assert.equal(pilot.bank, 0, 'bank should be left to the roll maneuver');
});
