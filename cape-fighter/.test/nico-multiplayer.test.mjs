import test from 'node:test';
import assert from 'node:assert/strict';
import { NicoRoomState, validNicoInput } from '../cloudflare/nico-room.mjs';
import { MultiplayerRooms } from '../cloudflare/worker.mjs';
import { interpolateSnapshots, reconcilePosition } from '../../nico-multiplayer-client.mjs';

const input = (overrides = {}) => ({ type: 'input', seq: 1, clientTime: 1000, x: 20.1, y: 20, dir: 0, floorY: 0, alive: true, ...overrides });

test('Nico input validation rejects malformed, stale, and out-of-range movement', () => {
  assert.equal(validNicoInput(input()), true);
  assert.equal(validNicoInput(input({ x: Infinity })), false);
  assert.equal(validNicoInput(input({ seq: 0 })), false);
  const state = new NicoRoomState(); state.join('p1', 'Player');
  assert.equal(state.input('p1', input(), 1000), true);
  assert.equal(state.input('p1', input(), 1000), false);
  assert.equal(state.input('p1', input({ seq: 2, clientTime: 100000 }), 1000), false);
});

test('Nico server validates skip votes and releases bots at the server threshold', () => {
  const state = new NicoRoomState(); state.join('p1', 'One'); state.join('p2', 'Two');
  const release = state.releaseAt;
  assert.equal(state.voteSkip('unknown'), false);
  assert.equal(state.voteSkip('p1'), true);
  assert.equal(state.releaseAt, release);
  assert.equal(state.voteSkip('p2'), true);
  assert.ok(state.releaseAt <= Date.now());
});

test('Nico room tick advances validated state and emits timestamped acknowledgements', () => {
  const state = new NicoRoomState(); state.join('p1', 'Player');
  state.input('p1', input(), 1000); state.step(1050);
  const snapshot = state.snapshot(), player = snapshot.players[0];
  assert.equal(snapshot.tick, 1);
  assert.equal(player.ack, 1);
  assert.equal(player.ackTime, 1000);
  assert.ok(player.x > 20 && player.x <= 20.29);
  assert.equal(snapshot.bots.length, 4);
});

test('Worker room tick broadcasts an authoritative snapshot to connected clients', () => {
  const hub = new MultiplayerRooms({});
  const sent = [];
  const socket = { readyState: 1, send: value => sent.push(JSON.parse(value)) };
  const state = new NicoRoomState({ botCount: 6 }); state.join('p1', 'Player');
  hub.rooms.set('nicos-nextbots:test', { key: 'nicos-nextbots:test', state, clients: new Map([['p1', socket]]) });
  globalThis.WebSocket = { OPEN: 1 };
  hub.step();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].type, 'snapshot');
  assert.equal(sent[0].bots.length, 6);
  assert.equal(sent[0].tick, 1);
});

test('Nico client interpolation and prediction reconciliation consume acknowledged inputs', () => {
  assert.deepEqual(interpolateSnapshots({ x: 0, y: 0, floorY: 0, dir: 0 }, { x: 10, y: 4, floorY: 2, dir: 1 }, .5), { x: 5, y: 2, floorY: 1, dir: .5 });
  assert.deepEqual(reconcilePosition({ x: 2, y: 3 }, [{ seq: 2, x: 4, y: 5 }]), { x: 4, y: 5, pending: [{ seq: 2, x: 4, y: 5 }] });
  assert.deepEqual(reconcilePosition({ x: 2, y: 3 }, []), { x: 2, y: 3, pending: [] });
});

test('Nico lag compensation history remains bounded to 150 milliseconds', () => {
  const state = new NicoRoomState(); state.join('p1', 'Player');
  for (const now of [1000, 1050, 1100, 1150, 1200, 1250]) state.step(now);
  assert.ok(state.history.length <= 4);
  assert.ok(1250 - state.history[0].at <= 150);
});
