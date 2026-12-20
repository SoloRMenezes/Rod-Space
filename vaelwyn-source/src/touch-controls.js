import { bindTouchPress } from './touch-press.js';

export function createTouchControls(onAction,layout='joystick') {
  const coarse=matchMedia('(pointer:coarse)');
  const root=document.getElementById('touch-controls');
  const stick=root.querySelector('.touch-stick');
  const zone=root.querySelector('.touch-move-zone');
  const knob=stick.querySelector('i');
  const arrows=stick.querySelector('.touch-arrows');
  const lock=root.querySelector('[data-action="lock"]');
  const vector={forward:0,side:0},directions=new Map();
  let pointer=null,origin=null,running=false,enabled=false,aimLocked=false,lastForwardTap=-Infinity,runningPointer=null;
  function reset() {
    pointer=null;origin=null;stick.style.left=stick.style.top='';vector.forward=vector.side=0;knob.style.transform='';
    directions.clear();stick.classList.remove('active','running');
    running=false;runningPointer=null;lastForwardTap=-Infinity;
  }
  function setLayout(value) {
    reset();layout=value==='arrows'?'arrows':'joystick';
    stick.dataset.layout=layout;
    stick.setAttribute('aria-label',layout==='arrows'?'Directional movement':'Movement joystick');
  }
  function updateDevice() {
    enabled=coarse.matches || navigator.maxTouchPoints>0 && matchMedia('(any-pointer:coarse)').matches;
    document.documentElement.classList.toggle('touch-device',enabled);
    root.hidden=!enabled;
    if(!enabled)reset();
  }
  function move(e) {
    if(e.pointerId!==pointer)return;
    const radius=stick.getBoundingClientRect().width*.34;
    let x=e.clientX-origin.x,y=e.clientY-origin.y;
    const distance=Math.hypot(x,y);
    running=distance>=radius*.9;
    if(distance>radius){x*=radius/distance;y*=radius/distance;}
    const strength=Math.hypot(x,y)/radius;
    const scale=strength<.12?0:(strength-.12)/(.88*radius);
    vector.side=x*scale;vector.forward=-y*scale;
    knob.style.transform='translate('+x+'px,'+y+'px)';
    stick.classList.toggle('running',running);
  }
  zone.addEventListener('pointerdown',e=>{
    if(layout!=='joystick' || pointer!==null)return;
    e.preventDefault();pointer=e.pointerId;zone.setPointerCapture(pointer);
    origin={x:e.clientX,y:e.clientY};
    const bounds=root.getBoundingClientRect();
    stick.style.left=(origin.x-bounds.left)+'px';
    stick.style.top=(origin.y-bounds.top)+'px';
    stick.classList.add('active');move(e);
  });
  zone.addEventListener('pointermove',move);
  function updateDirections() {
    let x=0,y=0;
    for(const direction of directions.values()) {
      x+=direction==='right'?1:direction==='left'?-1:0;
      y+=direction==='up'?1:direction==='down'?-1:0;
    }
    const length=Math.max(1,Math.hypot(x,y));
    vector.side=x/length;vector.forward=y/length;
    stick.classList.toggle('active',directions.size>0);
    stick.classList.toggle('running',running);
  }
  for(const button of arrows.querySelectorAll('button')) {
    button.addEventListener('pointerdown',e=>{
      if(layout!=='arrows')return;
      e.preventDefault();button.setPointerCapture(e.pointerId);
      const direction=button.dataset.direction;
      if(direction==='up') {
        const now=performance.now();
        if(now-lastForwardTap<300){runningPointer=e.pointerId;running=true;lastForwardTap=-Infinity;}
        else lastForwardTap=now;
      }
      directions.set(e.pointerId,direction);updateDirections();
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,e=>{
      directions.delete(e.pointerId);
      if(e.pointerId===runningPointer){runningPointer=null;running=false;}
      if(type==='pointercancel')lastForwardTap=-Infinity;
      updateDirections();
    });
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])zone.addEventListener(type,e=>{
    if(e.pointerId===pointer){
      pointer=null;origin=null;stick.style.left=stick.style.top='';vector.forward=vector.side=0;running=false;knob.style.transform='';
      stick.classList.remove('active','running');
    }
  });
  for(const button of root.querySelectorAll('[data-action]')) {
    bindTouchPress(button,()=>{
      if(button===lock){aimLocked=!aimLocked;lock.setAttribute('aria-pressed',String(aimLocked));return;}
      onAction(button.dataset.action);
    });
  }
  coarse.addEventListener('change',updateDevice);
  window.addEventListener('blur',reset);
  setLayout(layout);updateDevice();
  return {vector,reset,setLayout,get enabled(){return enabled;},get running(){return running;},get aimLocked(){return aimLocked;}};
}
