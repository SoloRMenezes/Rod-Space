import * as T from './vendor/three.js';
import {models,SOUND_SPEED,hasPropeller} from './aircraft.mjs';
import {opticRange} from './avionics.mjs';
import {fullyCloaked} from './combat.mjs';

function heatMaterial() {
  const heat = {value:new T.Vector4()};
  const material = new T.MeshBasicMaterial({side:T.DoubleSide,fog:false});
  material.userData.heat = heat;
  material.onBeforeCompile = shader => {
    shader.uniforms.heatProfile=heat;
    shader.vertexShader='varying vec3 airframePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nairframePoint=position;');
    shader.fragmentShader='uniform vec4 heatProfile;varying vec3 airframePoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float engineX=mix(abs(airframePoint.x),abs(abs(airframePoint.x)-.82),heatProfile.w);
      float tail=airframePoint.z-heatProfile.z;
      float exhaust=exp(-engineX*engineX*.85-tail*tail*.26-airframePoint.y*airframePoint.y*.55);
      float skin=exp(-abs(airframePoint.x)*.29)*.29;
      float nose=exp(-max(0.,airframePoint.z+4.3)*.72)*.20*heatProfile.x;
      float heat=clamp(.30+skin+nose+exhaust*heatProfile.x*.86,0.,1.);
      float shade=mix(.024+.96*heat,.83-.81*heat,heatProfile.y);
      outgoingLight=vec3(shade);
      #include <opaque_fragment>
    `);
  };
  return material;
}

export function sensorViews(scene, scope) {
  const contacts = new Map();
  const cameraDirection = new T.Vector3(), direction = new T.Vector3(), enginePosition = new T.Vector3();
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const paint=canvas.getContext('2d'),halo=paint.createRadialGradient(32,32,0,32,32,32);
  halo.addColorStop(0,'#fff5c5');halo.addColorStop(.14,'#ffbc5f');halo.addColorStop(.43,'#ff872970');halo.addColorStop(1,'#ff912800');
  paint.fillStyle=halo;paint.fillRect(0,0,64,64);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  let previousScope = '';
  function remove(id) {
    const contact=contacts.get(id);
    if(!contact)return;
    scene.remove(contact.object);
    contact.object.material.dispose();
    contacts.delete(id);
  }
  function display(id,mode,geometry) {
    const existing=contacts.get(id);
    if(existing?.mode===mode&&existing.geometry===geometry)return existing.object;
    remove(id);
    const object=mode==='thermal'
      ? new T.Mesh(geometry,heatMaterial())
      : new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending}));
    object.renderOrder=mode==='infrared'?8.7:0;
    scene.add(object);
    contacts.set(id,{mode,geometry,object});
    return object;
  }

  function update(planes, own, meshes, camera, optic, weather) {
    const active=optic?.type==='infrared'||optic?.type==='thermal';
    scope.hidden=!active&&optic?.type!=='lowlight';
    if(optic?.type==='lowlight')scope.dataset.mode=optic.type;
    const keep = new Set();
    if(active){
      const aperture=String(Math.round(100*Math.tan(optic.angle*Math.PI/180)/Math.tan(camera.fov*Math.PI/360)))+'vh';
      if(previousScope!==aperture){scope.style.setProperty('--aperture',aperture);previousScope=aperture}
      scope.dataset.mode=optic.type;
      camera.getWorldDirection(cameraDirection);
      const limit=opticRange(optic,weather,own.y), cosine=Math.cos(optic.angle*Math.PI/180);
      for(const plane of planes){
        const mesh=meshes.get(plane.id);
        if(plane.id===own.id||plane.dead||fullyCloaked(plane)||!mesh?.userData.sensorGeometry)continue;
        direction.copy(mesh.position).sub(camera.position);
        const distance=direction.length();
        if(distance<13||distance>limit||direction.dot(cameraDirection)<cosine*distance||plane.cloaked&&distance>1350)continue;
        const piston=hasPropeller(plane.level), rear=piston?-3.8:4.2;
        enginePosition.set(0,.15,rear).applyQuaternion(mesh.quaternion).add(mesh.position);
        const power=Math.min(1,Math.max(0,(plane.power+1)*.5));
        const heat=(.43+.48*power+.09*Math.min(1,plane.speed/SOUND_SPEED))*(1-.54*(plane.damage?.engine??0));
        if(optic.type==='infrared'){
          const exhaustFacing=enginePosition.distanceToSquared(camera.position)<distance*distance;
          const sensitivity=(.77+.23*heat)*(exhaustFacing?1:.75);
          if(distance>limit*sensitivity)continue;
          const dot=display(plane.id,'infrared',undefined);
          dot.position.copy(enginePosition);
          dot.scale.setScalar(5.7+distance*.009);
          dot.material.opacity=(.37+.62*heat)*(1-.38*distance/limit);
        }else{
          const hot=display(plane.id,'thermal',mesh.userData.sensorGeometry);
          hot.position.copy(mesh.position);
          hot.quaternion.copy(mesh.quaternion);
          hot.scale.setScalar(Math.max(1,Math.min(3.4,distance*.00041)));
          hot.material.userData.heat.value.set(heat,optic.palette==='black'?1:0,rear,models[plane.level].twinEngine?1:0);
          mesh.visible=false;
        }
        keep.add(plane.id);
      }
    }
    for(const id of contacts.keys())if(!keep.has(id))remove(id);
  }
  return {update,clear(){scope.hidden=true;for(const id of contacts.keys())remove(id)}};
}
