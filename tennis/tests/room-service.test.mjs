import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {getDocs,collection,getFirestore,doc} from './firebase-mock.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const wait=async(fn,label)=>{for(let i=0;i<200;i++){if(await fn())return;await delay(15)}throw Error('Timeout: '+label)};
const bus=new EventTarget();
globalThis.addEventListener=bus.addEventListener.bind(bus);globalThis.dispatchEvent=bus.dispatchEvent.bind(bus);
function events(){const m=new Map();return{on(t,f){if(!m.has(t))m.set(t,new Set());m.get(t).add(f);return()=>m.get(t)?.delete(f)},emit(t,v){for(const f of m.get(t)||[])f(v)}}}
const invites=new Map();let seq=0,routeMode='online';
globalThis.PartyLan={
 host(){
   const ev=events(),guests=[];
   const host={guests,on:ev.on,async invite(meta={}){
      const code='offer-'+(++seq),guest={meta,channel:{readyState:'connecting'}};
      const close=()=>{if(guest.channel.readyState==='closed')return;guest.channel.readyState='closed';ev.emit('close',guest);invites.get(code)?.clientEvents?.emit('close')};
      guest.rtc={close};guests.push(guest);
      const entry={guest,host,ev};invites.set(code,entry);
      return{guest,code,async accept(answer){
        assert.equal(answer,code);if(!entry.clientEvents)throw Error('no answer');
        guest.channel.readyState='open';ev.emit('open',guest);entry.clientEvents.emit('open');entry.resolve(guest.channel);return guest;
      }};
   },send(guest,type,payload){const entry=[...invites.values()].find(x=>x.guest===guest);entry?.clientEvents?.emit('message',{data:{type,payload}})},broadcast(type,payload){guests.forEach(g=>host.send(g,type,payload))},receive(guest,type,payload){ev.emit('message',{peer:guest,data:{type,payload}})},disconnect(guest){ev.emit('close',guest)},close(){guests.forEach(g=>g.rtc.close())}};
   return host;
 },
 async join(code,meta,prepared){
   if(routeMode==='online')throw Error('simulated WebRTC failure');
   const entry=invites.get(code),ev=events();entry.clientEvents=ev;
   const ready=new Promise(r=>entry.resolve=r);
   return{meta,rtc:{},on:ev.on,ready,answer:code,send(type,payload){entry.host.receive(entry.guest,type,payload)},close(){entry.guest.rtc.close()}};
 },
 route:async()=> 'lan'
};
const moduleSource=readFileSync(new URL('../room-service.js',import.meta.url),'utf8')
  .replace(/from 'https:\/\/www\.gstatic\.com\/firebasejs\/[^']+'/g,`from '${new URL('./firebase-mock.mjs',import.meta.url)}'`)
  .replace("'./relay-v2.js?v=2'",`'${new URL('../relay-v2.js',import.meta.url)}'`)
  .replace("'./realtime-movement.js?v=1'",`'${new URL('../realtime-movement.js',import.meta.url)}'`);
await import('data:text/javascript;base64,'+Buffer.from(moduleSource).toString('base64'));
const api=globalThis.PartyRooms;
const db=getFirestore();
const roomRef=doc(db,'rooms','tennis-test');
const peers=collection(roomRef,'peers');
let accept=false,hostPeer,requested=0,cancelled=0,closed=0;
const host=await api.createHost({game:'tennis',name:'test',roomId:'tennis-test',onConnectionRequest:async()=>{requested++;return accept},onConnectionCancelled:()=>cancelled++,onConnected:p=>hostPeer=p});
let room;const unwatch=await api.watchRoom('tennis','tennis-test',r=>room=r);
await wait(()=>room,'room');assert.equal(room.tennisRelay,2);
await assert.rejects(api.join(room,{name:'decline'}),/Declined/);
await wait(async()=>!(await getDocs(peers)).docs.length,'declined peer deleted');
assert.equal(requested,1);
console.log('PASS host decline deletes peer and releases pending request');
accept=true;
let guest=await api.join(room,{name:'relay test'});assert.equal(guest.route,'online');
const received=[],feedback=[];host.lan.on('message',({data})=>received.push(data.payload));host.lan.on('close',()=>closed++);
guest.client.on('message',({data})=>feedback.push(data.payload));
guest.client.send('tennis',{type:'hello'});
for(let i=0;i<100;i++)guest.client.send('tennis',{type:'move',dir:i/100,depth:0});
guest.client.send('tennis',{type:'swing',power:1});guest.client.send('tennis',{type:'move',dir:0,depth:0});
await wait(()=>received.some(x=>x.type==='swing')&&received.some(x=>x.type==='move'&&x.dir===0),'relay input');
assert.equal(received.filter(x=>x.type==='swing').length,1);assert.equal(received.filter(x=>x.type==='move').at(-1).dir,0);
host.lan.send(hostPeer,'tennis',{type:'joined',slot:1});
for(let i=0;i<20;i++)host.lan.send(hostPeer,'tennis',{type:'state',i});
host.lan.send(hostPeer,'tennis',{type:'feedback',event:'hit'});
await wait(()=>feedback.some(x=>x.type==='feedback')&&feedback.some(x=>x.type==='state'&&x.i===19),'relay response');
assert.equal(feedback.filter(x=>x.type==='feedback').length,1);
console.log('PASS actual room-service v2 relay under coalesced snapshots: handshake, motion, swing, state, feedback');
guest.stop();guest.client.close();await wait(async()=>!(await getDocs(peers)).docs.length&&closed>0,'relay cleanup');
console.log('PASS relay disconnect removes peer and emits host close');
guest=await api.join({...room,tennisRelay:1},{name:'legacy'});
assert.equal(guest.route,'online');guest.client.send('tennis',{type:'swing',power:.7});
await wait(()=>received.some(x=>x.type==='swing'&&x.power===.7),'legacy relay input');
console.log('PASS legacy relay remains compatible');
guest.stop();guest.client.close();await wait(async()=>!(await getDocs(peers)).docs.length,'legacy peer deleted');
routeMode='direct';
guest=await api.join(room,{name:'direct test'});
assert.equal(guest.route,'lan');guest.client.send('tennis',{type:'swing',power:.8});
await wait(()=>received.some(x=>x.type==='swing'&&x.power===.8),'direct input');
console.log('PASS direct route still delivers input');
guest.stop();guest.client.close();
await wait(async()=>!(await getDocs(peers)).docs.length,'direct peer deleted');
await wait(()=>cancelled>=4,'all peer removals observed');
await host.stop();await wait(()=>room===null,'room removed');unwatch();
console.log('PASS host shutdown removes room; no peers remain');
assert.ok(cancelled>=4);
