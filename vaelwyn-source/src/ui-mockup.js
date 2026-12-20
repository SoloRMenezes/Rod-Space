import { outfitPath, animationPath, headPath } from './kaykit-packs.js';
import { characterIcon } from './character-icons.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { composeAppearance,classes,outfits } from './appearance.js';
import { bodyTypes,faceForType,hairs,facialHairs,eyebrows,skinColours,hairColours,boneColours,eyeColours,withAppearanceDefaults } from './character-options.js';

const $=id=>document.getElementById(id);
const initial=withAppearanceDefaults({type:'male',face:'mage',classId:'Ranger',skinId:'Ranger',hair:'short',skinColour:'warm',hairColour:'brown'});
let choice={...initial},assets,root,mixer,dragging=false,lastX=0,angle=0;
const clock=new THREE.Clock();
const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.outputColorSpace=THREE.SRGBColorSpace;
$('preview').append(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,30);
camera.position.set(0,1.05,5);camera.lookAt(0,.92,0);
scene.add(new THREE.HemisphereLight(0xffefd7,0xa9c7db,2.1));
const light=new THREE.DirectionalLight(0xffe6bc,2.5);light.position.set(3,5,4);scene.add(light);
const rim=new THREE.DirectionalLight(0xb4d9ff,1.4);rim.position.set(-3,2,-3);scene.add(rim);

function disposeModel() {
  if(!root)return;
  if(mixer){mixer.stopAllAction();mixer.uncacheRoot(mixer.getRoot());mixer=null;}
  scene.remove(root);
  const materials=new Set(),geometries=new Set();
  root.traverse(o=>{
    if(!o.isMesh)return;
    for(const m of Array.isArray(o.material)?o.material:[o.material])if(m.userData.ownedAppearance)materials.add(m);
    if(o.geometry.userData.ownedAppearance)geometries.add(o.geometry);
  });
  materials.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());
}
function preview() {
  const cls=classes.find(c=>c.id===choice.classId);
  const skin=cls?.skins.find(s=>s.id===choice.skinId)||cls?.skins[0];
  $('preview-name').textContent=(bodyTypes.find(t=>t.id===choice.type)?.label||'Male')+' · '+(skin?.label||'Mage');
  if(!assets)return;
  disposeModel();
  const model=composeAppearance(assets,choice);
  for(const name of ['Spellbook_open','1H_Wand','2H_Staff']) {
    const prop=model.scene.getObjectByName(name);if(prop)prop.visible=false;
  }
  model.scene.updateMatrixWorld(true);
  const box=new THREE.Box3();
  model.scene.traverseVisible(o=>{if(o.isMesh)box.expandByObject(o,true);});
  const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  model.scene.position.set(-center.x,-box.min.y,-center.z);
  root=new THREE.Group();root.add(model.scene);root.scale.setScalar(1.8/size.y);scene.add(root);
  const idle=model.animations.find(a=>a.name==='Idle_A');
  if(idle){mixer=new THREE.AnimationMixer(model.scene);mixer.clipAction(idle).play();mixer.update(0);}
}
function button(label,selected,action) {
  const el=document.createElement('button');el.type='button';el.textContent=label;
  el.setAttribute('aria-pressed',String(selected));el.addEventListener('click',action);return el;
}
function renderControls() {
  $('types').replaceChildren();
  for(const type of bodyTypes) {
    const el=button(type.label,choice.type===type.id,()=>{
      choice.type=type.id;
      choice.face=faceForType(type.id);
      if(type.id!=='skelly')choice.hair=type.id==='female'?'long':'short';
      changed();
    });
    const icon=characterIcon(type.id);
    el.prepend(icon);$('types').append(el);
  }
  $('human-fields').hidden=choice.type==='skelly';$('bone-fields').hidden=choice.type!=='skelly';
  $('features').replaceChildren();
  for(const [key,label,values] of [['hair','Hair',hairs],['facialHair','Facial hair',facialHairs],['eyebrows','Eyebrows',eyebrows]]) {
    $('features').append(stepper(key,label,values));
  }
  for(const [id,key,values] of [
    ['skin-swatches','skinColour',skinColours],['hair-swatches','hairColour',hairColours],
    ['bone-swatches','boneColour',boneColours],['eye-swatches','eyeColour',eyeColours]
  ]) {
    $(id).replaceChildren();
    for(const value of values) {
      const el=button('',choice[key]===value.id,()=>{choice[key]=value.id;changed();});
      el.style.setProperty('--swatch','#'+value.colour.toString(16).padStart(6,'0'));
      el.title=value.label;el.setAttribute('aria-label',value.label);$(id).append(el);
    }
  }
  $('class-list').replaceChildren();
  for(const cls of classes) {
    $('class-list').append(button(cls.label,choice.classId===cls.id,()=>{
      choice.classId=cls.id;choice.skinId=cls.skins[0].id;changed();
    }));
  }
  $('outfit-control').replaceChildren(stepper('skinId','Outfit',classes.find(c=>c.id===choice.classId).skins));
}
function stepper(key,label,values) {
  const row=document.createElement('div');row.className='feature-row';
  const name=document.createElement('span');name.textContent=label;row.append(name);
  const controls=document.createElement('div');controls.className='stepper';
  const index=Math.max(0,values.findIndex(v=>v.id===choice[key]));
  function move(dir) {choice[key]=values[(index+dir+values.length)%values.length].id;changed();}
  const prev=button('‹',false,()=>move(-1)),next=button('›',false,()=>move(1));
  prev.setAttribute('aria-label','Previous '+label);next.setAttribute('aria-label','Next '+label);
  const value=document.createElement('strong');value.textContent=values[index].label;
  controls.append(prev,value,next);row.append(controls);return row;
}
function changed() {renderControls();preview();$('status').textContent='Changes preview instantly';}
function tab(name) {
  for(const id of ['appearance','class']) {
    $(id+'-tab').setAttribute('aria-selected',String(name===id));$(id+'-panel').hidden=name!==id;
  }
}
$('appearance-tab').onclick=()=>tab('appearance');$('class-tab').onclick=()=>tab('class');
$('cancel').onclick=()=>{choice={...initial};angle=0;changed();tab('appearance');$('status').textContent='Preview reset';};
$('apply').onclick=()=>{$('status').textContent='Concept changes applied to preview';};
$('reset-view').onclick=()=>{angle=0;};
$('preview').addEventListener('pointerdown',e=>{dragging=true;lastX=e.clientX;$('preview').setPointerCapture(e.pointerId);});
$('preview').addEventListener('pointermove',e=>{if(dragging){angle+=(e.clientX-lastX)*.015;lastX=e.clientX;}});
for(const event of ['pointerup','pointercancel','lostpointercapture'])$('preview').addEventListener(event,()=>dragging=false);
$('preview').addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();angle+=e.key==='ArrowLeft'?-.2:.2;}});
function resize() {
  const w=$('preview').clientWidth,h=$('preview').clientHeight;if(!w||!h)return;
  renderer.setSize(w,h,false);const aspect=w/h,half=Math.max(1.25,1.15/aspect);
  camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe($('preview'));resize();
function frame(){requestAnimationFrame(frame);const dt=Math.min(clock.getDelta(),.05);if(root)root.rotation.y=angle;if(mixer)mixer.update(dt);renderer.render(scene,camera);}
renderControls();preview();frame();
async function load() {
  const loader=new GLTFLoader();
  const [bodies,heads,animation]=await Promise.all([
    Promise.all(outfits.map(({id})=>loader.loadAsync(outfitPath(id)))),
    Promise.all(['mageHeadA.glb','rogueHeadA.glb','knightHeadA.glb','barbarianHeadA.glb','skull.glb'].map(f=>loader.loadAsync(headPath(f)))),
    loader.loadAsync(animationPath('General'))
  ]);
  assets={legacyHeads:Object.fromEntries(['mageHeadA.glb','rogueHeadA.glb','knightHeadA.glb','barbarianHeadA.glb','skull.glb'].map((f,i)=>[f,heads[i]]))};
  outfits.forEach(({id},i)=>{assets[id]=bodies[i];assets[id].animations=animation.animations;});$('loading').hidden=true;preview();
}
load().catch(()=>{$('loading').textContent='Could not load preview assets';});
