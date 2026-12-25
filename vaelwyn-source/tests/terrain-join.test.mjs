import test from 'node:test';
import assert from 'node:assert/strict';
import {joinTerrainPaths,localPathIndexes} from '../src/terrain-join.js';
import data from '../src/hollowmere-world-data.js';

test('saved paths survive the join and generated paths do not overwrite village plots',()=>{
  const grid=8,paths=[3,11],outer=new Set(['0,-6','1,0','2,-5']);
  const joined=joinTerrainPaths(grid,paths,outer);
  assert.ok(joined.has('-1,-4'));
  assert.ok(joined.has('-1,-3'));
  assert.ok(!joined.has('1,0'));
  assert.ok(joined.has('0,-6'));
  assert.deepEqual(localPathIndexes(grid,joined).sort((a,b)=>a-b),paths);
});

test('each Hollowmere road exit connects to the surrounding world',()=>{
  const n=data.heights.length,h=n/2,joined=joinTerrainPaths(n,data.paths,new Set([
    '-1,-86','0,85','-86,-4','85,-3'
  ]));
  for(const i of data.paths){
    const x=i%n-h,z=Math.floor(i/n)-h;
    if(x!==-h&&x!==h-1&&z!==-h&&z!==h-1)continue;
    let connected=false;
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)
      if((x+dx < -h||x+dx >= h||z+dz < -h||z+dz >= h)&&joined.has((x+dx)+','+(z+dz)))connected=true;
    assert.ok(connected,'exit '+x+','+z);
  }
  for(const i of localPathIndexes(n,joined))assert.ok(data.paths.includes(i));
});
