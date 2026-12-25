import test from 'node:test';
import assert from 'node:assert/strict';
import library from '../src/dungeon-room-presets.json' with {type:'json'};
import {generateFloor} from '../src/instance-state.js';
import {JAIL_PRESET,jailWorldPose,jailPursuitTarget} from '../src/dungeon-jail.js';

test('new floors contain a large through-jail with sixteen prisoners and open connections',()=>{
 for(const difficulty of ['easy','normal','hard'])for(let seed=0;seed<100;seed++){
  const floor=generateFloor(String(seed),1,3,difficulty,9);
  const jail=floor.rooms.find(r=>r.presetId===JAIL_PRESET);
  assert.ok(jail);
  assert.equal(jail.size,9);
  const edges=floor.edges.filter(e=>e.includes(jail.id));
  assert.equal(edges.length,2);
  assert.ok(!floor.gates.some(g=>g.id.startsWith(jail.id+'-')||g.id.endsWith('-'+jail.id)));
  const prisoners=floor.enemies.filter(e=>e.jailExit);
  assert.equal(prisoners.length,16);
  assert.equal(new Set(prisoners.map(e=>e.id)).size,16);
  assert.ok(prisoners.every(e=>e.model==='skeleton'));
 }
 assert.ok(!generateFloor('old',1,3,'normal',8).rooms.some(r=>r.presetId===JAIL_PRESET));
});

test('every prisoner can walk through its open cell door into the corridor',()=>{
 const preset=library.presets.find(p=>p.id===JAIL_PRESET);
 for(const angle of [0,Math.PI/2]){
  const room={x:20,z:-30,presetAngle:angle};
  const obstacles=preset.props.filter(p=>!p.y&&!p.openPassage&&(p.blocking||(p.exterior&&!p.wallCorner)||library.catalog[p.model].collide)).map(p=>{
   const pose=jailWorldPose(room,p),m=library.catalog[p.model],c=Math.abs(Math.cos(pose.angle)),s=Math.abs(Math.sin(pose.angle));
   return {...pose,rx:c*m.w/2+s*m.d/2,rz:s*m.w/2+c*m.d/2};
  });
  const blocked=p=>obstacles.some(o=>Math.abs(p.x-o.x)<o.rx+.31&&Math.abs(p.z-o.z)<o.rz+.31);
  assert.equal(preset.props.filter(p=>p.mainDoor&&p.openPassage).length,2);
  for(const z of [-11.7,11.7])assert.ok(!blocked(jailWorldPose(room,{x:0,z})));
  for(const cell of preset.skeletonCells)for(const spawn of cell.spawns){
   const p=jailWorldPose(room,spawn);
   assert.ok(!blocked(p));
   const exit={
    inside:jailWorldPose(room,{x:cell.side*5.2,z:cell.z}),
    outside:jailWorldPose(room,{x:cell.side*2.6,z:cell.z}),
    side:jailWorldPose({x:0,z:0,presetAngle:angle},{x:cell.side,z:0})
   };
   const player=jailWorldPose(room,{x:0,z:cell.z});
   for(let i=0;i<500;i++){
    const t=jailPursuitTarget(exit,p,player),dx=t.x-p.x,dz=t.z-p.z,d=Math.hypot(dx,dz);
    if(d<.1)break;
    const nx=p.x+dx/d*.05,nz=p.z+dz/d*.05;
    if(!blocked({x:nx,z:p.z}))p.x=nx;
    if(!blocked({x:p.x,z:nz}))p.z=nz;
   }
   assert.ok(Math.hypot(p.x-player.x,p.z-player.z)<.3);
  }
 }
});
