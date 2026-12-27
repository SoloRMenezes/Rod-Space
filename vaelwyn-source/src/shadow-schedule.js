// Refresh shadow maps at 30 Hz, with immediate updates on teleports or scene changes.
export function createShadowSchedule(){
  const interval=1000/30;
  let next=0,lastX=Infinity,lastY=Infinity,lastZ=Infinity,lastScene;
  return (now,focus,sceneKey,force=false)=>{
    const moved=(focus.x-lastX)**2+(focus.y-lastY)**2+(focus.z-lastZ)**2>1;
    if(!force&&!moved&&sceneKey===lastScene&&now+.5<next)return false;
    next=now>next+interval?now+interval:next+interval;
    lastX=focus.x;lastY=focus.y;lastZ=focus.z;lastScene=sceneKey;
    return true;
  };
}
