const REPLACEABLE = new Set(["move", "tilt", "state", "hello", "joined", "ack", "ping", "pong"]);
const MAX_EVENTS = 24;
export function createRelayWriter(write, { interval=80, now=()=>Date.now() }={}){
  let sequence=0,latest={},events=[],dirty=false,busy=false,closed=false,timer=null,lastWrite=-Infinity;
  function schedule(urgent=false){
    if(closed||busy||!dirty)return;
    if(timer!==null){if(!urgent)return;clearTimeout(timer);timer=null;}
    const wait=urgent?0:Math.max(0,interval-(now()-lastWrite));
    if(wait){timer=setTimeout(()=>{timer=null;flush()},wait);return;}
    flush();
  }
  async function flush(){
    if(closed||busy||!dirty)return;
    busy=true;dirty=false;lastWrite=now();
    const packet={version:2,sequence,latest:{...latest},events:events.slice()};
    try{await write(packet)}
    catch{
      // Retain the newest position and bounded event history; a later input retries.
    }finally{
      busy=false;schedule();
    }
  }
  function send(type,payload){
    if(closed)return;
    const message={type,payload,sequence:++sequence};
    const kind=type==="tennis"?payload?.type:null;
    if(REPLACEABLE.has(kind))latest[kind]=message;
    else{
      events.push(message);
      if(events.length>MAX_EVENTS)events=events.slice(-MAX_EVENTS);
    }
    dirty=true;
    schedule(!REPLACEABLE.has(kind)||kind==="joined"||kind==="hello"||kind==="ack"||(kind==="move"&&!payload.dir&&!payload.depth));
  }
  return {send,close(){closed=true;dirty=false;if(timer!==null)clearTimeout(timer);timer=null;}};
}
export function createRelayReader(receive){
  let seen=0;
  return packet=>{
    if(packet?.version!==2||!Number.isSafeInteger(packet.sequence)||packet.sequence<=seen)return;
    const messages=[...Object.values(packet.latest||{}),...(Array.isArray(packet.events)?packet.events:[])]
      .filter(m=>Number.isSafeInteger(m?.sequence)&&m.sequence>seen&&m.sequence<=packet.sequence)
      .sort((a,b)=>a.sequence-b.sequence);
    for(const message of messages){
      if(message.sequence<=seen)continue;
      seen=message.sequence;
      receive(message.type,message.payload);
    }
    seen=Math.max(seen,packet.sequence);
  };
}
