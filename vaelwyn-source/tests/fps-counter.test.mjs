import test from 'node:test';
import assert from 'node:assert/strict';
import {createFpsCounter} from '../src/fps-counter.js';

test('FPS averages rendered frames and resets after a long pause',()=>{
  const element={textContent:''},counter=createFpsCounter(element);
  for(let i=0;i<=30;i++)counter.tick(i*1000/60);
  assert.equal(element.textContent,'FPS 60');
  counter.tick(3000);counter.tick(3500);
  assert.equal(element.textContent,'FPS 2');
  counter.reset();
  assert.equal(element.textContent,'FPS —');
});
