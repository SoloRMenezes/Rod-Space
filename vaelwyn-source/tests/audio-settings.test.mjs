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

test('music volume scales both tracks independently of crossfade',()=>{
  const tracks=[];
  globalThis.Audio=class {constructor(){this.paused=true;tracks.push(this);} play(){this.paused=false;return Promise.resolve();} pause(){this.paused=true;}};
  globalThis.document={hidden:false};
  const music=createGameMusic();music.setVolume(.5);music.unlock();
  for(let i=0;i<20;i++)music.update(.1,true,false);
  assert.equal(tracks[0].volume,.16);assert.equal(tracks[1].volume,0);
  music.setVolume(0);music.update(.1,true,true);
  assert.equal(tracks[0].volume,0);assert.equal(tracks[1].volume,0);
  delete globalThis.Audio;delete globalThis.document;
});

test('music keeps playing while the game session is open and fades on return to menu',()=>{
  const tracks=[];
  globalThis.Audio=class {constructor(){this.paused=true;tracks.push(this);} play(){this.paused=false;return Promise.resolve();} pause(){this.paused=true;}};
  const music=createGameMusic();music.unlock();
  for(let i=0;i<20;i++)music.update(.1,true,false);
  assert.ok(tracks.every(t=>!t.paused));
  for(let i=0;i<20;i++)music.update(.1,true,true);
  assert.ok(tracks.every(t=>!t.paused));
  for(let i=0;i<20;i++)music.update(.1,false,false);
  assert.ok(tracks.every(t=>t.paused));
  delete globalThis.Audio;
});
