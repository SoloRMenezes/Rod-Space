import test from 'node:test';
import assert from 'node:assert/strict';
import {playerSpeed,runAnimationRate} from '../src/movement-speed.js';

test('running is distinctly faster and dash remains a burst',()=>{
  const walk=playerSpeed(),run=playerSpeed({running:true}),dash=playerSpeed({dashing:true,running:true});
  assert.equal(run/walk,2.5);
  assert.ok(dash>run*1.5);
  assert.ok(runAnimationRate>1);
});
test('swimming and equipment still modify every speed',()=>{
  for(const mode of [{},{running:true},{dashing:true}]) {
    const base=playerSpeed(mode);
    assert.equal(playerSpeed({...mode,swimming:true,bonus:.08}),base*.55*1.08);
  }
});

test('flight uses Space and either Shift, leaving C for spells',async()=>{
  const {flightVertical}=await import('../src/movement-speed.js');
  assert.equal(flightVertical(new Set(['Space'])),1);
  assert.equal(flightVertical(new Set(['ShiftLeft'])), -1);
  assert.equal(flightVertical(new Set(['ShiftRight'])), -1);
  assert.equal(flightVertical(new Set(['Space','ShiftLeft'])),0);
  assert.equal(flightVertical(new Set(['KeyC'])),0);
});
