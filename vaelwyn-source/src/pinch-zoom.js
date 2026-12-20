export const minTouchZoom=1.3;
export const maxTouchZoom=12;

// Spreading fingers brings the camera closer. Keep the ratio independent of DPI.
export function pinchZoomDistance(distance,previous,current) {
  if(previous<8 || current<8)return distance;
  return Math.max(minTouchZoom,Math.min(maxTouchZoom,distance*previous/current));
}

export function approachZoom(current,target,dt) {
  const next=current+(target-current)*(1-Math.exp(-dt*18));
  return Math.abs(next-target)<.005?target:next;
}

export function preventSafariPinch(element) {
  for(const type of ['gesturestart','gesturechange','gestureend'])
    element.addEventListener(type,e=>e.preventDefault(),{passive:false});
}
