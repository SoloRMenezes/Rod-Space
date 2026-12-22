import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('original Godot exports and demo placements are present',()=>{
  for(const name of ['binbun-noise.png','binbun-wind.png','binbun-palette.png']){
    const bytes=readFileSync(new URL('../public/packs/godot-grass/textures/'+name,import.meta.url));
    assert.equal(bytes.subarray(1,4).toString(),'PNG');
  }
  assert.equal(readFileSync(new URL('../public/packs/godot-grass/demo-placements.bin',import.meta.url)).length,10000*3*4);
});
