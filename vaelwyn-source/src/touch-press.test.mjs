import test from 'node:test';
import assert from 'node:assert/strict';
import { bindTouchPress } from './touch-press.js';

function send(button,type,properties) {
  const event=new Event(type,{cancelable:true});
  Object.assign(event,properties);
  button.dispatchEvent(event);
  return event;
}
test('touch presses fire independently and do not repeat on a delayed click',()=>{
  const first=new EventTarget(),second=new EventTarget();
  let a=0,b=0;
  bindTouchPress(first,()=>a++);
  bindTouchPress(second,()=>b++);
  const down=send(first,'pointerdown',{pointerType:'touch'});
  send(second,'pointerdown',{pointerType:'touch'});
  send(first,'pointerdown',{pointerType:'touch'});
  send(first,'click',{pointerType:'touch',detail:1});
  send(second,'click',{detail:1});
  assert.equal(down.defaultPrevented,true);
  assert.deepEqual([a,b],[2,1]);
});
test('mouse and keyboard activation still work after touch',()=>{
  const button=new EventTarget();let count=0;
  bindTouchPress(button,()=>count++);
  send(button,'pointerdown',{pointerType:'touch'});
  send(button,'click',{pointerType:'touch',detail:1});
  send(button,'click',{detail:0});
  send(button,'pointerdown',{pointerType:'mouse'});
  send(button,'click',{pointerType:'mouse',detail:1});
  assert.equal(count,3);
});
