// Round schedule: a 20-minute round, then a 1-minute join window that closes
// for the next round. Kept pure so the timing can be tested without a server.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  ROUND_MS, JOIN_WINDOW_MS, CYCLE_MS, JOINING, FLYING,
  phaseAt, canJoin, roundEnded, describe, modeCountdownText,
} from '../public/rounds.mjs';

const min = 60 * 1000;

test('the schedule lasts 21 minutes: 20 flying, 1 joining', () => {
  assert.equal(ROUND_MS, 20 * min);
  assert.equal(JOIN_WINDOW_MS, 1 * min);
  assert.equal(CYCLE_MS, 21 * min);
});

test('a cycle opens with the join window', () => {
  assert.equal(phaseAt(0).phase, JOINING);
  assert.equal(phaseAt(30 * 1000).phase, JOINING);
  assert.equal(canJoin(0), true);
});

test('the join window closes after exactly one minute', () => {
  assert.equal(phaseAt(JOIN_WINDOW_MS - 1).phase, JOINING);
  assert.equal(phaseAt(JOIN_WINDOW_MS).phase, FLYING);
  assert.equal(canJoin(JOIN_WINDOW_MS), false);
  assert.equal(canJoin(10 * min), false);
});

test('the round runs 20 minutes after the window closes', () => {
  assert.equal(phaseAt(JOIN_WINDOW_MS + ROUND_MS - 1).phase, FLYING);
  // ...and the next cycle opens a fresh window.
  assert.equal(phaseAt(CYCLE_MS).phase, JOINING);
  assert.equal(canJoin(CYCLE_MS), true);
});

test('time left counts down through each phase', () => {
  assert.equal(phaseAt(0).msLeft, JOIN_WINDOW_MS);
  assert.equal(phaseAt(30 * 1000).msLeft, 30 * 1000);
  assert.equal(phaseAt(JOIN_WINDOW_MS).msLeft, ROUND_MS);
  assert.equal(phaseAt(JOIN_WINDOW_MS + ROUND_MS - 1000).msLeft, 1000);
});

test('a reset fires once per cycle, at the end of the round', () => {
  const boundary = CYCLE_MS;
  assert.equal(roundEnded(boundary - 100, boundary), true);
  assert.equal(roundEnded(boundary, boundary + 100), false);
  assert.equal(roundEnded(boundary - 100, boundary - 50), false);
  // The first cycle also resets when it rolls over into the second.
  assert.equal(roundEnded(CYCLE_MS * 2 - 1, CYCLE_MS * 2), true);
});

test('the join window opening does not itself trigger a reset', () => {
  // A reset belongs to the end of a round, not the start of a window; firing on
  // both would reset twice and look like a stutter.
  assert.equal(roundEnded(0, JOIN_WINDOW_MS), false);
});

test('descriptions name the phase and the round number', () => {
  const joining = describe(10 * 1000);
  assert.equal(joining.phase, JOINING);
  assert.equal(joining.round, 1);
  const flying = describe(JOIN_WINDOW_MS + min);
  assert.equal(flying.phase, FLYING);
  assert.equal(flying.round, 1);
  assert.equal(describe(CYCLE_MS).round, 2);
});

test('mode picker countdown says when joining opens or the match begins', () => {
  const say = (zh, en) => en;
  assert.equal(modeCountdownText({phase: FLYING}, 75_000, say), 'Next match with your friends opens for joining in 1:15');
  assert.equal(modeCountdownText({phase: JOINING}, 8_000, say), 'Join your friends now · match starts in 0:08');
  assert.equal(modeCountdownText(null, 8_000, say), '');
});

test('the clock is stable across many cycles', () => {
  for (let cycle = 0; cycle < 200; cycle++) {
    const base = cycle * CYCLE_MS;
    assert.equal(phaseAt(base).phase, JOINING, `cycle ${cycle} should open joining`);
    assert.equal(phaseAt(base + JOIN_WINDOW_MS).phase, FLYING, `cycle ${cycle} should then fly`);
    assert.equal(describe(base).round, cycle + 1);
  }
});
