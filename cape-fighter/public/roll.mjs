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

// Presentation-only bank smoothing; the authoritative flight pose is untouched.
// A deliberate, mostly horizontal flick triggers a single full roll.
export function swipeRoll(previous,dx,dy,now){
 const stale=!previous||now-previous.last>100||now-previous.start>200;
 const opposite=previous&&Math.sign(dx)&&Math.sign(previous.x)&&Math.sign(dx)!==Math.sign(previous.x);
 const s=stale||opposite?{x:0,y:0,start:now,last:now}:{...previous};
 s.x+=dx;s.y+=Math.abs(dy);s.last=now;
 const direction=Math.abs(s.x)>=115&&Math.abs(s.x)>s.y*2.2? -Math.sign(s.x):0;
 return {state:direction?null:s,direction};
}
export function visualBank(previous,target,dt,special=false){
 if(special||!Number.isFinite(previous))return target;
 const error=wrapBank(target-previous),limit=1.35*Math.max(0,dt);
 const step=Math.max(-limit,Math.min(limit,error*(-Math.expm1(-6*dt))));
 return wrapBank(previous+step);
}
