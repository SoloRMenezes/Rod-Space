export function solarPosition(minutes) {
  const angle = (minutes / 1440 - .25) * Math.PI * 2;
  const x = Math.cos(angle), y = .89 * Math.sin(angle), z = -.37;
  const length = Math.hypot(x, y, z);
  return {x: x / length, y: y / length, z: z / length};
}
