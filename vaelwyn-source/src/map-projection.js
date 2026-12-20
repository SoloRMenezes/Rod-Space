export function headingPoint(dx,dz,yaw) {
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return [c*dx-s*dz,s*dx+c*dz];
}
