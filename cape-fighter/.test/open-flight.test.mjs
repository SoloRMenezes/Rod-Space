import test from 'node:test';
import assert from 'node:assert/strict';
import {connect} from '../public/net.mjs';
import {STANDARD_BOTS} from '../public/sim.mjs';

test('Open Flight Solo has exactly one aircraft and supports aircraft switching', async () => {
  let snapshot;
  const connection = await connect({name:'Test Pilot',base:'cape',open:true,aircraft:4,onReady(){},onState:s=>snapshot=s});
  try {
    assert.equal(snapshot.planes.length,1);
    assert.equal(snapshot.planes[0].bot,false);
    assert.equal(snapshot.planes[0].level,4);
    assert.equal(connection.changeAircraft(5),true);
    assert.equal(snapshot.planes.length,1);
    assert.equal(snapshot.planes[0].level,5);
    await new Promise(resolve=>setTimeout(resolve,150));
    assert.equal(snapshot.planes.length,1);
  } finally { connection.stop(); }
});

test('Practice still includes bots', async () => {
  let snapshot;
  const connection = await connect({name:'Test Pilot',base:'cape',practice:true,onReady(){},onState:s=>snapshot=s});
  try {
    assert.equal(snapshot.planes.filter(p=>p.bot).length,STANDARD_BOTS);
    assert.equal(snapshot.planes.filter(p=>!p.bot).length,1);
  } finally { connection.stop(); }
});
