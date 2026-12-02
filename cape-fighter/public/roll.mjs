// Full 360° roll maneuver, kept separate from the render loop so it can be
// tested without a browser.
//
// The roll is driven by elapsed time, not by accumulating per-frame deltas.
// That matters because the old version measured its own progress from the bank
// angle, so any drift or clamping from the simulation fed back into the
// maneuver and it could stall partway over.

// A full circle should feel weighted: light fighters snap round, heavy ones
// take noticeably longer. Values are clamped to stay flyable.
export function rollDuration(rollRate) {
  return Math.min(2.2, Math.max(0.85, (Math.PI * 2) / Math.max(rollRate, 0.1)));
}

export function startRoll({base, direction, rate}) {
  return {base, direction, elapsed: 0, duration: rollDuration(rate)};
}

// Advances one frame and returns the new maneuver (null when finished) plus the
// bank angle to display.
export function rollStep(maneuver, dt, rate) {
  const m = {...maneuver, elapsed: maneuver.elapsed + dt};
  const t = Math.min(1, m.elapsed / m.duration);
  // Smoothstep: gentle off the wing, fast through the inverted section, gentle
  // again as it rolls out.
  const eased = t * t * (3 - 2 * t);
  const bank = m.base + eased * Math.PI * 2 * m.direction;
  if (t >= 1) return {maneuver: null, bank: m.base};
  return {maneuver: m, bank};
}

// Wraps into the -PI..PI range the simulation expects.
export function wrapBank(bank) {
  return Math.atan2(Math.sin(bank), Math.cos(bank));
}
