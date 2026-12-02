// Round schedule for the shared airspace.
//
// A round runs for 20 minutes. When it ends everyone is reset to tier 1, and a
// 1-minute window opens during which anyone can join. That window closes for
// the next 20 minutes — the round itself — so the airspace is locked to the
// players who joined in the window. This is the basis for running several
// airspaces side by side later: each one can be at a different point in its
// cycle.

export const ROUND_MS = 20 * 60 * 1000;
export const JOIN_WINDOW_MS = 60 * 1000;
export const CYCLE_MS = ROUND_MS + JOIN_WINDOW_MS;

// A timing set, so a server can shorten the cycle for local play without the
// rules changing. The defaults are the real schedule: 20 minutes of flight and
// a 1-minute window to join.
export function timing({roundMs = ROUND_MS, joinMs = JOIN_WINDOW_MS} = {}) {
  return {roundMs, joinMs, cycleMs: roundMs + joinMs};
}
export const DEFAULT_TIMING = timing();

// Normalises the optional timing argument, so every helper below can be called
// with or without an explicit schedule.
const schedule = of => of && Number.isFinite(of.cycleMs) ? of : DEFAULT_TIMING;

// Phase names, in cycle order.
export const JOINING = 'joining';
export const FLYING = 'flying';

// A cycle starts with the join window, then the round.
export function phaseAt(elapsed, of = DEFAULT_TIMING) {
  const {joinMs, cycleMs} = schedule(of);
  const into = ((elapsed % cycleMs) + cycleMs) % cycleMs;
  if (into < joinMs) {
    return {phase: JOINING, msLeft: joinMs - into, cycle: Math.floor(elapsed / cycleMs)};
  }
  return {phase: FLYING, msLeft: cycleMs - into, cycle: Math.floor(elapsed / cycleMs)};
}

export const canJoin = (elapsed, of = DEFAULT_TIMING) => phaseAt(elapsed, of).phase === JOINING;

// Called on every tick. `previous` is the phase before this tick, so a reset
// happens exactly once, on the joining -> flying boundary is not enough: the
// round ends when flying rolls over into a fresh joining window.
export function roundEnded(previousElapsed, elapsed, of = DEFAULT_TIMING) {
  const {cycleMs} = schedule(of);
  return Math.floor(previousElapsed / cycleMs) !== Math.floor(elapsed / cycleMs);
}

// Human-readable state, sent to clients with the snapshot.
export function describe(elapsed, of = DEFAULT_TIMING) {
  const {roundMs, joinMs, cycleMs} = schedule(of);
  const {phase, msLeft, cycle} = phaseAt(elapsed, {roundMs, joinMs, cycleMs});
  return {
    phase,
    round: cycle + 1,
    msLeft,
    cycleMs,
    joinMs,
    roundMs,
  };
}

// m:ss for the HUD. Rounds are short enough that minutes and seconds are all a
// pilot needs; rounding up means the display never reads 0:00 while time is
// still on the clock.
export function formatCountdown(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
}

// Fills the HUD line for a round description. `say` is the translation helper so
// this file stays free of language imports and can be unit tested.
export function hudText(state, left, say) {
  if (!state || !Number.isFinite(left)) return '';
  const time = formatCountdown(left);
  const round = String(state.round ?? '');
  return state.phase === JOINING
    ? say('第 {round} 轮 · 加入开放 {time}', 'Round {round} · join {time}')
      .replace('{round}', round).replace('{time}', time)
    : say('第 {round} 轮 · 剩余 {time}', 'Round {round} · {time} left')
      .replace('{round}', round).replace('{time}', time);
}

// Message shown when a pilot tries to join while a round is in progress.
export function closedText(state, say) {
  const time = formatCountdown(state?.msLeft ?? 0);
  return say('本轮已关闭 · 下一轮 {time} 后开放', 'This round is closed · next join in {time}')
    .replace('{time}', time);
}

// The mode picker can be opened before a pilot joins, so use the public status
// clock and describe either the upcoming join window or the match start.
export function modeCountdownText(state, left, say) {
  if (!state || !Number.isFinite(left)) return '';
  const time = formatCountdown(left);
  return state.phase === JOINING
    ? say('加入窗口已开放 · 和朋友的比赛还有 {time} 开始', 'Join your friends now · match starts in {time}')
      .replace('{time}', time)
    : say('和朋友的下一场比赛开放加入还有 {time}', 'Next match with your friends opens for joining in {time}')
      .replace('{time}', time);
}

// Message shown when a round ends and everyone drops back to tier 1.
export function resetText(state, say) {
  return say('第 {round} 轮结束 · 所有机型回到 1 级', 'Round {round} over · everyone back to tier 1')
    .replace('{round}', String(state?.round ?? ''));
}
