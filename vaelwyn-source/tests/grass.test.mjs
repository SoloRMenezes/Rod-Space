import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {grassPalette} from '../src/grass.js';

test('Binbun grass palette follows the original gradient and clamps extremes',()=>{
  const palette=grassPalette(),color=new THREE.Color();
  assert.equal(palette(0,color).getHex(),0xa8ca58);
  assert.equal(palette(.5,color).getHex(),0x75a743);
  assert.equal(palette(1,color).getHex(),0x468232);
});
