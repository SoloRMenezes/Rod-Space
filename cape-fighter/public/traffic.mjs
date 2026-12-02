import {cloakVisible} from './combat.mjs';

const LABEL_RANGE = 1800;
const DISTANT_RANGE = 4500;

export function trafficMarkers(T, container) {
  const marks = new Map();
  const offset = new T.Vector3();

  function update(planes, self, models, camera, visibility=Infinity, blackout=false) {
    const halfWidth = container.clientWidth / 2;
    const halfHeight = container.clientHeight / 2;
    const project = camera.projectionMatrix.elements;
    const side = Math.max(1, halfWidth - 20);
    const top = Math.max(1, halfHeight - Math.min(64, halfHeight * .40));
    const bottom = Math.max(1, halfHeight - Math.min(66, halfHeight * .40));

    for (const plane of planes) {
      if (plane.id === self.id) continue;
      let mark = marks.get(plane.id);
      if (!mark) {
        mark = document.createElement('div');
        mark.className = plane.bot ? 'tag ai' : 'tag';
        marks.set(plane.id, mark);
        container.append(mark);
      }

      offset.copy(models.get(plane.id).position);
      offset.y += 7;
      offset.applyMatrix4(camera.matrixWorldInverse);
      const range = offset.length();
      const depth = -offset.z;
      // Keep the sign of the lateral and vertical offsets for aircraft behind the camera.
      let dx = offset.x * project[0] * halfWidth;
      let dy = -offset.y * project[5] * halfHeight;
      const visible = depth > camera.near && Math.abs(dx) < depth * halfWidth && Math.abs(dy) < depth * halfHeight;
      mark.hidden = blackout || Boolean(plane.dead) || !cloakVisible(plane,range) || (visible && range > Math.min(LABEL_RANGE,visibility));
      if (mark.hidden) continue;

      const label = 'L'+plane.level;
      if (mark.textContent !== label) mark.textContent = label;
      mark.classList.toggle('edge', !visible);
      mark.classList.toggle('distant', !visible && range > DISTANT_RANGE);
      mark.classList.toggle('selected', self.target === plane.id);
      if (visible) {
        dx /= depth;
        dy /= depth;
      } else {
        if (Math.abs(dx) + Math.abs(dy) < 1e-6) dy = 1;
        mark.style.setProperty('--bearing', Math.atan2(dy, dx) + 'rad');
        const scale = Math.max(Math.abs(dx) / side, Math.abs(dy) / (dy < 0 ? top : bottom));
        dx /= scale;
        dy /= scale;
      }
      mark.style.left = Math.round(halfWidth + dx) + 'px';
      mark.style.top = Math.round(halfHeight + dy) + 'px';
    }
  }

  return {
    update,
    remove(id) { marks.get(id)?.remove(); marks.delete(id); },
    clear() { marks.clear(); container.replaceChildren(); },
  };
}
