import {readWorldState} from './instance-state.js';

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
export async function connectShard(code,create,onState,onPeers,onError){
 const auth=await getAuth(),user=auth.currentUser,uid=user.uid,token=await user.getIdToken();
 if(create)code=Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
 code=String(code||'').trim().toUpperCase();
 if(!/^[A-F0-9]{16}$/.test(code))throw Error('Enter a valid 16-character invite code.');
 const url=new URL(WS_ENDPOINT);url.protocol=url.protocol==='https:'?'wss:':'ws:';url.searchParams.set('game','vaelwyn-mini');
 const socket=new WebSocket(url),pending=new Map(),sessionId=crypto.randomUUID();let sequence=0,world=null,members=0,revision=-1,ready=false;
 await new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>{socket.close();reject(Error('Shard connection timed out.'));},12000);
  socket.addEventListener('open',()=>socket.send(JSON.stringify({type:'join',code,create,token,name:user.displayName||'Player'})));
  socket.addEventListener('message',event=>{
   let packet;try{packet=JSON.parse(event.data)}catch{return}
   if(packet.type==='error'){clearTimeout(timeout);if(!ready)reject(Error(packet.message));else onError(Error(packet.message));return}
   if(packet.type==='joined'){ready=true;clearTimeout(timeout);world=readWorldState(packet.snapshot.world);members=packet.members;revision=packet.snapshot.revision;onState(world,members);onPeers(packet.snapshot.peers.filter(p=>p.uid!==uid));resolve();return}
   if(packet.type==='world'&&packet.revision>=revision){revision=packet.revision;world=readWorldState(packet.world);members=packet.members.length;onState(world,members);onPeers(packet.peers.filter(p=>p.uid!==uid));return}
   if(packet.type==='actionResult'||packet.type==='actionError'){const task=pending.get(packet.requestId);if(!task)return;pending.delete(packet.requestId);packet.type==='actionError'?task.reject(Error(packet.message)):task.resolve(packet.result);}
  });
  socket.addEventListener('close',()=>{clearTimeout(timeout);if(!ready)reject(Error('Could not connect to the shard server.'));else onError(Error('Shard connection closed.'));});
  socket.addEventListener('error',()=>{clearTimeout(timeout);if(!ready)reject(Error('Could not connect to the shard server.'));});
 });
 return {code,uid,world,members,
  act(action,name){if(socket.readyState!==WebSocket.OPEN)return Promise.reject(Error('Shard connection is unavailable.'));const requestId=`${sessionId}:${++sequence}`;return new Promise((resolve,reject)=>{pending.set(requestId,{resolve,reject});socket.send(JSON.stringify({type:'act',requestId,action,name,classId:action.classId}));});},
  presence(p){if(socket.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type:'presence',presence:p}));},
  close(){for(const task of pending.values())task.reject(Error('Shard connection closed.'));pending.clear();socket.close();}
 };
}
