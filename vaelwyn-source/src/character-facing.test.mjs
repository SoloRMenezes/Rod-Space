import test from 'node:test';
import assert from 'node:assert/strict';
import {angleDifference,turnTowards,dodgeDirection} from './character-facing.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('turns gradually and stops at the last target',()=>{
  let angle=turnTowards(0,Math.PI,.05,9);
  close(angle,.45);
  for(let i=0;i<20;i++)angle=turnTowards(angle,Math.PI,.05,9);
  close(angle,Math.PI);
  close(turnTowards(angle,angle,.05,9),angle);
});
test('takes the short route across the angle boundary',()=>{
  const from=Math.PI-.05,to=-Math.PI+.05;
  close(angleDifference(from,to),.1);
  close(turnTowards(from,to,.01,5),from+.05);
});
test('turn speed is bounded at normal and dash speeds',()=>{
  for(const speed of [9,12]) {
    const next=turnTowards(0,Math.PI,.016,speed);
    close(next,speed*.016);
  }
  close(turnTowards(0,1,0,9),0);
});
test('dodge selection uses current body direction',()=>{
  assert.equal(dodgeDirection(0,0,1),'Dodge_Forward');
  assert.equal(dodgeDirection(0,0,-1),'Dodge_Backward');
  assert.equal(dodgeDirection(0,1,0),'Dodge_Right');
  assert.equal(dodgeDirection(0,-1,0),'Dodge_Left');
});

import { facingForMovement } from './character-facing.js';
test('lock faces the camera direction during strafing and backpedaling',()=>{
  assert.equal(facingForMovement(0,0,true,1,0),Math.PI);
  assert.equal(facingForMovement(0,0,true,0,1),Math.PI);
  assert.equal(facingForMovement(0,0,false,1,0),Math.PI/2);
  assert.equal(facingForMovement(1,0,false,0,0),1);
});
