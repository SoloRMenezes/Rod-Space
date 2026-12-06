import * as THREE from '../../vendor/three160/three.module.js';
import { GLTFLoader } from '../../vendor/three160/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
// Shoulder position and arm band in fractions of the imported model height.
const shoulders = {
  BLINKY: [.19, -.19, .09],
  PINKY: [.23, -.15, .09],
  INKY: [.12, .02, .10],
  CLYDE: [.30, -.21, .14]
};

function addArmPoses(geometry, name) {
  const [shoulderX, shoulderY, band] = shoulders[name];
  const restYaw = { BLINKY: .72, PINKY: .78, INKY: 0, CLYDE: .92 }[name];
  const forwardPitchAxis = new THREE.Vector3(1, 0, 0);
  const yawAxis = new THREE.Vector3(0, 1, 0);
  const positions = geometry.attributes.position;
  const normals = geometry.attributes.normal;
  const point = new THREE.Vector3(), normal = new THREE.Vector3();
  const axis = new THREE.Vector3(), shoulder = new THREE.Vector3();
  geometry.morphAttributes.position = [];
  geometry.morphAttributes.normal = [];
  for (const reaching of [false, true]) {
    const pose = positions.clone(), shading = normals.clone();
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i);
      const side = Math.sign(point.x);
      const outward = THREE.MathUtils.smoothstep(Math.abs(point.x), shoulderX - .035, shoulderX + .065);
      const height = 1 - THREE.MathUtils.smoothstep(Math.abs(point.y - shoulderY), band * .66, band * 1.35);
      const weight = outward * height;
      const angle = -side * weight * (reaching ? 1.36 : 1.12);
      if (!angle) continue;
      axis.set(0, reaching ? 1 : 0, reaching ? 0 : 1);
      shoulder.set(side * shoulderX, shoulderY, point.z);
      point.sub(shoulder);
      const restTurn = reaching ? 0 : side * restYaw * weight;
      point.applyAxisAngle(yawAxis, restTurn).applyAxisAngle(axis, angle);
      normal.fromBufferAttribute(normals, i).applyAxisAngle(yawAxis, restTurn).applyAxisAngle(axis, angle);
      if (reaching) {
        const lift = -1.05 * weight;
        point.applyAxisAngle(forwardPitchAxis, lift);
        normal.applyAxisAngle(forwardPitchAxis, lift);
      } else {
        point.x += side * .05 * restYaw * weight;
        point.z -= .085 * restYaw * weight;
      }
      point.add(shoulder);
      pose.setXYZ(i, point.x, point.y, point.z);
      shading.setXYZ(i, normal.x, normal.y, normal.z);
    }
    geometry.morphAttributes.position.push(pose);
    geometry.morphAttributes.normal.push(shading);
  }
}

async function loadForm(name, scared) {
  const slug = name.toLowerCase();
  const file = scared ? `scared_${slug}_-_pmatga.glb` : `${slug}_-_pac_man_and_the_ghostly_adventures_pc.glb`;
  const { scene } = await loader.loadAsync(new URL(file, import.meta.url).href);
  scene.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(scene, true);
  const center = bounds.getCenter(new THREE.Vector3());
  const height = bounds.max.y - bounds.min.y;
  const form = new THREE.Group();
  scene.traverse(part => {
    if (!part.isMesh) return;
    const geometry = part.geometry.clone().applyMatrix4(part.matrixWorld);
    geometry.translate(-center.x, -center.y, -center.z);
    geometry.scale(1 / height, 1 / height, 1 / height);
    addArmPoses(geometry, name);
    const material = part.material;
    material.emissive.copy(material.color);
    material.emissiveMap = material.map;
    material.emissiveIntensity = .70;
    material.onBeforeCompile = shader => {
      // Lift baked shadows and give saturated blue enough luminance against the maze walls.
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
        #ifdef USE_EMISSIVEMAP
          vec3 pigment = texture2D(emissiveMap, vEmissiveMapUv).rgb;
          vec3 glow = pow(pigment, vec3(0.65));
          float peak = max(glow.r, max(glow.g, glow.b));
          totalEmissiveRadiance *= mix(glow, vec3(peak), 0.14);
        #endif
      `);
    };
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    form.add(mesh);
  });
  form.scale.setScalar(2.15);
  form.position.y = -.17;
  form.visible = false;
  return form;
}

export function attachGhostForms(ghost) {
  ghost.forms = {};
  ghost.reach = 0;
  ghost.hoverPhase = ghost.offset;
  for (const key of ['normal', 'scared']) {
    loadForm(ghost.name, key === 'scared').then(form => {
      ghost.forms[key] = form;
      ghost.mesh.add(form);
    }).catch(error => console.warn('Ghost model unavailable', ghost.name, key, error));
  }
}

export function animateGhost(g, dt, frightened, hunting) {
  const active = g.eyes ? null : g.forms[frightened ? 'scared' : 'normal'];
  g.bodyMat.visible = !active && !g.eyes;
  if (g.skirtMat) g.skirtMat.visible = g.bodyMat.visible;
  for (const eye of g.eyeMeshes) eye.visible = !active;
  g.reach = THREE.MathUtils.damp(g.reach, hunting && !frightened && !g.eyes ? 1 : 0, 7, dt);
  g.hoverPhase += dt * (3.4 + 3.8 * g.reach);
  g.mesh.position.y = 1.7 + Math.sin(g.hoverPhase) * (.085 + .025 * g.reach);
  for (const form of Object.values(g.forms)) {
    form.visible = form === active;
    if (!form.visible) continue;
    form.rotation.x = .18 * g.reach;
    for (const part of form.children) {
      part.morphTargetInfluences[0] = 1 - g.reach;
      part.morphTargetInfluences[1] = g.reach;
    }
  }
}
