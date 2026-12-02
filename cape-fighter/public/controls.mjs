// Keyboard steering. Kept separate from the render loop so the mapping can be
// checked without a browser.
//
//   A / D   turn left / right
//   W / S   pitch up / down      (same sign as the old ArrowUp/ArrowDown)
//   E / Q   speed up / slow down
//   arrows  secondary scheme, same meaning as the letters

export const axis = (has, up, down) => Number(has(up)) - Number(has(down));

// Let keyboard controls make coarse corrections while the pointer fine-tunes
// the same axis. Inputs are normalized, so clamp their sum to the flight range.
export const mergeAxis = (...values) => Math.max(-1, Math.min(1, values.reduce((sum, value) => sum + value, 0)));

// Trackpad movement is relative; preserve the swipe direction as it accumulates.
export const relativeAxis = (position, movement) => Math.max(-1, Math.min(1, position + movement));

// Apply the user's vertical-control preference once, after pointer input is read.
export const invertAxis = (value, inverted) => inverted ? -value : value;

// Roll (turn) input: A/D first, then the arrow keys.
export const turnInput = has =>
  axis(has, 'KeyA', 'KeyD') || axis(has, 'ArrowLeft', 'ArrowRight');

// Pitch input: W/S first, then the arrows. Up is positive.
export const pitchInput = has =>
  axis(has, 'KeyW', 'KeyS') || axis(has, 'ArrowUp', 'ArrowDown');

// Throttle input: E increases, Q decreases. W/S is pitch now, so it must never
// double as throttle.
export const speedInput = has => axis(has, 'KeyE', 'KeyQ');
