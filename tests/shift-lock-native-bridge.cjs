const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const swift = read('macos/RodSpaceApp.swift');
const bootstrap = swift.match(/private static let macAppBootstrap = """([\s\S]*?)\n    """/)?.[1];
assert.ok(bootstrap, 'Mac app must inject its pointer-lock bridge');
assert.match(swift, /userContentController\.add\(self, name: "rodSpaceControls"\)/);
assert.match(swift, /func userContentController\(_ userContentController: WKUserContentController/);
assert.match(swift, /NSEvent\.addLocalMonitorForEvents\(matching: \.mouseMoved\)/);
assert.match(swift, /timer\.schedule\(deadline: \.now\(\), repeating: \.milliseconds\(8\), leeway: \.milliseconds\(1\)\)/);
assert.match(swift, /window\.__rodSpaceNativePointerInput\?\.move/);
assert.match(bootstrap, /lockedElement\.dispatchEvent\(new MouseEvent\('mousemove'/);
assert.match(read('mac-app/main.m'), /lockedElement\.dispatchEvent\(new MouseEvent\('mousemove'/);

const messages = [], documentEvents = [], windowEvents = [];
class Element {
  dispatchEvent(event) {
    documentEvents.push(event);
    return true;
  }
}
const document = {
  dispatchEvent(event) { documentEvents.push(event); return true; },
  exitPointerLock() {}
};
const window = {
  __rodSpaceNativeMacTest: true,
  webkit: { messageHandlers: { rodSpaceControls: { postMessage: value => messages.push(value) } } },
  dispatchEvent(event) { windowEvents.push(event); return true; },
  innerWidth: 800,
  innerHeight: 600
};
class Event { constructor(type) { this.type = type; } }
class MouseEvent {
  constructor(type, options) { this.type = type; Object.assign(this, options); }
}
vm.runInNewContext(bootstrap, { window, document, Element, Event, MouseEvent, innerWidth: 800, innerHeight: 600 });
const canvas = new Element();
canvas.requestPointerLock();
assert.equal(document.pointerLockElement, canvas);
assert.equal(messages.at(-1).type, 'mouseLock');
assert.equal(messages.at(-1).enabled, true);
window.__rodSpaceNativePointerInput.move(7, -4);
assert.equal(documentEvents.at(-1).type, 'mousemove');
assert.equal(documentEvents.at(-1).movementX, 7);
assert.equal(documentEvents.at(-1).movementY, -4);
assert.equal(windowEvents.length, 0, 'fallback movement must bubble from the locked element');
document.exitPointerLock();
assert.equal(document.pointerLockElement, null);
assert.equal(messages.at(-1).type, 'mouseLock');
assert.equal(messages.at(-1).enabled, false);
const nativeDeltas = [];
window.__rodSpaceNativeMouse = { move: (dx, dy) => nativeDeltas.push([dx, dy]) };
canvas.requestPointerLock();
window.__rodSpaceNativePointerInput.move(-3, 9);
assert.deepEqual(nativeDeltas, [[-3, 9]], 'game-specific native mouse handlers receive relative deltas');

const parkour = read('multiplayer.html');
assert.match(parkour, /case 'ShiftLeft'[\s\S]*case 'ShiftRight'/);
assert.match(parkour, /if\(hasNativeMouse\)\{nativeShiftLock=true;nativeMouseHandler\.postMessage/);
assert.match(parkour, /window\.__rodSpaceNativeMouse=\{move\(/);

const pacman3d = read('pac-man-3d.html');
assert.match(pacman3d, /e\.code==='ShiftLeft'\|\|e\.code==='ShiftRight'/);
assert.match(pacman3d, /if\(hasNativeMouse\)[\s\S]{0,180}nativeMouseHandler\.postMessage/);
assert.match(pacman3d, /window\.__rodSpaceNativeMouse=\{move\(/);

const pacmanClassic = read('pac-man-3d-2.html');
assert.match(pacmanClassic, /e\.code === 'ShiftLeft' \|\| e\.code === 'ShiftRight'/);
assert.match(pacmanClassic, /document\.addEventListener\('mousemove',[\s\S]*?if \(!pointerLocked \|\| !state\.playing/);
assert.match(bootstrap, /lockedElement\.dispatchEvent\(new MouseEvent\('mousemove'/);

const webWeavers = read('web_weavers.js');
assert.match(webWeavers, /shiftLock:'KeyV'/);
assert.match(webWeavers, /if\(e\.code === bindings\.shiftLock && !already\)\{ setShiftLock/);
assert.match(webWeavers, /if\(hasNativeMouse\)nativeMouseHandler\.postMessage\(\{type:'mouseLock',enabled:true\}\)/);
assert.match(webWeavers, /window\.__rodSpaceNativeMouse=\{move:applyLookDelta\}/);

const nico = read('nicos_nextbots.js');
assert.match(nico, /key === keyBindings\.pointer \|\| key === 'shift'/);
assert.match(nico, /window\.__rodSpaceNativeMouse=\{move\(/);
assert.match(nico, /if\(!hasNativeMouse\|\|!isLocked\|\|!gameStarted\|\|isGameOver\)return/);

for (const file of ['backrooms.js','backrooms-level1.html','backrooms-level2.html','backrooms-level7.html','backrooms-level10.html']) {
  const source = read(file);
  assert.match(source, /window\.__rodSpaceNativeMouse\.move/);
  assert.match(source, /ShiftLeft[\s\S]*ShiftRight/);
}

console.log('PASS: native lock bridge, release, delta delivery, and all Shift-lock games including Nico’s and every Backrooms level.');
