const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../game-core.js"), "utf8"), context);
const core = context.window.RhythmGameCore;

test("classifies eight swipe directions and filters small movement", () => {
  assert.equal(core.classifyDirection(0, 0.5), "up");
  assert.equal(core.classifyDirection(0, -0.5), "down");
  assert.equal(core.classifyDirection(-0.5, 0), "left");
  assert.equal(core.classifyDirection(0.5, 0), "right");
  assert.equal(core.classifyDirection(0, 0.1), null);
});

test("accepts only the correct hand, direction, and beat window", () => {
  const target = { hand: 0, direction: "up", time: 1 };
  assert.equal(core.judgeTarget(target, { hand: 0, direction: "up", time: 1.2 }), "hit");
  assert.equal(core.judgeTarget(target, { hand: 1, direction: "up", time: 1 }), "wrong-hand");
  assert.equal(core.judgeTarget(target, { hand: 0, direction: "left", time: 1 }), "wrong-direction");
  assert.equal(core.judgeTarget(target, { hand: 0, direction: "up", time: 1.49 }), "miss");
});

test("dot targets accept a poke from any direction", () => {
  const target = { time: 4, hand: 1, kind: "dot", direction: null };
  assert.equal(core.judgeTarget(target, { hand: 1, direction: "poke", time: 4 }), "hit");
  assert.equal(core.judgeTarget(target, { hand: 1, direction: "up-left", time: 4 }), "hit");
});

test('practice notes stay on music beats and every travel speed reaches the blade plane',()=>{
  const beat=60/105;
  for(let i=0;i<22;i++){
    const due=core.practiceNoteTime(i,beat);
    assert.ok(Math.abs(due/beat-Math.round(due/beat))<1e-10);
    for(const travel of [19/6,19/6*.72]){
      assert.equal(core.noteZ(due,due,travel),core.STRIKE_Z);
      assert.ok(Math.abs(core.noteZ(due,due-travel,travel)+19)<1e-10);
    }
  }
});
test('all arrows point in the classified direction',()=>{
  for(const d of core.DIRECTIONS){const angle=core.ANGLES[d];assert.equal(core.classifyDirection(-Math.sin(angle),Math.cos(angle)),d);}
});
test('24Hz strokes detect all directions once, ignoring jitter and held movement',()=>{
  for(const d of core.DIRECTIONS){
    const tracker=new core.StrokeTracker(),angle=core.ANGLES[d],cuts=[];
    for(let i=0;i<10;i++){const cut=tracker.sample({x:-Math.sin(angle)*i*.09,y:Math.cos(angle)*i*.09,time:i*1000/24,blade:core.bladeAt(i*.09,1,angle)});if(cut){cuts.push(cut);tracker.consume();}}
    assert.equal(cuts.length,1,d);assert.equal(cuts[0].direction,d);
  }
  const tracker=new core.StrokeTracker();let count=0;
  for(let i=0;i<40;i++)if(tracker.sample({x:Math.sin(i)*.005,y:1,time:i*1000/24}))count++;
  assert.equal(count,0);
});
test('distinct same-hand cuts 300ms apart work; tracking gaps cannot create phantom slashes',()=>{
  const tracker=new core.StrokeTracker(),cuts=[];
  const samples=[[0,0],[.1,42],[.2,84],[.3,126],[.3,168],[.3,210],[.2,252],[.1,294],[0,336],[-.1,378]];
  for(const [x,time] of samples){const cut=tracker.sample({x,y:1,time});if(cut){cuts.push(cut);tracker.consume();}}
  assert.equal(cuts.length,2);assert.equal(cuts[0].direction,'right');assert.equal(cuts[1].direction,'left');
  assert.equal(tracker.sample({x:5,y:1,time:1500}),null);
});
test('swept blade catches a block between frames, but not a neighboring lane',()=>{
  const from=core.bladeAt(-1,1,0),to=core.bladeAt(1,1,0);
  assert.equal(core.sweepHits({x:0,y:1.5},from,to),true);
  assert.equal(core.sweepHits({x:2.5,y:1.5},from,to),false);
});
test('two-hand chords work in either input order and off-lane gestures cannot consume notes',()=>{
  for(const order of [[0,1],[1,0]]){
    const notes=[{time:4,hand:0,x:-1,y:1.5},{time:4,hand:1,x:1,y:1.5}];
    for(const hand of order){const blade=core.bladeAt(hand?1:-1,1,0),note=core.findTarget(notes,{time:4,hand,from:blade,to:blade});assert.equal(note.hand,hand);note.scored=true;}
    assert.ok(notes.every(note=>note.scored));
  }
  const blade=core.bladeAt(-2,1,0);
  assert.equal(core.findTarget([{time:4,hand:0,x:1,y:1.5}],{time:4,hand:0,from:blade,to:blade}),null);
});
