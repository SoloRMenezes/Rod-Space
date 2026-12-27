import test from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {loadAnimationAsset} from './compressed-animation.js';

test('compressed animation parses identical bytes and balances loading progress',async()=>{
  const originalFetch=globalThis.fetch,originalDocument=globalThis.document,events=[];
  globalThis.document={baseURI:'https://example.test/game/'};
  globalThis.fetch=async()=>new Response(gzipSync(Buffer.from('glTF data')));
  const loader={manager:{itemStart:p=>events.push('start'),itemEnd:p=>events.push('end')},
    parseAsync:async(data,path)=>({data:Buffer.from(data).toString(),path}),
    loadAsync:()=>{throw Error('Unexpected fallback');}};
  try {
    assert.deepEqual(await loadAnimationAsset(loader,'./assets/a.glb','./boot/a.gz'),
      {data:'glTF data',path:'https://example.test/game/assets/'});
    assert.deepEqual(events,['start','end']);
  } finally {globalThis.fetch=originalFetch;globalThis.document=originalDocument;}
});

test('failed compressed downloads use the original GLB',async()=>{
  const originalFetch=globalThis.fetch,events=[];
  globalThis.fetch=async()=>({ok:false});
  try {
    const loader={manager:{itemStart:()=>events.push('start'),itemEnd:()=>events.push('end')},
      loadAsync:async p=>p};
    assert.equal(await loadAnimationAsset(loader,'original','compressed'),'original');
    assert.deepEqual(events,['start','end']);
  } finally {globalThis.fetch=originalFetch;}
});
