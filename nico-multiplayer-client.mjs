import { NetworkClock } from './network-clock.mjs';

const MAX_PREDICTED_STEP = 4.2 * 0.05 + 0.08;

export function interpolateSnapshots(a, b, t) {
  if (!a) return b;
  if (!b) return a;
  const f = Math.max(0, Math.min(1, t));
  return { ...b, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f,
    floorY: a.floorY + (b.floorY - a.floorY) * f,
    dir: a.dir + Math.atan2(Math.sin(b.dir - a.dir), Math.cos(b.dir - a.dir)) * f };
}

export function reconcilePosition(authoritative, pending, maxStep = MAX_PREDICTED_STEP) {
  if (!authoritative) return null;
  let x = authoritative.x, y = authoritative.y;
  let floorY = authoritative.floorY, dir = authoritative.dir, alive = authoritative.alive;
  const remaining = [...pending].filter(input => input.seq > (authoritative.ack || 0)).sort((a, b) => a.seq - b.seq);
  for (const input of remaining) {
    const dx = input.x - x, dy = input.y - y, distance = Math.hypot(dx, dy);
    const scale = distance > maxStep ? maxStep / distance : 1;
    x += dx * scale;
    y += dy * scale;
    floorY = input.floorY;
    dir = input.dir;
    alive = input.alive;
  }
  return { ...authoritative, x, y, floorY, dir, alive, pending: remaining };
}

export class NicoWebSocketClient {
  constructor({ url, room, map, name, botCount = 4, onSnapshot = () => {}, onJoined = () => {}, onReconnected = () => {}, onReconnecting = () => {}, onClose = () => {}, WebSocketClass = globalThis.WebSocket, setTimeoutFn = setTimeout, clearTimeoutFn = clearTimeout }) {
    this.url = url; this.room = room; this.map = map; this.name = name; this.botCount = botCount;
    this.onSnapshot = onSnapshot; this.onJoined = onJoined; this.onReconnected = onReconnected;
    this.onReconnecting = onReconnecting; this.onClose = onClose;
    this.WebSocketClass = WebSocketClass; this.setTimeoutFn = setTimeoutFn; this.clearTimeoutFn = clearTimeoutFn;
    this.seq = 0; this.pending = []; this.clock = new NetworkClock(); this.offset = 0;
    this.hasJoined = false; this.closed = false; this.closeNotified = false; this.reconnectAttempt = 0;
  }
  connect() {
    this.closed = false;
    this.openSocket();
    return this;
  }
  openSocket() {
    if (this.closed) return;
    const url = new URL(this.url);
    url.searchParams.set('game', 'nicos-nextbots'); url.searchParams.set('room', this.room); url.searchParams.set('map', this.map); url.searchParams.set('bots', String(this.botCount));
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = this.socket = new this.WebSocketClass(url);
    socket.addEventListener('open', () => {
      this.joinSentAt = Date.now();
      socket.send(JSON.stringify({ type: 'join', name: this.name, resumeToken: this.resumeToken || undefined, clientTime: this.joinSentAt }));
    });
    socket.addEventListener('message', event => {
      if (socket !== this.socket) return;
      let packet; try { packet = JSON.parse(event.data); } catch { return; }
      if (packet.type === 'joined') {
        const resumed = this.hasJoined;
        if (resumed) this.clock.reset();
        this.id = packet.id; this.resumeToken = packet.resumeToken || this.resumeToken;
        if (Number.isFinite(packet.serverTime) && Number.isFinite(packet.clientTime)) this.clock.observe(packet.clientTime, packet.serverTime);
        this.hasJoined = true; this.reconnectAttempt = 0;
        this.ping();
        if (resumed) {
          const newestPending = this.pending.at(-1);
          if (newestPending && newestPending.seq > (this.authoritative?.ack || 0)) socket.send(JSON.stringify(newestPending));
          this.onReconnected(packet);
        } else this.onJoined(packet);
      }
      if (packet.type === 'snapshot') {
        const self = packet.players.find(p => p.id === this.id);
        if (self) this.authoritative = self;
        this.pending = this.pending.filter(input => input.seq > (self?.ack || 0));
        this.prediction = self ? reconcilePosition(self, this.pending) : null;
        this.onSnapshot(packet);
      }
      if (packet.type === 'pong') {
        this.clock.observe(packet.clientTime, packet.serverTime, Date.now());
        this.offset = this.clock.offsetMs;
      }
    });
    socket.addEventListener('close', event => {
      if (socket !== this.socket) return;
      if (this.closed) { this.notifyClosed(event); return; }
      this.scheduleReconnect(event);
    });
    socket.addEventListener('error', () => {});
  }
  scheduleReconnect(event) {
    this.reconnectAttempt++;
    const delay = Math.min(8000, 400 * (2 ** Math.min(this.reconnectAttempt - 1, 5)));
    this.onReconnecting({ attempt: this.reconnectAttempt, delay, event });
    this.reconnectTimer = this.setTimeoutFn(() => { this.reconnectTimer = null; this.openSocket(); }, delay);
  }
  notifyClosed(event) {
    if (this.closeNotified) return;
    this.closeNotified = true;
    this.onClose(event);
  }
  ping() {
    if (this.socket?.readyState !== 1) return;
    const clientTime = Date.now();
    this.socket.send(JSON.stringify({ type: 'ping', clientTime }));
  }
  sendState(state) {
    if (this.closed) return;
    const packet = { type: 'input', ...state, seq: ++this.seq, clientTime: this.clock.serverNow() };
    if (this.socket?.readyState !== 1) { this.pending = [packet]; return; }
    this.pending.push(packet); if (this.pending.length > 32) this.pending.shift();
    this.socket.send(JSON.stringify(packet));
  }
  respawn(state) { this.sendState({ ...state, action: 'respawn' }); }
  send(type) { if (type === 'skip-vote' && this.socket?.readyState === 1) this.socket.send(JSON.stringify({ type: 'action', action: 'skip-vote' })); }
  predictionFor(authoritative = this.authoritative) {
    return authoritative ? reconcilePosition(authoritative, this.pending) : null;
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    if (this.reconnectTimer !== null) this.clearTimeoutFn(this.reconnectTimer);
    this.reconnectTimer = null;
    if (this.socket && this.socket.readyState < 2) this.socket.close(1000, 'client closed');
    else this.notifyClosed();
  }
}
