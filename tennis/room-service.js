import {createRealtimeHost,createRealtimeClient} from './realtime-movement.js?v=1';
import {createRelayWriter,createRelayReader} from './relay-v2.js?v=2';
/* Firebase room discovery and hidden WebRTC signaling for Rod Space party games. */
import {initializeApp} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js';
import {getAuth,signInAnonymously} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js';
import {getFirestore,collection,doc,setDoc,updateDoc,deleteDoc,getDocs,onSnapshot,serverTimestamp,runTransaction} from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js';

const firebaseConfig={
  apiKey:'AIzaSyChsDKOZclM1DpQFaR8YQyS38y4uqK9Blc',
  authDomain:'rod-space-rooms-2026.firebaseapp.com',
  projectId:'rod-space-rooms-2026',
  storageBucket:'rod-space-rooms-2026.firebasestorage.app',
  messagingSenderId:'483176602236',
  appId:'1:483176602236:web:e815f4cd8c6befe69c47f9'
};

const app=initializeApp(firebaseConfig);
const auth=getAuth(app);
const db=getFirestore(app);
let anonymousSignIn=null;
async function ensureUser(){await auth.authStateReady();if(auth.currentUser)return auth.currentUser;if(!anonymousSignIn)anonymousSignIn=signInAnonymously(auth).then(result=>result.user).finally(()=>{anonymousSignIn=null});return anonymousSignIn}
const ROOM_LIFE=90_000;

async function hash(value){
  if(!value)return'';
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
}

async function cleanOwnedRooms(game){
  const user=await ensureUser();
  const snapshot=await getDocs(collection(db,'rooms'));
  await Promise.all(snapshot.docs.filter(item=>{const room=item.data();return room.game===game&&room.ownerUid===user.uid}).map(item=>deleteDoc(item.ref).catch(()=>{})));
}

async function watch(game,onRooms,onError=()=>{}){
  await ensureUser();
  let expiryTimer=0,matching=[];
  const emitRooms=()=>{
    clearTimeout(expiryTimer);
    const now=Date.now();
    onRooms(matching.filter(room=>room.expiresAt>now));
    const nextExpiry=Math.min(...matching.filter(room=>room.expiresAt>now).map(room=>room.expiresAt));
    if(Number.isFinite(nextExpiry))expiryTimer=setTimeout(emitRooms,Math.max(0,nextExpiry-now+50));
  };
  const stop=onSnapshot(collection(db,'rooms'),snapshot=>{
    matching=snapshot.docs.map(item=>({id:item.id,...item.data()})).filter(room=>room.game===game).sort((a,b)=>b.updatedAt-a.updatedAt);
    emitRooms();
  },onError);
  return()=>{clearTimeout(expiryTimer);stop()};
}

async function watchRoom(game,id,onRoom,onError=()=>{}){
  await ensureUser();
  return onSnapshot(doc(db,'rooms',id),snapshot=>{
    const room=snapshot.exists()?{id:snapshot.id,...snapshot.data()}:null;
    onRoom(room&&room.game===game&&room.expiresAt>Date.now()?room:null);
  },onError);
}
async function createHost({game,name,pin='',metadata={},roomId='',onConnected=()=>{},onStatus=()=>{},onConnectionRequest=async()=>true,onConnectionCancelled=()=>{}}){
  const user=await ensureUser();
  // A reload can leave the previous advertisement alive until its timeout.
  // Remove this device's older rooms so it appears only once to the game host.
  if(!roomId)await cleanOwnedRooms(game);
  const roomRef=roomId?doc(db,'rooms',roomId):doc(collection(db,'rooms'));
  const pinHash=pin?await hash(`${roomRef.id}:${pin}`):'';
  const lan=PartyLan.host();
  const fastKey=game==='tennis'?crypto.randomUUID().replaceAll('-',''):'';
  let fastHost=null;
  let warmOffer=null,warmAt=0;
  function prepareOffer(){
    if(warmOffer&&Date.now()-warmAt<30000)return warmOffer;
    warmOffer?.then(invite=>invite?.guest.rtc.close());
    warmAt=Date.now();
    warmOffer=lan.invite({}).catch(()=>null);
    return warmOffer;
  }
  function takeOffer(){
    const offer=prepareOffer();warmOffer=null;return offer;
  }
  if(game==='tennis')prepareOffer();
  const pending=new Map(),approved=new Set(),peerRefs=new Map();
  const relayPeers=new Map(),relayPending=new Map(),relaySending=new Set(),relayReceived=new Map();
  let relaySequence=0;
  const flushRelay=async(peerId,peerRef)=>{
    if(relaySending.has(peerId))return;
    relaySending.add(peerId);
    while(relayPending.has(peerId)){
      const message=relayPending.get(peerId);
      relayPending.delete(peerId);
      try{await updateDoc(peerRef,{relayMessage:message})}catch{}
    }
    relaySending.delete(peerId);
    if(relayPending.has(peerId))flushRelay(peerId,peerRef);
  };
  const queueRelay=(peerId,peerRef,type,payload)=>{
    const relay=relayPeers.get(peerId);
    if(relay?.writer){relay.writer.send(type,payload);return}
    relayPending.set(peerId,{type,payload,sequence:++relaySequence});flushRelay(peerId,peerRef);
  };
  const directBroadcast=lan.broadcast.bind(lan),directSend=lan.send.bind(lan);
  lan.broadcast=(type,payload)=>{
    directBroadcast(type,payload);
    relayPeers.forEach(({ref},peerId)=>{
      // Movement only needs the newest state. Coalescing prevents a trail of
      // stale joystick positions from adding seconds of controller latency.
      queueRelay(peerId,ref,type,payload);
    });
  };
  lan.send=(peer,type,payload)=>{const relay=relayPeers.get(peer?.meta?.id);if(relay)queueRelay(peer.meta.id,relay.ref,type,payload);else directSend(peer,type,payload)};
  let stopped=false,playerCountOverride=null;
  const currentPlayers=()=>playerCountOverride??(1+lan.guests.filter(guest=>guest.channel?.readyState==='open').length+relayPeers.size);
  const roomData=()=>({game,name,...metadata,...(game==='tennis'?{tennisRelay:2,fastKey}:{}),ownerUid:user.uid,locked:!!pin,pinHash,players:1,createdAt:serverTimestamp(),updatedAt:Date.now(),expiresAt:Date.now()+ROOM_LIFE});
  const publish=()=>setDoc(roomRef,roomData());
  if(roomId){
    await runTransaction(db,async transaction=>{
      const existing=await transaction.get(roomRef);
      if(existing.exists()&&existing.data().expiresAt>Date.now())throw Error('The public room is already active. Joining it now…');
      transaction.set(roomRef,roomData());
    });
    // A crashed host can leave stale signaling requests behind. Clear them
    // only after this client has atomically claimed the expired public room.
    const oldPeers=await getDocs(collection(roomRef,'peers'));
    await Promise.all(oldPeers.docs.map(item=>deleteDoc(item.ref).catch(()=>{})));
  }else await publish();
  if(fastKey)fastHost=createRealtimeHost(app,{key:fastKey,ownerUid:user.uid});
  const heartbeat=setInterval(()=>{
    fastHost?.renew();
    updateDoc(roomRef,{updatedAt:Date.now(),expiresAt:Date.now()+ROOM_LIFE,players:currentPlayers()}).catch(()=>{});
  },25_000);
  const stopPeers=onSnapshot(collection(roomRef,'peers'),snapshot=>{
    for(const change of snapshot.docChanges()){
      if(change.type!=='removed')continue;
      const id=change.doc.id,relay=relayPeers.get(id);
      peerRefs.delete(id);onConnectionCancelled(id);fastHost?.removePeer(id);
      if(relay){relay.writer?.close();relayPeers.delete(id);relayPending.delete(id);relayReceived.delete(id);lan.disconnect?.(relay.peer);}
      for(const guest of lan.guests)if(guest.meta.id===id)guest.rtc.close();
      approved.delete(id);pending.delete(id);
    }
    snapshot.docs.forEach(async item=>{
    const data=item.data();peerRefs.set(item.id,item.ref);
    if(data.status==='requesting'&&!pending.has(item.id)){
      pending.set(item.id,true);
      if(pinHash&&data.pinHash!==pinHash){await updateDoc(item.ref,{status:'rejected',message:'Wrong PIN'});return}
      try{
        onStatus(`${data.name} wants to connect`);
        if(game==='tennis')prepareOffer();
        const accepted=await onConnectionRequest({id:item.id,name:data.name});
        if(stopped||!peerRefs.has(item.id))return;
        if(!accepted){await updateDoc(item.ref,{status:'rejected',message:'Declined by controller'});onStatus('Connection declined');return}
        approved.add(item.id);
        try{
          let invite=game==='tennis'?await takeOffer():null;
          if(invite)Object.assign(invite.guest.meta,{id:item.id,name:data.name});
          else invite=await lan.invite({id:item.id,name:data.name});
          if(stopped||!peerRefs.has(item.id)){invite.guest.rtc.close();return;}
          pending.set(item.id,invite);
          await updateDoc(item.ref,{offer:invite.code,status:'offered'});
        }catch(error){
          if(game!=='tennis')throw error;
          await updateDoc(item.ref,{status:'relay_ready'});
        }
      }catch(error){if(!stopped&&peerRefs.has(item.id))await updateDoc(item.ref,{status:'error',message:error.message}).catch(()=>{})}
    }
    if(data.status==='answered'&&pending.get(item.id)?.accept){
      const invite=pending.get(item.id);pending.set(item.id,true);
      try{onStatus('Trying direct connection…');const guest=await invite.accept(data.answer);guest.meta.name=data.name}catch(error){if(game==='tennis')await updateDoc(item.ref,{status:'relay_ready'});else await updateDoc(item.ref,{status:'error',message:error.message})}
    }
    if(data.status==='relay'&&!relayPeers.has(item.id)&&(game!=='tennis'||approved.has(item.id))){
      const peer={meta:{id:item.id,name:data.name},channel:{readyState:'open'},relay:true};
      const relay={ref:item.ref,peer};
      if(data.relayVersion===2&&game==='tennis'){
        relay.writer=createRelayWriter(packet=>updateDoc(item.ref,{relayPacket:packet}));
        relay.read=createRelayReader((type,payload)=>lan.receive(peer,type,payload));
      }
      relayPeers.set(item.id,relay);
      onStatus(`${data.name} connected online`);
      onConnected(peer);
      await updateDoc(item.ref,{status:'connected',transport:'relay'});
      if(fastHost&&data.relayVersion===2){
        fastHost.allow(item.id,data.guestUid,move=>{
          if(relayPeers.get(item.id)===relay)lan.receive(peer,'tennis',move);
        }).then(ok=>{
          if(ok&&!stopped&&relayPeers.get(item.id)===relay)updateDoc(item.ref,{fastReady:true}).catch(()=>{});
        }).catch(()=>{});
      }
    }
    const relay=relayPeers.get(item.id);
    if(relay?.read){relay.read(data.clientPacket);}
    else if(relay&&data.clientMessage?.sequence>(relayReceived.get(item.id)||0)){
      relayReceived.set(item.id,data.clientMessage.sequence);lan.receive(relay.peer,data.clientMessage.type,data.clientMessage.payload);
    }
  });});
  lan.on('open',async guest=>{
    const peerId=guest.meta.id;
    if(stopped||!peerId||!peerRefs.has(peerId)||relayPeers.has(peerId)){guest.rtc.close();return;}
    onStatus(`${guest.meta.name} connected directly`);
    if(peerId)updateDoc(doc(roomRef,'peers',peerId),{status:'connected'}).catch(()=>{});
    updateDoc(roomRef,{players:currentPlayers(),updatedAt:Date.now(),expiresAt:Date.now()+ROOM_LIFE}).catch(()=>{});
    onConnected(guest);
  });
  const stop=async()=>{
    if(stopped)return;stopped=true;clearInterval(heartbeat);stopPeers();
    for(const relay of relayPeers.values())relay.writer?.close();
    fastHost?.close();
    lan.close();
    await Promise.allSettled([deleteDoc(roomRef),...Array.from(peerRefs.values(),ref=>deleteDoc(ref))]);
    peerRefs.clear();
  };
  addEventListener('pagehide',()=>{stop().catch(()=>{})},{once:true});
  const setPlayerCount=count=>{playerCountOverride=Math.max(1,Number(count)||1);updateDoc(roomRef,{players:playerCountOverride,updatedAt:Date.now(),expiresAt:Date.now()+ROOM_LIFE}).catch(()=>{})};
  return{roomId:roomRef.id,lan,stop,setPlayerCount};
}

async function join(room,{name,pin='',onStatus=()=>{},prepared=null}){
  const user=await ensureUser();
  const supplied=room.locked?await hash(`${room.id}:${pin}`):'';
  if(room.locked&&supplied!==room.pinHash)throw Error('Wrong PIN');
  const roomRef=doc(db,'rooms',room.id);
  const peerRef=doc(collection(roomRef,'peers'));
  const relayVersion=room.game==='tennis'&&room.tennisRelay===2?2:1;
  await setDoc(peerRef,{guestUid:user.uid,name,pinHash:supplied,status:'requesting',createdAt:serverTimestamp(),relayVersion});
  return new Promise((resolve,reject)=>{
    let client=null,finished=false,fallbackTimer=0,lastRelaySequence=0,clientSequence=0,negotiating=false,usingRelay=false,opening=false;
    const tennis=room.game==='tennis';
    const closePrepared=()=>{prepared?.close();prepared=null;};
    const relayListeners=new Map();
    const writer=relayVersion===2?createRelayWriter(packet=>updateDoc(peerRef,{clientPacket:packet}),{interval:40,maxInFlight:2}):null;
    let closed=false,joinTimer=0,stop=()=>{},fastClient=null;
    const readPacket=createRelayReader((type,payload)=>emitRelay('message',{data:{type,payload}}));
    const disconnect=()=>{
      if(closed)return;closed=true;fastClient?.close();writer?.close();closePrepared();clearTimeout(fallbackTimer);clearTimeout(joinTimer);
      stop();deleteDoc(peerRef).catch(()=>{});
    };
    const relayClient={
      meta:{peerId:peerRef.id,name},
      get fastMovement(){return !!fastClient?.active;},
      on(type,handler){if(!relayListeners.has(type))relayListeners.set(type,new Set());relayListeners.get(type).add(handler);return()=>relayListeners.get(type)?.delete(handler)},
      send(type,payload){if(closed)return;if(type==='tennis'&&payload.type==='move'&&fastClient?.send(payload))return;if(writer)writer.send(type,payload);else updateDoc(peerRef,{clientMessage:{type,payload,sequence:++clientSequence}}).catch(()=>{})},
      close(){disconnect();relayListeners.get('close')?.forEach(handler=>handler())}
    };
    const emitRelay=(type,value)=>relayListeners.get(type)?.forEach(handler=>handler(value));
    const fail=error=>{if(closed)return;disconnect();client?.close();if(finished)emitRelay('close');else reject(error);};
    const switchRelay=()=>{
      if(closed||finished||usingRelay||opening)return;
      usingRelay=true;clearTimeout(fallbackTimer);closePrepared();client?.close();client=null;
      onStatus('Direct connection unavailable. Connecting online…');
      updateDoc(peerRef,{status:'relay'}).catch(fail);
    };
    stop=onSnapshot(peerRef,async snapshot=>{
      const data=snapshot.data();
      if(!data){if(!closed&&!snapshot.metadata?.fromCache)fail(Error('Court disconnected'));return;}
      if(closed)return;
      if(data.status==='rejected'){fail(Error(data.message||'Connection declined'));return}
      if(data.status==='error'){fail(Error(data.message||'Could not connect'));return}
      if(tennis&&data.status==='relay_ready'){switchRelay();return}
      if(data.status==='offered'&&!client&&!negotiating&&!usingRelay&&!finished){
        negotiating=true;
        try{
          onStatus('Trying direct connection…');
          const candidate=await PartyLan.join(data.offer,{name,roomId:room.id,peerId:peerRef.id},prepared);prepared=null;
          if(closed||finished||usingRelay){candidate.close();return;}client=candidate;
          const opened=async()=>{
            if(closed||finished||usingRelay||opening)return;
            opening=true;clearTimeout(fallbackTimer);
            const route=await Promise.race([PartyLan.route(client.rtc),new Promise(resolve=>setTimeout(()=>resolve('direct'),250))]);
            if(closed)return;
            finished=true;opening=false;clearTimeout(joinTimer);
            onStatus(route==='lan'?'Connected via LAN':'Connected directly');
            resolve({client,room,peerRef,stop:disconnect,route});
          };
          client.on('open',opened);
          client.on('close',()=>{if(closed||usingRelay)return;if(finished||opening)fail(Error('Host disconnected'));else switchRelay()});
          client.ready.then(channel=>{if(channel.readyState==='open')opened()});
          await updateDoc(peerRef,{answer:client.answer,status:'answered'});
          if(!finished&&!closed&&!usingRelay&&!opening)fallbackTimer=setTimeout(switchRelay,12_000);
        }catch(error){if(tennis)switchRelay();else fail(error)}
      }
      if(data.status==='connected'&&data.transport==='relay'&&!finished){finished=true;clearTimeout(fallbackTimer);clearTimeout(joinTimer);onStatus('Connected online');resolve({client:relayClient,room,peerRef,stop:disconnect,route:'online'})}
      if(usingRelay&&data.fastReady&&room.fastKey&&writer&&!fastClient){
        fastClient=createRealtimeClient(app,{key:room.fastKey,peerId:peerRef.id,uid:user.uid,onFallback:move=>writer.send('tennis',move)});
      }
      if(relayVersion===2){readPacket(data.relayPacket);}
      else if(data.relayMessage?.sequence>lastRelaySequence){lastRelaySequence=data.relayMessage.sequence;emitRelay('message',{data:{type:data.relayMessage.type,payload:data.relayMessage.payload}})}
    },fail);
    addEventListener('pagehide',disconnect,{once:true});
    joinTimer=setTimeout(()=>{if(!finished)fail(Error('The controller did not finish connecting'))},tennis?90_000:35_000);
  });
}

globalThis.PartyRooms={watch,watchRoom,createHost,join,hash,prepare:ensureUser};
dispatchEvent(new Event('partyroomsready'));
