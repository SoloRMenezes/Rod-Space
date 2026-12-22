// Sweep horizontal movement in small steps so a fast move cannot cross a cliff.
export const WALK_STEP_HEIGHT=.22;
export function moveAcrossTerrain({x,z,y,grounded},dx,dz,canMove,ground) {
  const count=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.15));
  const sx=dx/count,sz=dz/count,ceiling=y+(grounded?WALK_STEP_HEIGHT:.02);
  const allowed=(nx,nz)=>canMove(nx,nz)&&ground(nx,nz)<=ceiling+1e-6;
  for(let i=0;i<count;i++) {
    if(allowed(x+sx,z))x+=sx;
    if(allowed(x,z+sz))z+=sz;
  }
  return {x,z};
}

// Keep height in world coordinates while jumping or falling.
export function updateVertical({y,velocity,grounded},floor,dt) {
  if(grounded && y-floor<=WALK_STEP_HEIGHT && floor<=y+WALK_STEP_HEIGHT)
    return {y:floor,velocity:0,grounded:true};
  velocity-=17*dt;
  y+=velocity*dt;
  if(y<=floor && velocity<=0)return {y:floor,velocity:0,grounded:true};
  return {y,velocity,grounded:false};
}
