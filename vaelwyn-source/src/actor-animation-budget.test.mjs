import test from 'node:test';
import assert from 'node:assert/strict';
import {animationStep} from './actor-animation-budget.js';
test('distant idle animation retains elapsed time and wakes immediately',()=>{
 const state={phase:3};let elapsed=0;
 for(let i=0;i<60;i++) elapsed+=animationStep(state,1/60,true);
 elapsed+=animationStep(state,1/60,false);
 assert.ok(Math.abs(elapsed-61/60)<1e-9);
 assert.equal(state.animationDebt,0);
 assert.equal(animationStep(state,1/60,false),1/60);
});
test('idle updates are staggered and less frequent',()=>{
 const states=[{phase:1},{phase:4}];let calls=0;
 for(let i=0;i<60;i++) for(const s of states) if(animationStep(s,1/60,true)>0)calls++;
 assert.ok(calls>=36&&calls<=42);
});
