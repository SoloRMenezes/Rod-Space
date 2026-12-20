import { Sphere, Vector3 } from 'three';

const sphere=new Sphere(new Vector3(),.95),hit=new Vector3();

// The same reach and aiming rules drive both the prompt and the click.
export function targetedCampCache(caches,looted,position,ray,ground) {
  let nearest=null,distance=Infinity;
  for(const cache of caches) {
    if(looted.has(cache.id) || Math.hypot(position.x-cache.x,position.z-cache.z)>2.8)continue;
    sphere.center.set(cache.x,ground(cache.x,cache.z)+.48,cache.z);
    if(!ray.intersectSphere(sphere,hit))continue;
    const d=ray.origin.distanceToSquared(hit);
    if(d<distance){nearest=cache;distance=d;}
  }
  return nearest;
}
