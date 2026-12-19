import assert from 'node:assert/strict';
import { advanceEngineSpeed, nitroAccelerationMultiplier } from '../tokyo-driving.js';

const arch={acceleration:.017,topSpeed:1.12};
const normal=advanceEngineSpeed(.5,arch,false,true,1)-.5;
const boost=advanceEngineSpeed(.5,arch,true,true,1)-.5;
assert.equal(nitroAccelerationMultiplier,2);
assert.ok(Math.abs(boost/normal-2)<1e-8);
assert.equal(advanceEngineSpeed(4,arch,true,true,1),4);
assert.ok(advanceEngineSpeed(3.3,arch,false,true,60)>3.2);
assert.ok(advanceEngineSpeed(1,arch,false,false,60)<1);
let a=.5,b=.5;
for(let i=0;i<60;i++) a=advanceEngineSpeed(a,arch,true,true,1);
for(let i=0;i<30;i++) b=advanceEngineSpeed(b,arch,true,true,2);
assert.ok(Math.abs(a-b)<1e-8);
console.log('PASS: 2× nitro acceleration, frame scaling, cap and boost retention.');
