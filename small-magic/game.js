import * as THREE from 'three';
import { GLTFLoader } from './assets/three-addons/loaders/GLTFLoader.js';

const $ = (s) => document.querySelector(s);
const ui = { title: $('#title'), hud: $('#hud'), bar: $('#spellbar'), hint: $('#controlsHint'), prompt: $('#prompt'), aimReticle: $('#aimReticle'), touchPad: $('#touchPad'), camera: $('#camera'), handViz: $('#handViz'), controls: $('#controlsDialog'), pause: $('#pauseDialog'), cameraDialog: $('#cameraDialog'), begin: $('#beginDialog'), duelHud: $('#duelHud'), playerHpBar: $('#playerHpBar'), rivalHpBar: $('#rivalHpBar'), duelClock: $('#duelClock'), rivalName: $('#rivalName'), hurtFlash: $('#hurtFlash'), duelDialog: $('#duelDialog'), duelTitle: $('#duelTitle'), duelSummary: $('#duelSummary'), duelEyebrow: $('#duelEyebrow') };
const spells = [
  { id: 'cleave', name: 'POINT', color: 0xb9e8ff, damage: 15, cooldown: 900 }, { id: 'zeus', name: 'FIST UP', color: 0xffe66e, damage: 24, cooldown: 1500 },
  { id: 'explosion', name: 'FIST LOW', color: 0xff963f, damage: 34, cooldown: 2400 }, { id: 'zenith', name: 'OPEN HAND UP', color: 0xfff0bd, damage: 20, cooldown: 1700 },
  { id: 'vermilion', name: 'FLICK', color: 0xff604b, damage: 18, cooldown: 1100 }, { id: 'gaze', name: 'TWO FINGERS', color: 0x94d9ff, damage: 22, cooldown: 1600 }
];
const DUEL_LEVELS = {
  apprentice: { label: 'Apprentice', hp: 95, interval: 2500, windup: 720, speed: 10.5, damage: 8 },
  adept: { label: 'Adept', hp: 130, interval: 1900, windup: 560, speed: 12.5, damage: 12 },
  master: { label: 'Master', hp: 170, interval: 1450, windup: 430, speed: 15, damage: 16 },
};
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9bbbe0); scene.fog = new THREE.Fog(0x9bbbe0, 30, 115);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, .1, 180);
const renderer = new THREE.WebGLRenderer({ canvas: $('#world'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7)); renderer.setSize(innerWidth, innerHeight); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace;
scene.add(new THREE.HemisphereLight(0xdcecff, 0x526139, 2));
const sun = new THREE.DirectionalLight(0xffedc4, 3.2); sun.position.set(-16, 25, -12); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); scene.add(sun);

const mat = (color, roughness = 1) => new THREE.MeshStandardMaterial({ color, roughness, flatShading: true });
const grass = new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:1}), grass2 = mat(0x75a54d), trunkMat = mat(0x594638), leafMat = new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,flatShading:true}), pathMat = mat(0xc69b6b), flowerMats = [mat(0x6da9e8), mat(0xe5cc83), mat(0xe891b7), mat(0xf1eee1)];
function terrainHeight(x,z){const edge=THREE.MathUtils.clamp((Math.hypot(x,z-4)-5)/14,0,1);return edge*(Math.sin(x*.055+z*.035)*.52+Math.sin(z*.105)*.26+Math.cos(x*.12-z*.09)*.18);}
const groundGeo=new THREE.PlaneGeometry(220,220,220,220);const groundPos=groundGeo.attributes.position,groundColors=new Float32Array(groundPos.count*3),groundLow=new THREE.Color(0x587c39),groundHigh=new THREE.Color(0x83a94c),groundColor=new THREE.Color();for(let i=0;i<groundPos.count;i++){const x=groundPos.getX(i),z=-groundPos.getY(i);groundPos.setZ(i,terrainHeight(x,z));const shade=THREE.MathUtils.clamp(.5+.18*Math.sin(x*.14+z*.08)+.13*Math.cos(x*.07-z*.16)+.07*Math.sin((x+z)*.4),.05,.95);groundColor.copy(groundLow).lerp(groundHigh,shade);groundColors.set([groundColor.r,groundColor.g,groundColor.b],i*3);}groundGeo.setAttribute('color',new THREE.BufferAttribute(groundColors,3));groundGeo.computeVertexNormals();
const ground = new THREE.Mesh(groundGeo, grass); ground.rotation.x = -Math.PI / 2; ground.position.y = -.12; ground.receiveShadow = true; scene.add(ground);
const meadow = new THREE.Group(); scene.add(meadow);
const destructibles=[];
const pathPts = [new THREE.Vector3(4, -.075, 9), new THREE.Vector3(3, -.06, 1), new THREE.Vector3(1, -.02, -10), new THREE.Vector3(-2, .08, -27), new THREE.Vector3(-4, .13, -43)];
for(const p of pathPts)p.y=terrainHeight(p.x,p.z)+.025;
function makePath(points,radius=.72){const curve=new THREE.CatmullRomCurve3(points);const road=new THREE.Mesh(new THREE.TubeGeometry(curve,90,radius,5,false),pathMat);road.receiveShadow=true;return road;}
const gamePath=makePath(pathPts);gamePath.visible=false;meadow.add(gamePath);const menuPathPts=[new THREE.Vector3(-3.5,.03,8),new THREE.Vector3(-5,.02,-7),new THREE.Vector3(-6,.03,-22),new THREE.Vector3(-7,.04,-38),new THREE.Vector3(-7,.05,-52)];for(const p of menuPathPts)p.y=terrainHeight(p.x,p.z)+.02;const menuPath=makePath(menuPathPts,.46);meadow.add(menuPath);
const ridge=new THREE.Group();scene.add(ridge);for(const [x,z,r,h,c] of [[-45,-78,29,25,0x849fbb],[-8,-86,34,32,0x91abc4],[37,-82,28,24,0x7f9bb8],[73,-90,32,30,0x98b1c8]]){const peak=new THREE.Mesh(new THREE.ConeGeometry(r,h,7,2),mat(c));peak.position.set(x,h*.38,z);peak.scale.z=.48;ridge.add(peak);}
const cloudMat=new THREE.MeshStandardMaterial({color:0xf4edeb,roughness:1,transparent:true,opacity:.84,flatShading:true});for(const [cx,cy,cz,s] of [[-24,22,-54,1.2],[11,25,-67,1.5],[46,23,-59,1.1]]){const cloud=new THREE.Group();for(let i=0;i<9;i++){const puff=new THREE.Mesh(new THREE.IcosahedronGeometry(1.7+Math.random()*1.7,1),cloudMat);puff.position.set((i-4)*1.65,(Math.random()-.5)*1.35,Math.random()*2);puff.scale.y=.48+Math.random()*.35;cloud.add(puff);}cloud.position.set(cx,cy,cz);scene.add(cloud);}
function pathCenterX(z,points=pathPts){for(let i=0;i<points.length-1;i++){const a=points[i],b=points[i+1];if(z<=a.z&&z>=b.z)return a.x+(b.x-a.x)*(a.z-z)/(a.z-b.z);}return z>points[0].z?points[0].x:points.at(-1).x;}

// Ara 3D Gen · Forest trail set, built from their open-source Forest trail set (MIT).
// Duel cut: removed far perimeter trees, hills, sign junction and giant base plane;
// retained the path, brook, footbridge, clearing, nearby woodland and undergrowth.
const araSet = new THREE.Group(); meadow.add(araSet);
new GLTFLoader().load('./assets/ara-forest-trail.glb',gltf=>{
  const set=gltf.scene;set.scale.setScalar(.34);set.position.set(0,0,0);
  set.updateMatrixWorld(true);
  set.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;const size=new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());if(Math.max(size.x,size.y,size.z)<10){o.userData.initialPosition=o.position.clone();o.userData.initialScale=o.scale.clone();destructibles.push(o);}}});
  araSet.add(set);
},undefined,error=>console.error('Ara Forest trail set failed to load',error));
menuPath.visible=false;gamePath.visible=false;

const leafGeo=new THREE.IcosahedronGeometry(.42,1),leafColors=[0x477b3f,0x61944a,0x8eaa4d,0x568543,0x72a04b].map(c=>new THREE.Color(c));
function tree(x, z, size = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(size);
  const bark = new THREE.Mesh(new THREE.CylinderGeometry(.18, .35, 4.2, 7), trunkMat); bark.position.y = 2.05; bark.castShadow = true; g.add(bark);
  const leaves=new THREE.InstancedMesh(leafGeo,leafMat,75),leaf=new THREE.Object3D();for(let i=0;i<75;i++){const a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random());leaf.position.set(Math.cos(a)*r*2.35,3.9+Math.random()*1.7,Math.sin(a)*r*1.85);const s=.62+Math.random()*.62;leaf.scale.set(s*1.3,s*(.55+Math.random()*.5),s);leaf.rotation.set(Math.random()*.35,Math.random()*Math.PI,Math.random()*.35);leaf.updateMatrix();leaves.setMatrixAt(i,leaf.matrix);leaves.setColorAt(i,leafColors[(Math.random()*leafColors.length)|0]);}leaves.instanceMatrix.needsUpdate=true;if(leaves.instanceColor)leaves.instanceColor.needsUpdate=true;g.add(leaves);
  g.userData.initialPosition=g.position.clone();g.userData.initialScale=g.scale.clone();destructibles.push(g);meadow.add(g);
}
for (const [x, z, s] of [[-15,-22,.82],[15,-24,.82],[-16,-39,.9],[17,-42,.86],[-19,-9,.72],[20,-8,.72]]) tree(x, z, s);
function makeFlowerGeometry(){const vertices=[],indices=[];for(let p=0;p<5;p++){const a=p*Math.PI*2/5,ux=Math.cos(a),uz=Math.sin(a),px=-uz,pz=ux,offset=vertices.length/3;vertices.push(0,.004,0);const edge=[[.025,-.018],[.075,-.04],[.145,0],[.075,.04],[.025,.018]];for(const [r,w] of edge)vertices.push(ux*r+px*w,.004,uz*r+pz*w);for(let j=1;j<=5;j++)indices.push(offset,offset+(j%5)+1,offset+j);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();return geo;}
const flowerCount=10500,flowerStem=new THREE.InstancedMesh(new THREE.CylinderGeometry(.009,.015,1,4),grass2,flowerCount),flowerGeo=makeFlowerGeometry(),flowerHeads=flowerMats.map(m=>new THREE.InstancedMesh(flowerGeo,m,flowerCount)),flowerHeadCounts=[0,0,0,0],flowerCentres=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.022,1),new THREE.MeshBasicMaterial({color:0xf3d57d}),flowerCount),flowerDummy=new THREE.Object3D();
for(let i=0;i<flowerCount;){const x=(Math.random()-.5)*67,z=(Math.random()-.5)*76-8;if(Math.abs(x-pathCenterX(z))<1.6||Math.abs(x-pathCenterX(z,menuPathPts))<1.6)continue;const y=terrainHeight(x,z),stemScale=.09+Math.random()*.12;flowerDummy.position.set(x,y+stemScale/2,z);flowerDummy.rotation.y=Math.random()*Math.PI;flowerDummy.scale.set(1,stemScale,1);flowerDummy.updateMatrix();flowerStem.setMatrixAt(i,flowerDummy.matrix);const band=x<-3?0:x>3?2:(i%3===0?3:1),size=.28+Math.random()*.24;flowerDummy.position.set(x,y+stemScale+.02,z);flowerDummy.rotation.set(0,Math.random()*Math.PI,0);flowerDummy.scale.set(size,size,size);flowerDummy.updateMatrix();flowerHeads[band].setMatrixAt(flowerHeadCounts[band]++,flowerDummy.matrix);flowerCentres.setMatrixAt(i,flowerDummy.matrix);i++;}
flowerStem.instanceMatrix.needsUpdate=true;meadow.add(flowerStem);flowerHeads.forEach((head,i)=>{head.count=flowerHeadCounts[i];head.instanceMatrix.needsUpdate=true;meadow.add(head);});flowerCentres.instanceMatrix.needsUpdate=true;meadow.add(flowerCentres);
const bladeGeo=new THREE.BufferGeometry();bladeGeo.setAttribute('position',new THREE.Float32BufferAttribute([-.045,0,0,.045,0,0,0,.48,0,0,0,-.045,0,.48,0,0,0,.045],3));bladeGeo.computeVertexNormals();
const bladeMat=new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide});const bladeCount=52000;const blades=new THREE.InstancedMesh(bladeGeo,bladeMat,bladeCount);const bladeDummy=new THREE.Object3D();const bladeColors=[0x4e8d31,0x68a73b,0x83b947,0x75a743,0x5c9b36].map(c=>new THREE.Color(c));
for(let i=0;i<bladeCount;){const x=(Math.random()-.5)*68,z=(Math.random()-.5)*84-8;if(Math.abs(x-pathCenterX(z))<1.6||Math.abs(x-pathCenterX(z,menuPathPts))<1.6)continue;bladeDummy.position.set(x,terrainHeight(x,z)+.015,z);bladeDummy.rotation.y=Math.random()*Math.PI;const h=.14+Math.random()*.16;bladeDummy.scale.set(.65+Math.random()*.65,h,.7+Math.random()*.7);bladeDummy.updateMatrix();blades.setMatrixAt(i,bladeDummy.matrix);blades.setColorAt(i,bladeColors[(Math.random()*bladeColors.length)|0]);i++;}
blades.instanceMatrix.needsUpdate=true;if(blades.instanceColor)blades.instanceColor.needsUpdate=true;blades.receiveShadow=true;meadow.add(blades);
const motes = new THREE.Group(); scene.add(motes);
for (let i = 0; i < 46; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.055 + Math.random() * .045, 7, 6), new THREE.MeshBasicMaterial({ color: [0xffe9ad,0xe7d5ff,0xd3f5ff][i % 3], transparent: true, opacity: .8 })); m.position.set((Math.random() - .5) * 34, 1 + Math.random() * 5, (Math.random() - .5) * 40 - 8); motes.add(m); }

const player = new THREE.Group(); scene.add(player); player.position.set(0, 0, 4);
let wizardMixer = null, wizardActions = {}, wizardMotion = '';
function playWizardMotion(name){const key=Object.keys(wizardActions).find(k=>k.toLowerCase()===name.toLowerCase());if(!wizardMixer||wizardMotion===key||!key)return;wizardActions[key].reset().fadeIn(.18).play();for(const [other,action] of Object.entries(wizardActions))if(other!==key)action.fadeOut(.18);wizardMotion=key;}
new GLTFLoader().load('./assets/witch.glb',gltf=>{const model=gltf.scene;model.rotation.y=Math.PI;model.scale.setScalar(1.05);model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});player.add(model);wizardMixer=new THREE.AnimationMixer(model);for(const clip of gltf.animations)wizardActions[clip.name]=wizardMixer.clipAction(clip);playWizardMotion('Idle');},undefined,error=>console.error('Witch model failed to load',error));

// --- Rival mage: procedural low-poly opponent for the duel mode. ---
function createRival(){
  const group=new THREE.Group();
  const robeMat=mat(0x3d2f6b),trimMat=mat(0x7de3e0),skinMat=mat(0xecd0b4),hatMat=mat(0x241d45),woodMat=mat(0x4f3a2d);
  const robe=new THREE.Mesh(new THREE.ConeGeometry(1.15,2.5,8),robeMat);robe.position.y=1.25;robe.castShadow=true;group.add(robe);
  for(const [y,r] of [[.22,1.02],[1.08,.8]]){const ring=new THREE.Mesh(new THREE.TorusGeometry(r,.055,6,20),trimMat);ring.rotation.x=Math.PI/2;ring.position.y=y;group.add(ring);}
  const shoulders=new THREE.Mesh(new THREE.SphereGeometry(.68,12,9),robeMat);shoulders.position.y=2.34;shoulders.scale.set(1.25,.62,.9);shoulders.castShadow=true;group.add(shoulders);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.5,16,12),skinMat);head.position.y=2.95;head.castShadow=true;group.add(head);
  const brim=new THREE.Mesh(new THREE.CylinderGeometry(.95,.98,.08,14),hatMat);brim.position.y=3.28;group.add(brim);
  const hat=new THREE.Mesh(new THREE.ConeGeometry(.62,1.35,9),hatMat);hat.position.y=3.95;hat.rotation.z=-.12;hat.castShadow=true;group.add(hat);
  const eyeMat=new THREE.MeshBasicMaterial({color:0x9ff8ff});
  for(const x of [-.18,.18]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.065,8,6),eyeMat);eye.position.set(x,3.02,.44);group.add(eye);}
  const staff=new THREE.Group();staff.position.set(1.2,0,.35);staff.rotation.x=-.18;group.add(staff);
  const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.055,.075,3.1,7),woodMat);shaft.position.y=1.55;shaft.castShadow=true;staff.add(shaft);
  const claw=new THREE.Mesh(new THREE.TorusGeometry(.3,.05,6,14,Math.PI*1.25),trimMat);claw.position.y=3.12;claw.rotation.z=Math.PI*.875;staff.add(claw);
  const halo=new THREE.Mesh(new THREE.SphereGeometry(.58,12,10),glowMat(0xff3e63,.32));halo.position.y=3.15;staff.add(halo);
  const orb=new THREE.Mesh(new THREE.IcosahedronGeometry(.26,1),new THREE.MeshBasicMaterial({color:0xff5d7d}));orb.position.y=3.15;staff.add(orb);
  const armL=new THREE.Mesh(new THREE.CylinderGeometry(.16,.2,1.05,7),robeMat);armL.position.set(-.72,2.1,.25);armL.rotation.z=.85;armL.rotation.x=-.5;group.add(armL);
  scene.add(group);group.visible=false;
  return {group,staff,orb,halo,eyeMat};
}
const rival=createRival();
const duel={active:false,over:false,level:DUEL_LEVELS.adept,levelId:'adept',rivalHp:130,rivalMaxHp:130,playerHp:100,playerMaxHp:100,startedAt:0,elapsed:0,nextCastAt:0,castWindupAt:0,hitAt:0,projectiles:[]};
const orbGeo=new THREE.IcosahedronGeometry(.27,1);
function updateHpUi(){ui.playerHpBar.style.width=`${Math.max(0,duel.playerHp/duel.playerMaxHp)*100}%`;ui.rivalHpBar.style.width=`${Math.max(0,duel.rivalHp/duel.rivalMaxHp)*100}%`;}
function clearProjectiles(){for(const p of duel.projectiles){scene.remove(p.mesh);p.mesh.material.dispose();p.mesh.children.forEach(c=>{c.geometry?.dispose?.();c.material?.dispose?.();});}duel.projectiles=[];}
function rivalChest(){rival.group.updateMatrixWorld();return rival.group.position.clone().add(new THREE.Vector3(0,2,0));}
function rivalAimedAt(direction){
  // Third-person camera sits above and behind the wizard, so judge aim by facing the rival (or having them near screen centre) rather than the centre ray alone.
  const toRival=rival.group.position.clone().sub(player.position);toRival.y=0;const dist=toRival.length();if(dist<.001)return false;toRival.normalize();
  const facing=-Math.sin(state.yaw)*toRival.x-Math.cos(state.yaw)*toRival.z;
  if(facing>.72)return true;
  camera.updateMatrixWorld();
  const center=rivalChest(),projected=center.clone().project(camera);
  if(projected.z<1&&Math.abs(projected.x)<.62&&Math.abs(projected.y)<.95){
    const camDir=center.clone().sub(camera.position).normalize(),rayDir=direction.clone().normalize();
    if(camDir.dot(rayDir)>.86)return true;
  }
  return false;
}
function floatDamage(amount){rival.group.updateMatrixWorld();const p=rival.group.position.clone().add(new THREE.Vector3((Math.random()-.5)*1.2,3.5,0)).project(camera);if(Math.abs(p.x)>1.1||Math.abs(p.y)>1.1||p.z>1)return;const el=document.createElement('span');el.className='damage-float';el.textContent=`−${amount}`;el.style.left=`${(p.x*.5+.5)*100}%`;el.style.top=`${(-p.y*.5+.5)*100}%`;$('#game').append(el);setTimeout(()=>el.remove(),900);}
function damageRival(amount,point){if(!duel.active||duel.over)return;duel.rivalHp=Math.max(0,duel.rivalHp-amount);duel.hitAt=performance.now();updateHpUi();floatDamage(amount);if(point)burst(point,0xffd27a,26,5,.08,.7);playSfx('hit');if(duel.rivalHp<=0)endDuel(true);}
function damagePlayer(amount,point){if(!duel.active||duel.over)return;duel.playerHp=Math.max(0,duel.playerHp-amount);updateHpUi();playSfx('hurt');ui.hurtFlash.classList.add('show');requestAnimationFrame(()=>ui.hurtFlash.classList.remove('show'));if(point)burst(point,0xff5d7d,24,4.5,.075,.55);setPrompt(`Hit! −${amount} HP`,true);clearTimeout(state.promptTimer);state.promptTimer=setTimeout(()=>{if(state.running)setPrompt(movementPrompt());},1100);if(duel.playerHp<=0)endDuel(false);}
function launchOrb(){const from=new THREE.Vector3();rival.orb.getWorldPosition(from);const chest=player.position.clone().add(new THREE.Vector3(0,1.15,0)),dir=chest.clone().sub(from).normalize();const mesh=new THREE.Mesh(orbGeo,new THREE.MeshBasicMaterial({color:0xff4e6d}));const halo=new THREE.Mesh(new THREE.SphereGeometry(.52,12,10),glowMat(0xff2d55,.4));mesh.add(halo);mesh.position.copy(from);scene.add(mesh);duel.projectiles.push({mesh,vel:dir.multiplyScalar(duel.level.speed),damage:duel.level.damage,born:performance.now()});burst(from,0xff4e6d,16,2.6,.06,.5);playSfx('orb');}
function startDuel(levelId='adept'){
  ensureAudio();playSfx('ui');
  const level=DUEL_LEVELS[levelId]||DUEL_LEVELS.adept;
  state.duelDifficulty=levelId in DUEL_LEVELS?levelId:'adept';
  closeMenuPage();
  if(ui.duelDialog.open)ui.duelDialog.close();
  resetMeadow();
  state.selectedMode='duel';state.mode='duel';
  duel.active=true;duel.over=false;duel.level=level;duel.levelId=state.duelDifficulty;
  duel.rivalMaxHp=level.hp;duel.rivalHp=level.hp;duel.playerMaxHp=100;duel.playerHp=100;
  duel.startedAt=performance.now();duel.elapsed=0;duel.nextCastAt=performance.now()+1800;duel.castWindupAt=0;duel.hitAt=0;
  clearProjectiles();updateHpUi();ui.rivalName.textContent=`RIVAL · ${level.label.toUpperCase()}`;
  player.position.set(0,0,6);state.yaw=0;state.pitch=-.05;state.vy=0;state.grounded=true;state.dashVelocity.set(0,0,0);state.cooldowns={};
  rival.group.visible=true;rival.group.position.set(0,0,-13);rival.staff.rotation.x=-.18;
  showGame();ui.duelHud.hidden=false;ui.hint.hidden=true;
  movement(0);
  setPrompt(`Duel · defeat the ${level.label.toLowerCase()} rival — dodge the orbs!`);
  clearTimeout(state.promptTimer);state.promptTimer=setTimeout(()=>{if(state.running)setPrompt(movementPrompt());},2600);
}
function endDuel(won){
  if(duel.over)return;
  duel.over=true;duel.castWindupAt=0;clearProjectiles();state.cooldowns={};document.exitPointerLock?.();state.keys.clear();state.running=false;state.paused=true;
  ui.aimReticle.hidden=true;ui.duelHud.hidden=true;ui.hint.hidden=true;
  for(const btn of document.querySelectorAll('.spell')){btn.classList.remove('cooling');btn.style.setProperty('--cd','0');}
  const secs=Math.max(0,Math.round(duel.elapsed));
  ui.duelEyebrow.textContent=won?'DUEL COMPLETE':'DEFEATED';
  ui.duelTitle.textContent=won?'Victory!':'The rival wins this round.';
  ui.duelSummary.textContent=won?`You defeated the ${duel.level.label.toLowerCase()} rival in ${secs}s with ${duel.playerHp} HP to spare.`:`You took ${duel.rivalMaxHp-duel.rivalHp} of the rival's ${duel.rivalMaxHp} HP in ${secs}s. Watch the staff glow and dash clear of the orbs.`;
  if(won)burst(rivalChest(),0xfff0bd,64,7,.1,1.1);
  playSfx(won?'win':'lose');
  ui.duelDialog.showModal();
}
function returnToMenu(){
  if(ui.duelDialog.open)ui.duelDialog.close();
  duel.active=false;duel.over=false;duel.castWindupAt=0;clearProjectiles();rival.group.visible=false;ui.duelHud.hidden=true;
  state.mode='sandbox';state.selectedMode='handcasting';state.running=false;state.paused=false;state.keys.clear();state.cooldowns={};state.drawPoints=[];
  stopCamera();resetMeadow();ui.aimReticle.hidden=true;
  for(const btn of document.querySelectorAll('.spell')){btn.classList.remove('cooling');btn.style.setProperty('--cd','0');}
  ui.title.hidden=false;ui.hud.hidden=true;ui.bar.hidden=true;ui.hint.hidden=true;ui.touchPad.hidden=true;
  closeMenuPage();selectMenuItem(0);movement(0);
}
function updateDuel(dt,now){
  if(!duel.active||duel.over)return;
  duel.elapsed=(now-duel.startedAt)/1000;
  const mm=Math.floor(duel.elapsed/60),ss=Math.floor(duel.elapsed%60);ui.duelClock.textContent=`${mm}:${String(ss).padStart(2,'0')}`;
  const speed=duel.levelId==='master'?1.05:duel.levelId==='apprentice'?.55:.78;
  const rx=Math.sin(duel.elapsed*speed)*5.4,rz=-13.5+Math.cos(duel.elapsed*speed*.7)*1.6;
  rival.group.position.set(rx,terrainHeight(rx,rz)+.12+Math.sin(duel.elapsed*2.3)*.08,rz);
  rival.group.rotation.y=Math.atan2(player.position.x-rx,player.position.z-rz);
  const hitAge=now-duel.hitAt;rival.group.rotation.z=hitAge<260?Math.sin(hitAge/260*Math.PI*4)*.14:0;
  if(duel.castWindupAt){
    const total=duel.level.windup+380,t=1-Math.max(0,(duel.castWindupAt-now)/total),charge=1+Math.min(1,t)*.9+Math.sin(now*.02)*.08;
    rival.staff.rotation.x=-.18-Math.sin(Math.min(1,t)*Math.PI*.5)*.55;
    rival.orb.scale.setScalar(charge);rival.halo.scale.setScalar(charge);rival.halo.material.opacity=.3+Math.min(1,t)*.45;
    if(now>=duel.castWindupAt){launchOrb();duel.castWindupAt=0;duel.nextCastAt=now+duel.level.interval+Math.random()*300;rival.staff.rotation.x=.08;}
  }else{
    rival.staff.rotation.x+=(-.18-rival.staff.rotation.x)*Math.min(1,dt*6);
    rival.orb.scale.setScalar(1+Math.sin(now*.004)*.12);rival.halo.scale.setScalar(1);rival.halo.material.opacity=.3+Math.sin(now*.004)*.08;
    if(now>=duel.nextCastAt)duel.castWindupAt=now+duel.level.windup+380;
  }
  const chest=player.position.clone().add(new THREE.Vector3(0,1.15,0));
  for(const p of duel.projectiles){
    if(p.dead)continue;
    p.mesh.position.addScaledVector(p.vel,dt);p.mesh.rotation.x+=dt*5;p.mesh.rotation.y+=dt*4;
    const age=(now-p.born)/1000;
    if(p.mesh.position.distanceTo(chest)<1.15){p.dead=true;burst(chest,0xff4e6d,26,4.8,.08,.6);damagePlayer(p.damage,chest);}
    else if(age>6||p.mesh.position.y<terrainHeight(p.mesh.position.x,p.mesh.position.z)+.1){p.dead=true;burst(p.mesh.position.clone(),0xff4e6d,12,2.4,.06,.45);}
  }
  if(duel.projectiles.some(p=>p.dead)){
    for(const p of duel.projectiles)if(p.dead){scene.remove(p.mesh);p.mesh.material.dispose();p.mesh.children.forEach(c=>{c.geometry?.dispose?.();c.material?.dispose?.();});}
    duel.projectiles=duel.projectiles.filter(p=>!p.dead);
  }
  for(const btn of document.querySelectorAll('.spell')){
    const id=btn.dataset.spell,left=(state.cooldowns[id]||0)-now,def=spells.find(s=>s.id===id);
    if(left>0&&def){btn.classList.add('cooling');btn.style.setProperty('--cd',String(Math.min(1,left/def.cooldown)));}
    else if(btn.classList.contains('cooling')){btn.classList.remove('cooling');btn.style.setProperty('--cd','0');}
  }
}
const spellNames={cleave:'CLEAVE',zeus:'ZEUS’S SPEAR',explosion:'EXPLOSION',zenith:'ZENITH',vermilion:'VERMILION',gaze:'GAZE'};

const storedSettings=(()=>{try{return JSON.parse(localStorage.getItem('smallMagicSettings')||'{}')}catch{return {}}})();
const settings={showPreview:storedSettings.showPreview!==false,sensitivity:THREE.MathUtils.clamp(Number(storedSettings.sensitivity)||1,.6,1.6),sound:storedSettings.sound!==false};
const saveSettings=()=>{try{localStorage.setItem('smallMagicSettings',JSON.stringify(settings))}catch{}};
const state = { running:false, paused:false, spell:0, selectedMode:'handcasting', duelDifficulty:'adept', mode:'sandbox', yaw:0, pitch:-.035, vy:0, grounded:true, keys:new Set(), dashVelocity:new THREE.Vector3(), lastDashAt:-Infinity, effects:[], hand:null, handLandmarks:null, lostHandFrames:0, poseCandidate:'', poseFrames:0, castLockPose:'', releaseFrames:0, landmarker:null, stream:null, raf:0, lastVision:0, lastVideoTime:-1, gesture:null, gestureAt:0, drawPoints:[], mouseDown:false, lookDrag:false, lookReady:false, skipNextCast:false, touch:null, welcome:true, sound:settings.sound, cooldowns:{}, lastCastAt:0, fpsAt:0, frames:0 };

// --- Sound: small Web Audio synth, no files needed. ---
let audioCtx = null, masterGain = null;
function ensureAudio() {
  if (!state.sound) return null;
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      audioCtx = new AC(); masterGain = audioCtx.createGain(); masterGain.gain.value = .55; masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  } catch { return null; }
}
function tone(freq, dur = .15, type = 'sine', gain = .12, endFreq = null, delay = 0) {
  const ctx = ensureAudio(); if (!ctx) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, gain), t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(masterGain); o.start(t); o.stop(t + dur + .03);
}
function noiseBurst(dur = .25, gain = .08, freq = 1200, delay = 0) {
  const ctx = ensureAudio(); if (!ctx) return;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur)), buf = ctx.createBuffer(1, len, ctx.sampleRate), data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + delay;
  src.buffer = buf; filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = .8; g.gain.value = gain;
  src.connect(filter); filter.connect(g); g.connect(masterGain); src.start(t);
}
const SFX = {
  cleave() { noiseBurst(.18, .07, 2400); tone(1400, .12, 'triangle', .05, 500); },
  zeus() { noiseBurst(.3, .08, 3200); tone(180, .35, 'sawtooth', .07, 60); tone(1200, .18, 'square', .03, 220); },
  explosion() { noiseBurst(.5, .16, 240); tone(110, .5, 'sine', .17, 34); },
  zenith() { tone(660, .35, 'sine', .08, 1320); tone(990, .4, 'triangle', .05, 1980, .06); },
  vermilion() { noiseBurst(.22, .07, 1100); tone(520, .24, 'sawtooth', .06, 180); },
  gaze() { tone(320, .45, 'sine', .07, 640); tone(480, .5, 'triangle', .035, 220, .08); },
  hit() { tone(160, .16, 'square', .08, 70); noiseBurst(.12, .06, 600); },
  hurt() { tone(140, .3, 'sawtooth', .1, 50); noiseBurst(.2, .06, 300); },
  orb() { tone(220, .35, 'sine', .05, 110); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .35, 'triangle', .09, null, i * .12)); },
  lose() { [330, 262, 196, 131].forEach((f, i) => tone(f, .45, 'sawtooth', .06, null, i * .16)); },
  ui() { tone(720, .06, 'triangle', .035); },
};
function playSfx(name) { if (!state.sound) return; try { SFX[name]?.(); } catch {} }
const setPrompt = (text, visible = true) => { ui.prompt.textContent = text; ui.prompt.hidden = !visible; };
const movementPrompt = () => state.stream ? 'Hold a hand up' : document.pointerLockElement === $('#world') ? 'WASD move · Shift dash' : state.lookReady ? 'Right-drag to look · 1–6 cast spells' : 'Click to look around · WASD to move';
function highlightSpell(i) { state.spell = (i + spells.length) % spells.length; document.querySelectorAll('.spell').forEach((el, n) => el.classList.toggle('active', n === state.spell)); $('#spellName').textContent = spells[state.spell].name; }
function selectSpell(i) { highlightSpell(i); setPrompt(spells[i].name + ' · ' + ['Cleave','Zeus’s Spear','Explosion','Zenith','Vermilion','Gaze'][i]); }
function beginMode() { if (state.selectedMode === 'handcasting') ui.begin.showModal(); }
function showGame() { if(state.selectedMode!=='duel'&&duel.active){duel.active=false;duel.over=false;duel.castWindupAt=0;clearProjectiles();rival.group.visible=false;ui.duelHud.hidden=true;state.mode='sandbox';} if(!duel.active){state.mode='sandbox';ui.duelHud.hidden=true;} ui.aimReticle.hidden=false;ui.aimReticle.style.left='50%';ui.aimReticle.style.top='50%';ui.title.hidden = true; ui.hud.hidden = false; ui.bar.hidden = false; ui.hint.hidden = false; ui.touchPad.hidden = false; gamePath.visible=false;menuPath.visible=false;state.running = true; state.paused = false;state.lookReady=false;state.lookDrag=false;state.skipNextCast=false;player.visible=true; setPrompt(movementPrompt()); if(!state.raf)state.raf=requestAnimationFrame(frame); }
async function pauseGame() { ui.aimReticle.hidden=true;state.running = false; state.paused = true; document.exitPointerLock?.(); await stopCamera(); ui.pause.showModal(); }
function resumeGame() { ui.pause.close(); state.paused = false; state.running = true;state.lookReady=false;state.lookDrag=false;state.skipNextCast=false; setPrompt(movementPrompt()); if(!state.raf)state.raf=requestAnimationFrame(frame); }

function aimPoint(distance = 13) { const dir = new THREE.Vector3(-Math.sin(state.yaw), Math.sin(state.pitch), -Math.cos(state.yaw)).normalize(); return player.position.clone().add(new THREE.Vector3(0,1.55,0)).add(dir.multiplyScalar(distance)); }
function addEffect(object, life = 1.1, update = null) { scene.add(object); state.effects.push({ object, life, max: life, update }); }
function glowMat(color,opacity=.9){return new THREE.MeshBasicMaterial({color,transparent:true,opacity,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});}
function runeRing(position,color,radius=1.35,rotationX=0){const g=new THREE.Group();g.position.copy(position);g.rotation.x=rotationX;const outer=new THREE.Mesh(new THREE.TorusGeometry(radius,.045,7,64),glowMat(color));g.add(outer);const inner=new THREE.Mesh(new THREE.TorusGeometry(radius*.72,.018,5,64),glowMat(color,.75));g.add(inner);for(let i=0;i<12;i++){const a=i/12*Math.PI*2,tick=new THREE.Mesh(new THREE.BoxGeometry(.035,.18,.025),glowMat(color,.9));tick.position.set(Math.cos(a)*radius,Math.sin(a)*radius,.01);tick.rotation.z=a-Math.PI/2;g.add(tick);}return g;}
function burst(position,color,count=34,speed=5,size=.075,life=.72){const geo=new THREE.BufferGeometry(),positions=new Float32Array(count*3),vel=[];for(let i=0;i<count;i++){positions.set([position.x,position.y,position.z],i*3);const v=new THREE.Vector3(Math.random()-.5,Math.random()-.25,Math.random()-.5).normalize().multiplyScalar(speed*(.45+Math.random()*.8));vel.push(v);}geo.setAttribute('position',new THREE.BufferAttribute(positions,3));const points=new THREE.Points(geo,new THREE.PointsMaterial({color,size,transparent:true,opacity:1,blending:THREE.AdditiveBlending,depthWrite:false,sizeAttenuation:true}));addEffect(points,life,(obj,progress,dt)=>{const a=obj.geometry.attributes.position;for(let i=0;i<count;i++){a.array[i*3]+=vel[i].x*dt;a.array[i*3+1]+=vel[i].y*dt;a.array[i*3+2]+=vel[i].z*dt;vel[i].y-=dt*5;}a.needsUpdate=true;obj.material.opacity=1-progress;});}
function cast(id = spells[state.spell].id, hand = null) {
  const nowCast=performance.now(),spellDef=spells.find(s=>s.id===id);
  if(duel.active&&!duel.over&&spellDef){const readyAt=state.cooldowns[id]||0;if(nowCast<readyAt){setPrompt(`${spellNames[id]||id} recharging…`);return false;}state.cooldowns[id]=nowCast+spellDef.cooldown;}
  state.lastCastAt=nowCast;
  const screenAim=hand&&state.hand?new THREE.Vector2(state.hand.x*2-1,-(state.hand.y*2-1)):new THREE.Vector2(0,0),aimRay=new THREE.Raycaster();aimRay.setFromCamera(screenAim,camera);const direction=aimRay.ray.direction.clone().normalize(),viewOrigin=camera.position.clone(),origin=player.position.clone().add(new THREE.Vector3(0,1.45,0)),raycaster=new THREE.Raycaster(viewOrigin,direction,0,64);
  const live=destructibles.filter(o=>o.visible);let hit=raycaster.intersectObjects(live,true)[0];
  if(id==='cleave'&&state.drawPoints.length>1){for(const point of state.drawPoints){const d=point.clone().sub(viewOrigin).normalize(),candidate=new THREE.Raycaster(viewOrigin,d,0,48).intersectObjects(live,true)[0];if(candidate&&(!hit||candidate.distance<hit.distance))hit=candidate;}}
  const floorHit=raycaster.intersectObject(ground,false)[0];
  const target=hit?hit.point.clone():floorHit?floorHit.point.clone():viewOrigin.clone().addScaledVector(direction,32);
  const aimedRival=duel.active&&!duel.over&&rivalAimedAt(direction);
  if(aimedRival){const rc=rivalChest();hit=null;target.copy(rc).add(new THREE.Vector3((Math.random()-.5)*.5,(Math.random()-.5)*.4,(Math.random()-.5)*.5));}
  const shatter=(root,point)=>{if(root.userData.destroyed)return;let debrisColor=0x9a805d;root.traverse(o=>{if(o.isMesh&&o.material?.color)debrisColor=o.material.color.getHex();});root.visible=false;root.userData.destroyed=true;burst(point,debrisColor,14,3.4,.065,.52);};
  const destroyAt=(point,radius=0)=>{for(const root of live){const center=root.getWorldPosition(new THREE.Vector3());if(center.distanceTo(point)<=radius+5)shatter(root,center);}};
  if(id==='explosion')destroyAt(target,4);else if(hit){let root=hit.object;while(root.parent&&root!==meadow&&!destructibles.includes(root))root=root.parent;if(destructibles.includes(root))shatter(root,hit.point);}
  const color = spells.find(s => s.id === id)?.color ?? 0xffffff;
  let object;
  if (id === 'cleave') {
    const points=state.drawPoints.length>1?state.drawPoints.map(p=>p.clone()):[origin.clone().addScaledVector(direction,2).add(new THREE.Vector3(-.9,.45,0)),target.clone().add(new THREE.Vector3(.9,-.45,0))];
    const curve=new THREE.CatmullRomCurve3(points);const slash=new THREE.Group();slash.add(new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(28,points.length*3),.12,8,false),glowMat(0x66cfff,1)));slash.add(new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(28,points.length*3),.035,6,false),glowMat(0xf4ffff,1)));const tip=points.at(-1);for(let i=0;i<9;i++){const p=curve.getPoint(Math.max(0,1-i*.045)),spark=new THREE.Mesh(new THREE.IcosahedronGeometry(.035+Math.random()*.025,0),glowMat(i%2?0xa9efff:0xffffff));spark.position.copy(p);slash.add(spark);}addEffect(slash,1.05,(obj,p)=>{obj.scale.setScalar(.85+p*.32);obj.children.forEach(c=>{if(c.material)c.material.opacity=1-p;});});burst(tip,0xa9efff,20,3,.055,.5);
  } else if (id === 'explosion') {
    const blast=new THREE.Group();blast.position.copy(target);blast.position.y+=.12;const core=new THREE.Mesh(new THREE.SphereGeometry(1,20,16),glowMat(0xffd06a,.78));core.position.y=.55;core.scale.set(.5,.5,.5);blast.add(core);const shell=new THREE.Mesh(new THREE.SphereGeometry(1,18,14),new THREE.MeshBasicMaterial({color:0xff6538,transparent:true,opacity:.3,depthWrite:false}));shell.position.y=.72;blast.add(shell);const groundRing=runeRing(new THREE.Vector3(0,.04,0),0xff8a3d,1.2,-Math.PI/2);blast.add(groundRing);for(let i=0;i<3;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(.8+i*.45,.055,7,48),glowMat(i===1?0xffde8a:0xff7632,.96));ring.rotation.x=Math.PI/2;ring.position.y=.1+i*.12;blast.add(ring);}addEffect(blast,1.1,(obj,p)=>{const scale=.3+Math.sin(Math.min(1,p/.58)*Math.PI*.78)*4.2;obj.children[0].scale.setScalar(scale*.23);obj.children[0].material.opacity=.78*(1-p);obj.children[1].scale.setScalar(scale);obj.children[1].material.opacity=.3*(1-p);obj.children.slice(2).forEach((r,i)=>{r.scale.setScalar(.3+p*(5.2+i*.55));r.rotation.z+=.025;r.traverse?.(m=>{if(m.material)m.material.opacity=1-p;});if(r.material)r.material.opacity=1-p;});});burst(target.clone().add(new THREE.Vector3(0,.25,0)),0xff963f,76,7,.1,.9);
  } else if (id === 'gaze') {
    const gaze = new THREE.Group(); gaze.position.copy(target); gaze.quaternion.copy(camera.quaternion);for (const x of [-.9,.9]) {const eye=new THREE.Group();eye.position.x=x;const halo=new THREE.Mesh(new THREE.TorusGeometry(.62,.045,7,48),glowMat(0x9feaff,.9));eye.add(halo);const iris=new THREE.Mesh(new THREE.SphereGeometry(.36,18,14),glowMat(0x20385f,.95));iris.scale.y=.7;eye.add(iris);const pupil=new THREE.Mesh(new THREE.SphereGeometry(.14,14,10),glowMat(0xeaffff,1));pupil.position.z=.29;eye.add(pupil);const slit=new THREE.Mesh(new THREE.TorusGeometry(.47,.018,5,48),glowMat(0xc9f6ff,.8));slit.scale.y=.55;eye.add(slit);gaze.add(eye);}const tether=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,1,6),glowMat(0x76dfff,.7));tether.position.z=-.65;gaze.add(tether);addEffect(gaze,1.35,(obj,p)=>{obj.scale.setScalar(.55+Math.sin(p*Math.PI)*.65);obj.rotation.z=Math.sin(p*8)*.04;obj.children.forEach(c=>c.traverse?.(m=>{if(m.material)m.material.opacity=.95*(1-p*.45);}));});
  } else {
    const duration=id==='vermilion'?.34:id==='zenith'?.9:.62;const end=id==='zenith'?target.clone().add(new THREE.Vector3(0,8,0)):target;
    const projectile=new THREE.Group();const coreColor=id==='zeus'?0xffffff:id==='zenith'?0xfff0b5:0xff432b,haloColor=id==='zeus'?0x70cfff:id==='zenith'?0xffcf65:0xff1d45;
    const core=new THREE.Mesh(new THREE.SphereGeometry(id==='zeus'?.24:.14,16,12),glowMat(coreColor,1));projectile.add(core);const aura=new THREE.Mesh(new THREE.SphereGeometry(id==='zeus'?.56:.34,14,10),glowMat(haloColor,.7));projectile.add(aura);
    if(id==='zeus'){const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.055,.075,1.55,8),glowMat(0x9feaff,.95));shaft.rotation.x=-Math.PI/2;projectile.add(shaft);const point=new THREE.Mesh(new THREE.ConeGeometry(.19,.62,7),glowMat(0xf4ffff,1));point.rotation.x=-Math.PI/2;point.position.z=-1.03;projectile.add(point);for(let i=0;i<5;i++){const a=i/5*Math.PI*2,bolt=new THREE.Mesh(new THREE.TorusGeometry(.25,.035,5,18,Math.PI*1.2),glowMat(i%2?0xd4f7ff:0x66bfff,.95));bolt.position.set(Math.cos(a)*.16,Math.sin(a)*.16,0);bolt.rotation.z=a;projectile.add(bolt);}}
    else if(id==='vermilion'){for(let i=1;i<=5;i++){const trail=new THREE.Mesh(new THREE.SphereGeometry(.1+i*.025,10,8),glowMat(0xff3151,.48-i*.06));trail.position.z=i*.19;projectile.add(trail);}}
    else {for(let i=0;i<3;i++){const rune=new THREE.Mesh(new THREE.TorusGeometry(.4+i*.12,.022,5,32),glowMat(0xffe6a1,.8));rune.position.y=-i*.12;rune.rotation.x=Math.PI/2;projectile.add(rune);}}
    const shotOrigin=origin.clone().addScaledVector(direction,.85),travel=new THREE.Vector3().subVectors(end,shotOrigin),forward=travel.normalize();projectile.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,-1),forward);projectile.position.copy(shotOrigin);const trail=new THREE.Mesh(new THREE.CylinderGeometry(id==='zeus'?.045:.025,id==='zeus'?.2:.14,id==='zeus'?3.4:2.2,8,1,true),glowMat(haloColor,id==='zeus'?.58:.38));trail.rotation.x=Math.PI/2;trail.position.z=id==='zeus'?1.8:1;projectile.add(trail);addEffect(projectile,duration,(obj,p,dt)=>{obj.position.copy(shotOrigin).lerp(end,THREE.MathUtils.smoothstep(p,0,1));obj.rotation.z+=dt*8;obj.children.forEach((c,i)=>{if(i>1)c.rotation.z+=dt*(i%2?5:-4);});trail.material.opacity=(id==='zeus'?.58:.42)*(1-p);if(p>.92&&!obj.userData.hit){obj.userData.hit=true;burst(end,haloColor,id==='zeus'?46:30,id==='vermilion'?7:4,.075,.65);const ring=runeRing(end,haloColor,id==='zenith'?1.5:.85,-Math.PI/2);addEffect(ring,.62,(r,t)=>{r.scale.setScalar(.25+t*1.7);r.children.forEach(c=>c.material.opacity=1-t);});}});if(id==='zeus'){const launch=runeRing(shotOrigin,haloColor,.32);addEffect(launch,.3,(r,p)=>{r.scale.setScalar(.45+p*1.4);r.children.forEach(c=>{if(c.material)c.material.opacity=1-p;});});burst(shotOrigin,0xcaf5ff,16,2.4,.05,.38);}
  }
  if (duel.active && !duel.over) {
    let hitRival = aimedRival;
    if (!hitRival && id === 'explosion') { const rc = rivalChest(); if (Math.hypot(rc.x - target.x, rc.z - target.z) <= 6.5) hitRival = true; }
    if (hitRival) damageRival(spellDef?.damage || 15, rivalChest());
    if (id === 'explosion') for (const p of duel.projectiles) if (!p.dead && p.mesh.position.distanceTo(target) <= 6.5) { p.dead = true; burst(p.mesh.position.clone(), 0xffd27a, 16, 3.2, .065, .5); }
  }
  playSfx(id);
  state.drawPoints = []; setPrompt(`${spellNames[id] || id} · cast`, true); clearTimeout(state.promptTimer); state.promptTimer = setTimeout(() => { if (state.running) setPrompt(movementPrompt()); }, 1250);
  if(hand)state.gestureCooldownUntil=performance.now()+800;
}

function pointerPoint(e,depth=7){const rect=renderer.domElement.getBoundingClientRect(),ndc=new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-((e.clientY-rect.top)/rect.height*2-1)),ray=new THREE.Raycaster();ray.setFromCamera(ndc,camera);return ray.ray.origin.clone().addScaledVector(ray.ray.direction,depth);}
function pointerPointFromNorm(x,y,depth=7){const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(x*2-1,-(y*2-1)),camera);return ray.ray.origin.clone().addScaledVector(ray.ray.direction,depth);}
function startDraw(e){state.mouseDown=true;state.drawPoints=[pointerPoint(e)];}
function endDraw(){if(state.mouseDown)cast('cleave');state.mouseDown=false;state.drawPoints=[];}
function movementInput(){const f=(state.keys.has('KeyW')?1:0)-(state.keys.has('KeyS')?1:0),side=(state.keys.has('KeyD')?1:0)-(state.keys.has('KeyA')?1:0);return new THREE.Vector3(-Math.sin(state.yaw)*f+Math.cos(state.yaw)*side,0,-Math.cos(state.yaw)*f-Math.sin(state.yaw)*side);}
function dash(){if(!state.running||performance.now()-state.lastDashAt<750)return;const dir=movementInput();if(state.keys.has('Space')||state.vy>.2)dir.y=state.keys.has('Space')?1:.65;if(!dir.lengthSq())return;state.dashVelocity.copy(dir.normalize().multiplyScalar(23));state.lastDashAt=performance.now();setPrompt('DASH');}
function movement(dt) {
  const move=movementInput();if(move.lengthSq()){move.normalize();const sprint=state.keys.has('ShiftLeft')||state.keys.has('ShiftRight');player.position.addScaledVector(move,(sprint?8.6:5.6)*dt);player.rotation.y=Math.atan2(-move.x,-move.z);playWizardMotion('Run');}else playWizardMotion('Idle');
  state.vy-=17*dt;player.position.y+=state.vy*dt;if(player.position.y<=0){player.position.y=0;state.vy=0;state.grounded=true;}
  player.position.addScaledVector(state.dashVelocity,dt);state.dashVelocity.multiplyScalar(Math.exp(-5.5*dt));if(state.dashVelocity.length()<.25)state.dashVelocity.set(0,0,0);
  if(state.running){const follow=player.position.clone().add(new THREE.Vector3(Math.sin(state.yaw)*6,3.15,Math.cos(state.yaw)*6));camera.position.lerp(follow,dt?1-Math.pow(.001,dt):1);const aim=player.position.clone().add(new THREE.Vector3(0,1.45,0)).add(new THREE.Vector3(-Math.sin(state.yaw),state.pitch,-Math.cos(state.yaw)).multiplyScalar(5));camera.lookAt(aim);return;}
  const follow = player.position.clone().add(new THREE.Vector3(Math.sin(state.yaw)*7, 4.3 + state.pitch*3, Math.cos(state.yaw)*7));
  camera.position.lerp(follow, dt ? 1 - Math.pow(.001, dt) : 1); const look = player.position.clone().add(new THREE.Vector3(0,1.35,0)).add(new THREE.Vector3(-Math.sin(state.yaw), state.pitch, -Math.cos(state.yaw)).multiplyScalar(5));if(!ui.title.hidden)look.x-=Math.min(9,camera.aspect*5.2);camera.lookAt(look);
}
function updateAimFeedback(){if(!state.running)return;camera.updateMatrixWorld();const screenAim=state.stream&&state.hand?new THREE.Vector2(state.hand.x*2-1,-(state.hand.y*2-1)):new THREE.Vector2(0,0),ray=new THREE.Raycaster();ray.setFromCamera(screenAim,camera);const hit=ray.intersectObjects(destructibles.filter(o=>o.visible),true)[0];ui.aimReticle.classList.toggle('has-target',!!hit);}
function frame(now) {
  const dt = Math.min(.035, (now - (state.lastFrame || now)) / 1000); state.lastFrame = now;
  state.frames++;if(now-state.fpsAt>500){$('#fps').textContent=`${Math.round(state.frames*1000/(now-state.fpsAt||1))} FPS`;state.frames=0;state.fpsAt=now;}
  if(state.running)movement(dt);if(state.running&&duel.active)updateDuel(dt,now);wizardMixer?.update(dt);updateAimFeedback();
  for (const e of [...state.effects]) { e.life -= dt; const p = 1 - Math.max(0,e.life)/e.max; if(e.update)e.update(e.object,p,dt);else {e.object.scale.setScalar(e.object.userData.growing ? 1+p*2.7 : 1);if (e.object.material?.transparent) e.object.material.opacity = Math.max(0,e.life/e.max);} if (e.life <= 0) { scene.remove(e.object);e.object.traverse?.(o=>{o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose();});e.object.geometry?.dispose();e.object.material?.dispose();state.effects.splice(state.effects.indexOf(e),1); } }
  motes.children.forEach((m,i)=>{m.position.y += Math.sin(now*.0004+i)*.0015;});
  if (state.mouseDown && state.drawPoints.length < 36) state.drawPoints.push(aimPoint(3.5 + state.drawPoints.length*.1));
  if (state.landmarker && state.stream && now-state.lastVision > 1000/24 && ui.camera.readyState >= 2 && ui.camera.currentTime !== state.lastVideoTime) { state.lastVision=now;state.lastVideoTime=ui.camera.currentTime;try{const result=state.landmarker.detectForVideo(ui.camera,Math.round(now));readHands(result,now);}catch(error){cameraStatus(error.message || 'Hand tracking stopped.');stopCamera();} }
  renderer.render(scene,camera); state.raf=requestAnimationFrame(frame);
}

function fingerUp(lm, tip, pip) { const wrist=lm[0], t=lm[tip], p=lm[pip]; const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y); return dist(wrist,t) > dist(wrist,p)*1.16; }
function handPose(lm) { const index=fingerUp(lm,8,6), middle=fingerUp(lm,12,10), ring=fingerUp(lm,16,14), pinky=fingerUp(lm,20,18); const size=Math.hypot(lm[0].x-lm[9].x,lm[0].y-lm[9].y); const pinch=Math.hypot(lm[4].x-lm[8].x,lm[4].y-lm[8].y)<size*.42; const n=+index+ +middle+ +ring+ +pinky; return { index,middle,ring,pinky,pinch, fist:n===0, open:n>=4, point:index&&!middle&&!ring&&!pinky, two:index&&middle&&!ring&&!pinky, wrist:lm[0], size }; }
function handScreen(h) { return {x:1-h.wrist.x,y:h.wrist.y}; }
function readHands(result,now) {
  const ctx=ui.handViz.getContext('2d');ctx.clearRect(0,0,320,240);if(settings.showPreview){ctx.save();ctx.translate(320,0);ctx.scale(-1,1);ctx.drawImage(ui.camera,0,0,320,240);ctx.restore();}
  const hands=result.landmarks||[]; if(!hands.length){state.lostHandFrames++;if(state.lostHandFrames>=3){state.hand=null;state.handLandmarks=null;state.gesture=null;ui.aimReticle.hidden=false;ui.aimReticle.style.left='50%';ui.aimReticle.style.top='50%';state.drawPoints=[];state.castLockPose='';state.poseCandidate='';state.poseFrames=0;setPrompt('Hand not seen · raise it into the camera view');}return;}
  state.lostHandFrames=0;
  const raw=hands[0],lm=state.handLandmarks?raw.map((p,i)=>({...p,x:state.handLandmarks[i].x*.65+p.x*.35,y:state.handLandmarks[i].y*.65+p.y*.35})):raw.map(p=>({...p}));state.handLandmarks=lm;
  const links=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
  ctx.strokeStyle='#ffe2a8';ctx.lineWidth=3;ctx.lineCap='round';for(const [a,b] of links){ctx.beginPath();ctx.moveTo((1-lm[a].x)*320,lm[a].y*240);ctx.lineTo((1-lm[b].x)*320,lm[b].y*240);ctx.stroke();}
  ctx.fillStyle='#fff4d6';for(const point of lm){ctx.beginPath();ctx.arc((1-point.x)*320,point.y*240,3,0,Math.PI*2);ctx.fill();}
  const h=handPose(lm),pos=handScreen(h),prior=state.hand;state.hand=pos;ui.aimReticle.hidden=false;ui.aimReticle.style.left=`${THREE.MathUtils.clamp(pos.x,0,1)*100}%`;ui.aimReticle.style.top=`${THREE.MathUtils.clamp(pos.y,0,1)*100}%`;
  const pose=h.fist?'fist':h.open?'open':h.two?'two':h.point?'point':h.pinch?'pinch':'hand';state.poseFrames=state.poseCandidate===pose?state.poseFrames+1:1;state.poseCandidate=pose;const poseStable=state.poseFrames>=3;
  if(now<(state.gestureCooldownUntil||0))return;
  if(state.castLockPose){state.releaseFrames=pose===state.castLockPose?0:state.releaseFrames+1;if(state.releaseFrames<3)return;state.castLockPose='';state.releaseFrames=0;state.gesture=null;}
  if(!poseStable)return;
  const speed=prior?Math.hypot(pos.x-prior.x,pos.y-prior.y):0;
  const moved=speed>.072/settings.sensitivity;
  const gestureIndex=h.point?0:h.fist&&pos.y<.45?1:h.fist&&pos.y>.48?2:h.open&&pos.y<.43?3:h.pinch?4:h.two?5:-1;
  if(gestureIndex>=0)highlightSpell(gestureIndex);
  if(state.gesture==='cleave-draw'&&h.pinch){state.drawPoints.push(pointerPointFromNorm(pos.x,pos.y,7));return;}
  if(state.gesture==='cleave-draw'&&!h.pinch){cast('cleave',h);state.gesture=null;state.castLockPose=pose;return;}
  if(state.gesture==='vermilion-pinch'&&moved){cast('vermilion',h);state.gesture=null;state.castLockPose=pose;return;}
  if(state.gesture==='zenith-ready'&&h.open&&moved){cast('zenith',h);state.gesture=null;state.castLockPose=pose;return;}
  if(state.gesture==='zeus-ready'&&h.fist&&moved){cast('zeus',h);state.gesture=null;state.castLockPose=pose;return;}
  if(state.gesture==='explosion-ready'&&h.open){cast('explosion',h);state.gesture=null;state.castLockPose=pose;return;}
  if(state.gesture==='gaze-ready'&&h.fist){cast('gaze',h);state.gesture=null;state.castLockPose=pose;return;}
  if(h.point){state.gesture='point';setPrompt('Point · pinch, draw and let go to cut');}
  else if(state.gesture==='point'&&h.pinch){state.gesture='cleave-draw';state.drawPoints=[aimPoint(3)];}
  else if(h.fist&&pos.y<.45){state.gesture='zeus-ready';state.gestureAt=now;setPrompt("Zeus's Spear · tilt to aim, then throw");}
  else if(h.fist&&pos.y>.48){state.gesture='explosion-ready';state.gestureAt=now;setPrompt('Explosion · open your hand');}
  else if(h.open&&pos.y<.43){state.gesture='zenith-ready';state.gestureAt=now;setPrompt('Zenith · look and throw');}
  else if(h.pinch){state.gesture='vermilion-pinch';state.gestureAt=now;setPrompt('Vermilion · flick');}
  else if(h.two){state.gesture='gaze-ready';state.gestureAt=now;setPrompt('Gaze · move to aim, then make a fist');}
  else if(now-state.gestureAt>1700){state.gesture=null;}
  ui.handViz.hidden=!settings.showPreview;
}

async function startCamera() {
  const status=$('#cameraStatus');
  try {
    if(!isSecureContext||!navigator.mediaDevices?.getUserMedia) throw new DOMException('Camera access needs HTTPS or localhost.','SecurityError');
    status.textContent='Allow camera access in the browser prompt.';
    state.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}},audio:false});
    ui.camera.setAttribute('playsinline','true');ui.camera.setAttribute('autoplay','true');ui.camera.setAttribute('muted','true');ui.camera.srcObject=state.stream;await ui.camera.play();
    status.textContent='Loading hand tracker…';
    const {FilesetResolver,HandLandmarker}=await import('../tennis/vendor/vision_bundle.mjs');
    const vision=await FilesetResolver.forVisionTasks('../tennis/vendor/wasm');
    const options={baseOptions:{modelAssetPath:'../pulse-kit/assets/hand_landmarker.task',delegate:'GPU'},runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.55,minTrackingConfidence:.55};
    try {state.landmarker=await HandLandmarker.createFromOptions(vision,options);} catch {options.baseOptions={modelAssetPath:'../pulse-kit/assets/hand_landmarker.task'};state.landmarker=await HandLandmarker.createFromOptions(vision,options);}
    $('#cameraToggle').textContent='Camera on';ui.cameraDialog.close();ui.handViz.hidden=!settings.showPreview;setPrompt('Camera ready · hold a hand in view');
  } catch(error) { status.textContent=error.name==='NotAllowedError'?'Camera permission was denied. Allow it in site settings and try again.':(error.message||'Camera could not start.');await stopCamera(); }
}
async function stopCamera() { state.landmarker?.close();state.landmarker=null;state.stream?.getTracks().forEach(t=>t.stop());state.stream=null;state.hand=null;ui.aimReticle.style.left='50%';ui.aimReticle.style.top='50%';ui.camera.pause();ui.camera.srcObject=null;ui.handViz.hidden=true;$('#cameraToggle').textContent='Start camera'; }

function resetMeadow() { duel.castWindupAt=0;clearProjectiles();state.cooldowns={};for(const e of state.effects){scene.remove(e.object);e.object.traverse?.(o=>{o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose();});}state.effects=[];for(const prop of destructibles){prop.visible=true;prop.userData.destroyed=false;prop.position.copy(prop.userData.initialPosition);prop.scale.copy(prop.userData.initialScale);}state.drawPoints=[];if(state.running){clearTimeout(state.promptTimer);setPrompt('Meadow restored · your position is unchanged');state.promptTimer=setTimeout(()=>{if(state.running)setPrompt(movementPrompt());},1500);} }
const menuButtons=Array.from(document.querySelectorAll('.mode-menu button'));let menuIndex=0;
function selectMenuItem(index){menuIndex=(index+menuButtons.length)%menuButtons.length;menuButtons.forEach((b,i)=>{b.classList.toggle('selected',i===menuIndex);if(b.dataset.mode)b.setAttribute('aria-current',i===menuIndex?'true':'false');});state.selectedMode=menuButtons[menuIndex].dataset.mode||'handcasting';}
function showMenuPage(page){
  const title=$('#pageTitle'),content=$('#pageContent');
  $('#title').classList.add('page-open');$('.mode-menu').hidden=true;$('#modeStatus').hidden=true;$('#menuPage').hidden=false;
  title.textContent=page==='duel'?'Duel the rival':page==='controls'?'Controls':'Settings';
  content.replaceChildren();
  if(page==='duel'){
    const p=document.createElement('p');p.textContent='Face the rival mage in the meadow clearing. Watch their staff glow to read an incoming orb, dash clear, then answer with spells to drain their health before they drain yours. Every spell has a short recharge during a duel.';
    const options=document.createElement('div');options.className='duel-page-actions';options.setAttribute('role','group');options.setAttribute('aria-label','Rival difficulty');
    [['apprentice','Apprentice'],['adept','Adept'],['master','Master']].forEach(([id,label])=>{const b=document.createElement('button');b.type='button';b.dataset.duelDiff=id;b.textContent=label;b.setAttribute('aria-pressed',String(state.duelDifficulty===id));b.onclick=()=>{state.duelDifficulty=id;playSfx('ui');for(const c of options.children)c.setAttribute('aria-pressed',String(c.dataset.duelDiff===id));};options.append(b);});
    const actions=document.createElement('div');actions.className='duel-page-actions';const start=document.createElement('button');start.type='button';start.className='primary';start.textContent='Start duel';start.onclick=()=>startDuel(state.duelDifficulty);actions.append(start);
    const note=document.createElement('p');note.textContent='Keyboard & mouse controls — no camera needed.';content.append(p,options,actions,note);
  } else if(page==='controls'){
    const p=document.createElement('p');p.textContent='W A S D move · Mouse look (right-drag in the embedded preview) · Space jump · Shift dash in your movement direction; hold Shift to sprint · Q drop in the air · R reset the meadow without moving you · M sound on/off.';
    const q=document.createElement('p');q.textContent='1–6 cast spells · click casts the selected spell · left-drag draws Cleave. With hand casting: point and pinch to draw Cleave; raise or lower a fist for Zeus’s Spear or Explosion; raise an open hand for Zenith; flick for Vermilion; use two fingers to aim Gaze.';
    const r=document.createElement('p');r.textContent='Duel the rival: aim at the rival mage and cast to deal damage. Dodge their glowing orbs, and remember each spell recharges for a moment.';
    content.append(p,q,r);
  } else {
    const p=document.createElement('p');p.textContent='These settings apply to hand casting and sound.';
    const label=document.createElement('label');label.className='setting-row';label.innerHTML='<span>Show hand camera preview</span><input id="pagePreviewSetting" type="checkbox">';
    const soundRow=document.createElement('label');soundRow.className='setting-row';soundRow.innerHTML='<span>Sound effects</span><input id="pageSoundSetting" type="checkbox">';
    const range=document.createElement('label');range.className='setting-row';range.innerHTML='<span>Gesture sensitivity <output id="pageSensitivityValue"></output></span><input id="pageSensitivitySetting" type="range" min="0.6" max="1.6" step="0.1">';
    content.append(p,label,soundRow,range);
    const preview=$('#pagePreviewSetting'),soundToggle=$('#pageSoundSetting'),sensitivity=$('#pageSensitivitySetting'),output=$('#pageSensitivityValue');
    preview.checked=settings.showPreview;soundToggle.checked=state.sound;sensitivity.value=settings.sensitivity;output.value=settings.sensitivity.toFixed(1)+'×';
    preview.onchange=()=>{settings.showPreview=preview.checked;saveSettings();};
    soundToggle.onchange=()=>{state.sound=soundToggle.checked;settings.sound=state.sound;saveSettings();if(state.sound){ensureAudio();playSfx('ui');}};
    sensitivity.oninput=()=>{settings.sensitivity=Number(sensitivity.value);output.value=settings.sensitivity.toFixed(1)+'×';saveSettings();};
  }
  $('#pageBack').focus();
}
function closeMenuPage(){if($('#menuPage').hidden)return false;$('#menuPage').hidden=true;$('.mode-menu').hidden=false;$('#modeStatus').hidden=false;$('#title').classList.remove('page-open');menuButtons[menuIndex].focus();return true;}
function activateMenuItem(){const item=menuButtons[menuIndex];if(item.dataset.page){showMenuPage(item.dataset.page);return;}state.selectedMode=item.dataset.mode;beginMode();}
document.querySelectorAll('.mode-menu button').forEach(button=>button.addEventListener('click',()=>{selectMenuItem(menuButtons.indexOf(button));activateMenuItem();}));
$('#pageBack').addEventListener('click',()=>{playSfx('ui');closeMenuPage();});
$('#beginCasting').addEventListener('click',()=>{ensureAudio();playSfx('ui');ui.begin.close();showGame();ui.cameraDialog.showModal();});
$('#beginKeyboard').addEventListener('click',()=>{ensureAudio();playSfx('ui');ui.begin.close();showGame();setPrompt('Click to look around · WASD to move · 1–6 cast spells');clearTimeout(state.promptTimer);state.promptTimer=setTimeout(()=>{if(state.running)setPrompt(movementPrompt());},3200);});
$('#pause').addEventListener('click',pauseGame);
$('#resume').addEventListener('click',resumeGame);
$('#duelAgain').addEventListener('click',()=>{playSfx('ui');ui.duelDialog.close();startDuel(duel.levelId||state.duelDifficulty);});
$('#duelMenu').addEventListener('click',()=>{playSfx('ui');returnToMenu();});
ui.duelDialog.addEventListener('cancel',e=>{e.preventDefault();returnToMenu();});
ui.pause.addEventListener('cancel',e=>{e.preventDefault();resumeGame();});
ui.cameraDialog.addEventListener('cancel',e=>{e.preventDefault();});
$('#reset').addEventListener('click',resetMeadow);$('#resetFromPause').addEventListener('click',resetMeadow);
$('#controlsFromPause').addEventListener('click',()=>ui.controls.showModal());$('#controlsFromPauseDialog').addEventListener('click',()=>{ui.pause.close();ui.controls.showModal();});
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
document.querySelectorAll('.spell').forEach((b,i)=>b.addEventListener('click',()=>{selectSpell(i);if(state.running)cast(spells[i].id);}));
ui.touchPad.querySelectorAll('[data-key]').forEach(button=>{const down=e=>{e.preventDefault();state.keys.add(button.dataset.key);};const up=()=>state.keys.delete(button.dataset.key);button.addEventListener('pointerdown',down);button.addEventListener('pointerup',up);button.addEventListener('pointercancel',up);button.addEventListener('lostpointercapture',up);});
$('#cameraToggle').addEventListener('click',()=>state.stream?stopCamera():ui.cameraDialog.showModal());$('#cameraStart').addEventListener('click',startCamera);
window.addEventListener('keydown',e=>{if(ui.pause.open&&e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();resumeGame();return;}if(ui.controls.open||ui.pause.open||ui.cameraDialog.open||ui.begin.open||ui.duelDialog.open)e.stopImmediatePropagation();});
window.addEventListener('keydown',e=>{
  if(!ui.title.hidden){
    if(e.code==='Escape'&&closeMenuPage()){e.preventDefault();return;}
    if(!$('#menuPage').hidden)return;
    if(['ArrowUp','ArrowDown'].includes(e.code)){e.preventDefault();selectMenuItem(menuIndex+(e.code==='ArrowDown'?1:-1));playSfx('ui');return;}
    if(e.code==='Enter'){e.preventDefault();activateMenuItem();return;}
  }
  if(!state.running)return;
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  state.keys.add(e.code);
  if(e.repeat)return;
  ensureAudio();
  if(e.code.startsWith('Digit')){const n=Number(e.code.slice(5));if(n>=1&&n<=6){selectSpell(n-1);cast(spells[n-1].id);}}
  if(e.code==='Tab'){e.preventDefault();ui.controls.showModal();}
  if((e.code==='Escape'||e.code==='KeyP')&&!ui.controls.open&&!ui.cameraDialog.open){document.exitPointerLock?.();pauseGame();}
  if(e.code==='KeyR')resetMeadow();
  if(e.code==='Space'&&state.grounded){state.vy=7.1;state.grounded=false;if(state.keys.has('ShiftLeft')||state.keys.has('ShiftRight'))dash();}
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')dash();
  if(['KeyW','KeyA','KeyS','KeyD'].includes(e.code)&&(state.keys.has('ShiftLeft')||state.keys.has('ShiftRight')))dash();
  if(e.code==='KeyQ'&&!state.grounded)state.vy=-11;
  if(e.code==='KeyH')ui.hint.hidden=!ui.hint.hidden;
  if(e.code==='KeyM'){state.sound=!state.sound;settings.sound=state.sound;saveSettings();if(state.sound){ensureAudio();playSfx('ui');}setPrompt(state.sound?'Sound on':'Sound muted');clearTimeout(state.promptTimer);state.promptTimer=setTimeout(()=>{if(state.running)setPrompt(movementPrompt());},1100);}
});
window.addEventListener('keyup',e=>state.keys.delete(e.code));
const canvas=$('#world');canvas.addEventListener('click',()=>{if(!state.running||document.pointerLockElement===canvas||state.lookReady&&state.lookDrag)return;const enableDragLook=()=>{state.lookDrag=true;setPrompt('Right-drag to look · 1–6 cast spells');};if(window.top!==window.self||!canvas.requestPointerLock){enableDragLook();return;}try{Promise.resolve(canvas.requestPointerLock()).catch(enableDragLook);}catch{enableDragLook();}});canvas.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('pointerlockchange',()=>{state.lookDrag=document.pointerLockElement!==canvas;});
document.addEventListener('mousemove',e=>{if(!state.running||state.mouseDown)return;if(document.pointerLockElement===canvas){state.yaw-=e.movementX*.0022;state.pitch=THREE.MathUtils.clamp(state.pitch-e.movementY*.0017,-.65,.42);}else if(state.lookDrag&&(e.buttons&2)){state.yaw-=e.movementX*.004;state.pitch=THREE.MathUtils.clamp(state.pitch-e.movementY*.003,-.65,.42);}});
canvas.addEventListener('mousedown',e=>{if(!state.running||e.button!==0)return;ensureAudio();if(!state.lookReady){state.lookReady=true;state.skipNextCast=true;return;}if(state.spell===0)startDraw(e);});canvas.addEventListener('mousemove',e=>{if(state.mouseDown&&state.drawPoints.length<48)state.drawPoints.push(pointerPoint(e));});canvas.addEventListener('mouseup',e=>{if(!state.running||e.button!==0)return;if(state.skipNextCast){state.skipNextCast=false;return;}if(state.mouseDown)endDraw();else cast();});
canvas.addEventListener('touchstart',e=>{if(!state.running)return;state.touch={x:e.touches[0].clientX,y:e.touches[0].clientY};},{passive:true});canvas.addEventListener('touchmove',e=>{if(!state.touch)return;const t=e.touches[0];state.yaw-=(t.clientX-state.touch.x)*.004;state.pitch=THREE.MathUtils.clamp(state.pitch-(t.clientY-state.touch.y)*.003,-.65,.42);state.touch={x:t.clientX,y:t.clientY};},{passive:true});canvas.addEventListener('touchend',()=>{state.touch=null;if(state.running)cast();});
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state.stream)pauseGame();});
window.addEventListener('pagehide',stopCamera);
window.smallMagic={state,duel,cast,startDuel,endDuel,returnToMenu,rival};
highlightSpell(0); movement(0); renderer.render(scene,camera);state.raf=requestAnimationFrame(frame);
