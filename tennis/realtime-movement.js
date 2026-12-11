const DATABASE_URL="https://rod-space-rooms-2026-default-rtdb.europe-west1.firebasedatabase.app";
const ROOM_TTL=90000;
let sdk;
const load=async app=>{
  sdk ||= import("https://www.gstatic.com/firebasejs/12.19.0/firebase-database.js");
  const api=await sdk;
  return {...api,db:api.getDatabase(app,DATABASE_URL)};
};
export function createRealtimeHost(app,{key,ownerUid}){
  let closed=false;
  const peers=new Map();
  const ready=load(app).then(async api=>{
    const room=api.ref(api.db,"tennisRealtime/"+key);
    if(closed)return null;
    await api.set(room,{ownerUid,expiresAt:Date.now()+ROOM_TTL});
    if(closed){await api.remove(room);return null;}
    const disconnect=api.onDisconnect(room);
    disconnect.remove().catch(()=>{});
    return {...api,room,disconnect};
  }).catch(()=>null);
  return {
    async allow(peerId,uid,receive){
      if(closed||!uid)return false;
      const entry={stop:null};
      peers.set(peerId,entry);
      const api=await ready;
      if(!api||closed||peers.get(peerId)!==entry)return false;
      const peer=api.child(api.room,"peers/"+peerId);
      try{
        await api.set(peer,{guestUid:uid});
        if(closed||peers.get(peerId)!==entry){await api.remove(peer);return false;}
        entry.peer=peer;
        entry.stop=api.onValue(api.child(peer,"move"),snapshot=>{
          const move=snapshot.val();
          if(!closed&&peers.get(peerId)===entry&&Number.isSafeInteger(move?.moveSeq)){
            receive({type:"move",joystick:true,...move});
          }
        },()=>{peers.delete(peerId);});
        return true;
      }catch{return false;}
    },
    removePeer(peerId){
      const entry=peers.get(peerId);entry?.stop?.();peers.delete(peerId);
      ready.then(api=>{if(api)api.remove(api.child(api.room,"peers/"+peerId)).catch(()=>{})});
    },
    renew(){
      ready.then(api=>{if(api&&!closed)api.set(api.child(api.room,"expiresAt"),Date.now()+ROOM_TTL).catch(()=>{})});
    },
    close(){
      if(closed)return;
      closed=true;for(const entry of peers.values())entry.stop?.();peers.clear();
      ready.then(api=>{if(api){api.disconnect.cancel().catch(()=>{});api.remove(api.room).catch(()=>{})}});
    }
  };
}
export function createRealtimeClient(app,{key,peerId,uid,onFallback}){
  let closed=false,connected=false,approved=false,failed=false,api,moveRef,unsubs=[],pending=new Map(),latest=null,queued=null,ackedSeq=0;
  load(app).then(loaded=>{
    if(closed)return;
    api=loaded;
    const peer=api.ref(api.db,"tennisRealtime/"+key+"/peers/"+peerId);
    moveRef=api.child(peer,"move");
    unsubs.push(api.onValue(api.ref(api.db,".info/connected"),snapshot=>{
      connected=snapshot.val()===true;
      if(!connected&&latest&&latest.moveSeq>ackedSeq&&!closed){
        onFallback(latest);
        queued=null;
      }
    }));
    unsubs.push(api.onValue(api.child(peer,"guestUid"),snapshot=>{approved=snapshot.val()===uid},()=>{failed=true}));
  }).catch(()=>{failed=true});
  const active=()=>!closed&&!failed&&connected&&approved&&!!moveRef;
  function flush(){
    if(!queued||closed)return;
    if(!active()){
      const message=queued;queued=null;
      onFallback(message);return;
    }
    const stopped=!queued.dir&&!queued.depth;
    if(pending.size>=(stopped?5:3))return;
    const message=queued;queued=null;
    const {moveSeq,dir,depth}=message;
    const packet={moveSeq,dir,depth,sentAt:message.sentAt||Date.now()};
    const backup=()=>{
      if(!closed&&latest?.moveSeq===moveSeq&&moveSeq>ackedSeq)onFallback(message);
    };
    pending.set(moveSeq,setTimeout(backup,stopped?100:350));
    api.set(moveRef,packet).then(()=>{
      ackedSeq=Math.max(ackedSeq,moveSeq);
    }).catch(()=>{
      failed=true;
      if(!closed&&latest&&latest.moveSeq>ackedSeq)onFallback(latest);
      queued=null;
    }).finally(()=>{
      clearTimeout(pending.get(moveSeq));pending.delete(moveSeq);flush();
    });
  }
  return {
    get active(){return active();},
    send(message){
      if(!active()||!Number.isSafeInteger(message.moveSeq))return false;
      latest=queued=message;
      flush();
      return true;
    },
    close(){
      closed=true;queued=latest=null;for(const unsubscribe of unsubs)unsubscribe();
      for(const timer of pending.values())clearTimeout(timer);pending.clear();
    }
  };
}
