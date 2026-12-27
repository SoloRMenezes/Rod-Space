import test from 'node:test';
import assert from 'node:assert/strict';
import {isMobileDevice,renderPixelRatio} from './device-quality.js';
test('phones and desktop-mode iPads use the mobile budget',()=>{
 assert.equal(isMobileDevice({userAgent:'Mozilla Android',maxTouchPoints:5},true),true);
 assert.equal(isMobileDevice({userAgent:'Macintosh',platform:'MacIntel',maxTouchPoints:5},false),true);
 assert.equal(isMobileDevice({userAgent:'Macintosh',platform:'MacIntel',maxTouchPoints:0},false),false);
 assert.equal(isMobileDevice({userAgent:'Windows',maxTouchPoints:10},false),false);
});
test('mobile framebuffer is bounded independently of high device pixel ratios',()=>{
 assert.equal(renderPixelRatio(3,true),.85);
 assert.equal(renderPixelRatio(3,false),1.5);
 assert.equal(renderPixelRatio(.75,true),.75);
 assert.equal(renderPixelRatio(NaN,true),.85);
});
