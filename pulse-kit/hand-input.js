// Use the palm rather than a fingertip, so finger curls do not become drum hits.
export function palmCenter(points) {
  const indices = [0, 5, 9, 13, 17];
  return indices.reduce((center, i) => ({
    x: center.x + points[i].x / indices.length,
    y: center.y + points[i].y / indices.length,
    z: center.z + (points[i].z || 0) / indices.length
  }), {x: 0, y: 0, z: 0});
}

export function wristBend(points) {
  const wrist=points[0], index=points[5], pinky=points[17];
  // Knuckle bases stay trackable with a fist or pencil grip. Fingertips are
  // deliberately excluded: opening/closing the fingers must not count as a hit.
  const width=Math.max(.04,Math.hypot(index.x-pinky.x,index.y-pinky.y,(index.z||0)-(pinky.z||0)));
  const knuckles=[5,9,13,17].reduce((sum,i)=>sum+points[i].y,0)/4;
  return (knuckles-wrist.y)/width;
}

export class HandStrikeDetector {
  constructor(){this.states=new Map();}
  reset(){this.states.clear();}
  update(key,points,now){
    const bend=wristBend(points), y=points[0].y, previous=this.states.get(key);
    if(!previous||now-previous.time>220){
      this.states.set(key,{bend,y,time:now,armed:true,peak:bend,armPeak:y,armTop:y,lastHit:-Infinity});
      return false;
    }
    const dt=Math.max(.012,(now-previous.time)/1000),delta=bend-previous.bend,dy=y-previous.y;
    // Either lifting the arm or cocking the wrist prepares the next stroke.
    if(!previous.armed&&now-previous.lastHit>130&&
       (bend<previous.peak-.22||y<previous.armPeak-.035)){
      previous.armed=true;previous.armTop=y;
    }
    if(previous.armed)previous.armTop=Math.min(previous.armTop,y);
    const wristStrike=delta>.10&&delta/dt>1.8;
    const armStrike=y-previous.armTop>.035&&dy/dt>.30;
    const strike=previous.armed&&(wristStrike||armStrike)&&now-previous.lastHit>180;
    if(strike){
      previous.armed=false;previous.peak=bend;previous.armPeak=y;previous.lastHit=now;
    }
    if(!previous.armed){previous.peak=Math.max(previous.peak,bend);previous.armPeak=Math.max(previous.armPeak,y);}
    previous.bend=bend;previous.y=y;previous.time=now;
    return strike;
  }
}

// Limits measured from the user's camera reference poses (mirrored preview).
// Left palm: 12% outer, 32% inner. Right palm: 88% outer, 63% inner.
// Both inner poses select the centre drum while preserving a gap between meshes.
export class HandAim {
  reset() {}
  update(key,points){
    const mirroredX=1-palmCenter(points).x;
    if(key==='Left'){
      const t=Math.max(0,Math.min(1,(mirroredX-.12)/.20));
      return -3.6+t*3.15;
    }
    const t=Math.max(0,Math.min(1,(mirroredX-.63)/.25));
    return .45+t*3.15;
  }
}
