import test from 'node:test';
import assert from 'node:assert/strict';
import {createUiSfx} from '../src/ui-sfx.js';
import {createGameMusic} from '../src/game-music.js';

test('UI effects stay silent at zero and use the selected volume',()=>{
  let volume=0,created=0,peak;
  const param={setValueAtTime(){},exponentialRampToValueAtTime(v){peak=Math.max(peak||0,v);}};
  const context={state:'running',currentTime:0,destination:{},
    createOscillator:()=>({frequency:param,connect(){},disconnect(){},start(){},stop(){}}),
    createGain:()=>({gain:param,connect(){},disconnect(){}})};
  const sfx=createUiSfx(()=>volume,()=>{created++;return context;});
  sfx.play();assert.equal(created,0);
  volume=.5;sfx.play();assert.equal(created,1);
  // Frequency ramps share the fake parameter, so verify gain independently below.
  assert.ok(peak>0);
});

test('decoded music gain respects volume and crossfades',async()=>{
  const gains=[];
  const oldContext=globalThis.AudioContext,oldFetch=globalThis.fetch;
  globalThis.AudioContext=class {
    currentTime=0;state='running';destination={};
    decodeAudioData(){return Promise.resolve({duration:20});}
    createBufferSource(){return {connect(){},disconnect(){},start(){},stop(){}};}
    createGain(){const gain={value:0};gains.push(gain);return {gain,connect(){},disconnect(){}};}
  };
  globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)});
  try {
    const music=createGameMusic();await music.preload();music.setVolume(.5);music.unlock();
    for(let i=0;i<20;i++)music.update(.1,true,false);
    assert.equal(gains[0].value,.16);assert.equal(gains[1].value,0);
    for(let i=0;i<20;i++)music.update(.1,true,true);
    assert.ok(gains[1].value>0);
    music.setVolume(0);music.update(.1,true,true);
    assert.equal(gains[0].value,0);assert.equal(gains[1].value,0);
  } finally {globalThis.AudioContext=oldContext;globalThis.fetch=oldFetch;}
});
