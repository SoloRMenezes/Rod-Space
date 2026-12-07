import {clamp,flightVelocity,moveAircraft,turnVelocity,HALF,MAX_BANK} from './sim.mjs?v=20261207-stall';
import {wrapAngle} from './aircraft.mjs';
import {ENGINE_STUTTER_AT} from './damage.mjs?v=20261207-shield';

export class Pilot{
 reset(p){this.pose={...p};this.bank=p.bank;this.pitch=p.pitch}
 // turn is -1..1 (A/D or the stick). Bank is the *target* for that input, not
 // an increment: holding a turn key holds a fixed angle instead of rolling the
 // aircraft past inverted, which used to reverse the turn direction.
 steer(turn, pitchStep, rollRate = 0, dt = 0){
  const p=this.pose;if(!p||p.dead)return;
  // Visual bank and commanded bank are the same angle, so the aircraft's tilt
  // always matches how hard it is actually turning.
  // turn === null means "leave the bank alone"; used mid-roll, where the
  // maneuver owns the bank but the player should still be able to pitch.
  if(turn!==null&&turn!==undefined){
   const target=clamp(turn,-1,1)*MAX_BANK;
   if(rollRate>0&&dt>0){
    const error=wrapAngle(target-this.bank);
    this.bank=wrapAngle(this.bank+clamp(error,-rollRate*dt,rollRate*dt));
   }else{
    this.bank=wrapAngle(target);
   }
  }
  if(pitchStep){
   let lead=wrapAngle(this.pitch-p.pitch);
   if(lead*pitchStep<0)lead=0;
   this.pitch=wrapAngle(p.pitch+clamp(lead+pitchStep,-.19,.19))
  }
 }
 frame(server,input,age,dt){
  let p=this.pose;
  if(server.blackout&&!server.dead){
   this.reset(server);moveAircraft(this.pose,input,Math.min(age,.13));return this.pose;
  }
  if(p?.blackout&&!server.blackout){this.reset(server);return this.pose}
  if(server.reversal&&!server.dead){
   this.reset({...server,reversal:{...server.reversal}});
   moveAircraft(this.pose,input,Math.min(age,.13));
   this.bank=this.pose.bank;this.pitch=this.pose.pitch;
   return this.pose;
  }
  if(p?.reversal&&!server.reversal){this.reset(server);return this.pose}
  if(!p||p.dead||server.dead||Math.hypot(server.x-p.x,server.y-p.y,server.z-p.z)>160){
   this.reset(server);return this.pose
  }
  p.verticalStall=Boolean(server.verticalStall);p.rainDrive=server.rainDrive;p.level=server.level;p.mods=server.mods;p.damage=server.damage;p.dragged=server.dragged;p.boost=Math.max(0,(server.boost??0)-age);
  p.rushLeft=Math.max(0,(server.rushLeft??0)-age);
  p.handlingLeft=Math.max(0,(server.handlingLeft??0)-age);
  p.brakeLeft=Math.max(0,(server.brakeLeft??0)-age);
  const correction=-Math.expm1(-dt*7);
  p.sink=(p.sink??0)+((server.sink??0)-(p.sink??0))*correction;
  p.stall=(p.stall??0)+((server.stall??0)-(p.stall??0))*correction;
  p.dive=server.dive?{...server.dive}:null;
  if((p.damage?.engine??0)>=ENGINE_STUTTER_AT){
   const targetPhase=(server.enginePhase??0)+Math.min(age,.18)*(3.1+2.0*p.damage.engine);
   p.enginePhase=(p.enginePhase??0)+wrapAngle(targetPhase-(p.enginePhase??0))*(-Math.expm1(-dt*8));
  }
  moveAircraft(p,input,dt);
  // Correct drift gradually toward the latest authoritative trajectory.
  const f=flightVelocity(server),lead=Math.min(age,.18);
  const blend=-Math.expm1(-dt*6);
  p.x+=(server.x+f[0]*lead-p.x)*blend;
  p.y+=(server.y+f[1]*lead-p.y)*blend;
  p.z+=(server.z+f[2]*lead-p.z)*blend;
  const turnBank=input.rolling&&input.turn?Math.sign(input.turn)*MAX_BANK:p.bank;
  const yawRate=turnVelocity(p,input.turn,turnBank);
  const yawError=wrapAngle(server.yaw+yawRate*Math.min(age,.18)-p.yaw);
  if(Math.abs(yawError)>1.4&&Math.max(Math.abs(server.x),Math.abs(server.z))>HALF-40){this.reset(server);return this.pose}
  p.yaw=wrapAngle(p.yaw+yawError*(-Math.expm1(-dt*3)));
  p.speed+=(server.speed-p.speed)*blend;
  return p
 }
}
