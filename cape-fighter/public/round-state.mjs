// Round bookkeeping for the shared airspace: who is allowed in, and what happens
// when a round ends and everybody goes back to tier 1.
import {resetRound} from './sim.mjs';
import {describe, phaseAt, roundEnded, JOINING, DEFAULT_TIMING} from './rounds.mjs';

// The per-plane reset lives in sim.mjs next to the other state helpers, so the
// server and any future airspace instance behave identically.
export const resetPlane = resetRound;

export class RoundClock {
  // `elapsed` is milliseconds since the airspace started, or a supplied clock
  // reading; keeping it injectable makes the reset boundary testable.
  constructor({startedAt = Date.now(), now = () => Date.now(), timing = DEFAULT_TIMING} = {}) {
    this.startedAt = startedAt;
    this.now = now;
    // A shortened cycle for local play changes nothing about the rules, only
    // how long each phase lasts.
    this.timing = timing;
  }

  get elapsed() {
    return this.now() - this.startedAt;
  }

  get state() {
    return describe(this.elapsed, this.timing);
  }

  get joining() {
    return phaseAt(this.elapsed, this.timing).phase === JOINING;
  }
}

// Decides whether a player may enter. During the join window anyone can; during
// the round only a resume of an existing seat is allowed.
export function joinAllowed(clock, {resuming} = {}) {
  if (resuming) return {ok: true};
  if (clock.joining) return {ok: true};
  const {msLeft} = phaseAt(clock.elapsed, clock.timing);
  return {ok: false, msLeft};
}

// Returns true when this tick crossed the end of a round, and resets every plane
// if so.
// Resets every plane in one arena, or every arena passed in an array, so several
// modes can share a single round boundary.
export function advanceRound(clock, arena, previousElapsed, alsoArenas = []) {
  if (!roundEnded(previousElapsed, clock.elapsed, clock.timing)) return false;
  for (const target of [arena, ...alsoArenas]) {
    if (!target) continue;
    for (const plane of Object.values(target.planes)) resetPlane(plane);
  }
  return true;
}
