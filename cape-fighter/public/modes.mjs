// Game modes for the shared airspace.
//
// Every mode is the same simulation with different seating: how many humans fit,
// how many aircraft each side fields, whether sides exist at all, and whether a
// pilot keeps progressing up the tiers. Keeping this as plain data means the
// server, the join screen and the tests all read the same numbers.

export const MODES = [
  {
    id: 'elim',
    // Existing public airspace: everybody against everybody, tier progression on.
    teamSize: 0,
    bots: 24,
    progression: true,
  },
  {
    id: 'ffa',
    // Free-for-all with no tiers: everyone flies the same aircraft and only
    // eliminations count, so nobody is outclassed by a higher-tier plane.
    teamSize: 0,
    bots: 24,
    progression: false,
    flatLevel: 1,
  },
  {
    id: 'duel',
    // 1v1. One human per side; a bot holds the other seat until someone takes it.
    teamSize: 1,
    bots: 0,
    progression: true,
  },
  {
    id: 'duo',
    // 2v2.
    teamSize: 2,
    bots: 0,
    progression: true,
  },
  {
    id: 'team10',
    // 10v10.
    teamSize: 10,
    bots: 0,
    progression: true,
  },
  {
    id: 'team20',
    // 20v20.
    teamSize: 20,
    bots: 0,
    progression: true,
  },
];

export const TEAMS = ['red', 'blue'];

export const modeById = id => MODES.find(m => m.id === id) ?? MODES[0];

export const isTeamMode = mode => mode.teamSize > 0;

// Humans a mode can hold at once.
export const humanCapacity = mode => isTeamMode(mode) ? mode.teamSize * 2 : 40;

// Total aircraft on the field, bots included.
export const fieldSize = mode => isTeamMode(mode) ? mode.teamSize * 2 : mode.bots;

// How many bots are needed to fill the field, given how many humans are seated
// on each side. Bots fill the gaps, so one human in a 10v10 gets nine bot
// teammates and ten bot opponents.
export function botFill(mode, humans = {red: 0, blue: 0}) {
  if (!isTeamMode(mode)) return Math.max(0, mode.bots - (humans.red + humans.blue));
  return {
    red: Math.max(0, mode.teamSize - humans.red),
    blue: Math.max(0, mode.teamSize - humans.blue),
  };
}

// Picks the side a new pilot joins: the emptier one, so a 10v10 stays balanced.
// Ties go to red so the first pilot always lands somewhere predictable.
export function pickTeam(mode, humans = {red: 0, blue: 0}) {
  if (!isTeamMode(mode)) return null;
  return (humans.blue ?? 0) < (humans.red ?? 0) ? 'blue' : 'red';
}

// The other side. Used for spawn separation and for scoring.
export const opposingTeam = team => team === 'red' ? 'blue' : 'red';

// Whether two aircraft are on the same side. A mode without teams has no
// teammates, so this is always false there.
export function sameTeam(a, b) {
  return Boolean(a?.team && b?.team && a.team === b.team);
}

// A short line for the join screen, e.g. "10 vs 10".
export function describeSize(mode) {
  if (!isTeamMode(mode)) return mode.id === 'ffa' ? 'FFA · 24' : 'FFA · 24';
  return mode.teamSize + ' vs ' + mode.teamSize;
}
