import test from 'node:test';
import assert from 'node:assert/strict';
import {visibleDungeonTiles,visibleDungeonChunks,dungeonChunkKey,createDungeonVisibility} from '../src/dungeon-visibility.js';
import {generateFloor,dungeonEntryTiles,TILE} from '../src/instance-state.js';

const tiles=(pairs)=>new Set(pairs.map(([x,z])=>x+','+z));
test('straight corridors and open doorways remain visible',()=>{
 const t=tiles(Array.from({length:12},(_,x)=>[x,0]));
 const v=visibleDungeonTiles(t,0,0);
 for(const k of t)assert.ok(v.has(k),k);
});
test('a solid corner hides distant rooms',()=>{
 const t=tiles([...Array.from({length:7},(_,x)=>[x,0]),...Array.from({length:6},(_,z)=>[6,z+1])]);
 const v=visibleDungeonTiles(t,0,0);
 assert.ok(v.has('6,0'));assert.ok(!v.has('6,6'));
 assert.ok(visibleDungeonTiles(t,6*TILE,5*TILE).has('6,6'));
});
test('unknown camera positions draw everything and visibility resets',()=>{
 const t=tiles([[0,0],[1,0]]);
 assert.equal(visibleDungeonTiles(t,100,100),null);
 assert.equal(visibleDungeonTiles(t,NaN,0),null);
 const a={visible:true},b={visible:true},chunks=new Map([['0,0',[a,b]]]);
 const vis=createDungeonVisibility(t,chunks);
 vis.update({position:{x:0,y:1,z:0}});
 vis.update({position:{x:0,y:10,z:0}});
 assert.ok(a.visible&&b.visible);
});
test('chunk margins retain geometry on boundaries',()=>{
 assert.equal(dungeonChunkKey(0,0),'0,0');
 assert.equal(dungeonChunkKey(-2.6,0),'-1,0');
 assert.ok(visibleDungeonChunks(new Set(['3,0'])).has('1,0'));
});
test('generated dungeons retain the camera tile and cull remote branches',()=>{
 const layout=generateFloor('visibility-test',3,4,'hard');
 const t=dungeonEntryTiles(layout);
 const v=visibleDungeonTiles(t,0,0);
 assert.ok(v.has('0,0'));assert.ok(v.size<t.size);
});
