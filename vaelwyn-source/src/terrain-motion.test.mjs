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
test('reused movement output matches the previous sweep on varied surfaces',()=>{
 function reference({x,z,y,grounded},dx,dz,canMove,ground,objects){
  const count=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.10)),sx=dx/count,sz=dz/count;
  let supported=grounded;
  function move(nx,nz){
   const terrain=ground(nx,nz);
   if(terrain>y+(supported?.22:.02)+1e-6)return;
   const object=objects(nx,nz,y+(supported?.45:.02)),surface=Math.max(terrain,object);
   const stepDown=object>=terrain?.45:.22,snap=supported&&surface>=y-stepDown;
   const feet=snap?surface:Math.max(y,surface);
   if(!canMove(nx,nz,feet))return;
   x=nx;z=nz;
   if(snap)y=surface;
   else if(surface<y-.02)supported=false;
  }
  for(let i=0;i<count;i++){move(x+sx,z);move(x,z+sz);}
  return {x,z,y,grounded:supported};
 }
 const ground=(x,z)=>Math.floor(x*2+Math.sin(z))* .08;
 const objects=(x,z,ceiling)=>Math.sin(x*3+z)>.7&&ceiling>=.2?.2:-Infinity;
 const clear=(x,z,y)=>x*x+z*z<5&&y<1;
 let seed=73;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<10000;i++){
  const state={x:random()*4-2,z:random()*4-2,y:random()*.5,grounded:random()>.5};
  const dx=i%3?random()*.7-.35:0,dz=i%3?random()*.7-.35:0;
  const expected=reference(state,dx,dz,clear,ground,objects);
  assert.equal(moveAcrossSurfaces(state,dx,dz,clear,ground,objects,state),state);
  assert.deepEqual(state,expected);
 }
});
import {createGroundSmoother} from './terrain-motion.js';
test('straight movement avoids redundant collision queries',()=>{
 let queries=0;
 const result=moveAcrossSurfaces({x:0,z:0,y:0,grounded:true},.2,0,
  ()=>{queries++;return true;},()=>0,()=>-Infinity);
 assert.equal(queries,2);assert.ok(Math.abs(result.x-.2)<1e-8);
});
test('visual step smoothing is frame-rate independent and resets on jumps',()=>{
 const run=dt=>{
  const smooth=createGroundSmoother();smooth.update(0,true,dt);
  let y;for(let t=0;t<.1-1e-8;t+=dt)y=smooth.update(.4,true,dt);
  return y;
 };
 assert.ok(Math.abs(run(1/60)-run(1/30))<1e-8);
 const smooth=createGroundSmoother();smooth.update(0,true,0);
 assert.ok(smooth.update(.4,true,1/60)<.4);
 assert.equal(smooth.update(2,false,1/60),2);
 smooth.reset();assert.equal(smooth.update(0,true,1/60),0);
});
