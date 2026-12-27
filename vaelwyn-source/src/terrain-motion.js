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
export function moveAcrossSurfaces(state,dx,dz,canMove,ground,objects,out){
  let {x,z,y,grounded:supported}=state;
  const stationary=dx===0&&dz===0;
  const count=stationary?1:Math.max(1,Math.ceil(Math.hypot(dx,dz)/.10)),sx=dx/count,sz=dz/count;
  for(let i=0;i<count;i++){
    for(let axis=0;axis<2;axis++){
      // A zero-length axis cannot move the actor. Checking it again can
      // repeatedly rescan nearby building triangles during straight walks.
      if(!stationary && (axis===0?sx:sz)===0)continue;
      const nx=axis===0?x+sx:x,nz=axis===0?z:z+sz;
      const oldY=y,oldSupport=supported,attempts=stationary?2:1;
      for(let attempt=0;attempt<attempts;attempt++){
        const terrain=ground(nx,nz);
        if(terrain>y+(supported?WALK_STEP_HEIGHT:.02)+1e-6)break;
        const object=objects(nx,nz,y+(supported?OBJECT_STEP_HEIGHT:.02));
        const surface=Math.max(terrain,object);
        const stepDown=object>=terrain?OBJECT_STEP_HEIGHT:WALK_STEP_HEIGHT;
        const snap=supported&&surface>=y-stepDown;
        const feet=snap?surface:Math.max(y,surface);
        if(!canMove(nx,nz,feet))break;
        x=nx;z=nz;
        if(snap)y=surface;
        else if(surface<y-.02)supported=false;
        if(y===oldY&&supported===oldSupport)break;
      }
      // The stationary Y/support change was already checked twice.
      if(stationary)break;
    }
  }
  if(out){out.x=x;out.z=z;out.y=y;out.grounded=supported;return out;}
  return {x,z,y,grounded:supported};
}

// Smooth small changes in support height for the camera and character only.
// Physics continues to use the exact surface height.
export function createGroundSmoother() {
  let height=null;
  return {
    reset(){height=null;},
    update(y,grounded,dt){
      if(height===null || !grounded || Math.abs(y-height)>.6)height=y;
      else height+=(y-height)*(1-Math.exp(-dt*18));
      return height;
    }
  };
}
