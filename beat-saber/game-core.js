(() => {
  "use strict";
  const DIRECTIONS = Object.freeze(["up", "down", "left", "right", "up-left", "up-right", "down-left", "down-right"]);
  const ANGLES = Object.freeze({up:0, "up-left":Math.PI/4,left:Math.PI/2,"down-left":3*Math.PI/4,down:Math.PI,"down-right":-3*Math.PI/4,right:-Math.PI/2,"up-right":-Math.PI/4});
  const HIT_WINDOW = .3, STRIKE_Z = 4.3, TRAVEL_DISTANCE = 23.3;
  function classifyDirection(dx, dy) {
    if (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.hypot(dx, dy) < 0.18) return null;
    const octant = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
    return ["right", "up-right", "up", "up-left", "left", "down-left", "down", "down-right"][(octant + 8) % 8];
  }
  function judgeTarget(target, input, timingWindow = HIT_WINDOW) {
    if (!target || !input || !Number.isFinite(input.time) || !Number.isFinite(target.time) || Math.abs(target.time - input.time) > timingWindow) return "miss";
    if (target.hand !== input.hand) return "wrong-hand";
    if (target.kind !== "dot" && target.direction !== input.direction) return "wrong-direction";
    return "hit";
  }
  function noteZ(time, elapsed, travel) { return STRIKE_Z + (elapsed - time) * TRAVEL_DISTANCE / travel; }
  function practiceNoteTime(index, beat, test = false) { return test ? 1.8 + (index + 1) * .95 : (6 + (index + 1) * 2) * beat; }
  function bladeAt(x, y, angle) {
    // Same endpoints as the rendered blade: its cylinder spans local y=-.175..1.375.
    return {base:{x:x+Math.sin(angle)*.175,y:y-Math.cos(angle)*.175},tip:{x:x-Math.sin(angle)*1.375,y:y+Math.cos(angle)*1.375}};
  }
  function segmentDistance(p, a, b) {
    const dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy;
    const t=den?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/den)):0;
    return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
  }
  function inTriangle(p,a,b,c) {
    const cross=(u,v,w)=>(v.x-u.x)*(w.y-u.y)-(v.y-u.y)*(w.x-u.x);
    if(Math.abs(cross(a,b,c))<1e-8)return false;
    const values=[cross(a,b,p),cross(b,c,p),cross(c,a,p)];
    return values.every(v=>v>=0)||values.every(v=>v<=0);
  }
  function sweepHits(point, from, to, radius=.52) {
    if(!from||!to)return false;
    return inTriangle(point,from.base,from.tip,to.tip)||inTriangle(point,from.base,to.tip,to.base)||
      [[from.base,from.tip],[to.base,to.tip],[from.base,to.base],[from.tip,to.tip]].some(([a,b])=>segmentDistance(point,a,b)<=radius);
  }
  function findTarget(targets,input) {
    // Filter by hand before timing: simultaneous red/blue blocks must be independent.
    let best=null,delta=Infinity;
    for(const target of targets){
      const d=Math.abs(target.time-input.time);
      if(target.scored||target.hand!==input.hand||d>HIT_WINDOW||d>=delta)continue;
      if(input.direction==='poke'&&target.kind!=='dot')continue;
      if(input.matchDirection&&target.kind!=='dot'&&target.direction!==input.direction)continue;
      if(input.from&&input.to&&!sweepHits(target,input.from,input.to))continue;
      best=target;delta=d;
    }
    return best;
  }
  class StrokeTracker {
    constructor(){this.reset();}
    reset(){this.previous=null;this.origin=null;this.frames=0;this.latched=false;this.consumed=false;this.direction=null;this.lastCut=-Infinity;}
    consume(){this.consumed=true;this.lastCut=this.previous?.time??this.lastCut;}
    sample(point){
      const previous=this.previous;this.previous=point;
      if(!previous||point.time-previous.time>200||point.time<=previous.time){this.origin=point;this.frames=0;this.latched=false;this.consumed=false;return null;}
      const dx=point.x-previous.x,dy=point.y-previous.y,speed=Math.hypot(dx,dy)/((point.time-previous.time)/1000);
      const reversed=this.origin&&(point.x-this.origin.x)*dx+(point.y-this.origin.y)*dy<0;
      if(speed<.7||reversed){this.origin=previous;this.frames=0;this.latched=false;this.consumed=false;}
      if(speed<1.35)return null;
      this.origin ||= previous;this.frames++;
      const direction=classifyDirection(point.x-this.origin.x,point.y-this.origin.y);
      if(this.latched)return this.consumed?null:{direction:this.direction,from:previous.blade,to:point.blade};
      if(this.frames<2||!direction||point.time-this.lastCut<180)return null;
      this.latched=true;this.direction=direction;this.lastCut=point.time;
      return {direction,from:this.origin.blade,to:point.blade};
    }
  }
  window.RhythmGameCore = Object.freeze({ DIRECTIONS, ANGLES, HIT_WINDOW, STRIKE_Z, classifyDirection, judgeTarget, noteZ, practiceNoteTime, bladeAt, sweepHits, findTarget, StrokeTracker });
})();
