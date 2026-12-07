// Round bookkeeping for the shared airspace: who is allowed in, and what happens
// when a round ends and everybody goes back to tier 1.
import {resetRound} from './sim.mjs?v=20261207-shield';
import {describe, phaseAt, roundEnded, JOINING, DEFAULT_TIMING} from './rounds.mjs';

// The per-plane reset lives in sim.mjs next to the other state helpers, so the
// server and any future airspace instance behave identically.
export const resetPlane = resetRound;

export class RoundClock {
  // `elapsed` is milliseconds since the airspace started, or a supplied clock
  // reading; keeping it injectable makes the reset boundary testable.
  constructor({startedAt = Date.now(), now = () => Date.now(), timing = DEFAULT_TIMING} = {}) {
    this.startedAt = startedAt;
    this.now = now;
    // A shortened cycle for local play changes nothing about the rules, only
    // how long each phase lasts.
    this.timing = timing;
  }

  get elapsed() {
    return this.now() - this.startedAt;
  }

  get state() {
    return describe(this.elapsed, this.timing);
  }

  get joining() {
    return phaseAt(this.elapsed, this.timing).phase === JOINING;
  }
}

// Decides whether a player may enter. During the join window anyone can; during
// the round only a resume of an existing seat is allowed.
export function joinAllowed(clock, {resuming} = {}) {
  if (resuming) return {ok: true};
  if (clock.joining) return {ok: true};
  const {msLeft} = phaseAt(clock.elapsed, clock.timing);
  return {ok: false, msLeft};
}

// Returns true when this tick crossed the end of a round, and resets every plane
// if so.
// Resets every plane in one arena, or every arena passed in an array, so several
// modes can share a single round boundary.
export function advanceRound(clock, arena, previousElapsed, alsoArenas = []) {
  if (!roundEnded(previousElapsed, clock.elapsed, clock.timing)) return false;
  for (const target of [arena, ...alsoArenas]) {
    if (!target) continue;
    for (const plane of Object.values(target.planes)) resetPlane(plane,target.mode?.flatLevel??1);
  }
  return true;
}

// A dedicated clock prevents a ten-minute FFA from changing other modes.
export class ModeMatch {
 constructor(arena,{now=()=>Date.now(),joinMs=60000,defaultRoundMs=1200000}={}){
  this.arena=arena;this.mode=arena.mode;this.now=now;
  const roundMs=this.mode.roundMs??defaultRoundMs;
  this.clock=new RoundClock({startedAt:now(),now,timing:{roundMs,joinMs,cycleMs:roundMs+joinMs}});
  this.previous=this.clock.state;this.result=null;
 }
 get state(){return {...this.clock.state,result:this.result}}
 reset(){
  const a=this.arena;
  for(const p of Object.values(a.planes)){resetPlane(p,a.mode?.flatLevel??1);a.spawn(p,true);}
  for(const key of ['shots','feed','waterEvents','decoyEvents','combatEvents','wells','devices','debris'])a[key]=[];
  a.teams={red:0,blue:0};
 }
 finish(early=false){
  const all=Object.values(this.arena.planes);
  let winners;
  if(this.mode.singleLife){const alive=all.filter(p=>!p.dead);winners=alive.length===1?alive:[];}
  else if(this.mode.teamSize){const {red,blue}=this.arena.teams;winners=red===blue?[]:all.filter(p=>p.team===(red>blue?'red':'blue'));}
  else {const best=Math.max(-1,...all.map(p=>p.kills));winners=all.filter(p=>p.kills===best);}
  this.result={round:this.previous.round,winners:winners.map(({id,name,kills})=>({id,name,kills})),eliminated:this.mode.singleLife?all.filter(p=>p.dead).map(p=>p.id):[]};
  if(early){const next=this.previous.round*this.clock.timing.cycleMs;this.clock.startedAt=this.now()-next;}
  this.reset();
 }
 step(dt){
  let state=this.clock.state;
  if(state.round!==this.previous.round){this.finish();state=this.clock.state;}
  if(state.phase==='flying'){
   if(this.previous.phase!=='flying'){this.result=null;this.reset();}
   this.arena.step(dt);
   if(this.mode.singleLife&&Object.values(this.arena.planes).filter(p=>!p.dead).length<=1){
    this.finish(true);state=this.clock.state;
   }
  }
  this.previous=state;
 }
}
