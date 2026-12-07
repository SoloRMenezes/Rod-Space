import test from 'node:test';
import assert from 'node:assert/strict';
import {Arena} from '../public/sim.mjs';
import {modeById} from '../public/modes.mjs';
import {ModeMatch} from '../public/round-state.mjs';
import {prepareSnapshot,unpackSnapshot} from '../public/wire.mjs';

test('eliminations fixes all aircraft at tier 2, including bots, and never respawns a defeated pilot',()=>{
 const arena=new Arena({mode:modeById('elim')});
 const a=arena.add('a','A'),b=arena.add('b','B',true);
 assert.equal(a.level,2);assert.equal(b.level,2);
 arena.die(b,a);
 for(let i=0;i<100;i++)arena.fall(b,.05);
 assert.ok(b.dead>0);assert.equal(b.level,2);
 assert.equal(a.level,2);assert.equal(a.kills,1);
});
test('eliminations ends at the last survivor and resets for the next round',()=>{
 let now=0;
 const arena=new Arena({mode:modeById('elim')});
 const a=arena.add('a','A'),b=arena.add('b','B');
 const match=new ModeMatch(arena,{now:()=>now,joinMs:1000});
 now=1000;match.step(0);
 arena.die(b,a);match.step(0);
 assert.equal(match.state.phase,'joining');
 assert.equal(match.state.result.winners[0].id,'a');
 assert.equal(match.state.round,2);
 assert.equal(b.dead,0);assert.equal(b.level,2);
});
test('FFA lasts ten minutes, counts every kill, caps progression at tier 5 and awards the highest score',()=>{
 let now=0;
 const arena=new Arena({mode:modeById('ffa')});
 const a=arena.add('a','A'),b=arena.add('b','B');
 const match=new ModeMatch(arena,{now:()=>now,joinMs:1000});
 now=1000;match.step(0);
 for(let i=0;i<50;i++)arena.creditKill(a,b);
 assert.equal(a.level,5);assert.equal(a.kills,50);
 b.kills=3;
 now=600999;match.step(0);assert.equal(match.state.phase,'flying');assert.equal(match.state.msLeft,1);
 now=601000;match.step(0);assert.equal(match.state.phase,'joining');
 assert.equal(match.state.result.winners[0].id,'a');
 assert.equal(match.state.result.winners[0].kills,50);
 assert.equal(a.level,1);assert.equal(a.kills,0);
 const packet=prepareSnapshot(arena.snapshot())('a');packet.round=match.state;
 assert.equal(unpackSnapshot(packet).round.result.winners[0].id,'a');
});
