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


// The angle is measured from the wall tangent, not from the car's nose.
// Glancing contact remains survivable even with uncapped infinite nitro.
export const wallGrazeAngle = 25 * Math.PI / 180;
export const wallCrashNormalKmh = 200;

export function resolveWallImpact(vx,vz,nx,nz) {
  const magnitude=Math.hypot(nx,nz);
  if(magnitude<1e-8) return {vx:0,vz:0,crash:false};
  nx/=magnitude; nz/=magnitude;
  const speed=Math.hypot(vx,vz);
  const inward=Math.max(0,-(vx*nx+vz*nz));
  const ratio=speed>1e-8 ? Math.min(1,inward/speed) : 0;
  const grazing=ratio<=Math.sin(wallGrazeAngle)+1e-9;
  const crash=!grazing && inward*230>=wallCrashNormalKmh;
  // Remove only the component directed into the wall, with modest scrape drag.
  const friction=1-.06*ratio;
  return {vx:(vx+nx*inward)*friction,vz:(vz+nz*inward)*friction,crash,grazing};
}

// Select the separating axis at contact for an oriented car against a box.
// This is more reliable than a centre-to-corner normal at building corners.
export function boxWallNormal(box,x,z,dx,dz,yaw,footprint) {
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const halfX=(footprint.max.x-footprint.min.x)/2,halfZ=(footprint.max.z-footprint.min.z)/2;
  const midX=(footprint.max.x+footprint.min.x)/2,midZ=(footprint.max.z+footprint.min.z)/2;
  const px=x+c*midX+s*midZ-(box.minX+box.maxX)/2;
  const pz=z-s*midX+c*midZ-(box.minZ+box.maxZ)/2;
  const bw=(box.maxX-box.minX)/2,bh=(box.maxZ-box.minZ)/2;
  let best=null, bestGap=-Infinity,bestInward=0;
  for(const [ax,az] of [[1,0],[0,1],[c,-s],[s,c]]) {
    const center=px*ax+pz*az;
    const support=bw*Math.abs(ax)+bh*Math.abs(az)+halfX*Math.abs(c*ax-s*az)+halfZ*Math.abs(s*ax+c*az);
    const sign=Math.sign(center)||-Math.sign(dx*ax+dz*az)||1;
    const nx=ax*sign,nz=az*sign;
    const inward=-(dx*nx+dz*nz);
    if(inward<=1e-9) continue;
    const gap=Math.abs(center)-support;
    if(gap>bestGap+1e-6 || (Math.abs(gap-bestGap)<=1e-6 && inward>bestInward)){
      best={x:nx,z:nz};bestGap=gap;bestInward=inward;
    }
  }
  return best;
}

// Sweep in small increments and resolve each newly encountered surface.
// Once a wall removes the inward component, subsequent increments use the
// remaining velocity rather than repeatedly driving into the same wall.
export function slideWallMotion(x,z,vx,vz,travelScale,yaw,findCollision,normalAt) {
  if(travelScale<=0) return {x,z,vx,vz,hit:false,crash:false};
  const steps=Math.max(1,Math.ceil(Math.hypot(vx,vz)*travelScale/.8));
  const stepScale=travelScale/steps;
  let hit=false, grazing=false;
  for(let step=0;step<steps;step++) {
    if(Math.hypot(vx,vz)<1e-8) break;
    let remaining=1;
    for(let contact=0;contact<4 && remaining>1e-5;contact++) {
      const sx=vx*stepScale*remaining,sz=vz*stepScale*remaining;
      if(Math.hypot(sx,sz)<1e-8) break;
      const collider=findCollision(x+sx,z+sz,yaw);
      if(!collider){x+=sx;z+=sz;break;}
      hit=true;
      // Find the last safe point before the collision, keeping the hitbox outside.
      let safe=0,blocked=1;
      for(let i=0;i<10;i++){
        const mid=(safe+blocked)*.5;
        if(findCollision(x+sx*mid,z+sz*mid,yaw)) blocked=mid; else safe=mid;
      }
      const actualCollider=findCollision(x+sx*blocked,z+sz*blocked,yaw)||collider;
      x+=sx*safe; z+=sz*safe;
      const normal=normalAt(actualCollider,x,z,sx,sz,yaw);
      const result=resolveWallImpact(vx,vz,normal.x,normal.z);
      if(result.crash) return {x,z,vx:0,vz:0,hit:true,crash:true,grazing:false};
      grazing=result.grazing;
      const change=Math.hypot(result.vx-vx,result.vz-vz);
      vx=result.vx; vz=result.vz;
      // A tiny outward separation prevents numerical re-contact when tangent.
      const ox=normal.x*.003,oz=normal.z*.003;
      if(!findCollision(x+ox,z+oz,yaw)){x+=ox;z+=oz;}
      remaining*=1-safe;
      if(change<1e-8 && safe<1e-5){vx=0;vz=0;break;}
    }
  }
  return {x,z,vx,vz,hit,crash:false,grazing};
}
