const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(require('node:path').join(__dirname,'../relic_rush.jsx'),'utf8');
const start=src.indexOf('    const BOSS_LIVES = 3;'),end=src.indexOf('    const worldThemes = {',start);
assert.ok(start>=0&&end>start);
const q=vm.runInNewContext(src.slice(start,end)+'\n({bossRoster,nextBossLevel,chooseLateBoss,xpRequirement,difficultyAt,enemyHealth,capCombatStats})');
assert.equal(q.bossRoster.length,30);assert.equal(new Set(q.bossRoster.map(b=>b.name)).size,30);assert.equal(new Set(q.bossRoster.map(b=>b.attack+':'+b.secondary)).size,30);
for(let i=0;i<30;i++){assert.equal(q.nextBossLevel(i),(i+1)*10);assert.equal(q.chooseLateBoss((i+1)*10,i).level,(i+1)*10);}
assert.equal(q.nextBossLevel(30),310);assert.equal(q.chooseLateBoss(310,30).name,q.bossRoster[0].name);
for(let i=2;i<=300;i++){assert.ok(Number.isFinite(q.xpRequirement(i)));assert.ok(q.xpRequirement(i)>q.xpRequirement(i-1));assert.ok(q.difficultyAt(i).hp>=q.difficultyAt(i-1).hp);assert.ok(q.difficultyAt(i).damage>=q.difficultyAt(i-1).damage);}
assert.ok(q.xpRequirement(300)<q.xpRequirement(30)*20);
const player={bulletDamage:1e12,fireRate:.1,bulletCount:100,critChance:2,shield:200,dodge:2,revives:99,speed:100,pickupRange:1000,bulletSpeed:100,bulletSize:100,bulletPierce:100,orbitSaws:100,xpMult:100,lifesteal:1};q.capCombatStats(player);assert.equal(player.shield,80);assert.equal(player.dodge,.55);assert.equal(player.revives,3);assert.equal(player.bulletCount,12);assert.equal(player.fireRate,5);const hp=q.enemyHealth(1100,300,0,player,true);assert.ok(Number.isFinite(hp)&&hp>player.bulletDamage*100);player.bulletDamage*=10;assert.ok(q.enemyHealth(1100,300,0,player,true)>=hp*9.99);console.log('PASS 30 boss milestones, XP curve, health and damage scaling, combat caps and adaptive boss HP');
