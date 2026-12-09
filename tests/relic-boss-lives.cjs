const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require('node:path').join(__dirname, '../relic_rush.jsx'), 'utf8');
const start = source.indexOf('    const EXPANSION_COST = 1000;');
const end = source.indexOf('    const worldThemes = {', start);
assert.ok(start >= 0 && end > start);
const helpers = vm.runInNewContext(source.slice(start, end) + `
({BOSS_LIVES, bossRoster, frontierGuardians, bossAttacksForLife, advanceBossLife, bossDamageMultiplier, enemyAttackAmount, bossAttackModes})`);

assert.equal(helpers.BOSS_LIVES, 3);
for (const boss of helpers.bossRoster) {
  assert.equal(helpers.bossAttacksForLife(boss, 3).length, 1, `${boss.name} starts with one attack`);
  assert.equal(helpers.bossAttacksForLife(boss, 2).length, 2, `${boss.name} unlocks its second attack on life two`);
  assert.equal(helpers.bossAttacksForLife(boss, 1).length, 3, `${boss.name} unlocks its third attack on life three`);
  assert.equal(new Set(helpers.bossAttacksForLife(boss, 1)).size, 3, `${boss.name} has three distinct attacks`);
}
for (const boss of Object.values(helpers.frontierGuardians)) {
  assert.equal(helpers.bossAttacksForLife(boss, 3).length, 1);
  assert.equal(helpers.bossAttacksForLife(boss, 2).length, 2);
  assert.equal(helpers.bossAttacksForLife(boss, 1).length, 3);
  assert.equal(new Set(helpers.bossAttacksForLife(boss, 1)).size, 3);
}
assert.ok(helpers.bossAttackModes.includes('brood'));

const boss = {lives: 3, hp: 0, maxHp: 120, shootTimer: 400, chargeTimer: 35, isCharging: true};
assert.equal(helpers.advanceBossLife(boss), true);
assert.deepEqual({...boss}, {lives: 2, hp: 120, maxHp: 120, shootTimer: 0, chargeTimer: 0, isCharging: false, contactTimer: 0});
assert.equal(helpers.advanceBossLife(boss), true);
assert.equal(boss.lives, 1);
const finalLife = {...boss};
assert.equal(helpers.advanceBossLife(boss), false);
assert.deepEqual({...boss}, finalLife, 'final life is left for the normal defeat/reward path');

assert.equal(helpers.bossDamageMultiplier({type: 'boss'}), 1.35);
assert.equal(helpers.bossDamageMultiplier({type: 'elite'}), 1);
assert.equal(helpers.enemyAttackAmount({type: 'boss', damageScale: 2}, 10, 20, 300), 27);
assert.equal(helpers.enemyAttackAmount({type: 'elite', damageScale: 2}, 10, 20, 300), 20);
assert.equal(helpers.enemyAttackAmount({type: 'boss', damageScale: 1}, 1, 31, 1000), 87.75);
console.log('PASS three full boss lives, stacked attacks, guardian attack sets, phase reset and boss-only damage multiplier');
