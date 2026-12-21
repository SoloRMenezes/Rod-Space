// A quiet, short menu tone. Gameplay movement and combat remain silent.
export function createUiSfx(getVolume, createContext=()=>new AudioContext()) {
  let context;
  function play() {
    const volume=Math.max(0,Math.min(1,getVolume()));
    if(!volume)return;
    try {
      context??=createContext();
      if(context.state==='suspended')context.resume().catch(()=>{});
      const start=context.currentTime,osc=context.createOscillator(),gain=context.createGain();
      osc.type='sine';osc.frequency.setValueAtTime(620,start);
      osc.frequency.exponentialRampToValueAtTime(480,start+.055);
      gain.gain.setValueAtTime(.0001,start);
      gain.gain.exponentialRampToValueAtTime(Math.max(.0001,.035*volume),start+.008);
      gain.gain.exponentialRampToValueAtTime(.0001,start+.065);
      osc.connect(gain);gain.connect(context.destination);
      osc.onended=()=>{osc.disconnect();gain.disconnect();};
      osc.start(start);osc.stop(start+.07);
    } catch { /* Audio may be unavailable in the host. */ }
  }
  return {play};
}
