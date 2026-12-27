import test from 'node:test';
import assert from 'node:assert/strict';
import {ROAD_PATHS,TOKYO_BOUNDS,TOKYO_PARCELS,TOKYO_PICKUPS,TOKYO_GATES,parcelClear,roadDistance} from '../tokyo-district.js';
import {makeRoadGraph,nearestNode,findRoute,createChase} from '../tokyo-chase.js';

test('fixed roads connect spawn, pickups and checkpoints',()=>{
  const graph=makeRoadGraph(),start=nearestNode(graph,{x:0,z:-185});
  assert.ok(ROAD_PATHS.length>=20);
  for(const [x,z] of [...TOKYO_PICKUPS,...TOKYO_GATES]){
    assert.ok(roadDistance(x,z)<=0, 'off road '+[x,z]);
    assert.ok(findRoute(graph,start,nearestNode(graph,{x,z})).length, 'unreachable '+[x,z]);
  }
  for(const r of ROAD_PATHS)for(const [x,z] of r.samples){
    assert.ok(Math.abs(x)<TOKYO_BOUNDS.x && Math.abs(z)<TOKYO_BOUNDS.z);
  }
});
test('accepted parcels leave road clearance',()=>{
  const accepted=TOKYO_PARCELS.filter(([x,z,w,d])=>parcelClear(x,z,w,d)&&Math.hypot(x,z)>=110);
  assert.ok(accepted.length>40);
  for(const [x,z,w,d] of accepted)assert.ok(parcelClear(x,z,w,d));
});
test('chase spawns, clears and can escape',()=>{
  const views=new Set();
  const chase=createChase({canDrive:()=>true,carOverlap:()=>false,
    spawnCar:(role,x,z)=>{const v={role,x,z};views.add(v);return v;},
    removeCar:v=>views.delete(v),moveCar:(v,x,z)=>Object.assign(v,{x,z}),siren:()=>{}});
  const p={x:0,z:-185,yaw:0,speed:1,drifting:false};
  chase.setEnabled(true);chase.update(1/60,p);assert.equal(chase.state.cars,3);
  assert.equal(views.size,3);
  let event;
  for(let i=0;i<1200&&!event;i++)event=chase.update(1/60,{...p,x:2000,z:2000});
  assert.equal(event,'escaped');assert.equal(views.size,0);
  chase.setEnabled(false);assert.equal(chase.state.status,'off');
});
test('stationary player can be busted and pursuit can restart',()=>{
  const chase=createChase({canDrive:()=>true,carOverlap:()=>false,
    spawnCar:()=>({}),removeCar:()=>{},moveCar:()=>{},siren:()=>{}});
  const p={x:0,z:-185,yaw:0,speed:0};
  chase.setEnabled(true);
  let event;
  for(let i=0;i<5400&&!event;i++)event=chase.update(1/60,p);
  assert.equal(event,'busted');
  assert.equal(chase.state.cars,0);
  event=null;
  for(let i=0;i<300&&!event;i++)event=chase.update(1/60,p);
  assert.equal(event,'restart');
});
