export const minCameraPitch=-1.35;
export const maxCameraPitch=1.52;

export function clampCameraPitch(pitch) {
  return Math.max(minCameraPitch,Math.min(maxCameraPitch,pitch));
}

// Keep the camera clear of the character at steep angles. The ground
// constraint is applied by the caller using the terrain height.
export function orbitOffset(zoom,pitch,pull=1) {
  const distance=zoom*pull;
  const height=1.9*pull+Math.sin(pitch)*distance;
  const clearance=Math.max(0,Math.min(1,(3.4-height)/1.1))*2.2;
  const horizontal=Math.max(Math.min(distance,clearance),distance*Math.cos(Math.max(0,pitch)));
  return {
    horizontal,
    height,
    ahead:Math.min(2.8,zoom*.45)*Math.cos(Math.max(0,pitch))
  };
}

// A lower, closer shoulder view keeps the character and the aim line visible.
export function shoulderOffset(zoom,pitch,pull=1) {
  const distance=Math.min(6.2,Math.max(0,zoom)*(3.2/6.2))*pull;
  return {
    horizontal:distance*Math.cos(pitch),
    height:1.65+Math.sin(pitch)*distance,
    ahead:1.1*Math.cos(pitch)
  };
}

// A shortened indoor camera boom can put the lens inside the player's hat.
export function cameraShowsCharacter(camera,feet,firstPerson=false){
 if(firstPerson)return false;
 const horizontal=Math.hypot(camera.x-feet.x,camera.z-feet.z);
 const relativeY=camera.y-feet.y;
 return !(horizontal<1.45&&relativeY>-.2&&relativeY<3.25);
}

// Preserve the camera's player-relative position while smoothing orbit changes.
export function createCameraFollow(){
  let previous=null;
  return {
    reset(){previous=null;},
    update(camera,x,y,z){
      if(previous){
        camera.x+=x-previous.x;camera.y+=y-previous.y;camera.z+=z-previous.z;
      } else previous={};
      previous.x=x;previous.y=y;previous.z=z;
    }
  };
}
