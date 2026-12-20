// Angles follow Three.js Y rotation, with the character facing local +Z.
export function angleDifference(from,to) {
  const delta=Math.atan2(Math.sin(to-from),Math.cos(to-from));
  return Math.abs(Math.abs(delta)-Math.PI)<1e-8?Math.PI:delta;
}

export function turnTowards(from,to,dt,speed) {
  const delta=angleDifference(from,to);
  const step=Math.max(0,dt)*speed;
  return from+Math.max(-step,Math.min(step,delta));
}

export function dodgeDirection(facing,dx,dz) {
  const delta=angleDifference(facing,Math.atan2(dx,dz));
  if(Math.abs(delta)>Math.PI*.75)return 'Dodge_Backward';
  if(Math.abs(delta)<Math.PI*.25)return 'Dodge_Forward';
  return delta>0?'Dodge_Right':'Dodge_Left';
}

export function facingForMovement(previous,yaw,locked,dx,dz) {
  if(locked)return yaw+Math.PI;
  return dx*dx+dz*dz>1e-10?Math.atan2(dx,dz):previous;
}
