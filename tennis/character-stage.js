import * as T from '../assets/vendor/three160/three.module.js';
import { GLTFLoader } from '../assets/vendor/three160/loaders/GLTFLoader.js';
import { loadFace, attachFace, FaceLife } from './model-face.js';
import { characters, skins } from './character-catalog.js';

const canvas=document.querySelector('#characterStage'), yard=document.querySelector('.yard');
const loading=document.querySelector('#modelLoading');
const looks=Object.fromEntries(skins.map(s=>[s.id,s]));
let renderer;
try {renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});} catch(error){loading.textContent='3D is unavailable. Enable WebGL and reload.';throw error;}
renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(24,1,.1,40);
camera.position.set(0,.85,6);camera.lookAt(0,.65,0);
// A broad sky reflection fills the fabric and face; directional light defines the shadow.
const sky=new T.Scene(),skyGeometry=new T.SphereGeometry(30,24,16),colors=[],position=skyGeometry.attributes.position;
const high=new T.Color(0x9ec8ff),middle=new T.Color(0xfff2e0),low=new T.Color(0xe2bfa8),tint=new T.Color();
for(let i=0;i<position.count;i++){const y=position.getY(i)/30;tint.lerpColors(middle,y>0?high:low,Math.min(1,Math.abs(y)*1.8));colors.push(tint.r,tint.g,tint.b);}
skyGeometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
sky.add(new T.Mesh(skyGeometry,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide})));
const environment=new T.PMREMGenerator(renderer);scene.environment=environment.fromScene(sky,.03).texture;environment.dispose();skyGeometry.dispose();sky.children[0].material.dispose();
scene.add(new T.HemisphereLight(0xfffaf4,0xa48ad7,.6));
const key=new T.DirectionalLight(0xfff3e2,2);key.position.set(-2.6,4.2,4);scene.add(key);
const rim=new T.DirectionalLight(0xf2f6ff,2);rim.position.set(.8,6.2,-3.6);rim.castShadow=true;rim.shadow.mapSize.set(1024,1024);rim.shadow.bias=-.0004;
Object.assign(rim.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.5,far:18});scene.add(rim);
const floor=new T.Mesh(new T.PlaneGeometry(14,10),new T.ShadowMaterial({opacity:.3,color:0x43206b}));floor.rotation.x=-Math.PI/2;floor.position.y=.008;floor.receiveShadow=true;scene.add(floor);
const loader=new GLTFLoader(),textureLoader=new T.TextureLoader(),cache=new Map();
const cast=[null,null],requests=[0,0],reduced=matchMedia('(prefers-reduced-motion: reduce)');
let width=0,height=0,frame=0,last=0,drag=null,spin=0;
function make(id){
  const look=looks[id]||looks.stream_porcelain_club;
  const person=characters.find(c=>c.id===look.character), skin=look.texture;
  return Promise.all([loader.loadAsync(`models/${person.model}-v2.glb`),loader.loadAsync(`models/${person.model}-idle.glb`),loadFace(`models/${person.model}-face-v3/`,{flat:true}),skin?textureLoader.loadAsync(`models/skins/${skin}`):null]).then(([gltf,idle,face,texture])=>{
    const model=gltf.scene;
    if(texture){texture.flipY=false;texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());}
    model.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.frustumCulled=false;for(const m of [].concat(o.material)){if(texture){m.map?.dispose();m.map=texture;}attachFace(m,face);}});
    model.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(model),scale=1.7/box.getSize(new T.Vector3()).y;model.scale.multiplyScalar(scale);model.position.y=-box.min.y*scale;
    const mixer=new T.AnimationMixer(model);if(idle.animations[0]){mixer.clipAction(idle.animations[0]).play();mixer.update(.1);}
    // Ground the posed feet after the idle has moved the skeleton.
    model.updateMatrixWorld(true);model.traverse(o=>{if(o.isSkinnedMesh){o.skeleton.update();o.computeBoundingBox();}});
    model.position.y-=new T.Box3().setFromObject(model).min.y;
    const life=new FaceLife(face);life.play(person.faces);life.update(0);
    const neck=['neck','Head'].map(name=>model.getObjectByName(name)).filter(Boolean).map(bone=>({bone,base:bone.quaternion.clone()}));
    return {id,model,mixer,life,face,neck,scale,headUp:person.headUp};
  });
}
function get(id,slot){const k=id+':'+slot;if(!cache.has(k))cache.set(k,make(id).catch(error=>{cache.delete(k);throw error;}));const promise=cache.get(k);cache.delete(k);cache.set(k,promise);return promise;}
function trimCache(){for(const [key,promise] of cache){if(cache.size<=4)break;const [id,slot]=key.split(':');if(cast[Number(slot)]?.id===id)continue;cache.delete(key);promise.then(c=>{if(cast.includes(c))return;c.mixer.stopAllAction();c.face.dispose();c.model.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const m of [].concat(o.material)){m.map?.dispose();m.dispose();}}});}).catch(()=>{});}}
async function setPlayer(slot,id){
  const request=++requests[slot];loading.hidden=false;loading.textContent='Loading 3D characters…';
  try {const character=await get(id,slot);if(request!==requests[slot])return;if(cast[slot])scene.remove(cast[slot].model);cast[slot]=character;scene.add(character.model);loading.hidden=true;canvas.dataset.ready='true';if(!slot)canvas.dataset.look=id;resize();start();trimCache();}
  catch(error){console.error('Character model could not load',error);loading.textContent='Character could not load. Reload to try again.';}
}
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  if(w!==width||h!==height){width=w;height=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
  const portrait=w<h, preview=yard.dataset.preview==='true';
  const tall=portrait&&!preview?.46:.56,visible=1.7/tall,distance=visible/(2*Math.tan(24*Math.PI/360)),target=((preview?.79:.76)-.5)*visible;
  camera.position.set(0,target+distance*Math.sin(.17),distance*Math.cos(.17));camera.lookAt(0,target,0);
  cast.forEach((c,slot)=>{if(!c)return;c.model.visible=!slot||(!preview&&yard.dataset.mode==='match');const pair=yard.dataset.mode==='match';c.model.scale.setScalar(c.scale*(slot?.94:1));c.model.position.x=slot?-.625*(w/h):pair&&portrait&&!preview?.22:0;c.model.position.z=slot&&!preview?-.75:0;c.model.rotation.y=(slot?.22:.1)+(!slot?spin:0);});
}
const tilt=new T.Quaternion(),euler=new T.Euler();
function draw(now){
  frame=0;const dt=Math.min(.05,last?(now-last)/1000:0);last=now;
  for(const c of cast){if(!c||!c.model.visible)continue;for(const n of c.neck)n.bone.quaternion.copy(n.base);if(!reduced.matches)c.mixer.update(dt);for(let i=0;i<c.neck.length;i++){const n=c.neck[i];n.base.copy(n.bone.quaternion);n.bone.quaternion.multiply(tilt.setFromEuler(euler.set(-c.headUp*(i?.6:.4),0,0)));}if(!reduced.matches)c.life.update(dt);}
  resize();renderer.render(scene,camera);
  canvas.dataset.meshes=String(renderer.info.render.calls);canvas.dataset.animationTime=String(cast[0]?.mixer.time||0);
  if(!document.hidden&&!reduced.matches)frame=requestAnimationFrame(draw);
}
// Render a first frame immediately: an occluded WKWebView can suspend animation callbacks.
function start(){cancelAnimationFrame(frame);frame=0;last=0;draw(performance.now());}
new ResizeObserver(()=>{resize();start();}).observe(canvas);
window.addEventListener('yard-skin',event=>setPlayer(0,event.detail));
window.addEventListener('yard-preview',event=>{setPlayer(0,event.detail||yard.dataset.skin);resize();start();});
window.addEventListener('yard-mode',()=>{if(yard.dataset.mode==='match'&&!cast[1])setPlayer(1,'rio');resize();start();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;}else start();});
reduced.addEventListener('change',()=>{cancelAnimationFrame(frame);frame=0;start();});
canvas.addEventListener('pointerdown',event=>{drag={x:event.clientX,spin};canvas.setPointerCapture(event.pointerId);});
canvas.addEventListener('pointermove',event=>{if(!drag)return;spin=drag.spin+(event.clientX-drag.x)*.012;start();});
canvas.addEventListener('pointerup',()=>{drag=null;});
canvas.addEventListener('pointercancel',()=>{drag=null;});
canvas.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();spin+=event.key==='ArrowLeft'?-.2:.2;start();}});
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();cancelAnimationFrame(frame);frame=0;loading.hidden=false;loading.textContent='3D paused. Reload to restore the characters.';});
setPlayer(0,yard.dataset.skin||'stream_porcelain_club');if(yard.dataset.mode==='match')setPlayer(1,'rio');
