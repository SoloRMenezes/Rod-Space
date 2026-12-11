(function(){
  const publicBase='https://solormenezes.github.io/Rod-Space/tennis/';
  let library;
  function rooms(){
    if(window.PartyRooms)return Promise.resolve(window.PartyRooms);
    if(!library)library=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Online room service did not load. Check your internet connection.')),20000);
      window.addEventListener('partyroomsready',()=>{clearTimeout(timer);resolve(window.PartyRooms)},{once:true});
      const s=document.createElement('script');s.type='module';s.src='room-service.js?v=7';s.onerror=()=>{clearTimeout(timer);reject(Error('Online room service unavailable.'))};document.head.append(s);
    }).catch(e=>{library=null;throw e});
    return library;
  }
  class TennisSocket{
    constructor(url){
      this.readyState=0;this.slots=new Map();this.reserved=new Map();this.approvals=new Map();this.approved=new Set();this.lastState={type:'state',phase:'idle'};this.params=new URL(url,location.href).searchParams;
      setTimeout(()=>this.connect(),0);
    }
    emit(msg){this.onmessage?.({data:JSON.stringify(msg)})}
    status(message){this.emit({type:'connection_status',message})}
    async connect(){
      let prepared=null;
      try{
        if(this.params.get('role')!=='host'){try{prepared=PartyLan.prepare()}catch{}}
        this.status('Connecting to online room service…');
        const r=await rooms();if(this.readyState===3)return;
        if(this.params.get('role')==='host'){
          const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
          const code=Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>alphabet[n%alphabet.length]).join('');
          const host=await r.createHost({game:'tennis',name:'Tennis '+code,roomId:'tennis-'+code,metadata:{maxPlayers:3,code},onStatus:s=>this.status(s),onConnectionRequest:async req=>{
            for(const [id,t] of this.reserved)if(Date.now()-t>85000){this.reserved.delete(id);this.approved.delete(id);}
            if(this.slots.size+this.reserved.size+this.approvals.size>=2)return false;
            return new Promise(resolve=>{
              const timer=setTimeout(()=>this.approveRequest(req.id,false),45000);
              this.approvals.set(req.id,{resolve,timer});
              this.emit({type:"join_request",id:req.id,name:req.name||"Player"});
            });
          },onConnectionCancelled:id=>{this.approveRequest(id,false);this.reserved.delete(id);this.approved.delete(id);const entry=this.slots.get(id);if(entry)this.drop(entry.peer);},onConnected:p=>this.attach(p)});
          if(this.readyState===3){host.stop();return}
          this.host=host;host.lan.on('message',({peer,data})=>this.receive(peer,data));host.lan.on('close',p=>this.drop(p));this.readyState=1;
          this.emit({type:'room_ready',room:code,players:{}});
          this.timer=setInterval(()=>{for(const entry of this.slots.values())if(Date.now()-entry.seen>25000)this.drop(entry.peer)},5000);
        }else{
          const code=this.params.get('room').toUpperCase();
          this.status('Finding room '+code+'…');
          const room=await new Promise(async(resolve,reject)=>{
            let stop,done=false;
            const finish=(v)=>{if(done)return;done=true;clearTimeout(timer);stop?.();v?resolve(v):reject(Error('Room not found. Check the current six-character code.'))};
            const timer=setTimeout(()=>finish(null),15000);
            try{stop=await r.watchRoom('tennis','tennis-'+code,match=>{if(match)finish(match)},error=>{if(done)return;done=true;clearTimeout(timer);stop?.();reject(error)});if(done)stop()}catch(e){clearTimeout(timer);reject(e)}
          });
          this.status('Waiting for host approval…');
          const joined=await r.join(room,{name:this.params.get('name')||'Player',onStatus:s=>this.status(s),prepared});
          prepared=null;
          if(this.readyState===3){joined.stop?.();joined.client.close?.();return}
          this.joined=joined;this.readyState=1;this.route=joined.route;
          this.lastInbound=Date.now();
          joined.client.on('message',({data})=>{
            if(data?.type!=='tennis')return;
            this.lastInbound=Date.now();const m=data.payload;if(m.type==='joined'){this.confirmed=true;clearTimeout(this.joinTimeout);joined.client.send('tennis',{type:'ack'});}
            this.emit(m);
          });
          joined.client.on('close',()=>{if(this.readyState===3)return;this.close();this.onclose?.()});
          const hello=()=>joined.client.send('tennis',{type:'hello',name:this.params.get('name')||'Player',slot:this.params.get('slot')});
          hello();this.timer=setInterval(()=>{if(this.confirmed&&Date.now()-this.lastInbound>15000){this.close();this.onclose?.();return;}if(!this.confirmed)hello();else if(performance.now()-(this.lastPing||0)>=1200){this.lastPing=performance.now();joined.client.send('tennis',{type:'ping',t:this.lastPing})}},joined.route==='online'?1200:400);
          this.joinTimeout=setTimeout(()=>{if(!this.confirmed){this.close();this.emit({type:'error',message:'Court did not confirm the connection. Please retry.'});this.onclose?.()}},30000);
        }
      }catch(e){prepared?.close();if(this.readyState===3)return;this.readyState=3;this.emit({type:'error',message:e.message});if(this.params.get('role')!=='host')this.onclose?.()}
    }
    approveRequest(id,allow){
      const request=this.approvals.get(id);if(!request)return;
      clearTimeout(request.timer);this.approvals.delete(id);
      const accepted=!!allow&&this.slots.size+this.reserved.size<2;
      if(accepted){this.reserved.set(id,Date.now());this.approved.add(id);}
      request.resolve(accepted);
      this.emit({type:"join_request_closed",id});
    }
    attach(peer){
      const id=peer?.meta?.id;if(!id||!this.approved.has(id))return;
      const existing=this.slots.get(id);
      if(existing){if(peer.relay||!existing.peer.relay){existing.peer=peer;existing.seen=Date.now();}return;}
      if(this.slots.size>=2)return;
      this.reserved.delete(id);
      const slot=[1,2].find(i=>![...this.slots.values()].some(e=>e.slot===i));
      this.slots.set(id,{peer,slot,name:peer.meta.name||'Player '+slot,seen:Date.now(),confirmed:false});
      this.emit({type:'player_joined',slot,name:this.slots.get(id).name,route:peer.relay?'online':'direct'});this.host?.setPlayerCount(1+this.slots.size);
    }
    drop(peer){
      const id=peer?.meta?.id,e=this.slots.get(id);if(!e||e.peer!==peer)return;this.slots.delete(id);this.emit({type:'player_left',slot:e.slot});this.host?.setPlayerCount(1+this.slots.size);
    }
    receive(peer,data){
      if(data?.type!=='tennis')return;
      this.attach(peer);const e=this.slots.get(peer?.meta?.id);if(!e||!this.host)return;
      e.seen=Date.now();const m=data.payload||{};
      if(m.type==='hello'){
        this.host.lan.send(peer,'tennis',{type:'joined',room:this.host.roomId.slice(7),slot:e.slot,name:e.name,state:this.lastState});return;
      }
      if(m.type==='ack'){e.confirmed=true;return}
      if(m.type==='ping'){e.confirmed=true;this.host.lan.send(peer,'tennis',{type:'pong',t:m.t,state:this.lastState});return}
      if(['swing','tilt','move','action','rename'].includes(m.type)){
        if(m.type==='move'&&Number.isSafeInteger(m.moveSeq)){
          if(m.moveSeq<=(e.lastMoveSeq||0))return;
          e.lastMoveSeq=m.moveSeq;
        }
        e.confirmed=true;this.emit({...m,slot:e.slot,route:e.peer.relay?"online":"direct"});
      }
    }
    send(raw){
      if(this.readyState!==1)return;const m=JSON.parse(raw);
      if(this.host){
        if(m.type==='state'){
          const fingerprint=JSON.stringify(m);if(fingerprint===this.fingerprint)return;
          this.fingerprint=fingerprint;m.revision=(this.stateRevision=(this.stateRevision||0)+1);this.lastState=m;
        }
        for(const e of this.slots.values())if(e.confirmed&&(m.type==='state'||m.slot===e.slot||m.slot==='all'))this.host.lan.send(e.peer,'tennis',m)
      }else{
        if(m.type==='move'){m.moveSeq=this.moveSeq=(this.moveSeq||0)+1;m.sentAt=Date.now();}
        this.joined?.client.send('tennis',m);
      }
    }
    close(){for(const id of this.approvals.keys())this.approveRequest(id,false);clearInterval(this.timer);clearTimeout(this.joinTimeout);this.readyState=3;this.host?.stop();this.joined?.stop?.();this.joined?.client.close?.()}
  }
  window.TennisSocket=TennisSocket;
  window.prewarmTennisRooms=()=>rooms().then(r=>r.prepare()).catch(()=>{});
  window.tennisServerInfo=()=>Promise.resolve({httpsUrl:publicBase.replace(/\/$/,''),httpUrl:publicBase.replace(/\/$/,''),preferredPhoneUrl:publicBase});
})();