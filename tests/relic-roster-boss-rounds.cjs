const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const saves = require('../relic-rush-saves.js');

const source = fs.readFileSync(require('node:path').join(__dirname, '../relic_rush.jsx'), 'utf8');
const start = source.indexOf('    const lateEnemies = {');
const end = source.indexOf('    const worldThemes = {', start);
assert.ok(start >= 0 && end > start);
const helpers = vm.runInNewContext(source.slice(start, end) + `
({ lateEnemies, activeEnemyTypes, activeLateEnemyTypes, canSpawnEnemyType, difficultyAt, phoenixUpgradeAvailable, canAdvanceRound, shouldClearBossGate, elementalTheme, hazardImpactPattern, BOSS_LIVES, bossRoster, bossAttacksForLife, bossAttackModes })`);

assert.deepEqual([...helpers.activeEnemyTypes(1)], ['melee', 'ranged', 'seeker']);
assert.deepEqual([...helpers.activeEnemyTypes(25)], ['melee', 'ranged', 'seeker']);
assert.deepEqual([...helpers.activeEnemyTypes(26)], ['melee', 'ranged', 'seeker', 'bombardier']);
assert.deepEqual([...helpers.activeEnemyTypes(30)], ['melee', 'ranged', 'seeker', 'bombardier', 'disruptor']);
assert.deepEqual([...helpers.activeEnemyTypes(38)], ['melee', 'ranged', 'seeker', 'bombardier', 'disruptor', 'juggernaut']);
assert.deepEqual([...helpers.activeLateEnemyTypes(38)], ['bombardier', 'disruptor', 'juggernaut']);
for (const removed of ['elite', 'bulwark', 'stalker']) assert.ok(!helpers.activeEnemyTypes(100).includes(removed));
assert.equal(helpers.canSpawnEnemyType('seeker', 10), true);
assert.equal(helpers.canSpawnEnemyType('juggernaut', 37), false);
assert.equal(helpers.canSpawnEnemyType('juggernaut', 38), true);
assert.equal(helpers.canSpawnEnemyType('elite', 100), false);
assert.ok(helpers.difficultyAt(31).spawn < helpers.difficultyAt(30).spawn);
assert.ok(helpers.difficultyAt(31).cap > helpers.difficultyAt(30).cap);
assert.ok(helpers.difficultyAt(60).damage > helpers.difficultyAt(60 - 1).damage);
assert.equal(helpers.phoenixUpgradeAvailable({phoenixMatrixPicked:false, revives:0}), true);
assert.equal(helpers.phoenixUpgradeAvailable({phoenixMatrixPicked:true, revives:0}), false, 'used revive does not re-enable Phoenix Matrix');
assert.equal(helpers.phoenixUpgradeAvailable({phoenixMatrixPicked:false, revives:1}), true);
assert.equal(helpers.canAdvanceRound({bossSpawned:false,bossClearPending:false}), true);
assert.equal(helpers.canAdvanceRound({bossSpawned:true,bossClearPending:false}), false);
assert.equal(helpers.canAdvanceRound({bossSpawned:false,bossClearPending:true}), false);
assert.equal(helpers.shouldClearBossGate({bossClearPending:true,enemies:[{type:'seeker'}]}), false, 'retained NPCs keep the round gated');
assert.equal(helpers.shouldClearBossGate({bossClearPending:true,enemies:[]}), true);
assert.equal(helpers.shouldClearBossGate({bossClearPending:false,enemies:[]}), false);
assert.deepEqual({...helpers.elementalTheme('frost_crypt')}, {name:'ice',color:'#93c5fd'});
assert.equal(helpers.elementalTheme('toxic_jungle').name, 'poison');
assert.equal(helpers.hazardImpactPattern('#f43f5e'), 'split');
assert.equal(helpers.hazardImpactPattern('#fb923c'), 'single');
assert.ok(helpers.bossAttackModes.includes('wall'));
for (const boss of helpers.bossRoster) {
  assert.equal(boss.tertiary, 'wall', `${boss.name} gets the screen arena attack`);
  assert.equal(helpers.bossAttacksForLife(boss, 3).length, 1);
  assert.equal(helpers.bossAttacksForLife(boss, 2).length, 2);
  assert.equal(helpers.bossAttacksForLife(boss, 1).length, 3);
}
assert.match(source, /s\.enemyBullets=\[\];s\.hazards=s\.hazards\.filter\(h=>h\.piercing===\"camp\"\);/);
assert.match(source, /spawnEnemyChaser\(\"seeker\",e\.worldX\+Math\.cos\(a\)\*150,e\.worldY\+Math\.sin\(a\)\*150,true\)/);
assert.ok(source.includes('phoenix_matrix:!phoenixUpgradeAvailable(p)'));
assert.match(source,/role="alertdialog" aria-modal="true" aria-labelledby="rr-reset-title"/);
assert.match(source,/if \(!updateSave\(\{type:"reset"\}\)\) \{setResetError\(/);
assert.doesNotMatch(source,/window\.confirm\(/,"progress reset uses an in-app confirmation that works in embedded browsers");
const beforeReset={...saves.blank(),crystals:1840,upgrades:{...saves.blank().upgrades,damage:5},highScore:{lvl:40,kills:1537},expansionOwned:true};
assert.deepEqual(saves.apply(beforeReset,{type:'reset'},{upgrades:[],items:[]}),saves.blank(),'reset clears account and guest progress to defaults');
console.log('PASS six enemy roster, unlocks, late pressure, one-pick Phoenix, boss progression lock, and elemental attack helpers');
