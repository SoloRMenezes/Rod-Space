import {solarPosition} from './sun.mjs';

const daySeconds = 720;
const startMinute = 6 * 60 + 50;
const phases = [
  {mode:'clear', seconds:64, clouds:.13, rain:0, fog:0, wind:.24, storm:0},
  {mode:'cloudy', seconds:68, clouds:.68, rain:0, fog:.06, wind:.43, storm:0},
  {mode:'rain', seconds:55, clouds:.92, rain:.83, fog:.28, wind:.60, storm:0},
  {mode:'storm', seconds:76, clouds:1, rain:1.28, fog:.46, wind:1, storm:1},
  {mode:'denseFog', seconds:73, clouds:.56, rain:0, fog:1.16, wind:.14, storm:0},
  {mode:'clear', seconds:92, clouds:.11, rain:0, fog:0, wind:.25, storm:0},
];
const weatherSeconds = phases.reduce((total, phase) => total + phase.seconds, 0);
const stormStart = phases.slice(0, phases.findIndex(phase => phase.mode === 'storm')).reduce((t,p) => t + p.seconds, 0);
const strikes = [5, 13, 26, 37, 44, 57, 68];
const mix = (a, b, amount) => a + (b - a) * amount;

export function smoothstep(from, to, value) {
  const amount = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return amount * amount * (3 - 2 * amount);
}

function hash(value) {
  let bits = Math.imul(value, 1597334677);
  bits = Math.imul(bits ^ bits >>> 16, 2246822519);
  return (bits >>> 0) / 4294967296;
}

function lightningAt(seconds, weatherOffset) {
  const slot = strikes.findLastIndex(offset => weatherOffset >= stormStart + offset);
  if (slot < 0) return null;
  const cycle = Math.floor(seconds / weatherSeconds);
  const t = cycle * weatherSeconds + stormStart + strikes[slot];
  const age = seconds - t;
  if (age > 2) return null;
  const seed = cycle * 31 + slot * 379 + 23;
  const first = Math.max(0, 1 - age / .23) ** 2;
  const pulse = first + .32 * Math.max(0, 1 - Math.abs(age - .31) / .085);
  return {
    t, seed, pulse,
    x: 1450 + hash(seed) * 5400,
    y: 1420 + hash(seed + 1) * 740,
    z: -7200 + hash(seed + 2) * 13000,
  };
}

export function environmentAt(seconds) {
  const minutes = (startMinute + (seconds % daySeconds) / daySeconds * 1440) % 1440;
  const weatherOffset = seconds % weatherSeconds;
  let offset = weatherOffset, index = 0;
  while (offset >= phases[index].seconds) offset -= phases[index++].seconds;
  const phase = phases[index], next = phases[(index + 1) % phases.length];
  const blend = smoothstep(phase.seconds - 18, phase.seconds, offset);
  const clouds = mix(phase.clouds, next.clouds, blend);
  const sun = solarPosition(minutes), storm = mix(phase.storm, next.storm, blend);
  const goldenHour = smoothstep(-.10,.07,sun.y) * (1-smoothstep(.15,.43,sun.y)) * (1-clouds*.84);
  const nightMinute=(minutes+240)%1440;
  const moonless=smoothstep(185,240,nightMinute)*(1-smoothstep(420,472,nightMinute))*(1-smoothstep(-.26,-.13,sun.y));
  const gust = .5 + .28 * Math.sin(seconds * .57) + .22 * Math.sin(seconds * .29 + 1.3);
  return {
    minutes, mode: blend < .5 ? phase.mode : next.mode,
    clouds, sun, goldenHour, storm, moonless, nightLight:1-.60*moonless, rain: mix(phase.rain, next.rain, blend),
    fog: mix(phase.fog, next.fog, blend),
    wind: mix(phase.wind, next.wind, blend) + storm * .27 * gust,
    lightning: lightningAt(seconds, weatherOffset),
    daylight: smoothstep(-.22, .22, sun.y),
    twilight: 1 - smoothstep(.015, .42, Math.abs(sun.y)),
    direct: smoothstep(-.045, .18, sun.y) * (1 - .81 * clouds) * (1 - .36 * storm),
  };
}

export function airspaceTime(minutes) {
  const whole = Math.floor(minutes);
  return String(Math.floor(whole / 60)).padStart(2, '0') + ':' + String(whole % 60).padStart(2, '0');
}
