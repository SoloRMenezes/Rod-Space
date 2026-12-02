import {ground} from './geography.mjs';

const surface=.8,minWaterDepth=4;
export const belowSurface=p=>p.y<surface;
export const inWater=p=>p.dive?.phase==='submerged'||p.dive?.phase==='surfacing';

export function diveControls(p,input){
 const requested=input.pitchTarget??(p.pitch+(input.pitch??0)*.18);
 return {
  ...input,bank:Math.max(-.55,Math.min(.55,input.bank??0)),turn:input.turn*.55,
  pitchTarget:Math.max(-.32,Math.min(.45,requested)),
 };
}

export function advanceDive(p){
 if(p.y>=surface){p.dive=null;return}
 const floor=ground(p.x,p.z);
 if(!inWater(p)){
  if(floor>-minWaterDepth)return;
  p.dive={phase:'submerged'};
  p.speed=Math.max(65,p.speed*.58);
  p.y=Math.max(floor+1.6,Math.min(-1.6,p.y));
  p.pitch=Math.max(-.32,p.pitch);
  p.stall=0;p.sink=0;
 }else if(floor< -2&&p.y<floor+1.6){
  p.y=floor+1.6;
  p.pitch=Math.max(0,p.pitch);
 }
}
