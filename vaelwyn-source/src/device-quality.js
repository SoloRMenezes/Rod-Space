// Use the low-memory path for phones and tablets, including iPad desktop mode.
export function isMobileDevice(nav=globalThis.navigator,coarse=globalThis.matchMedia?.('(pointer: coarse)')?.matches) {
  if(!nav)return false;
  return /Android|iPhone|iPad|iPod/i.test(nav.userAgent||'') ||
    (nav.maxTouchPoints>1 && (nav.platform==='MacIntel'||!!coarse));
}
export const mobileDevice=isMobileDevice();
export function renderPixelRatio(dpr,mobile){
  return Math.min(Number.isFinite(dpr)&&dpr>0?dpr:1,mobile ? .85 : 1.5);
}
