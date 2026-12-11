/* Serverless WebRTC sessions for Rod Space. Each guest pairs directly with the host. */
const PartyLan=(()=>{
 const listeners=()=>{const map=new Map();return{on(type,fn){if(!map.has(type))map.set(type,new Set());map.get(type).add(fn);return()=>map.get(type)?.delete(fn)},emit(type,value){map.get(type)?.forEach(fn=>fn(value))}}};
 const b64=bytes=>{let s='';bytes.forEach(v=>s+=String.fromCharCode(v));return btoa(s).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')};
 const bytes=value=>{let s=value.replaceAll('-','+').replaceAll('_','/');while(s.length%4)s+='=';return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
 async function encode(value){return b64(new TextEncoder().encode(JSON.stringify(value)))}
 async function decode(value){const code=value.trim();if(!code.startsWith('P1.'))return JSON.parse(new TextDecoder().decode(bytes(code)));if(!globalThis.DecompressionStream)throw Error('Compressed pairing codes are unsupported in this browser');const stream=new Blob([bytes(code.slice(3))]).stream().pipeThrough(new DecompressionStream('deflate-raw'));return JSON.parse(await new Response(stream).text())}
 async function gathered(peer){if(peer.iceGatheringState==='complete')return;await new Promise(resolve=>{const done=()=>{if(peer.iceGatheringState==='complete'){peer.removeEventListener('icegatheringstatechange',done);resolve()}};peer.addEventListener('icegatheringstatechange',done);setTimeout(resolve,5000)})}
 const peer=()=>new RTCPeerConnection({
  iceServers:[{urls:'stun:stun.cloudflare.com:3478'},{urls:'stun:stun.l.google.com:19302'}],
  iceCandidatePoolSize:2
 });
 function wire(channel,events,info){channel.addEventListener('open',()=>events.emit('open',info));channel.addEventListener('close',()=>events.emit('close',info));channel.addEventListener('message',event=>{try{events.emit('message',{peer:info,data:JSON.parse(event.data)})}catch{}})}
 function send(channel,type,payload){if(channel?.readyState==='open')channel.send(JSON.stringify({type,payload}))}
 const id=()=>crypto.randomUUID?.()||`${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
 function host(){const events=listeners(),guests=[];return{guests,on:events.on,async invite(meta={}){const rtc=peer(),channel=rtc.createDataChannel('rod-party',{ordered:true}),guest={id:id(),meta,rtc,channel};guests.push(guest);wire(channel,events,guest);await rtc.setLocalDescription(await rtc.createOffer());await gathered(rtc);return{guest,code:await encode(rtc.localDescription),async accept(answer){await rtc.setRemoteDescription(await decode(answer));return guest}}},send(guest,type,payload){send(guest.channel,type,payload)},broadcast(type,payload){guests.forEach(g=>send(g.channel,type,payload))},receive(guest,type,payload){events.emit('message',{peer:guest,data:{type,payload}})},disconnect(guest){events.emit('close',guest)},close(){guests.forEach(g=>g.rtc.close())}}}
 async function join(code,meta={},prepared=null){const events=listeners(),rtc=prepared||peer();let channel;const ready=new Promise(resolve=>rtc.addEventListener('datachannel',event=>{channel=event.channel;wire(channel,events,meta);resolve(channel)},{once:true}));await rtc.setRemoteDescription(await decode(code));await rtc.setLocalDescription(await rtc.createAnswer());await gathered(rtc);return{rtc,meta,on:events.on,ready,answer:await encode(rtc.localDescription),send(type,payload){send(channel,type,payload)},close(){rtc.close()}}}
 async function route(rtc){
  try{
   const stats=await rtc.getStats();let pair;
   for(const report of stats.values())if(report.type==='transport'&&report.selectedCandidatePairId)pair=stats.get(report.selectedCandidatePairId);
   if(!pair)for(const report of stats.values())if(report.type==='candidate-pair'&&report.state==='succeeded'&&(report.nominated||report.selected)){pair=report;break}
   const local=stats.get(pair?.localCandidateId),remote=stats.get(pair?.remoteCandidateId);
   if(local?.candidateType==='host'&&remote?.candidateType==='host')return'lan';
   if(local&&remote)return'direct';
  }catch{}
  return'direct';
 }
 return{encode,decode,host,join,route,prepare:peer};
})();
if(typeof module!=='undefined')module.exports=PartyLan;
globalThis.PartyLan=PartyLan;
