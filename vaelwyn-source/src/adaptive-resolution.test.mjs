import test from 'node:test';
import assert from 'node:assert/strict';
import {createResolutionPolicy} from './adaptive-resolution.js';

function run(policy,frames,frameMs,gpuMs,active=true){
 for(let i=0;i<frames;i++)policy.sample(frameMs,gpuMs,active);
}
test('resolution changes only for sustained GPU pressure and recovers gradually',()=>{
 const p=createResolutionPolicy();
 run(p,180,16.67,10);assert.equal(p.scale,1);
 run(p,90,25,25);assert.equal(p.scale,.9);
 run(p,500,25,25);assert.equal(p.scale,.65);
 p.sample(16.67,10,false);
 run(p,310,16.67,10);assert.equal(p.scale,.7);
 run(p,2000,16.67,10);assert.equal(p.scale,1);
});
test('CPU-bound frames, pauses and tab stalls do not lower resolution',()=>{
 const p=createResolutionPolicy();
 run(p,200,30,8);assert.equal(p.scale,1);
 run(p,200,30,30,false);p.sample(5000,50);assert.equal(p.scale,1);
 run(p,100,30,null);assert(p.scale<1);
});
