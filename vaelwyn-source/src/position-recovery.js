// Remember a legal landing position even while admin flight ignores collisions.
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);

export function createPositionRecovery(isClear,ground) {
  let last=null;
  const clear=p=>valid(p)&&isClear(p.x,p.z);
  function remember(p) {
    if(!clear(p))return false;
    last={x:p.x,y:Number.isFinite(p.y)?p.y:ground(p.x,p.z),z:p.z};
    return true;
  }
  function track(from,to) {
    if(remember(to))return;
    if(!valid(from)||!valid(to))return;
    // At high flight speed, preserve the last walkable point just before
    // entering the obstacle, not merely the previous frame's position.
    const count=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/.15));
    for(let i=0;i<count;i++){
      const t=i/count;
      remember({x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t,z:from.z+(to.z-from.z)*t});
    }
  }
  function nearest(position){
    if(!valid(position))return null;
    // Recovery for legacy saves that began inside geometry with no history.
    for(let r=.25;r<=40;r+=.25){
      const samples=Math.max(12,Math.ceil(2*Math.PI*r/.25));
      for(let i=0;i<samples;i++){
        const a=i/samples*Math.PI*2;
        const p={x:position.x+Math.cos(a)*r,z:position.z+Math.sin(a)*r};
        if(clear(p))return {...p,y:ground(p.x,p.z)};
      }
    }
    const spawn={x:-1,z:23};return clear(spawn)?{...spawn,y:ground(spawn.x,spawn.z)}:null;
  }
  return {
    remember,track,
    reset(saved=null){last=null;if(saved)remember(saved);},
    snapshot(){return last?{...last}:null;},
    recover(position,flight=false){
      if(clear(position)){remember(position);return null;}
      const p=clear(last)?last:nearest(position);
      if(!p)return null;
      const floor=ground(p.x,p.z),safe={x:p.x,z:p.z,y:flight?Math.max(floor,p.y):floor};
      remember(safe);return safe;
    }
  };
}
