// Language coverage: every translatable string must resolve in all three
// languages, and the two translations must cover the same set of concepts.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {portuguese} from '../public/language-pt.mjs';

const here = new URL('..', import.meta.url).pathname;
const languageSrc = readFileSync(here + 'public/language.mjs', 'utf8');

// Pull the `english` map out of language.mjs without importing it (importing
// would touch localStorage).
const english = {};
const start = languageSrc.indexOf('const english = {');
const end = languageSrc.indexOf('\n};', start);
for (const m of languageSrc.slice(start, end).matchAll(/'((?:[^'\\]|\\.)*)':\s*'((?:[^'\\]|\\.)*)'/g)) {
  english[m[1].replace(/\\'/g, "'")] = m[2].replace(/\\'/g, "'");
}

test('the English map parsed at all', () => {
  assert.ok(Object.keys(english).length > 250, `only ${Object.keys(english).length} English strings`);
});

test('every English string has a Portuguese translation', () => {
  const missing = Object.keys(english).filter(key => !portuguese[key]);
  assert.deepEqual(missing, [], `missing Portuguese for: ${missing.slice(0, 10).join(' | ')}`);
});

test('no Portuguese entry is left as its English placeholder', () => {
  // Cheap but effective: identical long strings are almost always unfilled.
  const unfilled = Object.entries(english)
    .filter(([key, en]) => portuguese[key] === en && en.length > 18)
    .map(([, en]) => en);
  assert.deepEqual(unfilled, [], `still English: ${unfilled.slice(0, 5).join(' | ')}`);
});

test('Portuguese entries are actually Portuguese', () => {
  // A handful of strings are intentionally shared (model codes, "Cape Fighter",
  // the map scale). Everything else should contain Portuguese-only signals.
  const shared = new Set(['Cape Fighter', 'N ↑　18 × 18 km']);
  const suspicious = [];
  for (const [key, pt] of Object.entries(portuguese)) {
    // `key` is the Chinese source; skip the few strings kept as-is.
    if (shared.has(pt) || shared.has(key)) continue;
    if (!/[a-zà-ú]/i.test(pt)) continue;
    // English-only words that should not survive a translation.
    if (/\b(the|and|with|your|from|aircraft|fighter|speed|press|hold)\b/i.test(pt)) {
      suspicious.push(`${english[key]} -> ${pt}`);
    }
  }
  assert.deepEqual(suspicious, [], suspicious.slice(0, 5).join('\n'));
});

test('UI strings in index.html are all covered', () => {
  const html = readFileSync(here + 'public/index.html', 'utf8');
  const missing = [];
  for (const m of html.matchAll(/<([a-z0-9]+)\b[^>]*data-english="([^"]*)"[^>]*>([^<]*)</g)) {
    const zh = m[3].trim();
    if (!zh) continue;
    if (!portuguese[zh]) missing.push(zh + ' (' + m[2] + ')');
  }
  assert.deepEqual(missing, [], `untranslated UI: ${missing.slice(0, 10).join(' | ')}`);
});

test('the selector offers all three languages', () => {
  const html = readFileSync(here + 'public/index.html', 'utf8');
  for (const locale of ['zh-CN', 'en', 'pt-BR']) {
    assert.match(html, new RegExp(`<option value="${locale}"`), `selector is missing ${locale}`);
    assert.match(html, new RegExp(`data-locale="${locale}"`), `prompt is missing ${locale}`);
  }
});

test('a stored Portuguese choice is recognised', () => {
  assert.match(languageSrc, /LOCALES = \['zh-CN', 'en', 'pt-BR'\]/);
  assert.match(languageSrc, /pt-BR/);
});
