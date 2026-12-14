const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
// A stored ZIP fixture exercises the public loader without contacting the song service.
function zip(files){
 const bodies=[],directory=[];let offset=0;
 for(const [name,value] of Object.entries(files)){
  const n=Buffer.from(name),data=Buffer.from(typeof value==='string'?value:JSON.stringify(value));
  const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50);local.writeUInt32LE(data.length,18);local.writeUInt32LE(data.length,22);local.writeUInt16LE(n.length,26);
  const central=Buffer.alloc(46);central.writeUInt32LE(0x02014b50);central.writeUInt32LE(data.length,20);central.writeUInt32LE(data.length,24);central.writeUInt16LE(n.length,28);central.writeUInt32LE(offset,42);
  bodies.push(local,n,data);directory.push(central,n);offset+=local.length+n.length+data.length;
 }
 const dir=Buffer.concat(directory),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(directory.length/2,10);end.writeUInt32LE(dir.length,12);end.writeUInt32LE(offset,16);
 const bytes=Buffer.concat([...bodies,dir,end]);return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
}
const map={versions:[{downloadURL:'https://cdn.beatsaver.com/map.zip',diffs:[{characteristic:'Standard',difficulty:'Normal'}]}],metadata:{songName:'Test',songAuthorName:'Test'}};
const info={_version:'2.1.0',_songName:'Test',_beatsPerMinute:120,_songFilename:'song.ogg',_difficultyBeatmapSets:[{_beatmapCharacteristicName:'Standard',_difficultyBeatmaps:[{_difficulty:'Normal',_beatmapFilename:'Normal.dat'}]}]};
async function load(chart,metadata=info){
 const archive=zip({'Info.dat':metadata,'Normal.dat':chart,'song.ogg':'audio fixture'}),context={window:{},URL,TextDecoder,Map,Uint8Array,DataView,fetch:async()=>({ok:true,headers:{get:()=>archive.byteLength},arrayBuffer:async()=>archive})};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../beatsaver.js'),'utf8'),context);
 return context.window.BeatSaverMaps.load(map,'Normal',{decodeAudioData:async()=>({duration:12})});
}
test('v3 imported arrows follow BSMG cut directions, including dots',async()=>{
 const chart=await load({version:'3.3.0',colorNotes:Array.from({length:9},(_,d)=>({b:d,x:d%4,y:d%3,c:d%2,d}))});
 assert.deepEqual(Array.from(chart.chart,n=>n.direction),['up','down','left','right','up-left','up-right','down-left','down-right',undefined]);assert.equal(chart.chart[8].kind,'dot');
 assert.equal(chart.chart[4].time,2);
});
test('v2 charts retain simultaneous notes and ignore bombs/invalid lane data',async()=>{
 const chart=await load({_notes:[{_time:4,_lineIndex:0,_lineLayer:0,_type:0,_cutDirection:0},{_time:4,_lineIndex:3,_lineLayer:2,_type:1,_cutDirection:1},{_time:3,_lineIndex:1,_lineLayer:1,_type:3,_cutDirection:8},{_time:2,_lineIndex:1.5,_lineLayer:1,_type:0,_cutDirection:0}]});
 assert.equal(chart.chart.length,2);assert.equal(chart.chart[0].time,chart.chart[1].time);assert.equal(chart.chart[0].hand,0);assert.equal(chart.chart[1].hand,1);
});
test('tempo changes convert beat times without drift',async()=>{
 const chart=await load({version:'3.0.0',bpmEvents:[{b:4,m:60}],colorNotes:[{b:2,x:0,y:0,c:0,d:0},{b:6,x:0,y:0,c:0,d:0}]});
 assert.equal(chart.chart[0].time,1);assert.equal(chart.chart[1].time,4);
});
test('unsupported formats and bad tempos report useful errors',async()=>{
 await assert.rejects(load({version:'4.0.0',colorNotes:[]}),/v4/);
 await assert.rejects(load({_notes:[]},{...info,_beatsPerMinute:0}),/tempo/);
 await assert.rejects(load({_notes:[]}),/no playable/);
});
