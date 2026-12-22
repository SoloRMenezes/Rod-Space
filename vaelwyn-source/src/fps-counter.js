export function createFpsCounter(element) {
  let start=null,last=null,frames=0;
  function reset(){
    start=last=null;frames=0;
    element.textContent='FPS —';
  }
  function tick(now){
    if(last===null || now-last>1000){
      start=last=now;frames=0;
      return;
    }
    last=now;frames++;
    const elapsed=now-start;
    if(elapsed>=500){
      element.textContent='FPS '+Math.round(frames*1000/elapsed);
      start=now;frames=0;
    }
  }
  return {tick,reset};
}
