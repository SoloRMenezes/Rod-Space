import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {basename} from 'node:path';
import {classes,races,selectedSkin,findRaceSkin} from '../src/character-catalogue.js';
import {bodyTypes,withAppearanceDefaults} from '../src/character-options.js';

test('only normal-sized models are available as class skins',()=>{
  const skins=classes.flatMap(c=>c.skins);
  const dir=new URL('../public/packs/kaykit-characters/',import.meta.url);
  const manifest=JSON.parse(readFileSync(new URL('source-manifest.json',dir)));
  const ids=skins.map(s=>s.id);
  assert.equal(new Set(ids).size,ids.length);
  const excluded=new Set(['4GTN','4GTN_Forgotten','Barbarian_Large','BlackKnight','Clanker',
    'FrostGolem','Monstrosity','OrcBrute','Skeleton_Golem','Mannequin_Medium','Mannequin_Large']);
  assert.ok(!classes.some(c=>c.id==='Training'));
  for(const name of excluded)assert.ok(!skins.some(s=>s.native===name),name);
  for(const entry of manifest) {
    const file=basename(entry.file);
    if(!excluded.has(file.replace('.glb','')))assert.ok(skins.some(s=>s.native+'.glb'===file),file);
    assert.equal(readFileSync(new URL(file,dir)).toString('ascii',0,4),'glTF');
  }
  for(const skin of skins)assert.ok(races.some(r=>r.id===skin.race),skin.id);
});
test('race selection and old skeleton saves remain consistent',()=>{
  assert.deepEqual(bodyTypes.map(t=>t.id),['male','female']);
  const match=findRaceSkin('skeleton','Rogue');
  assert.equal(match.classId,'Rogue');
  assert.equal(selectedSkin(match).race,'skeleton');
  const old=withAppearanceDefaults({type:'skelly',classId:'Rogue',skinId:'Rogue'});
  assert.equal(old.type,'male');
  assert.equal(selectedSkin(old).race,'skeleton');
});

test('removed skins in old saves fall back to their class',()=>{
  const saved=withAppearanceDefaults({classId:'Barbarian',skinId:'Barbarian_Large',race:'human'});
  assert.equal(saved.skinId,'Barbarian');
  assert.equal(saved.race,'human');
});
