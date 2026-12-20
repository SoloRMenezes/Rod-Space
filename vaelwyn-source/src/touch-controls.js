export function createTouchControls(onAction,layout='joystick') {
  const coarse=matchMedia('(pointer:coarse)');
  const root=document.getElementById('touch-controls');
  const stick=root.querySelector('.touch-stick');
  const knob=stick.querySelector('i');
  const arrows=stick.querySelector('.touch-arrows');
  const dash=root.querySelector('[data-action="dashRun"]');
  const lock=root.querySelector('[data-action="lock"]');
  const vector={forward:0,side:0},directions=new Map();
  let pointer=null,running=false,enabled=false,aimLocked=false,dashPointer=null,holdTimer;
  function reset() {
    pointer=null;vector.forward=vector.side=0;knob.style.transform='';
    directions.clear();stick.classList.remove('active');
    clearTimeout(holdTimer);dashPointer=null;running=false;dash.setAttribute('aria-pressed','false');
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
    if(layout!=='joystick' || pointer!==null)return;
    e.preventDefault();pointer=e.pointerId;stick.setPointerCapture(pointer);
    stick.classList.add('active');move(e);
  });
  stick.addEventListener('pointermove',move);
  function updateDirections() {
    let x=0,y=0;
    for(const direction of directions.values()) {
      x+=direction==='right'?1:direction==='left'?-1:0;
      y+=direction==='up'?1:direction==='down'?-1:0;
    }
    const length=Math.max(1,Math.hypot(x,y));
    vector.side=x/length;vector.forward=y/length;
    stick.classList.toggle('active',directions.size>0);
  }
  for(const button of arrows.querySelectorAll('button')) {
    button.addEventListener('pointerdown',e=>{
      e.preventDefault();button.setPointerCapture(e.pointerId);
      directions.set(e.pointerId,button.dataset.direction);updateDirections();
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,e=>{
      directions.delete(e.pointerId);updateDirections();
    });
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(type,e=>{
    if(e.pointerId===pointer){pointer=null;vector.forward=vector.side=0;knob.style.transform='';stick.classList.remove('active');}
  });
  dash.addEventListener('pointerdown',e=>{
    if(dashPointer!==null)return;
    e.preventDefault();dashPointer=e.pointerId;dash.setPointerCapture(e.pointerId);
    onAction('dash');
    holdTimer=setTimeout(()=>{running=true;dash.setAttribute('aria-pressed','true');},220);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])dash.addEventListener(type,e=>{
    if(e.pointerId!==dashPointer)return;
    clearTimeout(holdTimer);dashPointer=null;running=false;dash.setAttribute('aria-pressed','false');
  });
  for(const button of root.querySelectorAll('[data-action]')) {
    if(button===dash)continue;
    button.addEventListener('click',()=>{
      if(button===lock){aimLocked=!aimLocked;lock.setAttribute('aria-pressed',String(aimLocked));return;}
      onAction(button.dataset.action);
    });
  }
  coarse.addEventListener('change',updateDevice);
  window.addEventListener('blur',reset);
  setLayout(layout);updateDevice();
  return {vector,reset,setLayout,get enabled(){return enabled;},get running(){return running;},get aimLocked(){return aimLocked;}};
}
