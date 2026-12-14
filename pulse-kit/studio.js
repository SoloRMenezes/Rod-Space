import { wristBend } from './hand-input.js';
import * as THREE from '../assets/vendor/three.module.min.js';

export function createStudio(canvas) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  const scene=new THREE.Scene();scene.background=new THREE.Color('#161b21');scene.fog=new THREE.Fog('#161b21',12,28);
  const camera=new THREE.PerspectiveCamera(43,1,.1,60);
  const mat=(color,metalness=0,roughness=.6)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
  const chrome=mat('#aeb6bb',.86,.24),black=mat('#171b22'),wood=mat('#614436',0,.78);
  function mesh(geo,material,x,y,z,parent=scene){const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
  function box(w,h,d,m,x,y,z){return mesh(new THREE.BoxGeometry(w,h,d),m,x,y,z);}
  function cylinder(r,h,m,x,y,z,parent=scene){return mesh(new THREE.CylinderGeometry(r,r,h,64),m,x,y,z,parent);}
  const floor=box(24,.12,24,wood,0,-.08,-3);
  for(let i=-12;i<=12;i++)box(.015,.005,24,mat('#332b27'),i,.0,-3);
  box(24,7,.2,mat('#272d34'),0,3.5,-5);
  box(.2,7,18,mat('#343439'),-8,3.5,-1);
  box(.2,7,18,mat('#343439'),8,3.5,-1);
  const panel=mat('#11151c');
  for(let x=-6;x<=6;x+=2){box(1.45,2.1,.18,panel,x,3.4,-4.8);for(let n=0;n<10;n++)box(.045,1.95,.08,mat('#39404a'),x-.6+n*.133,3.4,-4.67);}
  // Control-room window and two studio monitors.
  box(3.2,1.4,.15,chrome,0,1.8,-4.7);box(3,1.2,.17,mat('#203c47',.55,.18),0,1.8,-4.58);
  for(const x of [-4.6,4.6]){box(.9,1.5,.65,black,x,1.5,-3.6);for(const [y,r] of [[1.25,.28],[1.92,.13]]){const cone=cylinder(r,.06,mat('#43484f'),x,y,-3.23);cone.rotation.x=Math.PI/2;}box(.12,.8,.12,chrome,x,.4,-3.6);}
  box(5,.16,1.1,black,0,.8,-3.4);
  for(let i=0;i<18;i++) {box(.13,.02,.6,chrome,-2.1+i*.245,.9,-3.25);box(.10,.03,.13,mat(i%3?'#acb8b2':'#73cbd2'),-2.1+i*.245,.93,-3.15);}
  const rug=box(10,.02,3.5,mat('#253a40'),0,.03,.1);
  for(const x of [-7,7]){box(.04,4,.04,mat('#61c5d2',.2,.3),x,2,-4.7);const light=new THREE.PointLight('#67c9de',12,12);light.position.set(x,3,-3);scene.add(light);}
  scene.add(new THREE.HemisphereLight('#d8e9ff','#514033',2));
  const key=new THREE.DirectionalLight('#fff0d3',4);key.position.set(-3,7,5);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-8,right:8,top:7,bottom:-5});scene.add(key);
  const fill=new THREE.PointLight('#70bccc',35,14);fill.position.set(4,4,0);scene.add(fill);
  const names=['kick','snare','tomLow','tomHigh','hat'];
  const colors=['#ce7956','#e4b965','#8eaa86','#78bec0','#c7ae62'];
  const drums=new Map();
  names.forEach((name,i)=>{
    const group=new THREE.Group();group.position.set((i-2)*1.8,1.15,0);scene.add(group);
    // Tops face upward toward the seated player; their shells extend below them.
    const radius=.73, shell=mat(colors[i],.35,.35),headMat=mat(name==='hat'?'#bc9d4c':'#d6d5ca',name==='hat'?.75:.08,.4);
    const depth=name==='hat'?.05:.5;
    cylinder(radius,depth,shell,0,-depth/2,0,group);
    const head=cylinder(radius*.94,.028,headMat,0,.018,0,group);
    for(const y of [0,-depth]){const rim=mesh(new THREE.TorusGeometry(radius,.035,10,64),chrome,0,y,0,group);rim.rotation.x=Math.PI/2;}
    if(name==='hat'){
      for(let r=.12;r<.7;r+=.055){const ring=mesh(new THREE.TorusGeometry(r,.004,4,64),mat('#6a572b',.7,.4),0,.037,0,group);ring.rotation.x=Math.PI/2;}
      cylinder(.09,.1,chrome,0,.07,0,group);
    } else for(let j=0;j<8;j++){const a=j*Math.PI/4;cylinder(.035,.38,chrome,Math.cos(a)*radius,-.25,Math.sin(a)*radius,group);}
    cylinder(.035,1.08,chrome,0,-.65,0,group);
    for(let j=0;j<3;j++){const a=j*Math.PI*2/3;const foot=cylinder(.025,.55,chrome,Math.cos(a)*.22,-1.01,Math.sin(a)*.22,group);foot.rotation.z=Math.sin(a)*.7;foot.rotation.x=Math.cos(a)*.7;}
    drums.set(name,{group,head,headMat,radius,flash:0});
  });
  // Textured FPS hands retain their original proportions and face palm-down.
  const handModels=['Left','Right'].map((side,i)=>{
    const group=new THREE.Group();scene.add(group);group.position.set(i?1.8:-1.8,1.8,1.0);
    return {side,group,loaded:false,tracked:false,strike:0,bend:0};
  });
  const texture=new THREE.TextureLoader().load('assets/arms-color.jpg');texture.colorSpace=THREE.SRGBColorSpace;
  const skin=new THREE.MeshStandardMaterial({map:texture,roughness:.72,side:THREE.DoubleSide});
  fetch('assets/hands.json').then(r=>{if(!r.ok)throw Error('Hand mesh unavailable');return r.json();}).then(data=>{
    const loader=new THREE.BufferGeometryLoader();
    for(const hand of handModels){const model=new THREE.Mesh(loader.parse(data[hand.side]),skin);model.castShadow=true;model.receiveShadow=true;hand.group.add(model);hand.loaded=true;}
  }).catch(error=>{console.error('Could not load FPS hands',error);canvas.dispatchEvent(new CustomEvent('handmodelerror'));});
  function updateHands(hands){
    for(const model of handModels){
      const hand=hands.find(h=>h.key===model.side);model.tracked=!!hand;model.group.visible=!!hand;
      if(!hand)continue;
      // Horizontal hand movement chooses a drum; height stays above its head.
      model.group.position.x=hand.worldX;
      model.bend=THREE.MathUtils.clamp(wristBend(hand.points)*.18,-.4,.35);
    }
  }
  function strikeHand(key,name){const hand=handModels.find(h=>h.side===key);if(hand){hand.strike=performance.now();}}
  function project(v){const p=v.clone().project(camera);return {x:(p.x+1)*canvas.clientWidth/2,y:(1-p.y)*canvas.clientHeight/2};}
  function targets(){return names.map(name=>{const d=drums.get(name),c=d.group.position.clone();c.y+=.04;const p=project(c),left=project(c.clone().add(new THREE.Vector3(-d.radius,0,0))),front=project(c.clone().add(new THREE.Vector3(0,0,d.radius))),back=project(c.clone().add(new THREE.Vector3(0,0,-d.radius)));return {name,x:p.x,y:p.y,rx:Math.abs(p.x-left.x),ry:Math.abs(front.y-back.y)/2};});}
  function resize(w,h){
    renderer.setSize(w,h,false);camera.aspect=w/h;
    camera.zoom=1;
    camera.position.set(0,6.2,10.5);
    camera.lookAt(0,2.0,-.3);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    // Fit the near outside rim, leaving 5% clear space on each side.
    const edge=new THREE.Vector3(4.38,1.2,.73).project(camera);
    camera.zoom=.90/Math.abs(edge.x);
    camera.updateProjectionMatrix();
    // Keep the playing surfaces in the lower third at every aspect ratio.
    const center=new THREE.Vector3(0,1.19,0).project(camera);
    camera.projectionMatrix.elements[9]+=center.y+.46;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  function render(now){
    for(const hand of handModels){
      const age=now-hand.strike,t=age>=0&&age<220?Math.sin(age/220*Math.PI):0;
      hand.group.position.y=1.8-t*.48;
      hand.group.rotation.x=hand.bend-t*.42;
      hand.group.rotation.z=hand.side==='Left'?-.06:.06;
    }
    for(const d of drums.values()){const strength=Math.max(0,(d.flash-now)/180);d.headMat.emissive.set(d.group.children[0].material.color);d.headMat.emissiveIntensity=strength*.7;d.head.position.y=.018-strength*.025;}renderer.render(scene,camera);}
  return {resize,render,targets,updateHands,strikeHand,hit(name){const d=drums.get(name);if(d)d.flash=performance.now()+180;}};
}
