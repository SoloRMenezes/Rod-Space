(function(){
  window.createFloatingStick=function({screen,enabled,send}){
    const base=document.createElement("div"),knob=document.createElement("div");
    base.className="floating-stick";base.hidden=true;base.setAttribute("aria-hidden","true");knob.className="floating-stick-knob";base.append(knob);document.body.append(base);
    let active=null,originX=0,originY=0,x=0,y=0,lastSent=0,sentX=0,sentY=0;
    const radius=46,deadzone=5;
    const transmit=()=>{lastSent=performance.now();sentX=x;sentY=y;send(-x,-y)};
    const excluded=target=>target?.closest?.("button,a,input,select,label");
    function start(kind,id,cx,cy){
      if(!enabled()||active)return false;
      active={kind,id};originX=cx;originY=cy;x=y=0;
      base.style.left=cx+"px";base.style.top=cy+"px";knob.style.transform="translate(-50%,-50%)";base.hidden=false;
      lastSent=0;sentX=sentY=0;return true;
    }
    function move(cx,cy){
      const dx=cx-originX,dy=cy-originY,d=Math.hypot(dx,dy),visual=Math.min(1,radius/Math.max(1,d));
      const strength=Math.max(0,Math.min(1,(d-deadzone)/(radius-deadzone)));
      x=d?dx/d*strength:0;y=d?dy/d*strength:0;
      knob.style.transform="translate(calc(-50% + "+dx*visual+"px),calc(-50% + "+dy*visual+"px))";
      const changed=Math.hypot(x-sentX,y-sentY);
      const wasMoving=Math.hypot(sentX,sentY)>0;
      const moving=strength>0;
      if(wasMoving!==moving||x*sentX+y*sentY<0||(changed>=.025&&performance.now()-lastSent>=16))transmit();
    }
    function release(){
      if(!active)return;
      const previous=active;active=null;x=y=0;base.hidden=true;transmit();
      if(previous.kind==="pointer"&&screen.hasPointerCapture?.(previous.id))screen.releasePointerCapture(previous.id);
    }
    screen.addEventListener("pointerdown",e=>{
      if((e.pointerType!=="touch"&&e.button!==0)||excluded(e.target))return;
      if(!start("pointer",e.pointerId,e.clientX,e.clientY))return;
      e.preventDefault();try{screen.setPointerCapture(e.pointerId)}catch{}
    },{capture:true,passive:false});
    window.addEventListener("pointermove",e=>{
      if(active?.kind!=="pointer"||active.id!==e.pointerId)return;
      e.preventDefault();move(e.clientX,e.clientY);
    },{capture:true,passive:false});
    for(const event of ["pointerup","pointercancel","lostpointercapture"])window.addEventListener(event,e=>{
      if(active?.kind==="pointer"&&active.id===e.pointerId)release();
    },true);
    screen.addEventListener("touchstart",e=>{
      if(excluded(e.target))return;
      const touch=e.changedTouches[0];if(!touch)return;
      if(!active)start("touch",touch.identifier,touch.clientX,touch.clientY);
      if(active)e.preventDefault();
    },{capture:true,passive:false});
    window.addEventListener("touchmove",e=>{
      if(active?.kind!=="touch")return;
      const touch=Array.from(e.touches).find(t=>t.identifier===active.id);
      if(touch){e.preventDefault();move(touch.clientX,touch.clientY);}
    },{capture:true,passive:false});
    for(const event of ["touchend","touchcancel"])window.addEventListener(event,e=>{
      if(active?.kind==="touch"&&Array.from(e.changedTouches).some(t=>t.identifier===active.id))release();
    },true);
    window.addEventListener("blur",release);window.addEventListener("pagehide",release);
    document.addEventListener("visibilitychange",()=>{if(document.hidden)release()});
    const timer=setInterval(()=>{if(active){if(!enabled())release();else if((Math.hypot(x,y)>0||Math.hypot(sentX,sentY)>0)&&performance.now()-lastSent>100)transmit()}},100);
    return{release,destroy(){release();clearInterval(timer);base.remove()}};
  };
})();
