import test from 'node:test';
import assert from 'node:assert/strict';
import {models, moveAircraft, engineOutput, flightVelocity, Arena} from '../public/sim.mjs';
import {Pilot} from '../public/pilot.mjs';

const dt=1/60;
const pose=(level,overrides={})=>({level,x:0,y:1400,z:0,yaw:0,pitch:0,bank:0,speed:models[level].speed,power:0,mods:[0,0,0],...overrides});
const controls={bank:0,turn:0,pitch:0,pitchTarget:0,throttle:0};
function step(p,seconds,input=controls){
 for(let i=0;i<Math.round(seconds/dt);i++)moveAircraft(p,input,dt);
 return p;
}
test('all 18 aircraft cut the engine at zero throttle and immediately descend without losing all momentum',()=>{
 for(let level=1;level<models.length;level++){
  const p=pose(level,{power:-1});
  assert.equal(engineOutput(p),0);
  step(p,1);
  assert.ok(p.y<1398,'tier '+level+' must descend');
  assert.ok(flightVelocity(p)[1]<-5);
  assert.ok(p.speed>0&&p.speed<models[level].speed);
  step(p,3);
  assert.ok(p.y<1370);
 }
});
test('holding Q cuts the engine; E restores thrust and level flight can recover',()=>{
 for(const level of [1,4,17,18]){
  const p=pose(level);
  step(p,2,{...controls,throttle:-1});
  assert.equal(p.power,-1);assert.equal(engineOutput(p),0);
  step(p,4);const reduced=p.speed;
  step(p,8,{...controls,throttle:1});
  assert.equal(p.power,1);assert.ok(engineOutput(p)>0);
  assert.ok(p.speed>reduced);assert.ok(p.stall<.05);
  assert.ok(Math.abs(flightVelocity(p)[1])<2);
 }
});
test('all tiers lose lift and fall when holding a near-vertical climb at full throttle',()=>{
 for(let level=1;level<models.length;level++)for(const degrees of [80,90,100]){
  const angle=degrees*Math.PI/180,p=pose(level,{pitch:angle,power:1});
  let falling=false;
  for(let i=0;i<12*60;i++){
   moveAircraft(p,{...controls,pitchTarget:angle},dt);
   if(p.verticalStall&&flightVelocity(p)[1]<-2)falling=true;
  }
  assert.ok(falling,'tier '+level+' @ '+degrees+' degrees should stall and fall');
  assert.ok(flightVelocity(p)[1]<0,'holding the climb should not regain lift');
  assert.equal(p.verticalStall,true);
 }
});
test('lowering the nose recovers from a vertical stall and powered flight resumes',()=>{
 for(const level of [1,4,17,18]){
  const p=pose(level,{pitch:Math.PI/2,power:1});
  step(p,7,{...controls,pitchTarget:Math.PI/2});
  assert.ok(p.verticalStall);
  step(p,10,{...controls,pitchTarget:-.25});
  assert.equal(p.verticalStall,false);assert.ok(p.speed>models[level].speed*.65);
  step(p,5);assert.ok(p.stall<.05);assert.ok(Math.abs(flightVelocity(p)[1])<3);
 }
});
test('player prediction and authoritative simulation share the engine-cut physics',()=>{
 const arena=new Arena({open:true}),p=arena.add('pilot','Test',false,'cape',4);
 p.x=0;p.z=0;p.y=1500;p.power=-1;p.speed=models[4].speed;
 const pilot=new Pilot();pilot.reset(p);
 for(let i=0;i<30;i++){
  moveAircraft(p,controls,dt);
  const local=pilot.frame({...p},controls,0,dt);
  assert.ok(Math.abs(local.y-p.y)<2);
 }
 assert.equal(engineOutput(pilot.pose),0);assert.ok(pilot.pose.y<1500);
});
