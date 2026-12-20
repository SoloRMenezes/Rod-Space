export const movementSpeeds={walk:4.2,run:10.5,dash:17};
export const runAnimationRate=1.3;

export function playerSpeed({dashing=false,running=false,swimming=false,bonus=0}={}) {
  const base=dashing?movementSpeeds.dash:running?movementSpeeds.run:movementSpeeds.walk;
  return base*(swimming ? .55 : 1)*(1+bonus);
}

export function flightVertical(keys) {
  return Number(keys.has('Space'))-Number(keys.has('ShiftLeft') || keys.has('ShiftRight'));
}
