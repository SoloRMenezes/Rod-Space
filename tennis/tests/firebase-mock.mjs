const records=new Map(),watchers=new Set();
let counter=0;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const auth={currentUser:{uid:'test-user'},authStateReady:async()=>{}};
export const initializeApp=()=>({});
export const getAuth=()=>auth;
export const signInAnonymously=async()=>({user:auth.currentUser});
export const getFirestore=()=>({path:''});
export const serverTimestamp=()=>Date.now();
const ref=(kind,path)=>({kind,path,id:path.split('/').at(-1)});
const path=(root,...parts)=>[root.path,...parts].filter(Boolean).join('/');
export const collection=(root,...parts)=>ref('collection',path(root,...parts));
export const doc=(root,...parts)=>ref('doc',path(root,...(parts.length?parts:['peer-'+(++counter)])));
function snapshot(r){const value=records.get(r.path);return{id:r.id,ref:r,exists:()=>!!value,data:()=>value&&structuredClone(value)}}
function collectionSnapshot(r,old=new Map()){
  const docs=[...records.keys()].filter(k=>k.startsWith(r.path+'/')&&k.split('/').length===r.path.split('/').length+1).map(k=>snapshot(ref('doc',k)));
  const next=new Map(docs.map(d=>[d.id,d]));
  const changes=docs.map(d=>({type:old.has(d.id)?'modified':'added',doc:d}));
  for(const [id,d]of old)if(!next.has(id))changes.push({type:'removed',doc:d});
  return{docs,next,docChanges:()=>changes};
}
function schedule(w){
  if(w.timer)return;
  w.timer=setTimeout(()=>{
    w.timer=0;if(!watchers.has(w))return;
    if(w.ref.kind==='collection'){const s=collectionSnapshot(w.ref,w.old);w.old=s.next;w.cb(s)}else w.cb(snapshot(w.ref));
  },25);
}
function notify(){for(const w of watchers)schedule(w)}
export const getDocs=async r=>collectionSnapshot(r);
export async function setDoc(r,data){await sleep(5);records.set(r.path,structuredClone(data));notify()}
export async function updateDoc(r,data){await sleep(8);if(!records.has(r.path))throw Error('Missing document');records.set(r.path,{...records.get(r.path),...structuredClone(data)});notify()}
export async function deleteDoc(r){await sleep(5);records.delete(r.path);notify()}
export function onSnapshot(r,cb){const w={ref:r,cb,old:new Map(),timer:0};watchers.add(w);schedule(w);return()=>{watchers.delete(w);clearTimeout(w.timer)}}
export async function runTransaction(db,fn){let writes=[];await fn({get:async r=>snapshot(r),set:(r,data)=>writes.push([r,data])});for(const [r,data]of writes)await setDoc(r,data)}
