import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFloor,dungeonEntryFlights,dungeonEntryFloorParts,dungeonEntryTiles,dungeonGroundHeight,dungeonStairs,stairActivated,TILE} from '../src/instance-state.js';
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
 for(let seed=0;seed<100;seed++)for(const s of dungeonStairs(generateFloor(String(seed),1,3,'normal',24))) {
  assert.ok(Math.abs(Math.sin(s.angle)-s.dx)<1e-6);
  assert.ok(Math.abs(Math.cos(s.angle)-s.dz)<1e-6);
  assert.ok((s.doorX-s.x)*s.dx+(s.doorZ-s.z)*s.dz>3.2);
 }
});

test('single stair walls face the outside wall after the asset rotation',()=>{
 let checked=0;
 for(let seed=0;seed<100;seed++)for(const s of dungeonStairs(generateFloor(String(seed),1,3,'normal',24))) {
  if(!['stairs_wall_left','stairs_wall_right'].includes(s.model))continue;
  // In the KayKit assets, left has its wall at local +X and right at -X.
  const localWallX=s.model==='stairs_wall_left'?1:-1;
  const angle=s.angle+Math.PI;
  const wallX=localWallX*Math.cos(angle),wallZ=-localWallX*Math.sin(angle);
  assert.ok(wallX*s.sideX+wallZ*s.sideZ>.99,'wall faces room perimeter '+seed+' '+s.id);
  checked++;
 }
 assert.ok(checked>0);
});

test('legacy compact rooms have reachable stair transitions',()=>{
 for(let seed=0;seed<100;seed++){
  const layout=generateFloor(String(seed),1,3,'normal',1),tiles=dungeonEntryTiles(layout);
  const walk=(x,z)=>[[0,0],[.52,0],[-.52,0],[0,.52],[0,-.52],
   [.364,.364],[-.364,.364],[.364,-.364],[-.364,-.364]].every(([dx,dz])=>
    tiles.has(Math.floor((x+dx)/TILE+.5)+','+Math.floor((z+dz)/TILE+.5)));
  for(const s of dungeonStairs(layout)){
   const facingX=-Math.sin(s.spawn.yaw),facingZ=-Math.cos(s.spawn.yaw);
   assert.ok(facingX*(s.x-s.spawn.x)+facingZ*(s.z-s.spawn.z)>0,'spawn faces stairs');
   let reachable=false;
   for(let a=s.landingEnd-.85;a<=s.landingEnd;a+=.05){
    const x=s.x+a*s.dx,z=s.z+a*s.dz;
    if(walk(x,z)&&stairActivated(s,x,z))reachable=true;
   }
   assert.ok(reachable,'seed '+seed+' '+s.id);
  }
 }
});
