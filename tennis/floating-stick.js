(function(){
  window.createFloatingStick=function({screen,enabled,send}){
    const base=document.createElement("div"),knob=document.createElement("div");
    base.className="floating-stick";base.hidden=true;base.setAttribute("aria-hidden","true");knob.className="floating-stick-knob";base.append(knob);document.body.append(base);
    let pointer=null,originX=0,originY=0,x=0,y=0,lastSent=0;
    const radius=46,deadzone=7;
    const transmit=()=>{lastSent=performance.now();send(-x,-y)};
    function release(){
      if(pointer===null)return;
      const id=pointer;pointer=null;x=y=0;base.hidden=true;transmit();
      if(screen.hasPointerCapture?.(id))screen.releasePointerCapture(id);
    }
    screen.addEventListener("pointerdown",e=>{
      if(!enabled()||pointer!==null||e.button!==0||e.target.closest("button,a,input,select,label"))return;
      e.preventDefault();e.stopImmediatePropagation();
      pointer=e.pointerId;originX=e.clientX;originY=e.clientY;x=y=0;
      base.style.left=originX+"px";base.style.top=originY+"px";knob.style.transform="translate(-50%,-50%)";base.hidden=false;
      try{screen.setPointerCapture(pointer)}catch{}
      transmit();
    },true);
    screen.addEventListener("pointermove",e=>{
      if(e.pointerId!==pointer)return;e.preventDefault();e.stopImmediatePropagation();
      const dx=e.clientX-originX,dy=e.clientY-originY,d=Math.hypot(dx,dy),visual=Math.min(1,radius/Math.max(1,d));
      const strength=Math.max(0,Math.min(1,(d-deadzone)/(radius-deadzone)));
      x=d?dx/d*strength:0;y=d?dy/d*strength:0;
      knob.style.transform="translate(calc(-50% + "+dx*visual+"px),calc(-50% + "+dy*visual+"px))";
      if(performance.now()-lastSent>=32)transmit();
    },true);
    for(const event of ["pointerup","pointercancel","lostpointercapture"])screen.addEventListener(event,e=>{if(e.pointerId===pointer){e.preventDefault();e.stopImmediatePropagation();release()}},true);
    window.addEventListener("blur",release);window.addEventListener("pagehide",release);
    document.addEventListener("visibilitychange",()=>{if(document.hidden)release()});
    const timer=setInterval(()=>{if(pointer!==null){if(!enabled())release();else if(performance.now()-lastSent>90)transmit()}},100);
    return{release,destroy(){release();clearInterval(timer);base.remove()}};
  };
})();