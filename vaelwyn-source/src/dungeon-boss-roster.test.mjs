import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFloor} from './instance-state.js';
import {bossKitFor,bossKits} from './boss-attacks.js';

test('dungeon bosses are skeleton golems or skeleton necromancers',()=>{
 const seen=new Set();
 for(const version of [1,13,24,25])for(let seed=0;seed<30;seed++){
  const floor=generateFloor(String(seed),1,3,'normal',version);
  for(const enemy of floor.enemies.filter(e=>e.boss||e.miniBoss)){
   assert(['skeletonGolem','boneMage'].includes(enemy.model));
   if(enemy.id==='guardian')seen.add(enemy.model);
   if(enemy.model==='boneMage')assert.equal(enemy.role,'mage');
  }
 }
 assert.deepEqual([...seen].sort(),['boneMage','skeletonGolem']);
 assert.equal(bossKitFor({instanceEnemy:'guardian',bossModel:'boneMage'}),bossKits.boneMage);
});
