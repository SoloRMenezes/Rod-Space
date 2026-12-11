(function(){
  const publicBase='https://solormenezes.github.io/Rod-Space/tennis/';
  let library;
  function rooms(){
    if(window.PartyRooms)return Promise.resolve(window.PartyRooms);
    if(!library)library=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Room service unavailable. Keyboard play still works.')),15000);
      window.addEventListener('partyroomsready',()=>{clearTimeout(timer);resolve(window.PartyRooms)},{once:true});
      const s=document.createElement('script');s.type='module';s.src='../party-rooms.js';s.onerror=()=>{clearTimeout(timer);reject(Error('Room service unavailable'))};document.head.append(s);
    }).catch(e=>{library=null;throw e});
    return library;
  }
  function status(s){const el=document.getElementById('phoneUrlText');if(el)el.textContent=s}
  class TennisSocket{
    constructor(url){this.readyState=0;this.slots=new Map();this.lastState={phase:'idle'};this.params=new URL(url,location.href).searchParams;setTimeout(()=>this.connect(),0)}
    emit(msg){this.onmessage?.({data:JSON.stringify(msg)})}
    async connect(){
      try{
        const r=await rooms();
        if(this.params.get('role')==='host'){
          const code=Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('');
          const host=await r.createHost({game:'tennis',name:'Tennis '+code,roomId:'tennis-'+code,metadata:{maxPlayers:3,code},onStatus:status,onConnectionRequest:async()=>this.slots.size<2,onConnected:p=>this.attach(p)});
          this.host=host;host.lan.on('message',({peer,data})=>this.receive(peer,data));host.lan.on('close',p=>this.drop(p));this.readyState=1;this.emit({type:'room_ready',room:code,players:{}});
          this.timer=setInterval(()=>{for(const entry of this.slots.values())if(Date.now()-entry.seen>20000)this.drop(entry.peer)},5000);
        }else{
          const code=this.params.get('room').toUpperCase();
          const room=await new Promise(async(resolve,reject)=>{let stop,done=false;const finish=(v)=>{if(done)return;done=true;clearTimeout(timer);stop?.();v?resolve(v):reject(Error('Room not found. Check the code.'))};const timer=setTimeout(()=>finish(null),9000);try{stop=await r.watch('tennis',list=>{const match=list.find(x=>x.id==='tennis-'+code);if(match)finish(match)},()=>finish(null));if(done)stop()}catch(e){clearTimeout(timer);reject(e)}});
          const joined=await r.join(room,{name:this.params.get('name')||'Player',onStatus:s=>{const el=document.getElementById('connMeta');if(el)el.textContent=s}});
          this.joined=joined;this.readyState=1;
          joined.client.on('message',({data})=>{if(data?.type==='tennis')this.emit(data.payload)});
          joined.client.on('close',()=>{this.readyState=3;this.onclose?.()});
          joined.client.send('tennis',{type:'hello',name:this.params.get('name')||'Player',slot:this.params.get('slot')});
          this.timer=setInterval(()=>joined.client.send('tennis',{type:'hello',name:this.params.get('name')||'Player'}),4000);
        }
      }catch(e){this.readyState=3;status(e.message);this.emit({type:'error',message:e.message});if(this.params.get('role')!=='host')this.onclose?.()}
    }
    attach(peer){const id=peer?.meta?.id;if(!id||this.slots.has(id)||this.slots.size>=2)return;const slot=[1,2].find(i=>![...this.slots.values()].some(e=>e.slot===i));this.slots.set(id,{peer,slot,name:peer.meta.name||'Player '+slot,seen:Date.now()});this.emit({type:'player_joined',slot,name:this.slots.get(id).name});this.host?.setPlayerCount(1+this.slots.size)}
    drop(peer){const id=peer?.meta?.id,e=this.slots.get(id);if(!e)return;this.slots.delete(id);this.emit({type:'player_left',slot:e.slot});this.host?.setPlayerCount(1+this.slots.size)}
    receive(peer,data){if(data?.type!=='tennis')return;this.attach(peer);const e=this.slots.get(peer?.meta?.id);if(!e)return;e.seen=Date.now();const m=data.payload||{};if(m.type==='hello'){if(!e.joined){e.joined=true;this.host.lan.send(peer,'tennis',{type:'joined',room:this.host.roomId.slice(7),slot:e.slot,name:e.name,state:this.lastState})}else this.host.lan.send(peer,'tennis',this.lastState);return}if(m.type==='ping'){this.host.lan.send(peer,'tennis',{type:'pong',t:m.t});return}if(['swing','tilt','move','action','rename'].includes(m.type))this.emit({...m,slot:e.slot})}
    send(raw){if(this.readyState!==1)return;const m=JSON.parse(raw);if(this.host){if(m.type==='state')this.lastState=m;for(const e of this.slots.values())if(m.type==='state'||m.slot===e.slot||m.slot==='all')this.host.lan.send(e.peer,'tennis',m)}else this.joined?.client.send('tennis',m)}
    close(){clearInterval(this.timer);this.readyState=3;this.host?.stop();this.joined?.stop?.();this.joined?.client.close?.()}
  }
  window.TennisSocket=TennisSocket;
  window.tennisServerInfo=()=>Promise.resolve({httpsUrl:publicBase.replace(/\/$/,''),httpUrl:publicBase.replace(/\/$/,''),preferredPhoneUrl:publicBase});
  window.addEventListener('pagehide',()=>{});
})();
