// Names and one-line descriptions for the game modes. Kept apart from modes.mjs
// because that file is pure rules and runs on the server, while this is display
// text that the translation layer can reach.
import {modeById, isTeamMode, describeSize} from './modes.mjs?v=20261207-shield';

// The Chinese string is the translation key, as everywhere else in this project.
const LABELS = {
  elim: {
    zh: '混战淘汰',
    en: 'Eliminations',
    blurb: {
      zh: '所有人驾驶 2 级机型，只有一次生命。最后幸存者获胜。',
      en: 'Everyone flies the tier 2 aircraft. One life only. Last pilot standing wins.',
    },
  },
  duel: {
    zh: '1v1 单挑',
    en: '1v1 duel',
    blurb: {
      zh: '两名飞行员，各一架飞机。谁先被击落谁就等下一轮。',
      en: 'Two pilots, one aircraft each. The first one down waits for the next round.',
    },
  },
  duo: {
    zh: '2v2 双人',
    en: '2v2 duo',
    blurb: {
      zh: '两人一队。队友不会误伤，击落计入队伍总分。',
      en: 'Two to a side. No friendly fire, and every kill counts for your team.',
    },
  },
  team10: {
    zh: '10v10 团队',
    en: '10v10 teams',
    blurb: {
      zh: '每队十架飞机，空位由 AI 补满。击落最多的队伍获胜。',
      en: 'Ten aircraft a side, with AI filling the empty seats. The higher score wins.',
    },
  },
  team20: {
    zh: '20v20 大战',
    en: '20v20 battle',
    blurb: {
      zh: '每队二十架飞机的大规模空战，空位由 AI 补满。',
      en: 'Twenty a side in a full-scale air battle, with AI filling the empty seats.',
    },
  },
  ffa: {
    zh: 'FFA 自由混战',
    en: 'FFA',
    blurb: {
      zh: '击落可升级至 5 级，允许重生。10 分钟内击落最多者获胜。',
      en: 'Respawn and progress up to tier 5. Most kills after 10 minutes wins.',
    },
  },
};

export function modeLabel(mode, say = (zh, en) => en) {
  const entry = LABELS[modeById(mode).id];
  return say(entry.zh, entry.en);
}

export function modeBlurb(mode, say = (zh, en) => en) {
  const entry = LABELS[modeById(mode).id];
  return say(entry.blurb.zh, entry.blurb.en);
}

// The small tag on the right of each card, e.g. "10 vs 10" or "24 aircraft".
export function modeTag(mode, say = (zh, en) => en) {
  const target = modeById(mode);
  if (isTeamMode(target)) return describeSize(target);
  return target.id === 'ffa'
    ? say('24 架 · 最高 5 级', '24 aircraft · tier 5 max')
    : say('24 架 · 2 级 · 一条命', '24 aircraft · tier 2 · one life');
}
