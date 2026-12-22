import test from 'node:test';
import assert from 'node:assert/strict';
import {CELL,GROUND,outerLevel,outerHeight,makeRoadCells,touchesPathCell} from '../src/outer-terrain.js';
import {hollowmerePathCell,HOLLOWMERE_GRID} from '../src/hollowmere-terrain.js';

test('outer terrain stays within four blocks and transitions one layer at a time',()=>{
  const seen=new Set();
  for(let z=-520;z<=520;z+=2)for(let x=-520;x<=520;x+=2){
    const wx=(x+.5)*CELL,wz=(z+.5)*CELL,level=outerLevel(wx,wz);
    seen.add(level);
    assert.ok(level>=1 && level<=4);
    assert.equal(outerHeight(wx,wz),level*GROUND);
    for(const [dx,dz] of [[1,0],[0,1],[1,1],[1,-1]])
      assert.ok(Math.abs(level-outerLevel(wx+dx*CELL,wz+dz*CELL))<=1);
  }
  assert.equal(seen.size,4);
  assert.equal(outerHeight(122,0),GROUND);
});
test('road clearance includes the edges of rendered path cells',()=>{
  const cells=makeRoadCells([[{x:.5*CELL,z:.5*CELL}]],()=>1.6);
  const has=(x,z)=>cells.has(x+','+z);
  assert.ok(has(0,0));
  assert.ok(touchesPathCell(CELL+.1,.5*CELL,.2,(x,z)=>x===0&&z===0));
  assert.equal(touchesPathCell(CELL+1,.5*CELL,.2,(x,z)=>x===0&&z===0),false);
  assert.equal(hollowmerePathCell(-HOLLOWMERE_GRID,0),false);
  let count=0;
  for(let z=-85;z<85;z++)for(let x=-85;x<85;x++)if(hollowmerePathCell(x,z))count++;
  assert.ok(count>0);
});
