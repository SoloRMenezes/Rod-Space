export const MINI_RADIUS=90,MINI_SCALE=90/130;
const markerRangeSquared=((MINI_RADIUS+2)/MINI_SCALE)**2;
// Only repaint the canvas when its visible inputs change.
export function createMiniMapCache(){
 let x=NaN,z=NaN,yaw=NaN,selected=null,valid=false;
 const markers=[];
 function update(player,hostiles,selection){
  let changed=!valid||x!==player.x||z!==player.z||yaw!==player.yaw||selected!==selection;
  let count=0;
  for(const h of hostiles){
   const mx=h.root.position.x,mz=h.root.position.z,dx=mx-player.x,dz=mz-player.z;
   if(dx*dx+dz*dz>markerRangeSquared)continue;
   if(markers[count]!==mx||markers[count+1]!==mz)changed=true;
   markers[count++]=mx;markers[count++]=mz;
  }
  if(count!==markers.length)changed=true;
  markers.length=count;
  x=player.x;z=player.z;yaw=player.yaw;selected=selection;valid=true;
  return changed;
 }
 return {update,markers,invalidate(){valid=false;}};
}
