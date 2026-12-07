// Cape Fighter server: static files + shared airspace over WebSocket.
// The client's own simulation modules run here so the airspace state has a
// single authority. Snapshots are filtered per player before sending.
import http from 'node:http';
import zlib from 'node:zlib';
import {readFile} from 'node:fs/promises';
import {existsSync, statSync} from 'node:fs';
import {extname, join, normalize, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {WebSocketServer} from 'ws';
import {originAllowed} from './origins.mjs';

import {Arena, DT, applyControl, fillBots} from '../public/sim.mjs';
import {WIRE_VERSION, prepareSnapshot} from '../public/wire.mjs';
import {RoundClock, advanceRound, joinAllowed, ModeMatch} from '../public/round-state.mjs';
import {MODES, modeById, botFill, humanCapacity, isTeamMode, pickTeam, fieldSize} from '../public/modes.mjs';

const ROOT = resolve(fileURLToPath(new URL('../public', import.meta.url)));
const PORT = Number(process.env.PORT || 3000);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function serveStatic(req, res) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  } catch {
    res.writeHead(400).end('Bad request');
    return;
  }
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = join(ROOT, normalize(pathname).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(ROOT) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404, {'content-type': 'text/plain; charset=utf-8'}).end('Not found');
    return;
  }
  const type = MIME[extname(file).toLowerCase()] || 'application/octet-stream';
  const size = statSync(file).size;
  const immutable = /\/models\//.test(file) || /\/vendor\//.test(file);
  const headers = {
    'content-type': type,
    'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate',
    'x-content-type-options': 'nosniff',
  };

  readFile(file)
    .then(body => {
      // Text assets compress to roughly a quarter of their size, which matters
      // most for the 670 KB 3D engine that gates first paint.
      const encoded = compressible(type) ? encode(file, body, req.headers['accept-encoding']) : null;
      if (encoded) {
        headers['content-encoding'] = encoded.encoding;
        headers['content-length'] = encoded.body.length;
        headers.vary = 'accept-encoding';
        res.writeHead(200, headers).end(encoded.body);
        return;
      }
      headers['content-length'] = size;
      res.writeHead(200, headers).end(body);
    })
    .catch(() => res.writeHead(500).end('Read error'));
}

const COMPRESSIBLE = /^(text\/|application\/(javascript|json)|image\/svg)/;
const compressible = type => COMPRESSIBLE.test(type);
const encodedCache = new Map();

function encode(file, body, accept) {
  const accepted = String(accept || '');
  const key = file + ':' + body.length;
  if (encodedCache.has(key) && acceptsEncoding(accepted, encodedCache.get(key).encoding)) {
    return encodedCache.get(key);
  }
  const options = {gzip: zlib.gzipSync, br: zlib.brotliCompressSync};
  for (const [encoding, fn] of Object.entries(options)) {
    if (!acceptsEncoding(accepted, encoding)) continue;
    try {
      const packed = fn(body, encoding === 'br'
        ? {params: {[zlib.constants.BROTLI_PARAM_QUALITY]: 9}}
        : {level: 9});
      // Only worth it above a few hundred bytes.
      if (packed.length >= body.length * 0.95) continue;
      const entry = {encoding, body: packed};
      encodedCache.set(key, entry);
      return entry;
    } catch {
      // Fall through to the next encoding or plain.
    }
  }
  return null;
}

function acceptsEncoding(accept, encoding) {
  if (encoding === 'br') return /\bbr\b/.test(accept);
  return /\bgzip\b/.test(accept);
}

/* ---------- airspace ---------- */

const TICK_MS = DT * 1000;
const BOT_COUNT = 24;
// Printed on start and served at /api/status, so it is obvious which copy of
// the game is actually running when several folders exist on one machine.
const BUILD = 'modes-2026-12-07-match-rules';

// One airspace per game mode. They share the round clock so every mode returns
// to tier 1 at the same moment, but each has its own pilots, bots and score.
class Airspace {
  constructor(mode) {
    this.mode = mode;
    this.arena = new Arena({mode});
    this.match = mode.singleLife||mode.roundMs ? new ModeMatch(this.arena,{joinMs:timing.joinMs,defaultRoundMs:timing.roundMs}) : null;
    this.clients = new Map(); // id -> {socket, name, token, lastSeq}
    this.pending = new Map(); // token -> {name, base, expires, team}
    this.feedVersion = 0;
    this.lastElapsed = 0;
    this.botSeq = 0;
    this.balance();
  }

  // Human pilots, split by side.
  get humans() {
    const count = {red: 0, blue: 0};
    for (const plane of Object.values(this.arena.planes)) {
      if (plane.bot) continue;
      if (plane.team) count[plane.team]++;
    }
    return count;
  }

  get humanCount() {
    return Object.values(this.arena.planes).filter(p => !p.bot).length;
  }

  // Tops the field back up with bots, one seat at a time, so a 10v10 always has
  // twenty aircraft and a 1v1 always has an opponent.
  balance() {
    if(this.mode.singleLife&&this.match?.state.phase==='flying')return;
    const humans = this.humans;
    const want = botFill(this.mode, humans);
    const bots = Object.values(this.arena.planes).filter(p => p.bot);
    if (!isTeamMode(this.mode)) {
      const extra = Math.max(0,this.mode.bots-this.humanCount) - bots.length;
      for (let i = 0; i < extra; i++) {
        this.arena.add('b' + this.botSeq++, 'AI ' + (this.botSeq), true, 'cape', 1);
      }
      // Surplus bots step aside so the field never exceeds its size.
      for (let i = 0; i < -extra; i++) delete this.arena.planes[bots[i].id];
      return;
    }
    for (const side of ['red', 'blue']) {
      const have = bots.filter(p => p.team === side).length;
      for (let i = 0; i < want[side] - have; i++) {
        this.arena.add('b' + this.botSeq++, 'AI ' + this.botSeq, true, 'cape', 1, side);
      }
      if (want[side] < have) {
        const surplus = bots.filter(p => p.team === side).slice(0, have - want[side]);
        for (const plane of surplus) delete this.arena.planes[plane.id];
      }
    }
  }

  join({name, base, resumeToken}, socket) {
    // Resume keeps the pilot's aircraft and position across reconnects, and is
    // always allowed: a refresh is not a new player.
    if (typeof resumeToken === 'string' && this.pending.has(resumeToken)) {
      const entry = this.pending.get(resumeToken);
      this.pending.delete(resumeToken);
      if (!this.arena.planes[entry.id]) {
        this.arena.spawn(this.arena.planes[entry.id] ?? null);
      }
      this.balance();
      return entry;
    }
    // New pilots are only admitted during the join window.
    const allowed = joinAllowed(this.match?.clock??clock);
    if (!allowed.ok) {
      throw new Error('本轮已关闭，下一轮开放时才能加入');
    }
    // A mode only holds so many humans. A 1v1 has exactly two seats.
    if (this.humanCount >= humanCapacity(this.mode)) {
      throw new Error('这个模式已经满员，换一个模式或稍后再来');
    }
    let id = 'p' + this.arena.seq++;
    while (this.arena.planes[id]) id = 'p' + this.arena.seq++;
    // The new pilot takes the emptier side, then a bot steps aside to keep the
    // field at its advertised size.
    const team = pickTeam(this.mode, this.humans);
    const plane = this.arena.add(id, String(name || '飞行员').slice(0, 14), false, base || 'cape', 1, team);
    if (!plane) throw new Error('join failed');
    this.balance();
    return {id, token: randomBytes(9).toString('hex'), team};
  }

  attach(id, socket, token, name) {
    this.clients.set(id, {socket, token, name, lastSeq: 0});
  }

  detach(id) {
    const client = this.clients.get(id);
    if (!client) return;
    this.clients.delete(id);
    // Keep the plane for 20s so a refresh can resume the same flight.
    this.pending.set(client.token, {
      id,
      team: this.arena.planes[id]?.team ?? null,
      expires: Date.now() + 20000,
    });
  }

  input(id, data) {
    const client = this.clients.get(id);
    const plane = this.arena.planes[id];
    if (!client || !plane) return;
    if (Number.isSafeInteger(data.seq) && data.seq <= client.lastSeq) return;
    if (Number.isSafeInteger(data.seq)) client.lastSeq = data.seq;
    applyControl(plane, data);
  }

  step() {
    if(this.match){this.match.step();if(this.match.state.phase==='joining')this.balance();}else this.arena.step();
    const now = Date.now();
    for (const [token, entry] of this.pending) {
      if (entry.expires < now) {
        this.pending.delete(token);
        // The pilot has left the airspace. Anyone who hit them in the last
        // minute gets the kill, exactly as if they had been shot down.
        this.arena.depart(entry.id);
        this.balance();
      }
    }
    const prepare = prepareSnapshot(this.arena.snapshot());
    for (const [id, {socket}] of this.clients) {
      if (socket.readyState !== socket.OPEN) continue;
      let packet;
      try {
        packet = prepare(id);
      } catch {
        continue;
      }
      // The countdown is live, so it rides along with the snapshot rather than
      // being a separate timer that could drift.
      packet.round = this.match?.state??clock.state;
      socket.send(JSON.stringify({s: packet}), err => {
        if (err) this.detach(id);
      });
    }
  }
}

// One shared clock, one airspace per mode. Adding a second server later means
// running this whole file again with its own clock; the modes already partition
// the field.
// The published schedule is 20 minutes of flight and a 1-minute join window.
// For local play `CAPE_ROUND_MINUTES` / `CAPE_JOIN_SECONDS` shorten the cycle
// without touching the rules, which makes it possible to see a round end on the
// same evening you start the server.
const timing = {
  roundMs: Number(process.env.CAPE_ROUND_MINUTES ?? 20) * 60 * 1000,
  joinMs: Number(process.env.CAPE_JOIN_SECONDS ?? 60) * 1000,
};
timing.cycleMs = timing.roundMs + timing.joinMs;
const clock = new RoundClock({timing});
const airspaces = new Map(MODES.map(mode => [mode.id, new Airspace(mode)]));

function airspaceFor(modeId) {
  return airspaces.get(modeId) ?? airspaces.get(MODES[0].id);
}

// One tick drives every mode, so the simulation cannot drift between them and
// the round boundary lands at the same instant everywhere.
let lastElapsed = 0;
const driver = setInterval(() => {
  const elapsed = clock.elapsed;
  const ended = advanceRound(clock, null, lastElapsed, [...airspaces.values()].filter(a=>!a.match).map(a => a.arena));
  lastElapsed = elapsed;
  if (ended) {
    for (const airspace of airspaces.values()) {
      if(airspace.match)continue;
      for (const {socket} of airspace.clients.values()) {
        try {
          socket.send(JSON.stringify({round: {reset: true, ...clock.state}}));
        } catch {
          // A dropped client is cleaned up by its close handler.
        }
      }
    }
  }
  for (const airspace of airspaces.values()) airspace.step();
}, TICK_MS);
driver.unref?.();

const status = () => ({
  host: 'cape',
  build: BUILD,
  transport: 'websocket',
  wire: WIRE_VERSION,
  players: [...airspaces.values()].reduce((n, a) => n + a.clients.size, 0),
  round: clock.state,
  modes: [...airspaces.values()].map(a => ({
    id: a.mode.id,
    teamSize: a.mode.teamSize,
    humans: a.humanCount,
    capacity: humanCapacity(a.mode),
    field: fieldSize(a.mode),
    round: a.match?.state??clock.state,
  })),
});

const server = http.createServer((req, res) => {
  const {pathname} = new URL(req.url, 'http://x');
  if (pathname === '/api/status') {
    const origin = req.headers.origin;
    if (!originAllowed(origin)) {
      res.writeHead(403, {'content-type': 'application/json', 'cache-control': 'no-store'}).end(JSON.stringify({error: 'Origin not allowed'}));
      return;
    }
    const headers = {'content-type': 'application/json', 'cache-control': 'no-store', vary: 'Origin'};
    if (origin) {
      headers['access-control-allow-origin'] = origin;
      headers['access-control-allow-methods'] = 'GET, OPTIONS';
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204, headers).end();
      return;
    }
    res.writeHead(200, headers).end(JSON.stringify(status()));
    return;
  }
  serveStatic(req, res);
});

const wss = new WebSocketServer({noServer: true});

server.on('upgrade', (req, socket, head) => {
  const {pathname} = new URL(req.url, 'http://x');
  if (pathname !== '/api/airspace') {
    socket.destroy();
    return;
  }
  if (!originAllowed(req.headers.origin)) {
    socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
});

wss.on('connection', (ws, req) => {
  let airspace = airspaces.get('elim');
  let id = null;
  let token = null;
  let joined = false;

  const timer = setTimeout(() => ws.close(4008, 'join timeout'), 10000);

  ws.on('message', raw => {
    let packet;
    try {
      packet = JSON.parse(raw);
    } catch {
      ws.close(4001, 'bad packet');
      return;
    }

    if (!joined) {
      if (!packet.join && packet.join !== '') return;
      if (packet.wire !== WIRE_VERSION) {
        ws.send(JSON.stringify({err: '空域协议已更新，请刷新游戏'}));
        ws.close(4002, 'wire mismatch');
        return;
      }
      // The client names the mode it wants; unknown ids fall back to the
      // shared airspace rather than failing the join.
      airspace = airspaceFor(packet.mode ?? 'elim');
      try {
        const entry = airspace.join({name: packet.join, base: packet.base, resumeToken: packet.resumeToken}, ws);
        id = entry.id;
        token = entry.token;
        joined = true;
        clearTimeout(timer);
        airspace.attach(id, ws, token, packet.join);
        ws.send(JSON.stringify({
          id,
          resumeToken: token,
          resumed: Boolean(packet.resumeToken),
          team: entry.team ?? null,
          mode: airspace.mode.id,
          round: airspace.match?.state??clock.state,
        }));
      } catch (error) {
        ws.send(JSON.stringify({err: error.message, round: airspace.match?.state??clock.state, mode: airspace.mode.id}));
        ws.close(4004, 'join failed');
      }
      return;
    }

    airspace.input(id, packet);
  });

  ws.on('close', () => {
    clearTimeout(timer);
    if (id) airspace.detach(id);
  });
  ws.on('error', () => {
    if (id) airspace.detach(id);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Cape Fighter ready on http://0.0.0.0:${PORT} (${BOT_COUNT} AI aircraft, build ${BUILD})`);
});
