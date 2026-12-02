// Checks the keyboard mapping and feeds it through the real flight model.
// Run with: node --test .test/controls.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {axis, mergeAxis, relativeAxis, invertAxis, turnInput, pitchInput, speedInput} from '../public/controls.mjs';
import {moveAircraft} from '../public/sim.mjs';
import {models, wrapAngle} from '../public/aircraft.mjs';
import {Pilot} from '../public/pilot.mjs';
import {MAX_BANK, turnVelocity} from '../public/sim.mjs';
import {rollStep, startRoll, wrapBank} from '../public/roll.mjs';

const held = (...codes) => code => codes.includes(code);

test('axis reports direction, not just presence', () => {
  assert.equal(axis(held('KeyW'), 'KeyW', 'KeyS'), 1);
  assert.equal(axis(held('KeyS'), 'KeyW', 'KeyS'), -1);
  assert.equal(axis(held('KeyW', 'KeyS'), 'KeyW', 'KeyS'), 0);
  assert.equal(axis(() => false, 'KeyW', 'KeyS'), 0);
});

test('W/S pitch, A/D turn, E/Q set speed', () => {
  assert.equal(pitchInput(held('KeyW')), 1, 'W pitches up');
  assert.equal(pitchInput(held('KeyS')), -1, 'S pitches down');
  assert.equal(turnInput(held('KeyA')), 1, 'A turns left');
  assert.equal(turnInput(held('KeyD')), -1, 'D turns right');
  assert.equal(speedInput(held('KeyE')), 1, 'E speeds up');
  assert.equal(speedInput(held('KeyQ')), -1, 'Q slows down');
});

test('W/S is not throttle any more', () => {
  assert.equal(speedInput(held('KeyW')), 0);
  assert.equal(speedInput(held('KeyS')), 0);
  // ...but it still pitches, so the keys did not go dead.
  assert.equal(pitchInput(held('KeyW')), 1);
});

test('arrow keys keep working as a second scheme', () => {
  assert.equal(pitchInput(held('ArrowUp')), 1);
  assert.equal(pitchInput(held('ArrowDown')), -1);
  assert.equal(turnInput(held('ArrowLeft')), 1);
  assert.equal(turnInput(held('ArrowRight')), -1);
});

test('keyboard and pointer steering add together and clamp to full input', () => {
  assert.equal(mergeAxis(0.5, 0.25), 0.75);
  assert.equal(mergeAxis(-0.5, 0.25), -0.25);
  assert.equal(mergeAxis(1, 0.4), 1);
  assert.equal(mergeAxis(-1, -0.4), -1);
});

test('relative pointer movement keeps its direction and clamps at the edge', () => {
  assert.equal(relativeAxis(0, 0.4), 0.4);
  assert.equal(relativeAxis(0, -0.4), -0.4);
  assert.equal(relativeAxis(0.8, 0.4), 1);
});

test('invert Y reverses pointer pitch exactly once', () => {
  assert.equal(invertAxis(0.6, false), 0.6);
  assert.equal(invertAxis(0.6, true), -0.6);
});

// A level start at cruise throttle for the current tier.
function pose(level = 1) {
  const m = models[level];
  return {
    level, x: 0, y: 900, z: 0, yaw: 0, pitch: 0, bank: 0,
    speed: (m.speed + m.topSpeed) / 2, power: 0, mods: [0, 0, 0],
  };
}

test('A/D keep their turn strength through either barrel-roll direction', () => {
  const dt = 1 / 60;
  const level = 1;
  const model = models[level];
  const normalTurn = turnVelocity({...pose(level), bank: 0}, 1);
  for (const rollDirection of [-1, 1]) {
    for (const turn of [-1, 1]) {
      const p = pose(level);
      let maneuver = startRoll({base: 0, direction: rollDirection, rate: model.rollRate});
      let minimum = Infinity;
      while (maneuver) {
        const step = rollStep(maneuver, dt, model.rollRate);
        maneuver = step.maneuver;
        p.bank = wrapBank(step.bank);
        const before = p.yaw;
        moveAircraft(p, {rolling: true, bank: p.bank, turn, pitch: 0, pitchTarget: null, throttle: 0}, dt);
        const yaw = wrapAngle(p.yaw - before) / dt;
        minimum = Math.min(minimum, Math.abs(yaw));
        assert.equal(Math.sign(yaw), turn, 'A and D should keep their own turn directions');
      }
      assert.ok(minimum > normalTurn * .9,
        `steering should stay responsive through roll ${rollDirection}, turn ${turn}: ${minimum} vs ${normalTurn}`);
    }
  }
});
// Mirrors the shape game.mjs builds in input(); bank is what the stick is
// commanding, and the sim mixes it with turn input.
const controls = (codes, p) => ({
  bank: p.bank,
  pitchTarget: null,
  pitch: pitchInput(held(...codes)),
  turn: turnInput(held(...codes)),
  throttle: speedInput(held(...codes)),
});

function fly(codes, seconds, start = pose()) {
  const p = start;
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) moveAircraft(p, controls(codes, p), dt);
  return p;
}

test('holding E raises speed, holding Q lowers it', () => {
  const cruise = fly([], 3);
  const fast = fly(['KeyE'], 3);
  const slow = fly(['KeyQ'], 3);
  assert.ok(fast.speed > cruise.speed + 8, `E should speed up: ${fast.speed} vs ${cruise.speed}`);
  assert.ok(slow.speed < cruise.speed - 8, `Q should slow down: ${slow.speed} vs ${cruise.speed}`);
});

test('holding W pitches the nose up, S pitches it down', () => {
  const up = fly(['KeyW'], 1.5);
  const down = fly(['KeyS'], 1.5);
  assert.ok(up.pitch > 0.15, `W should raise the nose, got ${up.pitch}`);
  assert.ok(down.pitch < -0.15, `S should lower the nose, got ${down.pitch}`);
});

// Human bank comes from Pilot.steer (driven by the stick / A-D), while the
// authoritative sim turns the nose with `turn`. Both halves are checked here.
test('A and D turn the aircraft in opposite directions', () => {
  const left = fly(['KeyA'], 1);
  const right = fly(['KeyD'], 1);
  assert.ok(left.yaw > 0.05, `A should yaw one way, got ${left.yaw}`);
  assert.ok(right.yaw < -0.05, `D should yaw the other, got ${right.yaw}`);
});

// Bank is a target angle, not an accumulation: holding a key holds an angle.
function bankAfter(turn, seconds = 1.5, level = 1) {
  const rate = models[level].rollRate;
  const pilot = new Pilot();
  pilot.reset(pose(level));
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) pilot.steer(turn, 0, rate, dt);
  return pilot.bank;
}

test('Pilot.steer banks left for A and right for D', () => {
  assert.ok(bankAfter(1) > 0.1, `A should bank one way, got ${bankAfter(1)}`);
  assert.ok(bankAfter(-1) < -0.1, `D should bank the other, got ${bankAfter(-1)}`);
});

test('bank is proportional to how far the stick is pushed', () => {
  const full = bankAfter(1);
  const half = bankAfter(0.5);
  const tiny = bankAfter(0.15);
  assert.ok(half > 0.05 && half < full * 0.75, `half stick should bank less: ${half} vs ${full}`);
  assert.ok(tiny > 0 && tiny < half, `small input should bank least: ${tiny}`);
  assert.ok(Math.abs(bankAfter(0)) < 0.01, 'centred stick should fly level');
});

test('holding a turn does not roll past inverted', () => {
  const bank = bankAfter(1, 6);
  assert.ok(bank <= MAX_BANK + 0.001, `bank should stop at the limit, got ${bank}`);
  assert.ok(bank > 0.5, 'a long hold should hold a hard bank, not unwind');
});

// The user-visible requirement: the aircraft's tilt should be proportional to
// how fast it is actually turning. Bank drives turn rate through
// turnVelocity(), and both come from the same angle, so this should hold.
test('displayed tilt is proportional to turn rate', () => {
  const rates = [0.25, 0.5, 0.75, 1].map(turn => {
    const p = pose(6);
    p.bank = bankAfter(turn, 2, 6);   // the angle the aircraft is shown at
    return {bank: p.bank, turn: Math.abs(turnVelocity(p, turn))};
  });
  // Turn rate must rise with bank, never fall.
  for (let i = 1; i < rates.length; i++) {
    assert.ok(rates[i].turn >= rates[i - 1].turn - 1e-6,
      `turn rate should not drop as bank steepens: ${JSON.stringify(rates)}`);
  }
  assert.ok(rates.at(-1).turn > rates[0].turn, 'steeper bank should turn faster');
});

test('a roll visibly passes through inverted', () => {
  // Bank is what the model is rotated by, so a full roll must sweep it round.
  const seen = new Set();
  const rate = models[3].rollRate;
  let m = startRoll({base: 0, direction: 1, rate});
  for (let i = 0; i < 400 && m; i++) {
    const step = rollStep(m, 1 / 60, rate);
    m = step.maneuver;
    const b = wrapBank(step.bank);
    if (b > 1.4) seen.add('right');
    if (b < -1.4) seen.add('left');
  }
  assert.equal(seen.size, 2, 'a full roll should reach both wings-down attitudes');
});
