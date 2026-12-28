export function interpolateSnapshots(a, b, t) {
  if (!a) return b;
  if (!b) return a;
  const f = Math.max(0, Math.min(1, t));
  return { ...b, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f,
    floorY: a.floorY + (b.floorY - a.floorY) * f,
    dir: a.dir + Math.atan2(Math.sin(b.dir - a.dir), Math.cos(b.dir - a.dir)) * f };
}

export function reconcilePosition(authoritative, pending) {
  const newest = pending.at(-1);
  if (!newest) return { x: authoritative.x, y: authoritative.y, pending: [] };
  return { x: newest.x, y: newest.y, pending };
}

export class NicoWebSocketClient {
  constructor({ url, room, map, name, botCount = 4, onSnapshot = () => {}, onJoined = () => {}, onClose = () => {}, WebSocketClass = globalThis.WebSocket }) {
    this.url = url; this.room = room; this.map = map; this.name = name; this.botCount = botCount;
    this.onSnapshot = onSnapshot; this.onJoined = onJoined; this.onClose = onClose;
    this.WebSocketClass = WebSocketClass; this.seq = 0; this.pending = []; this.offset = 0;
  }
  connect() {
    const url = new URL(this.url);
    url.searchParams.set('game', 'nicos-nextbots'); url.searchParams.set('room', this.room); url.searchParams.set('map', this.map); url.searchParams.set('bots', String(this.botCount));
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    this.socket = new this.WebSocketClass(url);
    this.socket.addEventListener('open', () => this.socket.send(JSON.stringify({ type: 'join', name: this.name })));
    this.socket.addEventListener('message', event => {
      let packet; try { packet = JSON.parse(event.data); } catch { return; }
      if (packet.type === 'joined') { this.id = packet.id; this.ping(); this.onJoined(packet); }
      if (packet.type === 'snapshot') {
        const self = packet.players.find(p => p.id === this.id);
        if (self) this.authoritative = self;
        this.pending = this.pending.filter(input => input.seq > (self?.ack || 0));
        this.prediction = self ? reconcilePosition(self, this.pending) : null;
        this.onSnapshot(packet);
      }
      if (packet.type === 'pong') this.offset = packet.serverTime - (packet.clientTime + (Date.now() - packet.clientTime) / 2);
    });
    this.socket.addEventListener('close', this.onClose);
    return this;
  }
  ping() { if (this.socket?.readyState === 1) this.socket.send(JSON.stringify({ type: 'ping', clientTime: Date.now() })); }
  sendState(state) {
    if (this.socket?.readyState !== 1) return;
    const packet = { type: 'input', seq: ++this.seq, clientTime: Date.now() + this.offset, ...state };
    this.pending.push(packet); if (this.pending.length > 32) this.pending.shift();
    this.socket.send(JSON.stringify(packet));
  }
  respawn(state) { this.sendState({ ...state, action: 'respawn' }); }
  send(type) { if (type === 'skip-vote' && this.socket?.readyState === 1) this.socket.send(JSON.stringify({ type: 'action', action: 'skip-vote' })); }
  predictionFor(authoritative = this.authoritative) {
    return authoritative ? reconcilePosition(authoritative, this.pending) : null;
  }
  close() { this.socket?.close(); }
}
