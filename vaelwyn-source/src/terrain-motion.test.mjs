import test from 'node:test';
import assert from 'node:assert/strict';
import {moveAcrossSurfaces} from './terrain-motion.js';
test('stationary support checks avoid duplicate work and preserve changing floors',()=>{
 let calls=0;
 const ground=()=>{calls++;return 0;},objects=()=>-Infinity,clear=()=>true;
 assert.deepEqual(moveAcrossSurfaces({x:1,z:2,y:0,grounded:true},0,0,clear,ground,objects),
   {x:1,z:2,y:0,grounded:true});
 assert.equal(calls,1);
 const steps=(x,z,ceiling)=>ceiling>=.44?.44:ceiling>=.2?.2:-Infinity;
 const result=moveAcrossSurfaces({x:1,z:2,y:0,grounded:true},0,0,clear,()=>0,steps);
 assert.equal(result.y,.44);
});
test('moving actors retain axis-separated collision checks',()=>{
 const result=moveAcrossSurfaces({x:0,z:0,y:0,grounded:true},.2,.2,(x,z)=>x<.15,()=>0,()=>-Infinity);
 assert.ok(result.x<.15);assert.ok(Math.abs(result.z-.2)<1e-8);
});
