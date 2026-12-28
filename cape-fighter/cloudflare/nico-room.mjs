export const NICO_TICK_MS = 50;
export const NICO_MAX_REWIND_MS = 150;
const MAX_SPEED = 4.2;
const MAPS = new Set(['garage', 'annex', 'manhattan', 'tokyo', 'training']);

export function validNicoInput(packet) {
  return packet && packet.type === 'input' && Number.isSafeInteger(packet.seq) && packet.seq > 0
    && Number.isFinite(packet.x) && Math.abs(packet.x) <= 600
    && Number.isFinite(packet.y) && Math.abs(packet.y) <= 600
    && Number.isFinite(packet.dir) && Math.abs(packet.dir) <= Math.PI * 32
    && Number.isFinite(packet.floorY) && Math.abs(packet.floorY) <= 64
    && typeof packet.alive === 'boolean' && Number.isSafeInteger(packet.clientTime)
    && (packet.action === undefined || packet.action === 'respawn');
}

export class NicoRoomState {
  constructor({ map = 'garage', botCount = 4 } = {}) {
    this.map = MAPS.has(map) ? map : 'garage';
    this.players = new Map();
    this.bots = Array.from({ length: Math.max(1, Math.min(32, Number.isInteger(botCount) ? botCount : 4)) }, (_, i) => ({ id: `bot-${i}`, x: 41 + i * 4, y: 40, floorY: 0 }));
    this.history = [];
    this.tick = 0;
    this.votes = new Set();
    this.releaseAt = Date.now() + 30_000;
    this.roundEndsAt = this.releaseAt + 180_000;
  }
  join(id, name) {
    if (this.players.has(id)) return this.players.get(id);
    if (this.players.size >= 8) throw Error('Room is full');
    const player = { id, name: String(name || 'Player').slice(0, 24), x: 20 + this.players.size * 2, y: 20, floorY: 0, dir: 0, alive: true, lives: 3, deadAt: 0, lastSeq: 0, ack: 0, lastAt: Date.now(), input: null };
    this.players.set(id, player);
    return player;
  }
  leave(id) { this.players.delete(id); this.votes.delete(id); }
  voteSkip(id) {
    if (!this.players.has(id) || Date.now() >= this.releaseAt) return false;
    this.votes.add(id);
    const required = Math.ceil(this.players.size * .75);
    if (this.votes.size >= required) { this.releaseAt = Date.now(); this.roundEndsAt = this.releaseAt + 180_000; }
    return true;
  }
  input(id, packet, now = Date.now()) {
    const p = this.players.get(id);
    if (!p || !validNicoInput(packet) || packet.seq <= p.lastSeq) return false;
    if (Math.abs(packet.clientTime - now) > 1000) return false;
    p.lastSeq = packet.seq;
    p.input = { ...packet, receivedAt: now };
    return true;
  }
  step(now = Date.now()) {
    const dt = NICO_TICK_MS / 1000;
    for (const p of this.players.values()) {
      const input = p.input;
      if (!input) continue;
      if (input.action === 'respawn') {
        if (!p.alive && p.lives > 0 && now - p.deadAt >= 3000) {
          p.x = input.x; p.y = input.y; p.floorY = input.floorY; p.dir = input.dir; p.alive = true; p.ack = input.seq; p.ackTime = input.clientTime;
        }
        p.input = null;
        continue;
      }
      if (!p.alive) { p.input = null; continue; }
      const dx = input.x - p.x, dy = input.y - p.y, distance = Math.hypot(dx, dy);
      const limit = MAX_SPEED * dt + .08;
      const scale = distance > limit ? limit / distance : 1;
      p.x += dx * scale; p.y += dy * scale;
      p.dir = input.dir; p.floorY = input.floorY;
      p.ack = input.seq; p.ackTime = input.clientTime; p.input = null;
    }
    // v1 keeps the bot movement adapter intentionally small. Map-aware navmesh
    // and collision remain a later adapter, while chasing and contact authority
    // are already server owned.
    for (const bot of this.bots) {
      const target = [...this.players.values()].filter(p => p.alive && Math.abs(p.floorY - bot.floorY) < 8)
        .sort((a, b) => Math.hypot(a.x - bot.x, a.y - bot.y) - Math.hypot(b.x - bot.x, b.y - bot.y))[0];
      if (!target) continue;
      const dx = target.x - bot.x, dy = target.y - bot.y, d = Math.hypot(dx, dy) || 1;
      bot.x += dx / d * Math.min(d, .18); bot.y += dy / d * Math.min(d, .18);
    }
    for (const p of this.players.values()) {
      if (!p.alive) continue;
      const currentHit = this.bots.some(bot => Math.abs(bot.floorY - p.floorY) < 2.5 && Math.hypot(bot.x - p.x, bot.y - p.y) < 1.3);
      const inputTime = Math.max(now - NICO_MAX_REWIND_MS, Math.min(now, p.ackTime || now));
      const past = this.history.reduce((best, sample) => Math.abs(sample.at - inputTime) < Math.abs(best.at - inputTime) ? sample : best, this.history[0] || { at: now, bots: [] });
      const pastPlayer = past.players?.find(player => player.id === p.id);
      const lagHit = pastPlayer && past.bots.some(bot => Math.abs(bot.floorY - pastPlayer.floorY) < 2.5 && Math.hypot(bot.x - pastPlayer.x, bot.y - pastPlayer.y) < 1.3);
      if (currentHit || lagHit) { p.alive = false; p.lives = Math.max(0, p.lives - 1); p.deadAt = now; }
    }
    this.tick++;
    this.history.push({ at: now, players: [...this.players.values()].map(({ id, x, y, floorY, alive }) => ({ id, x, y, floorY, alive })), bots: this.bots.map(b => ({ ...b })) });
    this.history = this.history.filter(s => now - s.at <= NICO_MAX_REWIND_MS).slice(-5);
  }
  snapshot() {
    return { type: 'snapshot', tick: this.tick, serverTime: Date.now(), releaseIn: Math.max(0, this.releaseAt - Date.now()), roundIn: Math.max(0, this.roundEndsAt - Date.now()), skipVotes: this.votes.size, skipRequired: Math.ceil(this.players.size * .75), players: [...this.players.values()].map(({ id, name, x, y, floorY, dir, alive, ack, ackTime }) => ({ id, name, x, y, floorY, dir, alive, ack, ackTime })), bots: this.bots.map(b => ({ ...b })) };
  }
}
