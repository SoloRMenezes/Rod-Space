const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const helper = fs.readFileSync(path.join(root, 'web_weavers_animation.js'), 'utf8');
const swingHelper = fs.readFileSync(path.join(root, 'web_weavers_swing.js'), 'utf8');
const main = fs.readFileSync(path.join(root, 'web_weavers.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'web_weavers.css'), 'utf8');
const html = fs.readFileSync(path.join(root, 'web_weavers.html'), 'utf8');
const context = { window: {} };
vm.runInNewContext(helper, context, { filename: 'web_weavers_animation.js' });
vm.runInNewContext(swingHelper, context, { filename: 'web_weavers_swing.js' });
const swing = context.window.WebWeaversSwing;
const api = context.window.WebWeaversAnimation;
const results = [];
const landingCases=[['air',true,true],['ground',true,false],['air',false,false],['climb',true,false]];
for(const [state,touchingGround,expected] of landingCases){
  assert.equal(api.isLandingTransition(state,touchingGround),expected,`${state} landing transition`);
}
results.push(['Landing transition edge cases',landingCases.length,landingCases.length]);
function feature(name, cases) {
  let passed = 0;
  for (const [input, expected] of cases) {
    assert.equal(api.chooseClip(input), expected, `${name}: ${JSON.stringify(input)}`);
    passed++;
  }
  results.push([name, passed, cases.length]);
}

feature('Idle, walk and run', [
  [{state:'ground',moving:false},'Idle'],
  [{state:'ground',moving:true,flatSpeed:4},'Walk'],
  [{state:'ground',moving:true,flatSpeed:8.5},'Run'],
  [{state:'ground',moving:true,flatSpeed:6,running:true},'Run']
]);
feature('Cling, wall crawl and wall run', [
  [{state:'climb'},'Wall_Cling'],
  [{state:'climb',moving:true},'Wall_Crawl'],
  [{state:'climb',moving:true,autoWallRun:true},'Wall_Run']
]);
feature('Jump charge, launch, fall and landing', [
  [{state:'ground',chargingJump:true},'Jump_Takeoff'],
  [{state:'air',takeoff:true,verticalSpeed:8},'Jump_Takeoff'],
  [{state:'air',verticalSpeed:0},'Jump_Air'],
  [{state:'air',verticalSpeed:-10},'Air_Fall'],
  [{state:'ground',landing:true},'Jump_Land'],
  [{state:'ground',recovering:true},'Air_Flip']
]);
feature('Glide and dive', [
  [{state:'air',gliding:true,glideDeploy:true},'Air_Glide_Deploy'],
  [{state:'air',gliding:true},'Air_Glide'],
  [{state:'air',gliding:true,glidePitch:.4},'Air_Glide_Dive'],
  [{state:'air',gliding:true,glidePitch:-.4},'Air_Glide_Brake'],
  [{state:'air',gliding:true,glideBank:.4},'Air_Glide_Right'],
  [{state:'air',gliding:true,glideBank:-.4},'Air_Glide_Left'],
  [{state:'air',diving:true},'Air_Glide_Dive']
]);
feature('Swing attach, hang, pump and release', [
  [{state:'swing',swingEntry:true,swingAge:.1},'Swing_Attach'],
  [{state:'swing',swingEntry:false,swingAge:.3},'Swing_Attach'],
  [{state:'swing',swingPumping:true,swingAge:.4},'Swing_Pump'],
  [{state:'swing',swingPumping:false},'Swing_Hang'],
  [{state:'air',swingRelease:true},'Swing_Release']
]);
feature('Zip and zip exit', [
  [{state:'zip'},'Jump_Air'],
  [{state:'air',zipExit:true},'Jump_Air']
]);
const transitionCases=[
  ['WW_Idle','WW_Walk',.18],['WW_Walk','WW_Run',.14],
  ['WW_Wall_Cling','WW_Wall_Crawl',.14],['WW_Wall_Run','WW_Jump_Air',.2],
  ['WW_Swing_Pump','WW_Swing_Release',.08],['WW_Air_Glide','WW_Air_Fall',.16],
  ['WW_Air_Fall','WW_Air_Glide',.16],['WW_Jump_Land','WW_Idle',.08],
  ['WW_Jump_Takeoff','WW_Jump_Air',.1]
];
for(const [from,to,expected] of transitionCases) assert.equal(api.transitionDuration(from,to),expected,`${from} -> ${to}`);
results.push(['Transitions and blends',transitionCases.length,transitionCases.length]);
const rateCases=[
  ['Walk',0,0],['Walk',0,5.8],['Run',0,11],['Wall_Crawl',9,0],
  ['Wall_Run',14,0],['Swing_Pump',20,0],['Jump_Air',9,0],['Air_Glide',9,0],['Run',120,120]
];
for(const [clip,speed,flatSpeed] of rateCases){
  const rate=api.playbackRate(clip,speed,flatSpeed);
  assert.ok(rate>=.72&&rate<=1.55,`${clip} rate ${rate} outside supported bounds`);
}
assert.ok(api.playbackRate('Run',10,12)>api.playbackRate('Run',5,5),'run cadence should speed up with movement');
results.push(['Motion-matched playback rates',rateCases.length+1,rateCases.length+1]);

let physicsPass=0;
for(let run=0;run<30;run++){
  let state={position:[0,8,0],velocity:[8+run*.1,0,0],anchor:[0,20,0],length:12,phase:'entry',age:0,pump:run%2,steer:[0,0,run%3===0?1:0]};
  for(let i=0;i<180;i++)state={...state,...swing.step(state,1/120,{gravity:-24,pumpAcceleration:7,steerAcceleration:4.8,maxSpeed:72})};
  const radius=Math.hypot(state.position[0],state.position[1]-20,state.position[2]);
  assert.ok(radius<=12.02,`swing ${run}: rope constraint escaped to ${radius}`);
  assert.ok(Math.hypot(...state.velocity)<=72.01,`swing ${run}: speed cap exceeded`);
  assert.ok(state.phase==='descent'||state.phase==='ascent',`swing ${run}: phase did not advance`);
  physicsPass++;
}
const start={position:[0,8,0],velocity:[8,0,0],anchor:[0,20,0],length:12,phase:'descent',age:.4,pump:0,steer:[0,0,0]};
let passive=start,pumped={...start,pump:1};
for(let i=0;i<90;i++){
  passive={...passive,...swing.step(passive,1/120,{gravity:-24,pumpAcceleration:7})};
  pumped={...pumped,...swing.step(pumped,1/120,{gravity:-24,pumpAcceleration:7})};
}
assert.ok(Math.hypot(...pumped.velocity)>Math.hypot(...passive.velocity),'pumping should add tangential speed');
let steering={...start,steer:[0,0,1]};
for(let i=0;i<60;i++)steering={...steering,...swing.step(steering,1/120,{gravity:-24,pumpAcceleration:7,steerAcceleration:4.8})};
assert.ok(steering.position[2]>.1,'steering should move the swing arc sideways');
const diveVelocity=[12,-28,36],radial=[0.6,0.2,0.77];
const captured=swing.captureMomentum(diveVelocity,radial,72);
const radialLength=Math.hypot(...radial),unitRadial=radial.map(value=>value/radialLength);
const capturedRadial=captured.reduce((sum,value,index)=>sum+value*unitRadial[index],0);
assert.ok(Math.abs(Math.hypot(...captured)-Math.hypot(...diveVelocity))<1e-8,'swing catch should carry dive speed into the rope tangent');
assert.ok(Math.abs(capturedRadial)<1e-8,'swing catch should remove radial velocity');
const headOn=swing.captureMomentum([0,24,0],[0,1,0],72);
assert.ok(Math.abs(Math.hypot(...headOn)-24)<1e-8,'near-zero tangent catches should retain incoming speed');
const capped=swing.captureMomentum([0,100,0],[1,0,0],72);
assert.ok(Math.abs(Math.hypot(...capped)-72)<1e-8,'swing catch should obey traversal speed cap');
results.push(['Pendulum constraint, speed cap, phase, steering, pumping and dive-momentum capture',35,35]);

const glb = fs.readFileSync(path.join(root, 'assets/models/web-weavers-r15.glb'));
assert.equal(glb.toString('ascii',0,4),'glTF','R15 asset should be a GLB');
const jsonLength=glb.readUInt32LE(12);
const asset=JSON.parse(glb.toString('utf8',20,20+jsonLength));
const clipNames=new Set((asset.animations||[]).map(animation=>animation.name));
const requiredClips=['Idle','Walk','Run','Wall_Cling','Wall_Crawl','Wall_Run','Jump_Takeoff','Jump_Air','Jump_Land','Air_Fall','Air_Glide','Air_Glide_Deploy','Air_Glide_Dive','Air_Glide_Brake','Air_Glide_Left','Air_Glide_Right','Swing_Attach','Swing_Hang','Swing_Pump','Swing_Release'];
for(const name of requiredClips) assert.ok(clipNames.has(`WW_${name}`),`R15 asset missing WW_${name}`);
results.push(['R15 animation assets',requiredClips.length,requiredClips.length]);

const implementationChecks = [
  ['charged jump pose', /r15ChargedJumpStrength/.test(main)],
  ['zip target pose', /zipAimPoint/.test(main)],
  ['web-shot arm target', /webshotAimPoint/.test(main)],
  ['web strand follows the hand', /if\(p\.strand\)[\s\S]*visibleWebHandWorld/.test(main)],
  ['hit reaction pose', /hitReactT/.test(main)],
  ['impact-based landing recovery starts only on air-to-ground transition', /isLandingTransition\(P\.state,true\)/.test(main) && /if\(landedFromAir\) P\.landPoseT=THREE\.MathUtils\.clamp\(0\.12\+landingSpeed/.test(main)],
  ['state-aware clip fades', /transitionDuration\(/.test(main)],
  ['new swing solver is loaded and used by gameplay', /WebWeaversSwing/.test(main) && /SWING_API\.step/.test(main) && /web_weavers_swing\.js/.test(html) && !/swingReleaseAssist|swingConstraint|swingGroundReel/.test(main)],
  ['QA exposes real city-target search', /TARGET SWING/.test(main) && /findAssistedSwingAnchor\('left'/.test(main) && /real city anchor attached/.test(main)],
  ['query-only live animation diagnostics', /wwAnimationQa/.test(main) && /r15QAMovement/.test(main) && /new URLSearchParams\(location\.search\)\.has\('qa'\)/.test(main)],
  ['speed-matched animation rate', /playbackRate\(/.test(main)],
  ['short-window ability stack cap', /max-height:760px/.test(css)],
  ['mobile ability stack cap', /top:max\(12px,min\(calc\(50% \+ 34px\),calc\(100% - 280px\)\)\)/.test(css)],
  ['centered upgrade panel', /#shopPanel\{[^}]*left:50%[^}]*top:50%/.test(css)],
  ['responsive settings panel', /settingsColumns/.test(css) && /settingsPanel/.test(html)],
  ['rebindable movement labels stay in sync', /\['forward','back','left','right'[^\]]*\]/.test(main)]
];
const mixerBranchStart=main.indexOf('const mixerDriven=tickR15Clips(dt,moveVec,flatSpeed);');
const mixerFallbackStart=main.indexOf("\n  applyR15Bone('UpperTorso',{x:-pose.torso.x,y:pose.torso.y,z:pose.torso.z},blend);",mixerBranchStart);
const mixerBranch=main.slice(mixerBranchStart,mixerFallbackStart);
implementationChecks.push(['Procedural animation poses own the rendered rig',mixerBranchStart>=0&&mixerFallbackStart>mixerBranchStart&&/action\.setEffectiveWeight\(0\)/.test(mixerBranch)&&/layerR15PlayerActionPose\(pose,1\)/.test(mixerBranch)]);
implementationChecks.push(['GLB transform joints register even without THREE.Bone nodes',/if\(!node\.isMesh && !node\.isSkinnedMesh && !r15Bones\[node\.name\]\)/.test(main)&&/r15Bones\[node\.name\]=node/.test(main)]);
implementationChecks.push(['Gameplay arms map to matching rendered rig sides',/leftUpperArm:'LeftUpperArm', rightUpperArm:'RightUpperArm'/.test(main)&&/leftHand:'LeftHand', rightHand:'RightHand'/.test(main)&&/leftArm:\{x:0,y:0,z:-1\.55\},rightArm:\{x:0,y:0,z:1\.55\}/.test(main)]);
implementationChecks.push(['Distant city buildings use instanced proxies while close rooftops stay detailed',/Math\.min\(renderDistance\*\.55,360\)/.test(main)&&/const distant=dist2>detailLimitSq&&dist2<=fullLimitSq/.test(main)&&/mesh\.visible=true/.test(main)]);
implementationChecks.push(['Charged jump visibly compresses and winds up the rendered rig',/playerRig\.position\.y=THREE\.MathUtils\.lerp\(playerRig\.position\.y,PLAYER_RIG_GROUND_OFFSET\+pose\.rootY,blend\)/.test(main)&&/pose\.rootY=-0\.2-charge\*0\.52/.test(main)&&/pose\.leftLeg\.x=0\.46\+charge\*0\.26/.test(main)&&/pose\.leftArm\.x=0\.12\+charge\*0\.5/.test(main)]);
implementationChecks.push(['web-shot aims before measuring its shooting-hand origin',/P\.webshotAimPoint\.copy\(player\.position\)[\s\S]*visibleWebHandWorld\('right',player\)/.test(main)&&/applyR15VisualBone\(r15VisualBone\.rightUpperArm/.test(main)&&/origin\.addScaledVector\(dir,0\.12\)/.test(main)]);
implementationChecks.push(['Walk and run counter-swing arms against the legs',/const stride=\(0\.68\+sprint\*0\.45\)/.test(main)&&/const armDrive=step\*stride\*\(0\.78\+sprint\*0\.38\)/.test(main)&&/pose\.leftArm\.x=-armDrive/.test(main)&&/pose\.leftLeg\.x=otherStep\*stride\*1\.05/.test(main)]);
implementationChecks.push(['Glide uses a spread-wing body pose',/Stable spread-wing silhouette/.test(main)&&/pose\.leftArm\.z=-0\.08;pose\.rightArm\.z=0\.08/.test(main)]);
implementationChecks.push(['Zip targets one leading hand',/pose\.leftArm\.x=-0\.18;pose\.rightArm\.x=-1\.05/.test(main)&&/aimR15ArmToward\('right',P\.zipAimPoint,dt\)/.test(main)]);
implementationChecks.push(['Wall crawl alternates reach and brace while keeping legs planted',/one hand reaches while the other braces/.test(main)&&/const reachLeft=step>=0/.test(main)&&/pose\.leftElbow=reachLeft\?0\.12:0\.92/.test(main)&&/pose\.leftLeg\.x=0\.42\+\(reachLeft\?0\.08:-0\.08\)/.test(main)]);
implementationChecks.push(['Wall animation cadence reads the player velocity in scope',/state==='climb'&&P\.vel\.length\(\)>0\.2/.test(main)&&/r15QAFlatSpeed=state==='climb'\?P\.vel\.length\(\):flatSpeed/.test(main)]);
implementationChecks.push(['QA pose fixtures isolate wall-run and crawl states',/Fixtures must not inherit run mode/.test(main)&&/running=false;\s*qaWallRunPose=name==='wallrun'/.test(main)&&/wallRun:state==='climb'&&\(running\|\|P\.wallRunAutoT>0\|\|qaWallRunPose\)/.test(main)&&/running=name==='wallrun'/.test(main)]);
implementationChecks.push(['Dive remains on its accepted authored pose',/if\(P\.diving\)\{[\s\S]*?pose\.rootPitch=1\.13[\s\S]*?pose\.leftArm\.x=pose\.rightArm\.x=0\.72/.test(main)]);
implementationChecks.push(['swing attach, pump, hang and release have separate poses', /swingPumping/.test(main) && /Swing_Attach/.test(helper) && /Swing_Pump/.test(helper) && /Swing_Hang/.test(helper) && /Swing_Release/.test(helper)],
  ['Idle pose is controlled by the shared procedural rig',/pose\.leftArm\.x=-0\.06\+sway\*0\.035/.test(main)&&/pose\.rightArm\.x=0\.025-sway\*0\.025/.test(main)&&/layerR15PlayerActionPose\(pose,1\)/.test(mixerBranch)]);
for(const [name, pass] of implementationChecks) {
  assert.ok(pass,`Missing implementation: ${name}`);
  results.push([`Implementation: ${name}`,1,1]);
}
const compactStackHeight=7*34+6*4;
for(const viewportHeight of [280,300,400,596,720]){
  const top=Math.max(12,Math.min(viewportHeight/2+34,viewportHeight-280));
  const visibleHeight=Math.min(compactStackHeight,viewportHeight-24);
  assert.ok(top>=0&&top+visibleHeight<=viewportHeight,`mobile ability stack clips at ${viewportHeight}px`);
}
results.push(['Mobile HUD viewport edge cases',5,5]);

for(const [name,passed,total] of results) console.log(`${passed}/${total} (${Math.round(passed/total*100)}%) ${name}`);
const passed=results.reduce((sum,row)=>sum+row[1],0), total=results.reduce((sum,row)=>sum+row[2],0);
console.log(`TOTAL ${passed}/${total} (${Math.round(passed/total*100)}%) animation/UI checks passed`);
