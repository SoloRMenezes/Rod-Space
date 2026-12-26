import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFloor,dungeonEntryFlights,dungeonEntryFloorParts,dungeonGroundHeight,dungeonStairs,TILE} from '../src/instance-state.js';
import {jailWorldPose} from '../src/dungeon-jail.js';
import library from '../src/dungeon-room-presets.json' with {type:'json'};

test('entry floor never covers the stair flight',()=>{
 for(let seed=0;seed<100;seed++){
  const layout=generateFloor(String(seed),1,3,'normal',24);
  for(const f of dungeonEntryFlights(layout)){
   for(let n=3;n<=5;n++){
    const x=f.x+f.dx*n*TILE,z=f.z+f.dz*n*TILE;
    const parts=dungeonEntryFloorParts(layout,x,z);
    assert.ok(parts);
    for(const part of parts){
     const along=(part.x-f.x)*f.dx+(part.z-f.z)*f.dz;
     const half=(f.dx?part.w:part.d)/2;
     assert.ok(along+half<=f.high+1e-6||along-half>=f.low-1e-6);
    }
   }
  }
 }
});

test('authored stairs rise toward their gallery in every room orientation',()=>{
 for(const id of ['numbered-room-8','numbered-room-9','numbered-room-10']){
  const stair=library.presets.find(p=>p.id===id).props.find(p=>p.model==='layout_stairs');
  for(const angle of [0,Math.PI/2,Math.PI,-Math.PI/2]){
   const room={x:0,z:0,presetId:id,presetAngle:angle};
   const pose=jailWorldPose(room,stair),a=pose.angle;
   const high={x:pose.x-Math.sin(a)*2.59,z:pose.z-Math.cos(a)*2.59};
   const low={x:pose.x+Math.sin(a)*2.59,z:pose.z+Math.cos(a)*2.59};
   const layout={raisedEntrance:true,rooms:[{id:'entry',x:100,z:100},room],edges:[]};
   assert.ok(dungeonGroundHeight(layout,[],high.x,high.z)>3.1,id+' high '+angle);
   assert.ok(dungeonGroundHeight(layout,[],low.x,low.z)<.1,id+' low '+angle);
  }
 }
});

test('generated stair ascent points toward its landing and door',()=>{
 for(let seed=0;seed<100;seed++)for(const s of dungeonStairs(generateFloor(String(seed),1,3,'normal',24))){
  assert.ok(Math.abs(Math.sin(s.angle)-s.dx)<1e-6);
  assert.ok(Math.abs(Math.cos(s.angle)-s.dz)<1e-6);
  assert.ok((s.doorX-s.x)*s.dx+(s.doorZ-s.z)*s.dz>3.2);
 }
});
