import {readWorldState} from './instance-state.js';
import {NetworkClock} from '../../network-clock.mjs';

const WS_ENDPOINT='https://rod-space-cape-fighter.rodspace.workers.dev/api/multiplayer';
const SDK='https://www.gstatic.com/firebasejs/12.19.0/';
let authBackend;
async function getAuth(){
 if(authBackend)return authBackend;
 const host=globalThis.RodSpaceAccounts||(()=>{try{return parent.RodSpaceAccounts;}catch{}})();
 if(host?.gameSaveBackend){const backend=await host.gameSaveBackend();authBackend=backend.auth;}
 else{
  const [a,u]=await Promise.all(['firebase-app.js','firebase-auth.js'].map(n=>import(/* @vite-ignore */SDK+n)));
  const app=a.getApps()[0]||a.initializeApp({apiKey:'AIzaSyChsDKOZclM1DpQFaR8YQyS38y4uqK9Blc',authDomain:'rod-space-rooms-2026.firebaseapp.com',projectId:'rod-space-rooms-2026',appId:'1:483176602236:web:e815f4cd8c6befe69c47f9'});
  authBackend=u.getAuth(app);await authBackend.authStateReady();
 }
 await authBackend.authStateReady?.();
 if(!authBackend.currentUser)throw Error('Sign in to your Rod Space account before joining a shard.');
 return authBackend;
}
export async function connectShard(code,create,onState,onPeers,onError,onReconnect=()=>{}){
 const auth=await getAuth(),uid=auth.currentUser.uid;
 if(create)code=Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
 code=String(code||'').trim().toUpperCase();
 if(!/^[A-F0-9]{16}$/.test(code))throw Error('Enter a valid 16-character invite code.');
 const url=new URL(WS_ENDPOINT);url.protocol=url.protocol==='https:'?'wss:':'ws:';url.searchParams.set('game','vaelwyn-mini');
 const pending=new Map(),sessionId=crypto.randomUUID(),clock=new NetworkClock();let socket=null,sequence=0,world=null,members=0,revision=-1,ready=false,closed=false,createPending=!!create,retryCount=0,reconnectTimer=0,pingTimer=0,initialTimer=0,resolveInitial,rejectInitial;
 const initial=new Promise((resolve,reject)=>{resolveInitial=resolve;rejectInitial=reject;});
 const fail=error=>{
  if(closed)return;
  if(!ready){clearTimeout(initialTimer);rejectInitial(error);closed=true;return;}
  closed=true;clearTimeout(reconnectTimer);clearInterval(pingTimer);
  for(const task of pending.values())task.reject(error);pending.clear();
  onError(error);
 };
 const sendPending=()=>{
  if(socket?.readyState!==WebSocket.OPEN)return;
  for(const task of pending.values())socket.send(JSON.stringify(task.packet));
 };
 const ping=()=>{if(socket?.readyState===WebSocket.OPEN){const clientTime=Date.now();socket.send(JSON.stringify({type:'ping',clientTime}));}};
 const scheduleReconnect=()=>{
  if(closed)return;
  if(retryCount>=8){fail(Error('Could not reconnect to the shard.'));return;}
  retryCount++;const delay=Math.min(10000,500*2**Math.min(retryCount-1,4));
  reconnectTimer=setTimeout(()=>{reconnectTimer=0;void openSocket();},delay);
 };
 const openSocket=async()=>{
  if(closed)return;
  try{
   const currentUser=auth.currentUser;
   if(!currentUser||currentUser.uid!==uid)throw Error('Your account session changed. Sign in again to rejoin this shard.');
   const token=await currentUser.getIdToken();
   if(closed)return;
   const current=socket=new WebSocket(url);let joined=false;
   const timeout=setTimeout(()=>{
    if(current!==socket||joined)return;
    if(!ready)fail(Error('Shard connection timed out.'));
    current.close();
   },12000);
   current.addEventListener('open',()=>{
    const clientTime=Date.now();
    current.send(JSON.stringify({type:'join',code,create:createPending,token,name:currentUser.displayName||'Player',clientTime}));
   });
   current.addEventListener('message',event=>{
    if(current!==socket)return;
    let packet;try{packet=JSON.parse(event.data)}catch{return}
    if(packet.type==='error'){clearTimeout(timeout);fail(Error(packet.message));return}
    if(packet.type==='joined'){
     joined=true;clearTimeout(timeout);retryCount=0;createPending=false;
     if(ready)clock.reset();
     if(Number.isFinite(packet.serverTime)&&Number.isFinite(packet.clientTime))clock.observe(packet.clientTime,packet.serverTime);
     world=readWorldState(packet.snapshot.world);members=packet.members;revision=packet.snapshot.revision;
     onState(world,members);onPeers(packet.snapshot.peers.filter(p=>p.uid!==uid));
     if(ready)onReconnect();else{ready=true;clearTimeout(initialTimer);resolveInitial();}
     sendPending();ping();
     if(!pingTimer)pingTimer=setInterval(ping,10000);
     return;
    }
    if(packet.type==='world'&&packet.revision>=revision){revision=packet.revision;world=readWorldState(packet.world);members=packet.members.length;onState(world,members);onPeers(packet.peers.filter(p=>p.uid!==uid));return}
    if(packet.type==='pong'){clock.observe(packet.clientTime,packet.serverTime);return}
    if(packet.type==='actionResult'||packet.type==='actionError'){
     const task=pending.get(packet.requestId);if(!task)return;pending.delete(packet.requestId);
     packet.type==='actionError'?task.reject(Error(packet.message)):task.resolve(packet.result);
    }
   });
   current.addEventListener('close',event=>{
    clearTimeout(timeout);if(current!==socket||closed)return;socket=null;
    if(!ready){if(event.code===4002||event.code===4003){fail(Error('The shard rejected the account or invite code.'));return;}scheduleReconnect();return;}
    scheduleReconnect();
   });
   current.addEventListener('error',()=>{});
  }catch(error){if(ready)scheduleReconnect();else fail(error);}
 };
 initialTimer=setTimeout(()=>fail(Error('Shard connection timed out.')),12000);
 void openSocket();
 await initial;
 return {code,uid,world,members,serverNow:()=>clock.serverNow(),
  act(action,name){
   if(closed)return Promise.reject(Error('Shard connection is unavailable.'));
   const requestId=`${sessionId}:${++sequence}`;
   return new Promise((resolve,reject)=>{
    const packet={type:'act',requestId,action,name,classId:action.classId};
    pending.set(requestId,{resolve,reject,packet});
    if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(packet));
   });
  },
  presence(p){if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type:'presence',presence:p}));},
  close(){
   if(closed)return;closed=true;clearTimeout(reconnectTimer);clearTimeout(initialTimer);clearInterval(pingTimer);
   for(const task of pending.values())task.reject(Error('Shard connection closed.'));pending.clear();
   if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type:'leave'}));
   socket?.close(1000,'left shard');
  }
 };
}
