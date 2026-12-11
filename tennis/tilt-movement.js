(function(root){
  const wrap=degrees=>((degrees+180)%360+360)%360-180;
  function createTiltMovement({send,enabled=()=>true,now=()=>performance.now(),enter=16,exit=10,dwell=70,heartbeat=100}){
    let neutral=null,latest=null,lastSensor=-Infinity,blockedUntil=0;
    let x=0,y=0,candidate=null,lastSent=-Infinity;
    function transmit(force=false){
      if(!enabled())return;
      if(force||now()-lastSent>=heartbeat){
        const magnitude=Math.hypot(x,y)||1;
        send(x/magnitude,y/magnitude);lastSent=now();
      }
    }
    function stop(){
      const moving=x||y;x=y=0;candidate=null;
      if(moving){send(0,0);lastSent=now();}
    }
    function calibrate(){stop();neutral=latest&&now()-lastSensor<=700?{...latest}:null;blockedUntil=now()+300;}
    function suppress(ms=260){blockedUntil=Math.max(blockedUntil,now()+ms);stop();}
    function axis(v,previous){
      if(previous&&Math.sign(v)===previous&&Math.abs(v)>=exit)return previous;
      return Math.abs(v)>=enter?Math.sign(v):0;
    }
    function evaluate(){
      if(!enabled()||!latest||!neutral||now()-lastSensor>700){stop();return;}
      if(now()<blockedUntil){stop();return;}
      const roll=wrap(latest.gamma-neutral.gamma),pitch=wrap(latest.beta-neutral.beta);
      const angle=latest.angle*Math.PI/180;
      const horizontal=roll*Math.cos(angle)+pitch*Math.sin(angle);
      const vertical=-roll*Math.sin(angle)+pitch*Math.cos(angle);
      const dx=axis(-horizontal,x),dy=axis(-vertical,y);
      if(!dx&&!dy){stop();return;}
      if(dx===x&&dy===y){candidate=null;transmit();return;}
      // Return to neutral immediately on a released axis; debounce only new directions.
      if(x&&dx!==x||y&&dy!==y){x=dx===x?x:0;y=dy===y?y:0;transmit(true);}
      if(!candidate||candidate.x!==dx||candidate.y!==dy)candidate={x:dx,y:dy,since:now()};
      if(now()-candidate.since>=dwell){x=dx;y=dy;candidate=null;transmit(true);}
    }
    return {
      sample(beta,gamma,angle=0){
        if(!Number.isFinite(beta)||!Number.isFinite(gamma))return;
        latest={beta,gamma,angle};lastSensor=now();
        if(!neutral||neutral.angle!==angle){stop();neutral={...latest};blockedUntil=Math.max(blockedUntil,now()+300);}
        evaluate();
      },
      sensorAlive(){if(latest)lastSensor=now();},
      tick:evaluate,calibrate,suppress,stop
    };
  }
  root.createTiltMovement=createTiltMovement;
  if(typeof module!=="undefined")module.exports={createTiltMovement};
})(globalThis);
