import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {classes,races,npcCharacters,selectedSkin,normalizeClass} from '../src/character-catalogue.js';
import {bodyTypes,withAppearanceDefaults} from '../src/character-options.js';

test('professions, ancestry and NPC roles are separate',()=>{
  assert.deepEqual(bodyTypes.map(t=>t.id),['male','female']);
  assert.ok(!classes.some(c=>['Engineer','Monster','Adventurer','Training'].includes(c.id)));
  assert.equal(npcCharacters.find(n=>n.model==='Engineer').role,'Blacksmith');
  for(const id of ['Farmer_A','Farmer_B','Clown','Driver'])assert.ok(npcCharacters.some(n=>n.model===id));
  for(const race of races)for(const cls of classes) {
    const choice=withAppearanceDefaults({classId:cls.id,race:race.id});
    assert.equal(choice.classId,cls.id);assert.equal(choice.race,race.id);
    assert.ok(cls.skins.some(s=>s.id===selectedSkin(choice).id));
  }
});
test('changing class preserves face and colours',()=>{
  const appearance=withAppearanceDefaults({classId:'Mage',race:'human',face:'rogue',
    skinColour:'espresso',hairColour:'silver',hair:'swept',accessory:'glasses'});
  for(const cls of classes) {
    const changed=withAppearanceDefaults({...appearance,classId:cls.id,skinId:cls.skins[0].id});
    for(const key of ['face','skinColour','hairColour','hair','accessory'])assert.equal(changed[key],appearance[key]);
  }
});
test('old NPC and race selections migrate',()=>{
  assert.equal(normalizeClass('Engineer'),'Paladin');
  assert.equal(withAppearanceDefaults({classId:'Knight'}).skinId,'Knight');
  assert.equal(withAppearanceDefaults({classId:'Barbarian'}).skinId,'Barbarian');
  const old=withAppearanceDefaults({classId:'Druid',skinId:'Werewolf_Man'});
  assert.equal(old.race,'werewolf');assert.equal(old.classId,'Druid');
  assert.equal(withAppearanceDefaults({classId:'Rogue',skinId:'SkeletonRogue'}).race,'skeleton');
});
test('every referenced model exists in the source pack',()=>{
  const dir=new URL('../public/packs/kaykit-characters/',import.meta.url);
  const files=[...races.map(r=>r.model),...classes.flatMap(c=>c.skins.map(s=>s.native)),
    ...npcCharacters.filter(n=>!n.legacy).map(n=>n.model),'Protagonist_A','Driver'].filter(Boolean);
  assert.equal(readFileSync(new URL('../public/assets/characters/legacy-spooktober/Jack.glb',import.meta.url)).toString('ascii',0,4),'glTF');
  for(const file of files)assert.equal(readFileSync(new URL(file+'.glb',dir)).toString('ascii',0,4),'glTF',file);
});
test('main roles, removable headgear and curated part sources',async()=>{
  const {partSources,raceModel}=await import('../src/character-catalogue.js');
  const {orcColours,faces,hairs,eyebrows}=await import('../src/character-options.js');
  assert.deepEqual(classes.filter(c=>c.main).map(c=>c.id),['Mage','Cleric','Warrior','Paladin','Rogue']);
  const skins=id=>classes.find(c=>c.id===id).skins.map(s=>s.id);
  assert.ok(skins('Mage').includes('MagicalGirl'));
  assert.ok(skins('Paladin').includes('Knight'));
  for(const id of ['Barbarian','Caveman'])assert.ok(skins('Rogue').includes(id));
  assert.ok(!classes.some(c=>['Knight','Barbarian','Caveman'].includes(c.id)));
  assert.ok(orcColours.length>=5);
  assert.equal(raceModel({race:'skeleton',raceVariant:'rogue'}),'Skeleton_Rogue');
  assert.equal(raceModel({race:'orc'}),'OrcRaider');
  for(const source of partSources) {
    for(const options of [faces,hairs,eyebrows])assert.ok(options.some(o=>o.source===source.id));
    const file=new URL('../public/packs/kaykit-characters/'+source.id+'.glb',import.meta.url);
    assert.equal(readFileSync(file).toString('ascii',0,4),'glTF');
  }
});
test('full headgear hides hair only while equipped',async()=>{
  const {headgearCoversHair}=await import('../src/character-catalogue.js');
  for(const choice of [{classId:'Rogue',skinId:'Rogue'},{classId:'Paladin',skinId:'Paladin'},
    {classId:'Paladin',skinId:'Knight'},{classId:'Druid',skinId:'Druid'},{classId:'Rogue',skinId:'Barbarian'},
    {classId:'Warrior',skinId:'Warrior'}]) {
    assert.equal(headgearCoversHair({...choice,showHat:true}),true);
    assert.equal(headgearCoversHair({...choice,showHat:false}),false);
  }
  for(const choice of [{classId:'Mage',skinId:'MagicalGirl'}])
    assert.equal(headgearCoversHair({...choice,showHat:true}),false);
});
