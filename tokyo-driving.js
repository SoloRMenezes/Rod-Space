const throttleAcceleration=0.04;
export const nitroAccelerationMultiplier=2;

export function advanceEngineSpeed(speed,arch,turbo,throttle,frameScale,infiniteNitro=false) {
  const smoothing=amount=>1-Math.pow(1-amount,frameScale);
  if(turbo) {
    const boosted=speed+arch.acceleration*throttleAcceleration*nitroAccelerationMultiplier*frameScale;
    // Preserve speed earned with infinite nitro when switching modes.
    return infiniteNitro ? boosted : Math.min(Math.max(4,speed),boosted);
  }
  if(throttle) {
    // Keep accumulated boost long enough to chain bottles towards the 750 km/h challenge.
    if(speed>arch.topSpeed) return speed+(arch.topSpeed-speed)*smoothing(0.00012);
    return Math.min(arch.topSpeed,speed+arch.acceleration*throttleAcceleration*frameScale);
  }
  return speed*(1-smoothing(0.025));
}
