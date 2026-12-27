import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('shared adventurer outfits match the character pack byte for byte',()=>{
  const base=new URL('../public/packs/',import.meta.url);
  for(const id of ['Mage','Rogue','Rogue_Hooded','Knight','Barbarian','Ranger']){
    const outfit=readFileSync(new URL('kaykit-adventurers/Characters/gltf/'+id+'.glb',base));
    const character=readFileSync(new URL('kaykit-characters/'+id+'.glb',base));
    assert.deepEqual(character,outfit,id);
  }
});
