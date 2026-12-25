import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFloor,newWorldState,applyInstanceAction,dungeonLayout,floorState,gateOpen,dungeonKeyId,dungeonGroundHeight} from '../src/instance-state.js';
import {TREASURE_PRESET,treasureEntrance,treasureRoomLocal,treasureRoomBounds} from '../src/dungeon-treasure-room.js';
import {WORLD_ENTRANCES} from '../src/world-entrances.js';
import library from '../src/dungeon-room-presets.json' with {type:'json'};

test('treasure chamber has an accessible key and a door on its only connection',()=>{
 for(const difficulty of ['easy','normal','hard'])for(let seed=0;seed<150;seed++){
  const l=generateFloor(String(seed),1,3,difficulty,10);
  const r=l.rooms.find(r=>r.presetId===TREASURE_PRESET);
  assert.ok(r);
  const links=l.edges.filter(e=>e.includes(r.id));assert.equal(links.length,1);
  const parent=l.rooms.find(p=>p.id===links[0].find(id=>id!==r.id));
  const key=l.pickupKeys[0],gate=l.gates.find(g=>g.id===key.id);
  assert.ok(Math.abs(key.x-parent.x)<6.5&&Math.abs(key.z-parent.z)<6.5);
  assert.deepEqual({x:gate.x,z:gate.z},Object.fromEntries(Object.entries(treasureEntrance(r)).filter(([k])=>k!=='angle')));
  assert.equal(gate.keyGroup,key.id);
  assert.ok(l.chests.some(c=>c.id===r.id+'-treasure'));
  const b=treasureRoomBounds(r,2.6);
  assert.ok(b.x>=6.5&&b.z>=6.5);
  assert.equal(dungeonGroundHeight(l,[],r.x,r.z),0);
 }
});
test('matching key is collected once and opens the treasure door',()=>{
 const world=newWorldState('treasure-test'),e=WORLD_ENTRANCES.find(e=>e.kind==='dungeon'),a={id:'a',name:'A'},b={id:'b',name:'B'};
 const d=applyInstanceAction(world,{type:'enter',entranceId:e.id},a);
 const l=dungeonLayout(e,d,1),k=l.pickupKeys[0],base={entranceId:e.id,generation:d.generation,floor:1};
 const unlock={...base,type:'unlock',gateId:k.id,method:'key',keyId:dungeonKeyId(e.id,d.generation,1,k.id)};
 assert.throws(()=>applyInstanceAction(world,unlock,a));
 assert.throws(()=>applyInstanceAction(world,{...unlock,method:'lockpick'},a));
 const result=applyInstanceAction(world,{...base,type:'takeKey',keyId:k.id},a);
 assert.equal(result.keys[0].keyId,unlock.keyId);
 assert.throws(()=>applyInstanceAction(world,{...base,type:'takeKey',keyId:k.id},b));
 assert.throws(()=>applyInstanceAction(world,unlock,b));
 assert.equal(applyInstanceAction(world,unlock,a).opened,true);
 assert.ok(gateOpen(l.gates.find(g=>g.id===k.id),l,floorState(d,1)));
});
test('room 8 editor has one marked entrance',()=>{
 const r=library.presets.find(p=>p.id===TREASURE_PRESET);
 const doors=r.props.filter(p=>p.room8MainDoor);
 assert.equal(doors.length,1);assert.equal(doors[0].model,'layout_door');
 assert.equal(doors[0].z,6.5);
 const room={x:12,z:20,presetAngle:Math.PI/2};
 const local=treasureRoomLocal(room,18.5,20);
 assert.ok(Math.abs(local.x)<1e-8&&Math.abs(local.z-6.5)<1e-8);
});
