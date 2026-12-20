import test from 'node:test';
import assert from 'node:assert/strict';
import {fitOffsets,fitValue,fitStep,fitLimit} from '../src/equipment-fit.js';
import {withAppearanceDefaults} from '../src/character-options.js';

test('equipment positions default safely and clamp to the adjustment range',()=>{
  assert.deepEqual(fitOffsets(),{x:0,y:0,z:0});
  assert.deepEqual(fitOffsets({x:1,y:-1,z:'bad'}),{x:fitLimit,y:-fitLimit,z:0});
  assert.equal(fitValue(.1+fitStep),.11);
});
test('glasses and hat positions save independently across class changes',()=>{
  const choice=withAppearanceDefaults({accessory:'witchGlasses',glassesOffset:{x:.04,y:-.02,z:.06},hatOffset:{x:0,y:.1,z:-.03}});
  const changed=withAppearanceDefaults({...choice,classId:'Rogue'});
  assert.equal(changed.accessory,'witchGlasses');
  assert.deepEqual(changed.glassesOffset,{x:.04,y:-.02,z:.06});
  assert.deepEqual(changed.hatOffset,{x:0,y:.1,z:-.03});
  assert.equal(withAppearanceDefaults({accessory:'none'}).accessory,'none');
});
test('round frames have a wider, raised default fit',async()=>{
  const {glassesPlacement}=await import('../src/equipment-fit.js');
  const round=glassesPlacement('loreGlasses'),classic=glassesPlacement('glasses');
  assert.ok(round.y>classic.y);
  assert.ok(round.width>classic.width);
  assert.ok(classic.z>0);
});
