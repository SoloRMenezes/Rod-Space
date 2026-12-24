import {applyInstanceAction,newWorldState,readWorldState} from './instance-state.js';
const SDK='https://www.gstatic.com/firebasejs/12.19.0/';
let backend;
async function connect(){
 if(backend)return backend;
 const host=globalThis.RodSpaceAccounts||(()=>{try{return parent.RodSpaceAccounts;}catch{}})();
 if(host?.gameSaveBackend)backend=await host.gameSaveBackend();
 else{
  const [a,u,f]=await Promise.all(['firebase-app.js','firebase-auth.js','firebase-firestore.js'].map(n=>import(/* @vite-ignore */SDK+n)));
  const app=a.getApps()[0]||a.initializeApp({apiKey:'AIzaSyChsDKOZclM1DpQFaR8YQyS38y4uqK9Blc',authDomain:'rod-space-rooms-2026.firebaseapp.com',projectId:'rod-space-rooms-2026',appId:'1:483176602236:web:e815f4cd8c6befe69c47f9'});
  const auth=u.getAuth(app);await auth.authStateReady();backend={auth,authSdk:u,db:f.getFirestore(app),dbSdk:f};
 }
 if(!backend.auth.currentUser)throw Error('Sign in to your Rod Space account before joining a shard.');
 return backend;
}
export async function connectShard(code,create,onState,onPeers,onError){
 const {auth,db,dbSdk:f}=await connect(),uid=auth.currentUser.uid;
 if(create)code=Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
 code=code.trim().toUpperCase();
 if(!/^[A-F0-9]{16}$/.test(code))throw Error('Enter a valid 16-character invite code.');
 const ref=f.doc(db,'vaelwynShards',code),presence=f.collection(ref,'presence'),mine=f.doc(presence,uid);
 let data=await f.runTransaction(db,async tx=>{
  const snap=await tx.get(ref);
  if(create){if(snap.exists())throw Error('Invite already exists. Try again.');const next={owner:uid,members:[uid],revision:0,world:newWorldState(code)};tx.set(ref,next);return next;}
  if(!snap.exists())throw Error('Shard not found.');
  const d=snap.data();
  if(!d.members.includes(uid)){if(d.members.length>=4)throw Error('This shard is full.');d.members=[...d.members,uid];tx.update(ref,{members:d.members});}
  return d;
 });
 let revision=data.revision;
 const unsub=f.onSnapshot(ref,snap=>{if(!snap.exists())return;const d=snap.data();if(d.revision>=revision){revision=d.revision;data=d;onState(readWorldState(d.world),d.members.length);}},onError);
 const unsubPeers=f.onSnapshot(presence,snap=>onPeers(snap.docs.filter(d=>d.id!==uid).map(d=>({uid:d.id,...d.data()}))),onError);
 return {code,uid,world:readWorldState(data.world),members:data.members.length,
  async act(action,name){const result=await f.runTransaction(db,async tx=>{const snap=await tx.get(ref),d=snap.data(),world=readWorldState(d.world);if(!d.members.includes(uid))throw Error('You are no longer in this shard.');const result=applyInstanceAction(world,action,{id:uid,name});tx.update(ref,{world,revision:d.revision+1});return {result,world,revision:d.revision+1};});
   if(result.revision>=revision){revision=result.revision;onState(result.world,data.members.length);}return result.result;},
  async presence(p){await f.setDoc(mine,{...p,seenAt:f.serverTimestamp()});},
  async close(){unsub();unsubPeers();await f.deleteDoc(mine).catch(()=>{});if(data.owner!==uid)await f.runTransaction(db,async tx=>{const s=await tx.get(ref);if(s.exists()&&s.data().members.includes(uid))tx.update(ref,{members:s.data().members.filter(m=>m!==uid)});}).catch(()=>{});}
 };
}
