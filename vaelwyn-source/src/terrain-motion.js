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

// Building stairs use discrete model risers; terrain retains its original cliff limit.
export const OBJECT_STEP_HEIGHT=.45;
export function moveAcrossSurfaces({x,z,y,grounded},dx,dz,canMove,ground,objects){
  const count=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.10)),sx=dx/count,sz=dz/count;
  let supported=grounded;
  function tryMove(nx,nz){
    const terrain=ground(nx,nz);
    if(terrain>y+(supported?WALK_STEP_HEIGHT:.02)+1e-6)return;
    const object=objects(nx,nz,y+(supported?OBJECT_STEP_HEIGHT:.02));
    const surface=Math.max(terrain,object);
    const stepDown=object>=terrain?OBJECT_STEP_HEIGHT:WALK_STEP_HEIGHT;
    const snap=supported&&surface>=y-stepDown;
    const feet=snap?surface:Math.max(y,surface);
    if(!canMove(nx,nz,feet))return;
    x=nx;z=nz;
    if(snap){y=surface;}
    else if(surface<y-.02)supported=false;
  }
  // A stationary actor still needs one support check after a floor changes.
  // Repeating the same query cannot change the result.
  if(dx===0&&dz===0){
    const oldY=y,oldSupport=supported;
    tryMove(x,z);
    if(y!==oldY||supported!==oldSupport)tryMove(x,z);
  }
  else for(let i=0;i<count;i++){tryMove(x+sx,z);tryMove(x,z+sz);}
  return {x,z,y,grounded:supported};
}
