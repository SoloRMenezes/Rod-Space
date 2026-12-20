export function createTouchControls(onAction) {
  const coarse=matchMedia('(pointer:coarse)');
  const root=document.getElementById('touch-controls');
  const stick=root.querySelector('.touch-stick');
  const knob=stick.querySelector('i');
  const run=root.querySelector('[data-action="run"]');
  const vector={forward:0,side:0};
  let pointer=null,running=false,enabled=false;
  function reset() {
    pointer=null;vector.forward=vector.side=0;knob.style.transform='';
    running=false;run.setAttribute('aria-pressed','false');
  }
  function updateDevice() {
    enabled=coarse.matches || navigator.maxTouchPoints>0 && matchMedia('(any-pointer:coarse)').matches;
    document.documentElement.classList.toggle('touch-device',enabled);
    root.hidden=!enabled;
    if(!enabled)reset();
  }
  function move(e) {
    if(e.pointerId!==pointer)return;
    const rect=stick.getBoundingClientRect(),radius=rect.width*.34;
    let x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2;
    const length=Math.hypot(x,y);
    if(length>radius){x*=radius/length;y*=radius/length;}
    const strength=Math.hypot(x,y)/radius;
    const scale=strength<.12?0:(strength-.12)/(.88*radius);
    vector.side=x*scale;vector.forward=-y*scale;
    knob.style.transform='translate('+x+'px,'+y+'px)';
  }
  stick.addEventListener('pointerdown',e=>{
    if(pointer!==null)return;
    e.preventDefault();pointer=e.pointerId;stick.setPointerCapture(pointer);move(e);
  });
  stick.addEventListener('pointermove',move);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(type,e=>{
    if(e.pointerId===pointer){pointer=null;vector.forward=vector.side=0;knob.style.transform='';}
  });
  for(const button of root.querySelectorAll('[data-action]')) {
    button.addEventListener('click',()=>{
      const action=button.dataset.action;
      if(action==='run') {
        running=!running;button.setAttribute('aria-pressed',String(running));
      } else onAction(action);
    });
  }
  coarse.addEventListener('change',updateDevice);
  window.addEventListener('blur',reset);
  updateDevice();
  return {vector,reset,get enabled(){return enabled;},get running(){return running;}};
}
