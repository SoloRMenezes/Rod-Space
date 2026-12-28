import test from 'node:test';
import assert from 'node:assert/strict';
import { NicoRoomState, validNicoInput } from '../cloudflare/nico-room.mjs';
import { MultiplayerRooms } from '../cloudflare/worker.mjs';
import { interpolateSnapshots, NicoWebSocketClient, reconcilePosition } from '../../nico-multiplayer-client.mjs';
import { NetworkClock } from '../../network-clock.mjs';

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
  assert.deepEqual(reconcilePosition({ x: 2, y: 3, ack: 1, floorY: 0, dir: 0, alive: true }, [
    { seq: 1, x: 9, y: 9 },
    { seq: 2, x: 2.2, y: 3.1, floorY: 2, dir: 1, alive: true },
    { seq: 3, x: 3, y: 3.1, floorY: 3, dir: 2, alive: true },
  ]), { x: 2.49, y: 3.1, floorY: 3, dir: 2, alive: true, ack: 1, pending: [
    { seq: 2, x: 2.2, y: 3.1, floorY: 2, dir: 1, alive: true },
    { seq: 3, x: 3, y: 3.1, floorY: 3, dir: 2, alive: true },
  ] });
  assert.deepEqual(reconcilePosition({ x: 2, y: 3, ack: 3 }, [{ seq: 3, x: 8, y: 9 }]), { x: 2, y: 3, ack: 3, pending: [], floorY: undefined, dir: undefined, alive: undefined });
});

test('network clock keeps the lowest-jitter offset estimate and returns integer server time', () => {
  const clock = new NetworkClock();
  clock.observe(1000, 1510, 1020);
  clock.observe(2000, 2620, 2120);
  assert.equal(clock.offsetMs, 500);
  assert.equal(clock.serverNow(3000), 3500);
});

test('disconnect resumes the same authoritative player and expires after its grace window', () => {
  const state = new NicoRoomState();
  const joined = state.join('first-id', 'Player', undefined, 1000);
  joined.player.lives = 2;
  state.disconnect('first-id', 1100);
  assert.equal(state.snapshot().players.length, 0);
  const resumed = state.join('new-id', 'Player', joined.resumeToken, 1200);
  assert.equal(resumed.resumed, true);
  assert.equal(resumed.player.id, 'first-id');
  assert.equal(resumed.player.lives, 2);
  state.disconnect('first-id', 1300);
  state.step(21301);
  assert.equal(state.players.has('first-id'), false);
});

test('public matchmaking assigns a new room when the current room reaches capacity', () => {
  const hub = new MultiplayerRooms({});
  const rooms = [];
  for (let i = 0; i < 9; i++) {
    const room = hub.getNicoRoom('public-garage', 'garage', 4);
    room.state.join(`p${i}`, `Player ${i}`);
    rooms.push(room.key);
  }
  assert.equal(new Set(rooms.slice(0, 8)).size, 1);
  assert.notEqual(rooms[8], rooms[0]);
  assert.equal(hub.getNicoRoom('public-garage', 'garage', 4).key, rooms[8]);
});

test('public matchmaking routes a reconnecting player back to their original room', () => {
  const hub = new MultiplayerRooms({});
  const oldRoom = hub.getNicoRoom('public-garage', 'garage', 4);
  const joined = oldRoom.state.join('p1', 'Player', undefined, 1000);
  for (let i = 2; i <= 8; i++) oldRoom.state.join(`p${i}`, `Player ${i}`, undefined, 1000);
  oldRoom.state.disconnect('p1', 1100);
  const newRoom = hub.getNicoRoom('public-garage', 'garage', 4);
  assert.notEqual(newRoom, oldRoom);
  assert.equal(hub.findNicoResumeRoom(joined.resumeToken), oldRoom);
  assert.equal(hub.findNicoResumeRoom('unknown-token'), null);
});

test('multi-client input handles delay, jitter, packet loss, and sequence ordering', () => {
  const state = new NicoRoomState();
  state.join('p1', 'One'); state.join('p2', 'Two');
  const packet = (seq, x, clientTime) => input({ seq, x, clientTime });
  const network = [
    { arrives: 1100, id: 'p1', packet: packet(2, 20.4, 1050) },
    { arrives: 1100, id: 'p2', packet: packet(1, 22.1, 1060) },
    { arrives: 1150, id: 'p1', packet: packet(1, 20.1, 1030) },
    { arrives: 1200, id: 'p1', packet: packet(3, 21, 1180) },
    // p2 seq 2 is intentionally lost.
  ];
  for (const now of [1050, 1100, 1150, 1200]) {
    for (const event of network.filter(item => item.arrives === now)) assert.equal(state.input(event.id, event.packet, now), event.packet.seq !== 1 || event.id !== 'p1');
    state.step(now);
  }
  assert.equal(state.players.get('p1').ack, 3);
  assert.equal(state.players.get('p1').x, 20.58);
  assert.equal(state.players.get('p2').ack, 1);
  assert.equal(state.players.get('p2').x <= 22.39, true);
});

test('Nico WebSocket client reconnects with its resume token and stops after manual close', () => {
  const sockets = [], timers = [];
  class FakeSocket {
    constructor(url) { this.url = url; this.readyState = 0; this.sent = []; this.events = new Map(); sockets.push(this); }
    addEventListener(type, handler) { const list = this.events.get(type) || []; list.push(handler); this.events.set(type, list); }
    emit(type, value = {}) { for (const handler of this.events.get(type) || []) handler(value); }
    send(value) { this.sent.push(JSON.parse(value)); }
    open() { this.readyState = 1; this.emit('open'); }
    message(value) { this.emit('message', { data: JSON.stringify(value) }); }
    close(code = 1006) { this.readyState = 3; this.emit('close', { code }); }
  }
  let joined = 0, reconnected = 0, closed = 0;
  const client = new NicoWebSocketClient({ url: 'https://example.test/api/multiplayer', room: 'public-garage', map: 'garage', name: 'Player', WebSocketClass: FakeSocket,
    setTimeoutFn: (fn, delay) => { const timer = { delay, cleared: false, fired: false, fn: () => { timer.fired = true; fn(); } }; timers.push(timer); return timer; },
    clearTimeoutFn: timer => { if (timer) timer.cleared = true; },
    onJoined: () => joined++, onReconnected: () => reconnected++, onClose: () => closed++ });
  client.connect(); sockets[0].open();
  sockets[0].message({ type: 'joined', id: 'p1', resumeToken: 'resume-me', serverTime: 1010, clientTime: 1000 });
  sockets[0].close();
  assert.equal(timers[0].delay, 400);
  timers[0].fn(); sockets[1].open();
  assert.equal(sockets[1].sent[0].resumeToken, 'resume-me');
  sockets[1].message({ type: 'joined', id: 'p1', resumeToken: 'resume-me', resumed: true, serverTime: 2010, clientTime: 2000 });
  assert.equal(joined, 1); assert.equal(reconnected, 1);
  client.close();
  assert.equal(closed, 1);
  assert.equal(timers.filter(timer => !timer.cleared && !timer.fired).length, 0);
});

test('Nico lag compensation history remains bounded to 150 milliseconds', () => {
  const state = new NicoRoomState(); state.join('p1', 'Player');
  for (const now of [1000, 1050, 1100, 1150, 1200, 1250]) state.step(now);
  assert.ok(state.history.length <= 4);
  assert.ok(1250 - state.history[0].at <= 150);
});
