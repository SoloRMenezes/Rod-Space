import * as T from './vendor/three.js';
import {registerFighterVisual,releaseFighterVisual,updateFighterVisual} from './fighter-meshes.mjs?v=20261207-cover';

export function catalogView(plate,lobby){
 const photo=plate.querySelector('#catalogPhoto'),scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.1,180);
 const figure=new T.Group(),clay=new T.MeshStandardMaterial({color:0x9a532f,roughness:1});
 const joint=new T.SphereGeometry(1,14,10);
 const floor=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShadowMaterial({opacity:.34,depthWrite:false}));
 floor.name='hangar-contact-floor';floor.rotation.x=-Math.PI/2;floor.position.y=-.006;floor.receiveShadow=true;floor.visible=false;scene.add(floor);
 let shadowLight;
 function visibleBounds(object){
  object.updateWorldMatrix(true,true);
  const bounds=new T.Box3(),part=new T.Box3();
  function visit(node){
   if(!node.visible)return;
   if(node.isMesh){if(!node.geometry.boundingBox)node.geometry.computeBoundingBox();part.copy(node.geometry.boundingBox).applyMatrix4(node.matrixWorld);bounds.union(part)}
   for(const child of node.children)visit(child);
  }
  visit(object);return bounds;
 }
 function groundModels(){
  const original=visibleBounds(root),mid=original.getCenter(new T.Vector3());
  root.position.sub(new T.Vector3(mid.x,original.min.y,mid.z));
  const bounds=visibleBounds(root);
  figure.position.set(0,0,0);const figureBottom=visibleBounds(figure).min.y;
  figure.position.set(bounds.max.x+1,-figureBottom,0);
  for(const object of [root,figure])object.traverse(mesh=>{if(mesh.isMesh)mesh.castShadow=true});
  bounds.union(visibleBounds(figure));bounds.getCenter(center);radius=bounds.getBoundingSphere(new T.Sphere()).radius;
  const span=Math.max(bounds.max.x-bounds.min.x,bounds.max.z-bounds.min.z,4);
  floor.position.set(center.x,-.006,center.z);floor.scale.setScalar(span*3);floor.visible=true;
  shadowLight.position.set(center.x-span*.5,span*.8,center.z-span*.4);shadowLight.target.position.set(center.x,0,center.z);
  Object.assign(shadowLight.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.1,far:span*5});shadowLight.shadow.camera.updateProjectionMatrix();
  shadowLight.shadow.normalBias=.015;shadowLight.shadow.bias=-.00015;shadowLight.shadow.radius=4;
  shadowLight.shadow.needsUpdate=true;
 }
 function alignWithFloor(w,h){
  const image=plate.querySelector('.hangarBackdrop'),iw=image?.naturalWidth||1586,ih=image?.naturalHeight||992;
  const scale=Math.max(w/iw,h/ih);
  const x=(w-iw*scale)/2+iw*.505*scale,y=(h-ih*scale)/2+ih*.745*scale;
  camera.updateProjectionMatrix();
  const anchor=new T.Vector3(center.x,0,center.z).project(camera);
  // Match the projected ground to the photograph's yellow parking circle.
  camera.projectionMatrix.elements[8]+=anchor.x-(x/w*2-1);
  camera.projectionMatrix.elements[9]+=anchor.y-(1-y/h*2);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
 }

 for(const [x,y,z,w,h,d] of [[0,1.63,0,.09,.12,.1],[0,1.24,0,.19,.3,.11],[0,.96,0,.15,.15,.10],...[-1,1].flatMap(s=>[[s*.21,1.15,0,.053,.31,.06],[s*.10,.51,0,.073,.47,.08],[s*.10,.06,.035,.067,.06,.12]])]){
  const m=new T.Mesh(joint,clay);m.position.set(x,y,z);m.scale.set(w,h,d);figure.add(m);
 }
 scene.add(figure,new T.HemisphereLight(0xfff3dd,0x939fa1,1.95));
 for(const [x,y,z,color,intensity] of [[-5,8,-4,0xffefd7,2.4],[2,4,7,0xbad9e8,2.2]]){
  const sun=new T.DirectionalLight(color,intensity);sun.position.set(x,y,z);scene.add(sun);
  if(!shadowLight){shadowLight=sun;sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);scene.add(sun.target)}
 }
 let tier,root,pending,renderer,frame=0,yaw=Math.atan2(13,-16),pitch=.44,radius,center=new T.Vector3();
 const pointers=new Map(),size=new T.Vector2();
 function clear(){
  cancelAnimationFrame(frame);frame=0;pointers.clear();camera.zoom=1;
  for(const item of [root,pending])if(item){releaseFighterVisual(item);scene.remove(item)}
  root=pending=null;floor.visible=false;photo.style.visibility='';if(renderer)renderer.domElement.hidden=true;
 }
 function draw(){
  frame=0;if(lobby.hidden)return;
  if(pending){
   updateFighterVisual(pending,0,false,0,false);
   if(pending.userData.surfaceFrame){
    if(root){scene.remove(root);releaseFighterVisual(root)}
    root=pending;pending=null;scene.add(root);
   groundModels();
   }else invalidate();
  }
  if(!root)return;
  const w=plate.clientWidth,h=plate.clientHeight;if(!w||!h)return;
  if(renderer.getSize(size).x!==w||size.y!==h)renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  const dist=radius*1.03/Math.sin(Math.min(1,camera.aspect)*camera.fov*Math.PI/360);
  camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(dist).add(center);
  camera.lookAt(center);camera.updateMatrixWorld(true);alignWithFloor(w,h);renderer.domElement.hidden=false;renderer.render(scene,camera);photo.style.visibility='hidden';
 }
 function invalidate(){if(!frame)frame=requestAnimationFrame(draw)}
 function show(n){
  if(tier===n&&(pending||root))return;
  tier=n;if(lobby.hidden)return;
  if(pending){releaseFighterVisual(pending);pending=null}
  if(!renderer){
   try{renderer=new T.WebGLRenderer({antialias:true,alpha:true})}catch{return}
   renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
   renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.domElement.className='catalogOrbit';plate.append(renderer.domElement);
  }
  pending=new T.Group();registerFighterVisual(pending,pending,n,true,null,null);invalidate();
 }
 function zoomBy(factor){
  camera.zoom=T.MathUtils.clamp(camera.zoom*factor,.65,4);
  invalidate();
 }
 plate.addEventListener('wheel',e=>{
  if(!root||e.target.closest?.('.catalogLanguage,.catalogPaging'))return;
  e.preventDefault();
  const unit=e.deltaMode===1?16:e.deltaMode===2?plate.clientHeight:1;
  zoomBy(Math.exp(-e.deltaY*unit*(e.ctrlKey?.009:.002)));
 },{passive:false});
 plate.onpointerdown=e=>{
  if(e.target.closest('.catalogLanguage,.catalogPaging')||e.button!==0||pointers.size>=2)return;
  pointers.set(e.pointerId,new T.Vector2(e.clientX,e.clientY));plate.setPointerCapture(e.pointerId);
 };
 plate.onpointermove=e=>{
  const last=pointers.get(e.pointerId);if(!last)return;
  if(pointers.size===2){
   const other=[...pointers.values()].find(p=>p!==last),before=last.distanceTo(other);
   last.set(e.clientX,e.clientY);const after=last.distanceTo(other);
   if(before>2&&after>2)zoomBy(after/before);
  }else{
   yaw-=(e.clientX-last.x)*.012;pitch=T.MathUtils.clamp(pitch+(e.clientY-last.y)*.009,-1.50,1.50);
   last.set(e.clientX,e.clientY);invalidate();
  }
 };
 plate.onpointerup=plate.onpointercancel=plate.onlostpointercapture=e=>pointers.delete(e.pointerId);
 new ResizeObserver(invalidate).observe(plate);
 new MutationObserver(()=>{if(lobby.hidden){clear();if(renderer){renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();renderer=null}}else show(tier)}).observe(lobby,{attributes:true,attributeFilter:['hidden']});
 return show;
}
