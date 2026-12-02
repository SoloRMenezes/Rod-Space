import * as T from './vendor/three.js';
import {ground} from './geography.mjs';

export function stormLightning(scene, direction) {
  const buffer = new T.BufferAttribute(new Float32Array(48 * 6), 3).setUsage(T.DynamicDrawUsage);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', buffer);
  const material = new T.LineBasicMaterial({color:0xd7e8ff, transparent:true, depthWrite:false, fog:false, blending:T.AdditiveBlending});
  const bolt = new T.LineSegments(geometry, material);
  bolt.frustumCulled = false;
  bolt.renderOrder = 7.35;
  bolt.visible = false;
  scene.add(bolt);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let drawn;
  function build(event) {
    let seed = event.seed;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const floor = Math.max(2, ground(event.x, event.z) + 2);
    let index = 0;
    const point = (x,y,z) => ({x,y,z});
    const segment = (a,b) => {
      buffer.setXYZ(index++,a.x,a.y,a.z);
      buffer.setXYZ(index++,b.x,b.y,b.z);
    };
    let start = point(event.x + 520, event.y, event.z - 330);
    for (let i=1; i<=13; i++) {
      const t=i/13, span=(1-t)*220;
      const end=point(event.x + (1-t)*520+(rand()-.5)*span, event.y+(floor-event.y)*t, event.z-(1-t)*330+(rand()-.5)*span);
      segment(start,end);
      if (i===3 || i===6 || i===9) {
        const side=i===6 ? -1 : 1;
        let next=end;
        for (let j=0; j<4; j++) {
          const branch=point(next.x+side*(36+rand()*73),Math.max(floor,next.y-30-rand()*46),next.z+(rand()-.5)*90);
          segment(next,branch);
          next=branch;
        }
      }
      start=end;
    }
    geometry.setDrawRange(0,index);
    buffer.needsUpdate=true;
  }

  return function update(position,event) {
    const amount = event?.pulse ?? 0;
    bolt.visible = amount > .07 && !reduced.matches;
    if (amount > 0) {
      direction.set(event.x-position.x, event.y*.67-position.y, event.z-position.z).normalize();
      if (bolt.visible && drawn !== event.t) {build(event);drawn=event.t}
      material.opacity=Math.min(1,amount*2.4);
    }
    return amount*(reduced.matches?.16:1);
  };
}
