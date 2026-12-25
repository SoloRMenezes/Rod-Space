import test from 'node:test';
import assert from 'node:assert/strict';
import {findBlinkLanding} from '../src/blink-landing.js';
const origin={x:0,y:0,z:0},direction={x:1,y:0,z:0};
const groundAt=()=>0;

test('Blink crosses walls and reaches full range when the destination is clear',()=>{
  const result=findBlinkLanding(origin,direction,15,{groundAt,clearAt:x=>x<4||x>7});
  assert.deepEqual(result,{x:15,y:0,z:0});
});
test('Blink searches backward from range when the endpoint is inside a wall',()=>{
  const result=findBlinkLanding(origin,direction,15,{groundAt,clearAt:x=>x<12.35});
  assert.ok(result.x<12.35&&result.x>=12.25);
});
test('Blink rejects terrain edges intersecting the player footprint',()=>{
  const result=findBlinkLanding(origin,direction,15,{
    groundAt:x=>x>14.9?2:0,clearAt:(x,z,y)=>y===0
  });
  assert.ok(result.x<=14.62);
});
test('Blink can land on a supported roof and rejects all blocked destinations',()=>{
  assert.equal(findBlinkLanding(origin,direction,15,{groundAt,clearAt:()=>false}),null);
  const result=findBlinkLanding({...origin,y:4},direction,15,{groundAt,surfaceAt:()=>4,clearAt:(x,z,y)=>y===4});
  assert.equal(result.y,4);
});
test('Blink handles bounds and invalid directions',()=>{
  assert.deepEqual(findBlinkLanding(origin,{x:0,y:1,z:0},15,{groundAt,clearAt:()=>true}),{x:0,y:15,z:0});
  assert.equal(findBlinkLanding(origin,{x:0,y:0,z:0},15,{groundAt,clearAt:()=>true}),null);
  const result=findBlinkLanding(origin,direction,15,{groundAt:x=>x<8?0:NaN,clearAt:()=>true});
  assert.ok(result.x<8);
});

test('Blink preserves the aimed airborne height and limits total 3D distance',()=>{
  const result=findBlinkLanding(origin,{x:1,y:1,z:0},15,{groundAt,clearAt:()=>true});
  assert.ok(Math.abs(result.x-15/Math.sqrt(2))<1e-6);
  assert.ok(Math.abs(result.y-15/Math.sqrt(2))<1e-6);
  assert.ok(Math.abs(Math.hypot(result.x,result.y)-15)<1e-6);
});
test('Blink searches backward in midair when a ceiling blocks the destination',()=>{
  const result=findBlinkLanding(origin,{x:1,y:1,z:0},15,{
    groundAt,clearAt:(x,z,y)=>y<6
  });
  assert.ok(result.y<6&&result.y>5.85);
  assert.ok(Math.abs(result.x-result.y)<1e-6);
});
test('Gravity lands an airborne Blink without snapping immediately',async()=>{
  const {updateVertical}=await import('../src/terrain-motion.js');
  const landing=findBlinkLanding(origin,{x:0,y:1,z:0},15,{groundAt,clearAt:()=>true});
  let state={y:landing.y,velocity:0,grounded:false};
  state=updateVertical(state,0,1/60);
  assert.ok(state.y>14&&!state.grounded);
  for(let i=0;i<180;i++)state=updateVertical(state,0,1/60);
  assert.equal(state.y,0);assert.equal(state.grounded,true);
});
