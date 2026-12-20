import test from 'node:test';
import assert from 'node:assert/strict';
import {parseAdminCommand} from '../src/admin-commands.js';

test('admin commands parse controls, times and entities',()=>{
  assert.deepEqual(parseAdminCommand('/fly'),{name:'fly'});
  assert.deepEqual(parseAdminCommand('speed 42'),{name:'speed',value:42});
  assert.deepEqual(parseAdminCommand('time Night'),{name:'time',value:0});
  assert.deepEqual(parseAdminCommand('time 18.5'),{name:'time',value:18.5});
  assert.deepEqual(parseAdminCommand('/spawn BoneRogue 3'),{name:'spawn',entity:'boneRogue',count:3});
  assert.deepEqual(parseAdminCommand('spawn gulk'),{name:'spawn',entity:'gulk',count:1});
});
test('invalid commands and unsafe counts are rejected',()=>{
  for(const command of ['speed 999','time -1','spawn unknown','spawn goblin 17','spawn goblin 0','wat'])
    assert.throws(()=>parseAdminCommand(command));
});
