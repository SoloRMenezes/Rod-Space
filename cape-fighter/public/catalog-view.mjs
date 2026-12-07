import * as T from './vendor/three.js';
import {registerFighterVisual,releaseFighterVisual,updateFighterVisual} from './fighter-meshes.mjs?v=20261207-cover';

export function catalogView(plate,lobby){
 const photo=plate.querySelector('#catalogPhoto'),scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.1,180);
 const figure=new T.Group(),clay=new T.MeshStandardMaterial({color:0x9a532f,roughness:1});
 const joint=new T.SphereGeometry(1,14,10);
 for(const [x,y,z,w,h,d] of [[0,1.63,0,.09,.12,.1],[0,1.24,0,.19,.3,.11],[0,.96,0,.15,.15,.10],...[-1,1].flatMap(s=>[[s*.21,1.15,0,.053,.31,.06],[s*.10,.51,0,.073,.47,.08],[s*.10,.06,.035,.067,.06,.12]])]){
  const m=new T.Mesh(joint,clay);m.position.set(x,y,z);m.scale.set(w,h,d);figure.add(m);
 }
 scene.add(figure,new T.HemisphereLight(0xfff3dd,0x939fa1,1.95));
 for(const [x,y,z,color,intensity] of [[-5,8,-4,0xffefd7,2.4],[2,4,7,0xbad9e8,2.2]]){
  const sun=new T.DirectionalLight(color,intensity);sun.position.set(x,y,z);scene.add(sun);
 }
 let tier,root,pending,renderer,frame=0,yaw=Math.atan2(13,-16),pitch=.44,radius,center=new T.Vector3();
 const pointers=new Map(),size=new T.Vector2();
 function clear(){
  cancelAnimationFrame(frame);frame=0;pointers.clear();camera.zoom=1;
  for(const item of [root,pending])if(item){releaseFighterVisual(item);scene.remove(item)}
  root=pending=null;photo.style.visibility='';if(renderer)renderer.domElement.hidden=true;
 }
 function draw(){
  frame=0;if(lobby.hidden)return;
  if(pending){
   updateFighterVisual(pending,0,false,0,false);
   if(pending.userData.surfaceFrame){
    if(root){scene.remove(root);releaseFighterVisual(root)}
    root=pending;pending=null;scene.add(root);
   const bounds=new T.Box3().setFromObject(root);figure.position.set(bounds.max.x+1,bounds.min.y,0);
   bounds.expandByObject(figure);bounds.getCenter(center);radius=bounds.getBoundingSphere(new T.Sphere()).radius;
   }else invalidate();
  }
  if(!root)return;
  const w=plate.clientWidth,h=plate.clientHeight;if(!w||!h)return;
  if(renderer.getSize(size).x!==w||size.y!==h)renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  const dist=radius*1.03/Math.sin(Math.min(1,camera.aspect)*camera.fov*Math.PI/360);
  camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(dist).add(center);
  camera.lookAt(center);renderer.domElement.hidden=false;renderer.render(scene,camera);photo.style.visibility='hidden';
 }
 function invalidate(){if(!frame)frame=requestAnimationFrame(draw)}
 function show(n){
  if(tier===n&&(pending||root))return;
  tier=n;if(lobby.hidden)return;
  if(pending){releaseFighterVisual(pending);pending=null}
  if(!renderer){
   try{renderer=new T.WebGLRenderer({antialias:true,alpha:true})}catch{return}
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
