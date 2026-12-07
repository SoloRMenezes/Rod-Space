// Game modes: seating, team balance and bot fill.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  MODES, modeById, isTeamMode, humanCapacity, fieldSize,
  botFill, pickTeam, opposingTeam, sameTeam, describeSize,
} from '../public/modes.mjs';

test('the six modes the join screen offers all exist', () => {
  assert.deepEqual(MODES.map(m => m.id), ['elim', 'ffa', 'duel', 'duo', 'team10', 'team20']);
});

test('unknown modes fall back to the public airspace', () => {
  assert.equal(modeById('nope').id, 'elim');
  assert.equal(modeById(undefined).id, 'elim');
});

test('sides are sized as advertised', () => {
  assert.equal(modeById('duel').teamSize, 1);
  assert.equal(modeById('duo').teamSize, 2);
  assert.equal(modeById('team10').teamSize, 10);
  assert.equal(modeById('team20').teamSize, 20);
  assert.equal(isTeamMode(modeById('team10')), true);
  assert.equal(isTeamMode(modeById('elim')), false);
  assert.equal(isTeamMode(modeById('ffa')), false);
});

test('a full field is twice the side in team modes', () => {
  for (const id of ['duel', 'duo', 'team10', 'team20']) {
    const mode = modeById(id);
    assert.equal(fieldSize(mode), mode.teamSize * 2, id);
    assert.deepEqual(botFill(mode, {red: 0, blue: 0}), {red: mode.teamSize, blue: mode.teamSize}, id);
  }
});

test('bots give way to arriving humans one seat at a time', () => {
  const mode = modeById('team10');
  assert.deepEqual(botFill(mode, {red: 1, blue: 0}), {red: 9, blue: 10});
  assert.deepEqual(botFill(mode, {red: 10, blue: 10}), {red: 0, blue: 0});
  // Never negative, even if a side is somehow over-full.
  assert.deepEqual(botFill(mode, {red: 12, blue: 3}), {red: 0, blue: 7});
});

test('humans are seated on the emptier side', () => {
  const mode = modeById('duo');
  assert.equal(pickTeam(mode, {red: 0, blue: 0}), 'red');
  assert.equal(pickTeam(mode, {red: 1, blue: 0}), 'blue');
  assert.equal(pickTeam(mode, {red: 1, blue: 1}), 'red');
  assert.equal(pickTeam(modeById('elim'), {}), null);
});

test('a 1v1 can only hold two humans', () => {
  assert.equal(humanCapacity(modeById('duel')), 2);
  assert.equal(humanCapacity(modeById('duo')), 4);
  assert.equal(humanCapacity(modeById('team20')), 40);
});

test('teams only match on the same side, and never without sides', () => {
  assert.equal(sameTeam({team: 'red'}, {team: 'red'}), true);
  assert.equal(sameTeam({team: 'red'}, {team: 'blue'}), false);
  assert.equal(sameTeam({team: null}, {team: null}), false);
  assert.equal(sameTeam({}, {}), false);
  assert.equal(opposingTeam('red'), 'blue');
  assert.equal(opposingTeam('blue'), 'red');
});

test('FFA has capped progression and eliminations has one life', () => {
  const mode = modeById('ffa');
  assert.equal(mode.progression, true);
  assert.equal(mode.maxLevel, 5);
  assert.equal(mode.roundMs, 600000);
  assert.equal(modeById('elim').flatLevel, 2);
  assert.equal(modeById('elim').singleLife, true);
});

test('the join screen can label each mode', () => {
  assert.equal(describeSize(modeById('team10')), '10 vs 10');
  assert.equal(describeSize(modeById('team20')), '20 vs 20');
  assert.equal(describeSize(modeById('duel')), '1 vs 1');
});
