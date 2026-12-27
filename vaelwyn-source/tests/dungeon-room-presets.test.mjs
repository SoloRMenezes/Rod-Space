import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {instanceModelSource} from '../src/dungeon-kit.js';
import {selectRoomPreset,applyRoomSizes} from '../src/dungeon-room-layout.js';
const lib=JSON.parse(readFileSync(new URL('../src/dungeon-room-presets.json',import.meta.url)));
test('room presets use available models and keep central routes clear',()=>{
 const ids=new Set();
 for(const p of lib.presets){
  assert.ok(!ids.has(p.id));ids.add(p.id);
  for(const v of p.props){
   assert.ok(lib.catalog[v.model]);
   if(p.customLayout){
    assert.ok(Math.abs(v.x)<=p.customLayout.width*1.3+1&&Math.abs(v.z)<=p.customLayout.depth*1.3+1);
    assert.ok(Number.isFinite(v.y));continue;
   }
   assert.ok(Math.abs(v.x)<=(p.size||5)*1.3-.7&&Math.abs(v.z)<=(p.size||5)*1.3-.7);
   assert.ok(Math.abs(v.x)>2||Math.abs(v.z)>2,'Keep central area clear');
  }
 }
 for(const name of Object.keys(lib.catalog)){
  const source=instanceModelSource(name,true,lib.catalog);
  assert.ok(existsSync(new URL('../public/packs/'+source.pack+'/Models/gltf/'+source.file,import.meta.url)),source.file);
 }
});
test('selection respects room kind and preserves special rooms',()=>{
 for(const kind of ['combat','empty','treasure']){
  const room={x:26,z:-52,kind},enabled={...lib,presets:lib.presets.map(p=>({...p,enabled:true}))};
  const p=selectRoomPreset(enabled,room,2);
  assert.ok(p.kinds.includes(kind));assert.equal(selectRoomPreset(enabled,room,2),p);
 }
 for(const kind of ['entrance','boss','trap'])assert.equal(selectRoomPreset(lib,{x:0,z:0,kind},2),null);
 assert.equal(selectRoomPreset(lib,{x:0,z:0,kind:'combat'},0),null);
});

test('unedited templates are not generated',()=>{
 assert.equal(selectRoomPreset(lib,{x:26,z:0,kind:'combat'},1),null);
});

test('large presets expand their footprint while special rooms stay fixed',()=>{
 const library={presets:[{enabled:true,kinds:['combat'],size:7}]};
 const rooms=[{x:0,z:0,kind:'entrance'},{x:9*2.6,z:0,kind:'combat'},{x:0,z:9*2.6,kind:'boss'}];
 const tiles=new Set();
 applyRoomSizes(rooms,tiles,library,2.6);
 assert.deepEqual(rooms.map(r=>r.size),[5,7,5]);
 assert.equal(tiles.size,49);
 assert.ok(tiles.has('12,3'));
 assert.equal(selectRoomPreset(library,{x:26,z:0,kind:'combat'},1),null);
});
