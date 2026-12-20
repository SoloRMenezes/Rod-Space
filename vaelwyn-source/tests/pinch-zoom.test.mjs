import test from 'node:test';
import assert from 'node:assert/strict';
import {pinchZoomDistance,approachZoom,minTouchZoom,maxTouchZoom} from '../src/pinch-zoom.js';
import {shoulderOffset} from '../src/camera-orbit.js';

test('spreading zooms in and pinching together zooms out with limits',()=>{
  assert.equal(pinchZoomDistance(6,100,150),4);
  assert.equal(pinchZoomDistance(6,100,50),12);
  assert.equal(pinchZoomDistance(2,100,500),minTouchZoom);
  assert.equal(pinchZoomDistance(10,100,20),maxTouchZoom);
  assert.equal(pinchZoomDistance(6,0,100),6);
});
test('zoom smoothing converges without overshoot and shoulder distance responds',()=>{
  let zoom=6;
  for(let i=0;i<120;i++){zoom=approachZoom(zoom,3,1/60);assert.ok(zoom>=3 && zoom<=6);}
  assert.equal(zoom,3);
  assert.ok(shoulderOffset(10,0).horizontal>shoulderOffset(3,0).horizontal);
});
