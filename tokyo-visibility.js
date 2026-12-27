import * as THREE from './assets/vendor/three.module.min.js';

export const VISIBILITY = Object.freeze({
  sectorSize: 96, fovPadding: 14, boundsPadding: 3, motionPadding: 0.18,
  hideDelay: 0.25, lodNear: 160, lodFar: 190, detailNear: 215, detailFar: 250,
  occlusionRange: 150, maxOccluders: 24
});

// A segment must enter the solid box strictly before reaching the target.
export function segmentBlocked(origin, target, box) {
  let enter = 0, exit = 1;
  for (const axis of ['x','y','z']) {
    const delta = target[axis] - origin[axis];
    if (Math.abs(delta) < 1e-8) {
      if (origin[axis] < box.min[axis] || origin[axis] > box.max[axis]) return false;
      continue;
    }
    let a = (box.min[axis] - origin[axis]) / delta;
    let b = (box.max[axis] - origin[axis]) / delta;
    if (a > b) [a,b] = [b,a];
    enter = Math.max(enter,a); exit = Math.min(exit,b);
    if (enter > exit) return false;
  }
  return enter > 0 && enter < 0.995 && exit > enter;
}

export function sectorKey(x,z) {
  return Math.floor(x / VISIBILITY.sectorSize) + ',' + Math.floor(z / VISIBILITY.sectorSize);
}

// Split existing static instance batches in their parent's coordinate system.
export function splitStaticInstances(root) {
  const batches = [];
  root.traverse(o => { if (o.isInstancedMesh) batches.push(o); });
  const matrix = new THREE.Matrix4();
  for (const original of batches) {
    const groups = new Map();
    for (let i=0;i<original.count;i++) {
      original.getMatrixAt(i,matrix);
      const key=sectorKey(matrix.elements[12],matrix.elements[14]);
      if (!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(matrix.clone());
    }
    if (groups.size < 2) continue;
    for (const matrices of groups.values()) {
      const part = new THREE.InstancedMesh(original.geometry,original.material,matrices.length);
      part.position.copy(original.position); part.quaternion.copy(original.quaternion); part.scale.copy(original.scale);
      part.layers.mask=original.layers.mask; part.castShadow=original.castShadow; part.receiveShadow=original.receiveShadow;
      part.visible=original.visible; part.renderOrder=original.renderOrder;
      matrices.forEach((m,i)=>part.setMatrixAt(i,m));
      part.instanceMatrix.needsUpdate=true; part.computeBoundingSphere(); part.computeBoundingBox();
      original.parent.add(part);
    }
    original.removeFromParent(); original.dispose();
  }
}

export function createVisibility() {
  const records = [], blockers = [], lodMaterials = new Map();
  const frustum = new THREE.Frustum(), projection = new THREE.Matrix4(), paddedCamera = new THREE.PerspectiveCamera();
  const expanded = new THREE.Box3(), center = new THREE.Vector3();
  const candidates = [], corners = Array.from({length:8},()=>new THREE.Vector3());
  function addBlocker(x,y,z,w,h,d,map='tokyo') {
    // Inset the occluder so facade edges never hide a sliver of scenery.
    const inset=Math.min(0.35,w/8,h/8,d/8);
    blockers.push({map,box:new THREE.Box3(
      new THREE.Vector3(x-w/2+inset,y+inset,z-d/2+inset),
      new THREE.Vector3(x+w/2-inset,y+h-inset,z+d/2-inset)
    )});
  }
  function register(mesh,map,detail=false) {
    mesh.updateWorldMatrix(true,false);
    if (mesh.isInstancedMesh) {
      if (!mesh.boundingBox) mesh.computeBoundingBox();
    } else if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const bounds=(mesh.isInstancedMesh?mesh.boundingBox:mesh.geometry.boundingBox).clone().applyMatrix4(mesh.matrixWorld);
    if (bounds.isEmpty()) return;
    const material=mesh.material;
    let low=null;
    if (!Array.isArray(material) && material.isMeshStandardMaterial && !material.transparent) {
      if (!lodMaterials.has(material)) {
        const simple=new THREE.MeshLambertMaterial({
          color:material.color, map:material.map, emissive:material.emissive,
          emissiveMap:material.emissiveMap, emissiveIntensity:material.emissiveIntensity,
          side:material.side, fog:material.fog
        });
        lodMaterials.set(material,simple);
      }
      low=lodMaterials.get(material);
    }
    records.push({mesh,map,bounds,material,low,detail,hiddenSince:null,hidden:false,far:false,
      count:mesh.isInstancedMesh?mesh.count:1});
  }
  function registerWorld(root,map) {
    splitStaticInstances(root);
    root.updateWorldMatrix(true,true);
    root.traverse(mesh=>{
      if(mesh.isMesh && mesh.isInstancedMesh) register(mesh,map,false);
    });
  }
  function update(camera,map,speed,now) {
    camera.updateMatrixWorld();
    paddedCamera.fov=Math.min(115,camera.fov+VISIBILITY.fovPadding);
    paddedCamera.aspect=camera.aspect; paddedCamera.near=camera.near; paddedCamera.far=camera.far;
    paddedCamera.updateProjectionMatrix();
    projection.multiplyMatrices(paddedCamera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projection);
    const padding=VISIBILITY.boundsPadding+Math.min(16,Math.abs(speed)*60*VISIBILITY.motionPadding);
    candidates.length=0;
    if (map==='tokyo' || map==='bayside') {
      // Only nearby, opaque building cores can occlude. Keep the candidate set bounded.
      for (const entry of blockers) {
        if(entry.map!==map)continue;
        const box=entry.box, d=box.distanceToPoint(camera.position);
        if(d>0.5 && d<VISIBILITY.occlusionRange) candidates.push({box,d});
      }
      candidates.sort((a,b)=>a.d-b.d); candidates.length=Math.min(candidates.length,VISIBILITY.maxOccluders);
    }
    let visible=0,culled=0,batches=0;
    for (const r of records) {
      if(r.map!==map)continue;
      expanded.copy(r.bounds).expandByScalar(padding);
      const inFrustum=frustum.intersectsBox(expanded);
      const distance=r.bounds.distanceToPoint(camera.position);
      if(r.low) {
        if(!r.far && distance>VISIBILITY.lodFar)r.far=true;
        else if(r.far && distance<VISIBILITY.lodNear)r.far=false;
        r.mesh.material=r.far?r.low:r.material;
      }
      const detailOut=r.detail && distance>(r.detailHidden?VISIBILITY.detailNear:VISIBILITY.detailFar);
      r.detailHidden=detailOut;
      let blocked=false;
      if(inFrustum && !detailOut && distance>45 && candidates.length) {
        expanded.getCenter(center);
        for(let i=0;i<8;i++) corners[i].set(
          i&1?expanded.max.x:expanded.min.x, i&2?expanded.max.y:expanded.min.y, i&4?expanded.max.z:expanded.min.z);
        for(const {box} of candidates) {
          if(box.intersectsBox(expanded) || !segmentBlocked(camera.position,center,box))continue;
          if(corners.every(p=>segmentBlocked(camera.position,p,box))) {blocked=true;break;}
        }
      }
      // Reveal immediately. Delay hiding to absorb brief camera movement.
      if(blocked) {
        if(r.hiddenSince===null)r.hiddenSince=now;
        if(now-r.hiddenSince>=VISIBILITY.hideDelay)r.hidden=true;
      } else {r.hiddenSince=null;r.hidden=false;}
      r.mesh.visible=inFrustum && !detailOut && !r.hidden;
      if(r.mesh.visible){visible+=r.count;batches++;}else culled+=r.count;
    }
    return {visible,culled,batches};
  }
  // Secondary cameras and shadow passes need the complete world. Restore the
  // main-camera decisions after the synchronous render, even if it throws.
  function withFullScene(map,render) {
    const changed=[];
    for(const r of records)if(r.map===map && !r.mesh.visible){
      changed.push(r.mesh);r.mesh.visible=true;
    }
    try{return render();}finally{for(const mesh of changed)mesh.visible=false;}
  }
  return {addBlocker,register,registerWorld,update,withFullScene};
}
