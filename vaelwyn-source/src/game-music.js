export function createGameMusic(){
  const base=(import.meta.env?.BASE_URL??'./')+'game-assets/audio/';
  let context=null,buffers=null,voices=null,volume=1,unlocked=false;
  let level=0,combatMix=0,mixTime=0,playing=false,offset=0,startedAt=0;
  async function preload(){
    const AudioContextClass=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!AudioContextClass)throw Error('Web Audio is unavailable');
    context=new AudioContextClass();
    buffers=await Promise.all(['explore','combat'].map(async name=>{
      const response=await fetch(base+name+'.ogg');
      if(!response.ok)throw Error('Music download failed: '+name);
      return context.decodeAudioData(await response.arrayBuffer());
    }));
  }
  function start(){
    if(!unlocked||!buffers||voices)return;
    startedAt=context.currentTime;
    voices=buffers.map(buffer=>{
      const source=context.createBufferSource(),gain=context.createGain();
      source.buffer=buffer;source.loop=true;gain.gain.value=0;
      source.connect(gain);gain.connect(context.destination);
      source.start(0,offset%buffer.duration);return {source,gain};
    });
  }
  function stop(){
    if(!voices)return;
    offset+=context.currentTime-startedAt;
    for(const {source,gain} of voices){source.stop();source.disconnect();gain.disconnect();}
    voices=null;
  }
  function unlock(){
    unlocked=true;
    if(context?.state==='suspended')context.resume().catch(()=>{});
    if(playing)start();
  }
  function update(dt,enabled,combat){
    playing=enabled;
    if(!unlocked||!buffers)return;
    if(playing)start();
    level+=Math.max(-dt*1.5,Math.min(dt*1.5,(playing?1:0)-level));
    mixTime+=dt;if(mixTime<.1)return;mixTime=0;
    combatMix+=Math.max(-.1,Math.min(.1,(combat?1:0)-combatMix));
    if(voices){
      voices[0].gain.gain.value=.32*volume*level*(1-combatMix);
      voices[1].gain.gain.value=.32*volume*level*combatMix;
    }
    if(level===0&&!playing)stop();
  }
  function setVolume(value){volume=Math.max(0,Math.min(1,value));}
  return {preload,unlock,update,setVolume};
}
