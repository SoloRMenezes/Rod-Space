import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
test('sky lighting updates at day, sunset and night without unresolved variables',()=>{
  const start=source.indexOf('function updateSky(focus) {');
  const end=source.indexOf('\n}\n',start)+2;
  assert.ok(start>=0 && end>start);
  const object=()=>({copy(){return this},lerp(){return this},set(){return this},
    normalize(){return this},negate(){return this},addScaledVector(){return this}});
  const context={Math,THREE:{MathUtils:{smoothstep:(x,a,b)=>Math.max(0,Math.min(1,(x-a)/(b-a)))}},
    sunDirection:object(),lightDirection:object(),skyColor:object(),nightHorizon:object(),
    sunsetHorizon:object(),dayHorizon:object(),warmLight:object(),dayLight:object(),moonLight:object(),
    nightAmbient:object(),dayAmbient:object(),nightGround:object(),dayGround:object(),
    sky:{material:{uniforms:{sunDir:{value:object()},time:{value:0}}}},clock:{elapsedTime:0},
    scene:{fog:{color:object()},background:object()},ambient:{color:object(),groundColor:object()},
    sun:{color:object(),target:{position:object()},position:object()}};
  vm.createContext(context);
  const update=vm.runInContext(source.slice(start,end)+'; updateSky',context);
  for(const phase of [.25,0,.75]){context.dayPhase=phase;assert.doesNotThrow(()=>update(object()));}
});
