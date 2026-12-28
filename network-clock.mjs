export class NetworkClock {
  constructor({ sampleLimit = 8 } = {}) {
    this.sampleLimit = Math.max(1, sampleLimit | 0);
    this.samples = [];
    this.offsetMs = 0;
  }

  reset() { this.samples.length = 0; this.offsetMs = 0; }

  observe(clientSentAt, serverAt, clientReceivedAt = Date.now()) {
    if (![clientSentAt, serverAt, clientReceivedAt].every(Number.isFinite) || clientReceivedAt < clientSentAt) return null;
    const sample = {
      rttMs: clientReceivedAt - clientSentAt,
      offsetMs: serverAt - (clientSentAt + clientReceivedAt) / 2,
    };
    if (sample.rttMs > 5000) return null;
    this.samples.push(sample);
    if (this.samples.length > this.sampleLimit) this.samples.shift();
    const best = this.samples.reduce((a, b) => b.rttMs < a.rttMs ? b : a);
    this.offsetMs = best.offsetMs;
    return { ...sample, offsetMs: this.offsetMs };
  }

  serverNow(clientNow = Date.now()) { return Math.round(clientNow + this.offsetMs); }
}
