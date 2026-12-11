/**
 * Procedural Web Audio synthesizer for Court Pulse Tennis.
 * Produces crisp racket impacts, court bounces, net thuds, and crowd reactions.
 */
(function (global) {
  "use strict";

  class TennisAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuffer = null;
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      if (!this.noiseBuffer && this.ctx) {
        const sr = this.ctx.sampleRate;
        const len = Math.floor(sr * 1.5);
        const buf = this.ctx.createBuffer(1, len, sr);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      }
      return this.ctx;
    }

    setMuted(m) {
      this.muted = !!m;
    }

    playHit(power = 0.8, quality = "good", isSmash = false) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const p = Math.max(0.3, Math.min(1.5, power));

      // Tight stringbed thump
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isSmash ? "sawtooth" : "triangle";
      const baseFreq = quality === "perfect" ? 210 : 165;
      osc.frequency.setValueAtTime(baseFreq * (0.9 + p * 0.25), now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.11);

      gain.gain.setValueAtTime(0.38 * Math.min(1.2, p), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);

      // Crisp transient snap
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(isSmash ? 1800 : 1250, now);
        filter.Q.value = 1.4;

        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.28 * Math.min(1.25, p), now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

        src.connect(filter);
        filter.connect(nGain);
        nGain.connect(ctx.destination);
        src.start(now);
        src.stop(now + 0.08);
      }

      // Sweet-spot shimmer for PERFECT hits
      if (quality === "perfect" || isSmash) {
        const chime = ctx.createOscillator();
        const cGain = ctx.createGain();
        chime.type = "sine";
        chime.frequency.setValueAtTime(isSmash ? 880 : 660, now);
        chime.frequency.exponentialRampToValueAtTime(isSmash ? 1320 : 990, now + 0.12);
        cGain.gain.setValueAtTime(0.11, now);
        cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        chime.connect(cGain);
        cGain.connect(ctx.destination);
        chime.start(now);
        chime.stop(now + 0.16);
      }
    }

    playBounce(surface = "hard", speed = 1) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const freq = surface === "clay" ? 115 : surface === "grass" ? 130 : 155;
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.075);

      const vol = Math.max(0.06, Math.min(0.26, 0.16 * speed));
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    }

    playNet() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(95, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.18);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    }

    playWhistleCall(kind = "point") {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      const notes =
        kind === "win"
          ? [523.25, 659.25, 783.99, 1046.5]
          : kind === "fault"
          ? [310, 220]
          : kind === "point"
          ? [587.33, 783.99]
          : [440, 554.37];

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = kind === "fault" ? "sawtooth" : "triangle";
        const t = now + idx * 0.09;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(kind === "fault" ? 0.11 : 0.14, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    }

    playCrowd(intensity = 0.7) {
      const ctx = this.ensureContext();
      if (!ctx || !this.noiseBuffer) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(950, now);
      filter.Q.value = 0.7;

      const gain = ctx.createGain();
      const peak = 0.16 * Math.min(1.2, intensity);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 1.2);
    }
  }

  global.TennisAudio = new TennisAudio();
})(window);
