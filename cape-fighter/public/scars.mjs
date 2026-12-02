import * as T from './vendor/three.js';

export function impactScars(){
 const cv=document.createElement('canvas');cv.width=cv.height=64;
 const ctx=cv.getContext('2d'),burn=ctx.createRadialGradient(32,32,1,32,32,32);
 burn.addColorStop(0,'#222723');burn.addColorStop(.2,'#403e34');burn.addColorStop(.46,'rgba(64,57,44,.60)');burn.addColorStop(1,'rgba(66,56,42,0)');
 ctx.fillStyle=burn;ctx.fillRect(0,0,64,64);
 ctx.fillStyle='#a2a198';ctx.beginPath();ctx.moveTo(23,26);ctx.lineTo(38,28);ctx.lineTo(34,35);ctx.lineTo(26,34);ctx.fill();
 ctx.fillStyle='#272b2b';ctx.beginPath();ctx.moveTo(26,28);ctx.lineTo(36,29);ctx.lineTo(32,35);ctx.lineTo(25,32);ctx.fill();
 const texture=new T.CanvasTexture(cv);texture.colorSpace=T.SRGBColorSpace;
 const mat=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4});
 const shape=new T.PlaneGeometry(1,1),ray=new T.Raycaster(),axis=new T.Vector3(),point=new T.Vector3(),normal=new T.Vector3(),basis=new T.Matrix3(),up=new T.Vector3(0,0,1),inv=new T.Quaternion();
 function clear(m){if(m?.userData.scars){for(const mark of m.userData.scars)mark.removeFromParent();m.userData.scars.length=0}}
 function add(m,hit){
  const root=m.isLOD?m.levels[0].object:m;
  point.set(hit.x,hit.y,hit.z);
  if(hit.part.endsWith('Wing')||hit.part==='tail')axis.set(0,hit.y<-.14?-1:1,0);
  else axis.set(hit.x,hit.y,Math.abs(hit.z)>3.5?Math.sign(hit.z)*.7:0);
  if(axis.lengthSq()<.01)axis.set(0,1,0);
  axis.normalize().applyQuaternion(m.quaternion);root.updateWorldMatrix(true,true);
  root.localToWorld(point);ray.set(point.addScaledVector(axis,3.8),normal.copy(axis).negate());ray.far=7.5;
  const candidates=[];
  function gather(o){
   if(!o.visible||o.userData.transient||o.userData.scar||o===m.userData.cockpit?.group)return;
   if(o.isMesh&&!o.material.transparent)candidates.push(o);
   for(const child of o.children)gather(child);
  }
  gather(root);
  const surface=ray.intersectObjects(candidates,false)[0];
  if(!surface)return;
  const marks=m.userData.scars??(m.userData.scars=[]);
  const mark=marks.length<8?new T.Mesh(shape,mat):marks.shift();mark.userData.scar=true;mark.renderOrder=2;
  normal.copy(surface.face.normal).applyNormalMatrix(basis.getNormalMatrix(surface.object.matrixWorld));if(normal.dot(axis)<0)normal.negate();
  mark.position.copy(root.worldToLocal(point.copy(surface.point).addScaledVector(normal,.015)));
  root.getWorldQuaternion(inv);normal.applyQuaternion(inv.invert());mark.quaternion.setFromUnitVectors(up,normal);
  mark.rotateZ(hit.t*4.71);mark.scale.setScalar(.65+(Math.abs(hit.x+hit.z)%1)*.36);
  mark.removeFromParent();root.add(mark);surface.object.attach(mark);
  marks.push(mark)
 }
 return {add,clear}
}
