// Names and one-line descriptions for the game modes. Kept apart from modes.mjs
// because that file is pure rules and runs on the server, while this is display
// text that the translation layer can reach.
import {modeById, isTeamMode, describeSize} from './modes.mjs';

// The Chinese string is the translation key, as everywhere else in this project.
const LABELS = {
  elim: {
    zh: '混战淘汰',
    en: 'Eliminations',
    blurb: {
      zh: '所有人自由交战，击落最多的飞行员领先。机型会随击落升级。',
      en: 'Everyone for themselves. Most eliminations leads. Your aircraft tiers up as you score.',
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
      zh: '全员同一机型，没有等级差距。只算击落，纯拼操作。',
      en: 'Everyone flies the same aircraft with no tier spread. Eliminations only, pure skill.',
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
    ? say('24 架 · 无等级', '24 aircraft · no tiers')
    : say('24 架 · 有等级', '24 aircraft · tiers');
}
