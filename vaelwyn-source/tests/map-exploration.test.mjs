import test from 'node:test';
import assert from 'node:assert/strict';
import {createMapExploration} from '../src/map-exploration.js';
import {layoutMapLabels} from '../src/map-labels.js';
import {WORLD_ENTRANCES} from '../src/world-entrances.js';

test('exploration reveals nearby cells and persists across map sessions',()=>{
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const map=createMapExploration({extent:100,grid:20,storage});
  assert.equal(map.known(0,0),false);
  assert.equal(map.touch(0,0),true);
  assert.equal(map.touch(0,0),false);
  assert.equal(map.known(15,15),true);
  assert.equal(map.known(80,80),false);
  const loaded=createMapExploration({extent:100,grid:20,storage});
  assert.equal(loaded.known(0,0),true);
  assert.equal(loaded.known(100,100),false);
});
test('map labels avoid icons and each other and omit labels without room',()=>{
  const items=[{id:'a',x:50,y:50,w:35,h:14,priority:2},{id:'b',x:50,y:50,w:35,h:14,priority:1}];
  const placed=layoutMapLabels(items,100,100,[{x:44,y:44,w:12,h:12}]);
  assert.equal(placed.length,2);
  assert.notEqual(placed[0].align,placed[1].align);
  assert.deepEqual(layoutMapLabels([{id:'x',x:1,y:1,w:200,h:20,priority:1}],100,100),[]);
});
test('wilderness dungeons are spread across the playable world',()=>{
  const sites=WORLD_ENTRANCES.filter(e=>e.kind==='dungeon');
  const original=sites.filter(e=>!['cinderwatch-keep','rootbound-catacombs','sunken-observatory'].includes(e.id));
  for(const a of original){
    assert.ok(Math.hypot(a.entry.x,a.entry.z)>450,a.id);
    for(const b of original)if(a!==b)assert.ok(Math.hypot(a.entry.x-b.entry.x,a.entry.z-b.entry.z)>600);
  }
  for(const a of sites)assert.ok(Math.hypot(a.entry.x,a.entry.z)<740,a.id);
});
