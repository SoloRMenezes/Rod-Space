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
