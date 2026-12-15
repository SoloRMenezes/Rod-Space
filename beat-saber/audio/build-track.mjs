// Original practice-run soundtrack for Beat Saber at Game Yard.
// 105 BPM, A minor, 6-beat intro + 44 beats of groove + ending. No samples or third-party audio.
// Usage: node build-track.mjs  (writes practice-run.wav next to this file; encode to mp3 with ffmpeg/lame)
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const SAMPLE_RATE = 44100, BPM = 105, BEAT = 60 / BPM, BEATS = 51, DURATION = BEATS * BEAT;
const FRAMES = Math.ceil(DURATION * SAMPLE_RATE);
const L = new Float32Array(FRAMES), R = new Float32Array(FRAMES);
const TAU = Math.PI * 2;

function add(sample, start, gain = 1, pan = 0) {
  const gl = gain * Math.cos((pan + 1) * Math.PI / 4), gr = gain * Math.sin((pan + 1) * Math.PI / 4);
  const i0 = Math.floor(start * SAMPLE_RATE);
  for (let i = 0; i < sample.length; i++) {
    const n = i0 + i; if (n < 0 || n >= FRAMES) continue;
    L[n] += sample[i] * gl * 1.4142; R[n] += sample[i] * gr * 1.4142;
  }
}
const env = (t, attack, decay) => (t < attack ? t / attack : Math.exp(-(t - attack) / decay));
const noise = () => Math.random() * 2 - 1;

function kick() {
  const len = Math.floor(.34 * SAMPLE_RATE), out = new Float32Array(len);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE, f = 46 + 130 * Math.exp(-t * 34);
    phase += TAU * f / SAMPLE_RATE;
    out[i] = Math.sin(phase) * env(t, .002, .115) + (t < .004 ? noise() * .3 : 0);
  }
  return out;
}
function hat(decay = .028, bright = 1) {
  const len = Math.floor((decay * 6 + .02) * SAMPLE_RATE), out = new Float32Array(len);
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE, x = noise(), hp = x - prev; prev = x; // crude highpass
    out[i] = (hp * .5 + x * .5) * env(t, .001, decay) * bright;
  }
  return out;
}
function snare() {
  const len = Math.floor(.26 * SAMPLE_RATE), out = new Float32Array(len);
  let lp = 0, prev = 0, phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE, x = noise();
    lp += (x - lp) * .35; const bp = lp - prev; prev = lp; // band emphasis
    phase += TAU * (185 + 70 * Math.exp(-t * 55)) / SAMPLE_RATE;
    out[i] = bp * env(t, .001, .075) * 2.2 + Math.sin(phase) * env(t, .002, .055) * .55;
  }
  return out;
}
function tone(freq, duration, { type = 'saw', cutoff = 1800, resonance = .2, attack = .004, decay = .11, detune = 0 } = {}) {
  const len = Math.floor(duration * SAMPLE_RATE), out = new Float32Array(len);
  let phase = 0, low = 0, band = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE; phase += TAU * freq * Math.pow(2, detune / 1200) / SAMPLE_RATE;
    let x;
    if (type === 'saw') { let p = (phase / TAU) % 1; x = 2 * p - 1; }
    else if (type === 'square') x = Math.sin(phase) > 0 ? .8 : -.8;
    else if (type === 'tri') { let p = (phase / TAU) % 1; x = p < .5 ? p * 4 - 1 : 3 - p * 4; }
    else x = Math.sin(phase);
    // state-variable lowpass for a warm synth timbre
    const f = 2 * Math.sin(Math.PI * Math.min(cutoff, SAMPLE_RATE * .42) / SAMPLE_RATE);
    low += f * band; const high = x - low - resonance * band; band += f * high;
    out[i] = (low * .75 + x * .25) * env(t, attack, decay) * (t > duration - .01 ? (duration - t) / .01 : 1);
  }
  return out;
}
function pluck(freq, gain, pan, when, opts = {}) {
  add(tone(freq, opts.dur || .5, { type: 'tri', cutoff: 3200, attack: .003, decay: .14 }), when, gain, pan);
  add(tone(freq * 2, opts.dur || .38, { type: 'saw', cutoff: 4200, attack: .002, decay: .06 }), when, gain * .32, pan);
}
function bass(freq, when, gain = .5, len = .3) {
  add(tone(freq, len, { type: 'saw', cutoff: 260, attack: .004, decay: .2, resonance: .35 }), when, gain, 0);
  add(tone(freq, len, { type: 'sq' === 'sq' ? 'square' : 'square', cutoff: 200, attack: .004, decay: .16 }), when, gain * .35, 0);
}

const KICK = kick(), HAT = hat(.026), HAT_OPEN = hat(.12), SNARE = snare();
const chords = [
  { root: 55.0, notes: [220.0, 261.63, 329.63] },        // Am
  { root: 43.65, notes: [174.61, 220.0, 261.63] },       // F
  { root: 65.41, notes: [261.63, 329.63, 392.0] },       // C
  { root: 49.0, notes: [196.0, 246.94, 293.66] },        // G
];
const chordAt = (beat) => chords[Math.floor(Math.max(0, beat) / 4) % 4];
const scale = [440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
const melodyPattern = [3, 4, 5, 4, 2, 3, 5, 7, 5, 4, 3, 2, 4, 5, 6, 5, 3, 4, 2, 3, 4, 5];

// Intro (beats 0-6): filtered arp, hats and a riser into the groove.
for (let step = 0; step < 24; step++) {
  const beat = step * .25, c = chordAt(beat);
  const note = c.notes[step % 3] * 2;
  add(tone(note, .16, { type: 'tri', cutoff: 1200 + step * 190, attack: .002, decay: .07 }), beat * BEAT, .12 + step * .004, step % 2 ? .35 : -.35);
}
for (let b = 0; b < 6; b++) {
  add(HAT, b * BEAT, b < 4 ? .12 : .2, .15);
  add(HAT, (b + .5) * BEAT, b < 4 ? .07 : .14, -.2);
  if (b >= 4) add(KICK, b * BEAT, .55);
}
// Riser over the last two intro beats.
{
  const len = Math.floor(2 * BEAT * SAMPLE_RATE), buf = new Float32Array(len); let lp = 0;
  for (let i = 0; i < len; i++) { const t = i / len; const x = noise(); lp += (x - lp) * (.02 + t * .55); buf[i] = lp * t * t; }
  add(buf, 4 * BEAT, .3, 0);
}

// Groove from beat 6 to the final held chord.
for (let beat = 6; beat < 50; beat++) {
  const c = chordAt(beat), when = beat * BEAT;
  add(KICK, when, .92, 0);
  add(HAT, (beat + .5) * BEAT, .2, .22);
  if (beat % 4 === 1 || beat % 4 === 3) add(SNARE, when, .5, -.08);
  // Eighth-note bass pulse
  for (let e = 0; e < 2; e++) {
    const f = e === 0 ? c.root : c.root * 2;
    bass(f, (beat + e * .5) * BEAT, e === 0 ? .46 : .34, .25);
  }
  // Sixteenth-note arpeggio
  for (let s = 0; s < 4; s++) {
    const idx = (beat * 4 + s) % 6, octave = idx >= 3 ? 2 : 1;
    const note = c.notes[idx % 3] * octave;
    add(tone(note, .16, { type: 'tri', cutoff: 2400, attack: .002, decay: .055 }), (beat + s * .25) * BEAT, s % 2 ? .085 : .11, s % 2 ? .3 : -.3);
  }
}
// Lead hook on the two-beat note grid (matches the 22 practice blocks at beats 8..50).
for (let i = 0; i < 22; i++) {
  const noteBeat = 8 + i * 2, when = noteBeat * BEAT, note = scale[melodyPattern[i] % scale.length];
  pluck(note, .3, i % 2 ? .18 : -.18, when, { dur: .42 });
  pluck(note, .1, i % 2 ? -.3 : .3, when + BEAT * .75, { dur: .3 });
  pluck(note, .055, i % 2 ? .3 : -.3, when + BEAT * 1.5, { dur: .3 });
}
// Ending: held Am chord + kick/hat tail from beat 50.
add(KICK, 50 * BEAT, 1, 0);
for (const [i, f] of [55.0, 220.0, 261.63, 329.63, 440.0].entries()) {
  add(tone(f, 1.6, { type: i ? 'tri' : 'saw', cutoff: 1500, attack: .01, decay: .7 }), 50 * BEAT, i ? .16 : .4, (i - 2) * .25);
}
for (let b = 0; b < 4; b++) { add(HAT, (50 + b * .5) * BEAT, .16 * (1 - b / 5), .2); }
add(SNARE, 51 * BEAT, .3, 0);

// Master: gentle highpass on the mix, soft-clip, fade out, normalize.
let peak = 0, hpL = 0, hpR = 0, pxL = 0, pxR = 0;
for (let i = 0; i < FRAMES; i++) {
  const t = i / SAMPLE_RATE, fade = t > DURATION - 1.0 ? Math.max(0, (DURATION - t) / 1.0) : 1;
  const a = L[i], b = R[i]; hpL = .996 * (hpL + a - pxL); pxL = a; hpR = .996 * (hpR + b - pxR); pxR = b;
  L[i] = Math.tanh(hpL * .9) * fade; R[i] = Math.tanh(hpR * .9) * fade;
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const norm = .92 / (peak || 1), pcm = Buffer.alloc(44 + FRAMES * 4);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + FRAMES * 4, 4); pcm.write('WAVE', 8); pcm.write('fmt ', 12);
pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22); pcm.writeUInt32LE(SAMPLE_RATE, 24);
pcm.writeUInt32LE(SAMPLE_RATE * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(FRAMES * 4, 40);
for (let i = 0; i < FRAMES; i++) {
  pcm.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(L[i] * norm * 32767))), 44 + i * 4);
  pcm.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(R[i] * norm * 32767))), 46 + i * 4);
}
const out = join(dirname(fileURLToPath(import.meta.url)), 'practice-run.wav');
writeFileSync(out, pcm);
console.log(`Wrote ${out} · ${DURATION.toFixed(2)}s · 105 BPM · peak ${peak.toFixed(2)}`);
