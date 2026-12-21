import * as THREE from 'three';

// Godot Skies by Binbun, CC0. Shader port of the bundled source/main.gdshader.
// Godot exported the original NoiseTexture2D resources to the PNGs below.
export function createSky() {
  const loader = new THREE.TextureLoader();
  const noise = n => {
    const texture = loader.load(`${import.meta.env.BASE_URL}packs/godot-skies/textures/clouds_${String(n).padStart(2, '0')}.png`);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    return texture;
  };
  const uniforms = {
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    time: { value: 0 },
    cloud1: { value: noise(1) }, cloud2: { value: noise(2) },
    night1: { value: noise(4) }, night2: { value: noise(3) }
  };
  return new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: `
      varying vec3 eyeDir;
      void main() {
        eyeDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 sunDir;
      uniform float time;
      uniform sampler2D cloud1, cloud2, night1, night2;
      varying vec3 eyeDir;
      float cloudHeight(sampler2D tex, vec2 uv) {
        float height = texture2D(tex, uv).r;
        return pow(clamp((height - (1.0 - 0.7)) / 0.7, 0.0, 1.0), 2.0);
      }
      void main() {
        vec3 eye = normalize(eyeDir);
        float t = 1.0 / (abs(eye.y) < 0.0001 ? 0.0001 : eye.y);
        float blend = sunDir.y;
        float cloudValue = 0.0;
        if (t >= 0.0) {
          vec3 wind = vec3(0.5, 0.0, 0.5) * time * 0.008;
          vec3 tiling = vec3(1.0) * 0.2;
          vec3 pos1 = eye * t * tiling + wind;
          vec3 pos2 = eye * t * tiling + wind * 0.5;
          float h1 = cloudHeight(cloud1, pos1.xz);
          float h2 = cloudHeight(cloud2, pos2.xz);
          pos1 += eye * h1 * 2.0 * 0.1;
          pos2 += eye * h2 * 2.0 * 0.1;
          h1 = cloudHeight(cloud1, pos1.xz);
          h2 = cloudHeight(cloud2, pos2.xz);
          cloudValue = min(h1, h1 * h2) * smoothstep(0.0, 0.2, eye.y);
        }
        float sunDistance = clamp(1.0 - distance(eye, sunDir) - cloudValue, 0.0, 1.0);
        float sunDisc = smoothstep(0.95, 1.0, sunDistance);
        vec3 sun = vec3(1.0, 0.9, 0.0) * 15.0 * max(sunDisc, pow(sunDistance, 4.0) * 0.07);
        float moonDistance = clamp(1.0 - distance(eye, -sunDir) - pow(cloudValue, 2.0), 0.0, 1.0);
        float moonDisc = smoothstep(0.97, 1.0, moonDistance);
        vec3 moon = vec3(0.5, 0.55, 0.7) * 15.0 * max(moonDisc, pow(moonDistance, 8.0) * 0.07);
        float denominator = 1.0 - abs(t) * 0.05;
        if (abs(denominator) < 0.0001) denominator = 0.0001;
        vec2 nightUv = (eye / denominator).xz;
        float nightNoise = texture2D(night2, nightUv).r;
        float stars = smoothstep(0.9, 0.95, texture2D(night1, nightUv).r);
        stars = clamp(clamp(stars - cloudValue * 2.0, 0.0, 1.0) * clamp(-blend, 0.0, 1.0), 0.0, 1.0) + nightNoise * 0.01;
        vec3 horizon = mix(vec3(0.9, 0.4, 0.1), vec3(0.75, 0.85, 0.85), clamp(blend, 0.0, 1.0));
        horizon = mix(vec3(0.1, 0.15, 0.2), horizon, pow(clamp(1.0 + blend, 0.0, 1.0), 4.0));
        vec3 nightSky = vec3(0.05, 0.10, 0.15) * (nightNoise * 0.5 + 0.5);
        vec3 skyColor = mix(vec3(0.15, 0.2, 0.4), vec3(0.0, 0.3, 0.7), clamp(blend, 0.0, 1.0));
        skyColor = mix(nightSky, skyColor, pow(clamp(1.0 + blend, 0.0, 1.0), 4.0));
        vec3 sky = mix(skyColor, horizon, pow(1.0 - abs(eye.y), 2.0));
        sky = mix(sky, vec3(0.8), pow(cloudValue, 0.8));
        sky += stars;
        sky = mix(sky, mix(skyColor * 0.5, horizon, eye.y + 1.0), clamp(pow(1.0 - eye.y, 2.0), 0.0, 1.0));
        sky += (sun + moon) * clamp(pow(eye.y + 1.0, 16.0), 0.0, 1.0);
        gl_FragColor = vec4(sky, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
}
