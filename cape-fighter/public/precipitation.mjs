import * as T from './vendor/three.js';
import {smoothstep} from './environment.mjs';

// A fixed-size volume of world-aligned streaks. Repeating it around the viewer
// avoids spawning thousands of particles or tilting rain with the cockpit.
export function precipitation(scene) {
  const count = 1050, size = 58;
  const positions = new T.BufferAttribute(new Float32Array(count * 6), 3).setUsage(T.DynamicDrawUsage);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', positions);
  const material = new T.LineBasicMaterial({color:0xb8cfdd, transparent:true, depthWrite:false, fog:false});
  const streaks = new T.LineSegments(geometry, material);
  streaks.visible = false;
  streaks.frustumCulled = false;
  streaks.renderOrder = 7.4;
  scene.add(streaks);
  const seed = value => {
    let hash = Math.imul(value, 1597334677);
    hash = Math.imul(hash ^ hash >>> 16, 2246822519);
    return (hash >>> 0) / 4294967296;
  };
  const drops = Array.from({length:count}, (_, i) => ({
    x:seed(i*4+1)*size, y:seed(i*4+2)*size, z:seed(i*4+3)*size, speed:25+seed(i*4+4)*13,
  }));
  const wrap = value => value - size * Math.floor(value / size + .5);

  return function update(position, seconds, weather, optic) {
    const intensity = weather.rain * (1 - smoothstep(1490, 2050 + weather.storm*270, position.y));
    streaks.visible = intensity > .015;
    if (!streaks.visible) return;
    const active = Math.min(count, Math.ceil(count * intensity / 1.3));
    geometry.setDrawRange(0, active * 2);
    material.opacity = (.20 + .17 * weather.daylight + .09*weather.storm) * (optic?.type==='thermal'?.54:optic?.type==='lowlight'?1:1-.97*weather.moonless);
    material.color.setHex(optic?.type==='lowlight' ? 0xb5dcc1 : 0xb8cfdd);
    const drift = .10 + weather.wind * .16 + weather.storm*.25;
    for (let i = 0; i < active; i++) {
      const drop = drops[i], length = .69 + weather.wind * .45 + weather.storm*.44;
      const x = position.x + wrap(drop.x + seconds*8 + Math.sin(seconds*.63)*2.8 - position.x);
      const y = position.y + wrap(drop.y - seconds*drop.speed - position.y);
      const z = position.z + wrap(drop.z + seconds*1.9 - position.z);
      positions.setXYZ(i*2, x, y, z);
      positions.setXYZ(i*2+1, x-drift*length, y+length, z-.06*length);
    }
    positions.needsUpdate = true;
  };
}
