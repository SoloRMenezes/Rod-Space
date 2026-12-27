import test from 'node:test';
import assert from 'node:assert/strict';
import {createCollisionIndex} from './collision-index.js';
test('indexes padded wide footprints across negative and positive cells',()=>{
  const index=createCollisionIndex(),building={},other={};
  index.add(building,-9,9,-1,1);
  index.add(other,7.9,8.1,-.1,.1);
  assert.deepEqual(index.at(-8.1,0),[building]);
  assert.deepEqual(index.at(8,0),[building,other]);
  assert.deepEqual(index.at(9.2,0),[building,other]);
  assert.deepEqual(index.at(16,0),[]);
  assert.equal(index.at(100,100),index.at(-100,-100));
});
