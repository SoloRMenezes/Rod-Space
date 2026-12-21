export function createGameMusic(){
  const base=`${import.meta.env?.BASE_URL??'./'}game-assets/audio/`;
  const tracks=['explore','combat'].map(name=>{
    const audio=new Audio(base+name+'.ogg');
    audio.loop=true;audio.preload='none';audio.volume=0;
    return audio;
  });
  let volume=1,unlocked=false,level=0,combatMix=0,mixTime=0,playing=false;
  function start(){
    for(const track of tracks)if(track.paused)track.play().catch(()=>{});
  }
  function unlock(){
    unlocked=true;
    if(playing)start();
  }
  function update(dt,enabled,combat){
    const wasPlaying=playing;
    playing=enabled&&!document.hidden;
    if(!unlocked)return;
    if(playing&&!wasPlaying)start();
    level+=Math.max(-dt*1.5,Math.min(dt*1.5,(playing?1:0)-level));
    mixTime+=dt;if(mixTime<.1)return;mixTime=0;
    combatMix+=Math.max(-.1,Math.min(.1,(combat?1:0)-combatMix));
    tracks[0].volume=.32*volume*level*(1-combatMix);
    tracks[1].volume=.32*volume*level*combatMix;
    if(level===0&&!playing)for(const track of tracks)track.pause();
  }
  function setVolume(value){volume=Math.max(0,Math.min(1,value));}
  return {unlock,update,setVolume};
}
