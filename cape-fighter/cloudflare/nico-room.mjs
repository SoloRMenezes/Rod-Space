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
    this.resumeById = new Map();
    this.pendingSessions = new Map();
    this.bots = Array.from({ length: Math.max(1, Math.min(32, Number.isInteger(botCount) ? botCount : 4)) }, (_, i) => ({ id: `bot-${i}`, x: 41 + i * 4, y: 40, floorY: 0 }));
    this.history = [];
    this.tick = 0;
    this.votes = new Set();
    this.releaseAt = Date.now() + 30_000;
    this.roundEndsAt = this.releaseAt + 180_000;
  }
  join(id, name, resumeToken, now = Date.now()) {
    const pending = typeof resumeToken === 'string' ? this.pendingSessions.get(resumeToken) : null;
    if (pending && pending.expiresAt >= now) {
      const player = this.players.get(pending.id);
      if (player) {
        this.pendingSessions.delete(resumeToken);
        player.connected = true;
        player.lastAt = now;
        this.resumeById.set(player.id, resumeToken);
        return { player, resumeToken, resumed: true };
      }
    }
    if (this.players.size >= 8) throw Error('Room is full');
    const player = { id, name: String(name || 'Player').slice(0, 24), x: 20 + this.players.size * 2, y: 20, floorY: 0, dir: 0, alive: true, lives: 3, deadAt: 0, lastSeq: 0, ack: 0, lastAt: now, input: null, connected: true };
    this.players.set(id, player);
    const token = crypto.randomUUID();
    this.resumeById.set(id, token);
    return { player, resumeToken: token, resumed: false };
  }
  disconnect(id, now = Date.now()) {
    const player = this.players.get(id), token = this.resumeById.get(id);
    if (!player || !token) return;
    player.connected = false; player.input = null;
    this.pendingSessions.set(token, { id, expiresAt: now + 20_000 });
  }
  leave(id) {
    this.players.delete(id); this.votes.delete(id);
    const token = this.resumeById.get(id);
    if (token) this.pendingSessions.delete(token);
    this.resumeById.delete(id);
  }
  voteSkip(id) {
    if (!this.players.get(id)?.connected || Date.now() >= this.releaseAt) return false;
    this.votes.add(id);
    const required = Math.ceil([...this.players.values()].filter(player => player.connected).length * .75);
    if (this.votes.size >= required) { this.releaseAt = Date.now(); this.roundEndsAt = this.releaseAt + 180_000; }
    return true;
  }
  input(id, packet, now = Date.now()) {
    const p = this.players.get(id);
    if (!p || !p.connected || !validNicoInput(packet) || packet.seq <= p.lastSeq) return false;
    if (Math.abs(packet.clientTime - now) > 1000) return false;
    p.lastSeq = packet.seq;
    p.input = { ...packet, receivedAt: now };
    return true;
  }
  step(now = Date.now()) {
    const dt = NICO_TICK_MS / 1000;
    for (const [token, pending] of this.pendingSessions) if (pending.expiresAt < now) this.leave(pending.id);
    for (const p of this.players.values()) {
      if (!p.connected) continue;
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
      const target = [...this.players.values()].filter(p => p.connected && p.alive && Math.abs(p.floorY - bot.floorY) < 8)
        .sort((a, b) => Math.hypot(a.x - bot.x, a.y - bot.y) - Math.hypot(b.x - bot.x, b.y - bot.y))[0];
      if (!target) continue;
      const dx = target.x - bot.x, dy = target.y - bot.y, d = Math.hypot(dx, dy) || 1;
      bot.x += dx / d * Math.min(d, .18); bot.y += dy / d * Math.min(d, .18);
    }
    for (const p of this.players.values()) {
      if (!p.connected || !p.alive) continue;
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
    const now = Date.now();
    const connected = [...this.players.values()].filter(player => player.connected);
    return { type: 'snapshot', tick: this.tick, serverTime: now, releaseIn: Math.max(0, this.releaseAt - now), roundIn: Math.max(0, this.roundEndsAt - now), skipVotes: this.votes.size, skipRequired: Math.ceil(connected.length * .75), players: connected.map(({ id, name, x, y, floorY, dir, alive, ack, ackTime }) => ({ id, name, x, y, floorY, dir, alive, ack, ackTime })), bots: this.bots.map(b => ({ ...b })) };
  }
}
