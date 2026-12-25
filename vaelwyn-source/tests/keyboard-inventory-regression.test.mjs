import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('keyboard handler does not dereference the removed weapon picker',()=>{
 const js=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.doesNotMatch(js,/\$\('held-picker'\)\.open/);
});
