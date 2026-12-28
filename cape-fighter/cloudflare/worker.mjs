import { Arena, DT, applyControl, fillBots } from '../public/sim.mjs';
import { WIRE_VERSION, prepareSnapshot } from '../public/wire.mjs';
import { RoundClock, advanceRound, joinAllowed, ModeMatch } from '../public/round-state.mjs';
import { MODES, modeById, botFill, humanCapacity, isTeamMode, pickTeam, fieldSize } from '../public/modes.mjs';
import { NicoRoomState, NICO_TICK_MS } from './nico-room.mjs';
import { VaelwynRoomState, verifyFirebaseToken } from './vaelwyn-room.mjs';

const FIXED_ORIGINS = new Set([
  'https://solormenezes.github.io',
  'http://127.0.0.1:47322', 'http://localhost:47322',
  'http://127.0.0.1:47321', 'http://localhost:47321',
  'http://127.0.0.1:3000', 'http://localhost:3000',
]);
const BUILD = 'cloudflare-2026-12-28-websocket-multiplayer';
const ROUND_MS = Number(20 * 60 * 1000);
const JOIN_MS = Number(60 * 1000);

function allowedOrigin(origin) {
  if (!origin) return true;
  try { return origin === new URL(origin).origin && FIXED_ORIGINS.has(origin); }
  catch { return false; }
}
function cors(origin) {
  return {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'access-control-allow-origin': origin || '*',
    'access-control-allow-methods': 'GET, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'vary': 'Origin',
  };
}
function makeStatus(clock, spaces) {
  return {
    host: 'cape', build: BUILD, transport: 'websocket', wire: WIRE_VERSION,
    players: [...spaces.values()].reduce((count, space) => count + space.clients.size, 0),
    round: clock.state,
    modes: [...spaces.values()].map(space => ({
      id: space.mode.id, teamSize: space.mode.teamSize, humans: space.humanCount,
      capacity: humanCapacity(space.mode), field: fieldSize(space.mode), round: space.match?.state??clock.state,
    })),
  };
}

class Airspace {
  constructor(mode) {
    this.mode = mode;
    this.arena = new Arena({ mode });
    this.match = mode.singleLife||mode.roundMs ? new ModeMatch(this.arena,{joinMs:JOIN_MS,defaultRoundMs:ROUND_MS}) : null;
    this.clients = new Map();
    this.pending = new Map();
    this.botSeq = 0;
    this.balance();
  }
  get humans() {
    const count = { red: 0, blue: 0 };
    for (const plane of Object.values(this.arena.planes)) if (!plane.bot && plane.team) count[plane.team]++;
    return count;
  }
  get humanCount() { return Object.values(this.arena.planes).filter(plane => !plane.bot).length; }
  balance() {
    if(this.mode.singleLife&&this.match?.state.phase==='flying')return;
    const want = botFill(this.mode, this.humans);
    const bots = Object.values(this.arena.planes).filter(plane => plane.bot);
    if (!isTeamMode(this.mode)) {
      const extra = Math.max(0,this.mode.bots-this.humanCount) - bots.length;
      for (let i = 0; i < extra; i++) this.arena.add('b' + this.botSeq++, 'AI ' + (this.botSeq), true, 'cape', 1);
      for (let i = 0; i < -extra; i++) delete this.arena.planes[bots[i].id];
      return;
    }
    for (const side of ['red', 'blue']) {
      const have = bots.filter(plane => plane.team === side).length;
      for (let i = 0; i < want[side] - have; i++) this.arena.add('b' + this.botSeq++, 'AI ' + this.botSeq, true, 'cape', 1, side);
      if (want[side] < have) for (const plane of bots.filter(p => p.team === side).slice(0, have - want[side])) delete this.arena.planes[plane.id];
    }
  }
  join({ name, base, resumeToken }, clock) {
    if (typeof resumeToken === 'string' && this.pending.has(resumeToken)) {
      const entry = this.pending.get(resumeToken);
      this.pending.delete(resumeToken);
      this.balance();
      return entry;
    }
    if (!joinAllowed(this.match?.clock??clock).ok) throw Error('本轮已关闭，下一轮开放时才能加入');
    if (this.humanCount >= humanCapacity(this.mode)) throw Error('这个模式已经满员，换一个模式或稍后再来');
    let id = 'p' + this.arena.seq++;
    while (this.arena.planes[id]) id = 'p' + this.arena.seq++;
    const team = pickTeam(this.mode, this.humans);
    if (!this.arena.add(id, String(name || '飞行员').slice(0, 14), false, base || 'cape', 1, team)) throw Error('join failed');
    this.balance();
    return { id, token: crypto.randomUUID().replaceAll('-', '').slice(0, 18), team };
  }
  attach(id, socket, token, name) { this.clients.set(id, { socket, token, name, lastSeq: 0 }); }
  detach(id) {
    const client = this.clients.get(id);
    if (!client) return;
    this.clients.delete(id);
    this.pending.set(client.token, {
      id,
      token: client.token,
      team: this.arena.planes[id]?.team ?? null,
      expires: Date.now() + 20000,
    });
  }
  input(id, data) {
    const client = this.clients.get(id), plane = this.arena.planes[id];
    if (!client || !plane || (Number.isSafeInteger(data.seq) && data.seq <= client.lastSeq)) return;
    if (Number.isSafeInteger(data.seq)) client.lastSeq = data.seq;
    applyControl(plane, data);
  }
  step(clock) {
    if(this.match){this.match.step();if(this.match.state.phase==='joining')this.balance();}else this.arena.step();
    const now = Date.now();
    for (const [token, entry] of this.pending) if (entry.expires < now) {
      this.pending.delete(token); this.arena.depart(entry.id); this.balance();
    }
    const prepare = prepareSnapshot(this.arena.snapshot());
    for (const [id, { socket }] of this.clients) {
      if (socket.readyState !== WebSocket.OPEN) continue;
      try { socket.send(JSON.stringify({ s: { ...prepare(id), round: this.match?.state??clock.state } })); }
      catch { this.detach(id); }
    }
  }
}

export class CapeAirspaceHub {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.clock = new RoundClock({ timing: { roundMs: ROUND_MS, joinMs: JOIN_MS, cycleMs: ROUND_MS + JOIN_MS } });
    this.lastElapsed = 0;
    this.spaces = new Map(MODES.map(mode => [mode.id, new Airspace(mode)]));
    this.timer = null;
  }
  startTimer() {
    if (!this.timer) this.timer = setInterval(() => this.step(), DT * 1000);
  }
  stopTimer() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
  resetEmpty() {
    this.stopTimer();
    this.clock = new RoundClock({ timing: { roundMs: ROUND_MS, joinMs: JOIN_MS, cycleMs: ROUND_MS + JOIN_MS } });
    this.lastElapsed = 0;
    for (const [id, mode] of MODES.map(mode => [mode.id, mode])) this.spaces.set(id, new Airspace(mode));
  }
  step() {
    const elapsed = this.clock.elapsed;
    const reset = advanceRound(this.clock, null, this.lastElapsed, [...this.spaces.values()].filter(space=>!space.match).map(space => space.arena));
    this.lastElapsed = elapsed;
    if (reset) for (const space of this.spaces.values()) if(!space.match) for (const { socket } of space.clients.values()) {
      try { socket.send(JSON.stringify({ round: { reset: true, ...this.clock.state } })); } catch {}
    }
    for (const space of this.spaces.values()) space.step(this.clock);
    if ([...this.spaces.values()].every(space => !space.clients.size && !space.pending.size)) this.resetEmpty();
  }
  async fetch(request) {
    const url = new URL(request.url), origin = request.headers.get('Origin') || '';
    if (!allowedOrigin(origin)) return Response.json({ error: 'Origin not allowed' }, { status: 403 });
    if (url.pathname === '/api/status') {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
      if (request.method !== 'GET') return Response.json({ error: 'Method not allowed' }, { status: 405, headers: cors(origin) });
      return Response.json(makeStatus(this.clock, this.spaces), { headers: cors(origin) });
    }
    if (url.pathname !== '/api/airspace' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('Not found', { status: 404 });
    const pair = new WebSocketPair(), client = pair[0], socket = pair[1];
    socket.accept();
    let space = this.spaces.get('elim'), id = '', token = '', joined = false;
    const timeout = setTimeout(() => socket.close(4008, 'join timeout'), 10000);
    socket.addEventListener('message', event => {
      let packet;
      try { packet = JSON.parse(event.data); } catch { socket.close(4001, 'bad packet'); return; }
      if (!joined) {
        if (!packet.join && packet.join !== '') return;
        if (packet.wire !== WIRE_VERSION) { socket.send(JSON.stringify({ err: '空域协议已更新，请刷新游戏' })); socket.close(4002, 'wire mismatch'); return; }
        space = this.spaces.get(modeById(packet.mode)?.id || 'elim');
        try {
          const entry = space.join({ name: packet.join, base: packet.base, resumeToken: packet.resumeToken }, this.clock);
          id = entry.id; token = entry.token; joined = true; clearTimeout(timeout);
          space.attach(id, socket, token, packet.join);
          this.startTimer();
          socket.send(JSON.stringify({ id, resumeToken: token, resumed: Boolean(packet.resumeToken), team: entry.team ?? null, mode: space.mode.id, round: space.match?.state??this.clock.state }));
        } catch (error) { socket.send(JSON.stringify({ err: error.message, round: space.match?.state??this.clock.state, mode: space.mode.id })); socket.close(4004, 'join failed'); }
        return;
      }
      space.input(id, packet);
    });
    const detach = () => { clearTimeout(timeout); if (id) space.detach(id); };
    socket.addEventListener('close', detach);
    socket.addEventListener('error', detach);
    return new Response(null, { status: 101, webSocket: client });
  }
}

// Shared room transport scaffold for additional Rod Space games. Game-specific
// simulation and validation are added in later stages.
export class MultiplayerRooms {
  constructor(ctx) {
    this.ctx = ctx;
    this.rooms = new Map();
    this.vaelwynRooms = new Map();
    this.vaelwynLocks = new Map();
    this.publicRoomSequence = 0;
    this.timer = null;
  }
  startTimer() { if (!this.timer) this.timer = setInterval(() => this.step(), NICO_TICK_MS); }
  step() {
    for (const room of this.rooms.values()) {
      if (!(room.state instanceof NicoRoomState)) continue;
      room.state.step();
      const snapshot = JSON.stringify(room.state.snapshot());
      for (const [id, socket] of room.clients) {
        if (socket.readyState !== WebSocket.OPEN) continue;
        try { socket.send(snapshot); } catch { room.state.disconnect(id); room.clients.delete(id); }
      }
      if (!room.clients.size && !room.state.pendingSessions.size) this.rooms.delete(room.key);
    }
    if (![...this.rooms.values()].some(room => room.state instanceof NicoRoomState && (room.clients.size || room.state.pendingSessions.size)) && this.timer) { clearInterval(this.timer); this.timer = null; }
  }
  getNicoRoom(roomId, map, botCount) {
    const publicMatch = roomId.startsWith('public-');
    if (publicMatch) {
      const candidates = [...this.rooms.values()]
        .filter(room => room.publicMatch === roomId && room.state.map === map && room.state.players.size < 8)
        .sort((a, b) => a.state.players.size - b.state.players.size);
      if (candidates.length) return candidates[0];
    }
    const key = publicMatch ? `nicos-nextbots:${roomId}:${++this.publicRoomSequence}` : `nicos-nextbots:${roomId}`;
    const room = { key, publicMatch: publicMatch ? roomId : null, state: new NicoRoomState({ map, botCount }), clients: new Map() };
    this.rooms.set(key, room);
    return room;
  }
  findNicoResumeRoom(resumeToken) {
    if (typeof resumeToken !== 'string') return null;
    return [...this.rooms.values()].find(room => room.state instanceof NicoRoomState && room.state.pendingSessions.has(resumeToken)) || null;
  }
  async fetch(request) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    if (!allowedOrigin(origin)) return new Response('Origin not allowed', { status: 403 });
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('WebSocket required', { status: 426 });
    const game = url.searchParams.get('game');
    if (game === 'vaelwyn-mini') return this.fetchVaelwyn(request);
    const roomId = url.searchParams.get('room');
    if (game !== 'nicos-nextbots' || !roomId || roomId.length > 64) return new Response('Invalid room', { status: 400 });
    const pair = new WebSocketPair(), client = pair[0], socket = pair[1];
    socket.accept();
    const requestedMap = url.searchParams.get('map') || 'garage';
    const botCount = Number(url.searchParams.get('bots'));
    let room = this.getNicoRoom(roomId, requestedMap, botCount);
    let playerId = '';
    socket.addEventListener('message', event => {
      let packet;
      try { packet = JSON.parse(event.data); } catch { socket.close(4001, 'invalid packet'); return; }
      if (!playerId) {
        if (packet?.type !== 'join' || typeof packet.name !== 'string' || packet.name.length > 24) { socket.close(4002, 'join required'); return; }
        try {
          room = this.findNicoResumeRoom(packet.resumeToken) || room;
          if (!packet.resumeToken && roomId.startsWith('public-') && room.state.players.size >= 8) {
            room = this.getNicoRoom(roomId, requestedMap, botCount);
          }
          const joined = room.state.join(crypto.randomUUID(), packet.name, packet.resumeToken);
          playerId = joined.player.id;
          const previousSocket = room.clients.get(playerId);
          if (previousSocket && previousSocket !== socket) previousSocket.close(4005, 'session resumed elsewhere');
          room.clients.set(playerId, socket); this.startTimer();
          socket.send(JSON.stringify({ type: 'joined', id: playerId, resumeToken: joined.resumeToken, resumed: joined.resumed, serverTime: Date.now(), clientTime: packet.clientTime, room: room.key, map: room.state.map }));
        }
        catch { socket.close(4003, 'room full'); }
        return;
      }
      if (packet?.type === 'ping' && Number.isSafeInteger(packet.clientTime)) { socket.send(JSON.stringify({ type: 'pong', clientTime: packet.clientTime, serverTime: Date.now() })); return; }
      if (packet?.type === 'action' && packet.action === 'skip-vote') { room.state.voteSkip(playerId); return; }
      if (packet?.type === 'input' && !room.state.input(playerId, packet)) socket.send(JSON.stringify({ type: 'rejected', seq: packet.seq }));
    });
    const remove = () => {
      if (!playerId || room.clients.get(playerId) !== socket) return;
      room.state.disconnect(playerId);
      room.clients.delete(playerId);
    };
    socket.addEventListener('close', remove);
    socket.addEventListener('error', remove);
    return new Response(null, { status: 101, webSocket: client });
  }
  async fetchVaelwyn(request) {
    const pair = new WebSocketPair(), client = pair[0], socket = pair[1];
    socket.accept();
    let uid = '', code = '', group, explicitLeave = false;
    socket.addEventListener('message', async event => {
      let packet;
      try { packet = JSON.parse(event.data); } catch { socket.close(4001, 'invalid packet'); return; }
      if (!uid) {
        const identity = typeof packet?.token === 'string' ? await verifyFirebaseToken(packet.token) : null;
        if (packet?.type !== 'join' || !identity || typeof packet.code !== 'string' || !/^[A-F0-9]{16}$/.test(packet.code)
          || typeof packet.name !== 'string' || packet.name.length > 80) { socket.close(4002, 'invalid account or shard'); return; }
        try {
          code = packet.code; uid = identity.uid;
          await this.serializeVaelwyn(code, async () => {
            let state = this.vaelwynRooms.get(code);
            if (!state) {
              const saved = await this.ctx.storage.get(`vaelwyn:${code}`);
              state = saved ? new VaelwynRoomState(saved) : packet.create
                ? await VaelwynRoomState.create({ code, uid, name: packet.name })
                : await VaelwynRoomState.joinExisting({ code, uid, token: packet.token });
              this.vaelwynRooms.set(code, state);
            }
            const members = state.join(uid), key = `vaelwyn:${code}`;
            if (!this.rooms.has(key)) this.rooms.set(key, { key, state, clients: new Map() });
            group = this.rooms.get(key);
            const previousSocket = group.clients.get(uid);
            if (previousSocket && previousSocket !== socket) previousSocket.close(4005, 'session replaced');
            group.clients.set(uid, socket);
            await this.ctx.storage.put(key, state.snapshot());
            socket.send(JSON.stringify({ type: 'joined', uid, code, members, snapshot: state.snapshot(), serverTime: Date.now(), clientTime: packet.clientTime }));
          });
        } catch (error) { socket.send(JSON.stringify({ type: 'error', message: error.message })); socket.close(4003, 'join failed'); }
        return;
      }
      if (!group || !group.state.members.includes(uid)) { socket.close(4004, 'not a shard member'); return; }
      if (packet?.type === 'leave') { explicitLeave = true; socket.close(1000, 'left shard'); return; }
      if (packet?.type === 'ping' && Number.isSafeInteger(packet.clientTime)) { socket.send(JSON.stringify({ type: 'pong', clientTime: packet.clientTime, serverTime: Date.now() })); return; }
      if (packet?.type === 'presence') {
        try { await this.serializeVaelwyn(code, async () => { group.state.presence(uid, packet.presence); await this.ctx.storage.put(`vaelwyn:${code}`, group.state.snapshot()); this.broadcastVaelwyn(group); }); }
        catch (error) { socket.send(JSON.stringify({ type: 'error', message: error.message })); }
        return;
      }
      if (packet?.type === 'act') {
        try {
          await this.serializeVaelwyn(code, async () => {
            const result = group.state.act(uid, packet.action, packet.name, packet.classId, packet.requestId);
            await this.ctx.storage.put(`vaelwyn:${code}`, group.state.snapshot());
            socket.send(JSON.stringify({ type: 'actionResult', requestId: packet.requestId, result, revision: group.state.revision }));
            this.broadcastVaelwyn(group);
          });
        } catch (error) { socket.send(JSON.stringify({ type: 'actionError', requestId: packet.requestId, message: error.message })); }
      }
    });
    const remove = async () => {
      if (!uid || !group) return;
      await this.serializeVaelwyn(code, async () => {
        if (group.clients.get(uid) !== socket) return;
        group.clients.delete(uid);
        if (explicitLeave) group.state.leave(uid);
        else group.state.peers.delete(uid);
        await this.ctx.storage.put(`vaelwyn:${code}`, group.state.snapshot());
        this.broadcastVaelwyn(group);
        if (!group.clients.size) this.rooms.delete(group.key);
      });
    };
    socket.addEventListener('close', remove);
    socket.addEventListener('error', remove);
    return new Response(null, { status: 101, webSocket: client });
  }
  broadcastVaelwyn(group) {
    const message = JSON.stringify({ type: 'world', ...group.state.snapshot(), serverTime: Date.now() });
    for (const socket of group.clients.values()) if (socket.readyState === WebSocket.OPEN) { try { socket.send(message); } catch {} }
  }
  async serializeVaelwyn(code, task) {
    const previous = this.vaelwynLocks.get(code) || Promise.resolve();
    let release;
    const current = new Promise(resolve => { release = resolve; });
    const queued = previous.then(() => current);
    this.vaelwynLocks.set(code, queued);
    await previous.catch(() => {});
    try { return await task(); }
    finally { release(); if (this.vaelwynLocks.get(code) === queued) this.vaelwynLocks.delete(code); }
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/multiplayer' && (request.headers.get('Upgrade')?.toLowerCase() === 'websocket' || url.searchParams.get('game') === 'vaelwyn-mini')) {
      const id = env.MULTIPLAYER_ROOMS.idFromName('global');
      return env.MULTIPLAYER_ROOMS.get(id).fetch(request);
    }
    const id = env.GAME_HUB.idFromName('global');
    return env.GAME_HUB.get(id).fetch(request);
  },
};
