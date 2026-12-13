(() => {
  "use strict";
  const DIRECTIONS = Object.freeze(["up", "down", "left", "right", "up-left", "up-right", "down-left", "down-right"]);
  function classifyDirection(dx, dy) {
    if (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.hypot(dx, dy) < 0.18) return null;
    const angle = Math.atan2(dy, dx) * 180 / Math.PI;
    const octant = Math.round(angle / 45);
    return ["right", "up-right", "up", "up-left", "left", "down-left", "down", "down-right"][(octant + 8) % 8];
  }
  function judgeTarget(target, input, timingWindow = 0.48) {
    if (!target || !input || Math.abs(target.time - input.time) > timingWindow) return "miss";
    if (target.hand !== input.hand) return "wrong-hand";
    if (target.kind !== "dot" && target.direction !== input.direction) return "wrong-direction";
    return "hit";
  }
  window.RhythmGameCore = Object.freeze({ DIRECTIONS, classifyDirection, judgeTarget });
})();
