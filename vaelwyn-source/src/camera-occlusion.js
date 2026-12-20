import * as THREE from 'three';

const corridorRadius=1.6;
const refreshDistance=.45;

// Keep the normal world opaque. A small second batch draws only the nearby
// pieces removed from the opaque pass, with a soft edge around the player.
export function createCameraOcclusion(parent) {
  const centre={value:new THREE.Vector3()};
  const enabled={value:0};
  const cameraPosition={value:new THREE.Vector3()};
  const batches=[],materials=new Map();
  const lastCentre=new THREE.Vector3(Infinity,Infinity,Infinity);
  const lastCamera=new THREE.Vector3(Infinity,Infinity,Infinity);
  const matrix=new THREE.Matrix4();

  function materialFor(source,overlay) {
    const key=source.uuid+':'+overlay;
    if(materials.has(key))return materials.get(key);
    const material=source.clone();
    if(overlay) {
      material.transparent=true;
      material.depthWrite=false;
      material.forceSinglePass=true;
    }
    material.onBeforeCompile=shader=>{
      shader.uniforms.occlusionCentre=centre;
      shader.uniforms.occlusionEnabled=enabled;
      shader.uniforms.occlusionCamera=cameraPosition;
      shader.vertexShader='varying vec3 vOcclusionWorld;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
        vec4 occlusionWorld = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          occlusionWorld = instanceMatrix * occlusionWorld;
        #endif
        vOcclusionWorld = (modelMatrix * occlusionWorld).xyz;
        #include <project_vertex>
      `);
      shader.fragmentShader=`
        varying vec3 vOcclusionWorld;
        uniform vec3 occlusionCentre;
        uniform vec3 occlusionCamera;
        uniform float occlusionEnabled;
      `+shader.fragmentShader;
      const test=`
        // Only fade the cone from the player toward the camera. Scenery
        // ahead of the player must stay opaque, including tall canopies.
        vec3 sightStart = occlusionCentre + vec3(0.0, 1.1, 0.0);
        vec3 sightLine = occlusionCamera - sightStart;
        vec2 cameraSide = occlusionCamera.xz - occlusionCentre.xz;
        float sideDepth = dot(vOcclusionWorld.xz - occlusionCentre.xz, cameraSide) /
          max(length(cameraSide), 0.0001);
        float sightT = dot(vOcclusionWorld - sightStart, sightLine) /
          max(dot(sightLine, sightLine), 0.0001);
        float sightRadius = mix(1.45, 0.3, clamp(sightT, 0.0, 1.0));
        float sightDistance = distance(vOcclusionWorld, sightStart + sightLine * clamp(sightT, 0.0, 1.0));
        float sightFade = 1.0 - smoothstep(sightRadius * 0.65, sightRadius, sightDistance);
        float occlusionFade = sightFade * smoothstep(0.0, 0.6, sideDepth) *
          smoothstep(0.0, 0.06, sightT) * (1.0 - smoothstep(1.0, 1.08, sightT));
        bool inOcclusion = occlusionEnabled > 0.5 && occlusionFade > 0.0;
      `;
      shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
        #include <clipping_planes_fragment>
        ${test}
        ${overlay?'if (!inOcclusion) discard;':'if (inOcclusion) discard;'}
      `);
      if(overlay)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        diffuseColor.a *= mix(1.0, 0.1, occlusionFade);
        #include <opaque_fragment>
      `);
    };
    material.customProgramCacheKey=()=> 'local-occlusion-'+(overlay?'overlay':'opaque');
    materials.set(key,material);return material;
  }

  function register(instances,matrices) {
    const source=instances.material;
    instances.material=materialFor(source,false);
    const overlay=new THREE.InstancedMesh(instances.geometry,materialFor(source,true),matrices.length);
    overlay.count=0;overlay.visible=false;overlay.frustumCulled=false;
    overlay.receiveShadow=instances.receiveShadow;
    overlay.renderOrder=2;
    overlay.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    parent.add(overlay);
    if(!instances.geometry.boundingSphere)instances.geometry.computeBoundingSphere();
    const sphere=instances.geometry.boundingSphere;
    const bounds=matrices.map(m=>{
      const s=sphere.clone().applyMatrix4(m);
      return {x:s.center.x,y:s.center.y,z:s.center.z,r:s.radius};
    });
    const box=new THREE.Box3();
    for(const b of bounds) {
      box.expandByPoint(new THREE.Vector3(b.x-b.r,b.y-b.r,b.z-b.r));
      box.expandByPoint(new THREE.Vector3(b.x+b.r,b.y+b.r,b.z+b.r));
    }
    const sphereBounds=box.getBoundingSphere(new THREE.Sphere());
    batches.push({overlay,matrices,bounds,centre:sphereBounds.center,radius:sphereBounds.radius});
  }

  function update(position,active,camera) {
    const wasEnabled=enabled.value>0;
    enabled.value=active?1:0;
    if(!active) {
      if(wasEnabled)for(const {overlay} of batches)overlay.visible=false;
      return;
    }
    centre.value.copy(position);
    if(camera)cameraPosition.value.copy(camera);
    else cameraPosition.value.copy(position).add(new THREE.Vector3(0,2,0));
    if(wasEnabled && lastCentre.distanceToSquared(position)<refreshDistance**2 &&
      lastCamera.distanceToSquared(cameraPosition.value)<refreshDistance**2)return;
    lastCentre.copy(position);lastCamera.copy(cameraPosition.value);
    const cam=cameraPosition.value;
    const sx=cam.x-position.x,sz=cam.z-position.z,segmentLength=sx*sx+sz*sz;
    for(const {overlay,matrices,bounds,centre:bc,radius} of batches) {
      if(Math.hypot(bc.x-position.x,bc.z-position.z)>radius+Math.sqrt(segmentLength)+corridorRadius+refreshDistance) {
        overlay.visible=false;continue;
      }
      let count=0;
      for(let i=0;i<bounds.length;i++) {
        const b=bounds[i],dx=b.x-position.x,dz=b.z-position.z;
        // Include objects along the entire camera path, even low walls near the lens.
        const t=Math.max(0,Math.min(1,(dx*sx+dz*sz)/Math.max(segmentLength,.0001)));
        const lineX=dx-sx*t,lineZ=dz-sz*t,margin=b.r+refreshDistance;
        const nearSight=lineX*lineX+lineZ*lineZ<=(corridorRadius+margin)**2;
        if(!nearSight)continue;
        matrix.copy(matrices[i]);overlay.setMatrixAt(count++,matrix);
      }
      overlay.count=count;overlay.visible=count>0;
      if(count)overlay.instanceMatrix.needsUpdate=true;
    }
  }
  return {register,update};
}
