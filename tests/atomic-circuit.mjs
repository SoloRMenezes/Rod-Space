import assert from 'node:assert/strict';
import {createCircuitLayout,crossedCircuitGate,circuitScale,circuitExpansion} from '../atomic-circuit-layout.js';
const {pieces,route,gates,spawn,total}=createCircuitLayout();
assert.equal(gates.length,8);
assert.ok(total>3500 && total<4500);
assert.ok(pieces.filter(p=>p.kind==='curve').length>=8);
assert.ok(pieces.some(p=>p.mirror<0));
assert.ok(route.every(p=>Math.abs(Math.hypot(p.dx,p.dz)-1)<1e-8));
assert.ok(Math.hypot(route[0].x-spawn.x,route[0].z-spawn.z)<5);
for(const gate of gates){
  const before={x:gate.x-gate.dx*3,z:gate.z-gate.dz*3};
  const after={x:gate.x+gate.dx*3,z:gate.z+gate.dz*3};
  assert.ok(crossedCircuitGate(before,after,gate));
  assert.ok(!crossedCircuitGate(after,before,gate));
  const shift=p=>({x:p.x+gate.dz*20,z:p.z-gate.dx*20});
  assert.ok(!crossedCircuitGate(shift(before),shift(after),gate));
}
assert.equal(circuitScale,2);
assert.equal(circuitExpansion,1.8);
const gate={x:0,z:0,dx:1,dz:0};
assert.ok(crossedCircuitGate({x:-1,z:20},{x:1,z:20},gate,12*circuitExpansion));
assert.ok(!crossedCircuitGate({x:-1,z:23},{x:1,z:23},gate,12*circuitExpansion));
console.log('PASS: closed circuit layout and directional lap gates.');
