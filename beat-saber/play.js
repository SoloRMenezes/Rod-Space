(() => {
  "use strict";
  const modelUrl = new URL("../tennis/vendor/pose_landmarker_lite.task", document.baseURI).href;
  const wasmUrl = new URL("../tennis/vendor/wasm", document.baseURI).href;
  const moduleUrl = new URL("../tennis/vendor/vision_bundle.mjs", document.baseURI).href;
  const video = document.querySelector("#video");
  const dialog = document.querySelector("#setup");
  const cameraButton = document.querySelector("#cameraButton");
  const startButton = document.querySelector("#startButton");
  const cameraCopy = document.querySelector("#cameraCopy");
  const readyLabel = document.querySelector("#ready");
  const feedback = document.querySelector("#feedback");
  const preview = document.querySelector("#preview");
  const pauseButton = document.querySelector("#pause");
  const retryButton = document.querySelector("#retry");
  const Core = window.RhythmGameCore;
  const BeatSaver = window.BeatSaverMaps;
  const mapBrowse = document.querySelector("#mapBrowse"), mapBrowser = document.querySelector("#mapBrowser"), mapSearch = document.querySelector("#mapSearch");
  const mapQuery = document.querySelector("#mapQuery"), mapStatus = document.querySelector("#mapStatus"), mapResults = document.querySelector("#mapResults");
  const selectedMapPanel = document.querySelector("#selectedMap"), selectedMapName = document.querySelector("#selectedMapName"), mapDifficulty = document.querySelector("#mapDifficulty");
  const clearMapButton = document.querySelector("#clearMap");
  const keyboardButton = document.querySelector("#keyboardButton");
  const keyTip = document.querySelector("#keyTip");
  const PRACTICE_TRACK_URL = new URL("audio/practice-run.mp3", document.baseURI).href;
  const BPM = 105, BEAT = 60 / BPM, SPACING = BEAT * 2, TRAVEL = 19 / 6, LEAD_IN = 6 * BEAT, NOTE_COUNT = 22, DURATION = LEAD_IN + NOTE_COUNT * SPACING + 1;
  const MAP_LEAD_IN = TRAVEL + .85;
  const state = { running:false, ended:false, disposed:false, cameraAttempt:0, songStarted:false, pausedElapsed:0, lastPoseAt:0, landmarker:null, stream:null, visionRaf:0, gameRaf:0, lastInference:0, lastFrame:-1, hands:[], targets:[], score:0, combo:0, bestCombo:0, hits:0, effects:[], misses:0, startedAt:0, audio:null, audioStartAt:0, nextMusicBeat:0, wakeLock:null, songTime:0, mode:"song", lastPoke:[0,0], selectedMap:null, loadedMap:null, loadedMapKey:"", mapCursor:0, mapSearchAbort:null, mapSearchTimer:0, audioSource:null, loadingMap:false, loadAbort:null, inputMode:"camera", practiceBuffer:null, practiceLoad:null, keysDown:new Set(), keyCombo:{0:"",1:""}, keyboardSaber:[{x:-1.1,y:1.15,angle:.3,at:-9},{x:1.1,y:1.15,angle:-.3,at:-9}] };

  const T = window.THREE, canvas = document.querySelector("#stage");
  if(!T||!Core){setFeedback("This game could not load. Return to Game Yard and try again.");cameraButton.disabled=true;return;}
  let renderer = null, scene = null, camera = null, clock = null, lane = null, sabers = [];
  const makeMat = (color, emissive=color) => new T.MeshStandardMaterial({ color, emissive, emissiveIntensity:1.6, roughness:.25, metalness:.16 });
  const materials = { cyan:makeMat(0x66eaff,0x178aa8), pink:makeMat(0xff579d,0x981845), floor:new T.MeshStandardMaterial({color:0x12263a,roughness:.72}), white:makeMat(0xf6f2df,0x596875) };
  const noteGeo = new T.BoxGeometry(.78,.78,.62);
  const shardGeo = new T.BoxGeometry(.36,.74,.58);
  const reducedMotion=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const stage = { notes:[], beams:[], sabers:[] };

  function setupStage() {
    try { renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:"low-power"}); }
    catch { feedback.textContent = "3D graphics are unavailable in this browser."; return false; }
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    renderer.outputEncoding = T.sRGBEncoding;
    scene = new T.Scene(); scene.fog = new T.Fog(0x071322,18,42);
    camera = new T.PerspectiveCamera(54,1,.1,60); camera.position.set(0,3.8,11.8); camera.lookAt(0,1.7,-4.2);
    scene.add(new T.HemisphereLight(0xbdeeff,0x192139,1.1));
    const key = new T.PointLight(0x49d8ff,2.7,24); key.position.set(-5,5,0); scene.add(key);
    const fill = new T.PointLight(0xff428e,2.4,24); fill.position.set(5,5,-4); scene.add(fill);
    const floor = new T.Mesh(new T.PlaneGeometry(18,42),materials.floor); floor.rotation.x=-Math.PI/2; floor.position.set(0,-.08,-7); scene.add(floor);
    const grid = new T.GridHelper(18,30,0x2d8192,0x1b3d51); grid.position.set(0,-.055,-7); scene.add(grid);
    for (let x=-1.5;x<=1.5;x+=1) { const beam=new T.Mesh(new T.BoxGeometry(.018,.012,35),materials.white);beam.position.set(x,0,-8);scene.add(beam);stage.beams.push(beam); }
    for (let z=1;z>-23;z-=4){const hoop=new T.Mesh(new T.TorusGeometry(4.4,.035,8,64),makeMat(0x24475c,0x0d2937));hoop.position.set(0,3.1,z);scene.add(hoop);}
    lane = new T.Group(); scene.add(lane);
    const strikeLine=new T.Mesh(new T.BoxGeometry(6.6,.025,.045),materials.white);
    strikeLine.position.set(0,.01,Core.STRIKE_Z);scene.add(strikeLine);
    sabers = [makeSaber(materials.cyan),makeSaber(materials.pink)];
    sabers.forEach((s,i)=>{s.group.position.set(i===0?-1.1:1.1,1.15,Core.STRIKE_Z);s.group.rotation.z=i===0?.3:-.3;scene.add(s.group);stage.sabers.push(s);});
    new ResizeObserver(resize).observe(canvas); resize();
    document.addEventListener("visibilitychange",()=>{ if(document.hidden && (state.running||state.stream)) pauseGame("Game paused while this tab was hidden."); else if(!document.hidden) render(); });
    canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();pauseGame("Graphics paused. Return to this tab to reconnect.");});
    render();
    return true;
  }
  function makeSaber(material){
    const group=new T.Group(), handle=new T.Mesh(new T.CylinderGeometry(.065,.08,.56,10),materials.white), blade=new T.Mesh(new T.CylinderGeometry(.035,.07,1.55,10),material);
    handle.position.y=-.37;blade.position.y=.6;group.add(handle,blade);return {group,blade};
  }
  function resize(){if(!renderer||!canvas.clientWidth)return;renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);camera.aspect=canvas.clientWidth/canvas.clientHeight;
    camera.position.z=Math.max(11.8,Core.STRIKE_Z+4/(Math.tan(camera.fov*Math.PI/360)*camera.aspect));
    camera.lookAt(0,1.7,-4.2);camera.updateProjectionMatrix();render();}
  function render(){if(!renderer||!scene||document.hidden)return;renderer.render(scene,camera);}
  function setText(selector,value){document.querySelector(selector).textContent=String(value).padStart(4,"0");}
  function setFeedback(message){feedback.textContent=message;}

  function mapKey(){return state.selectedMap?`${state.selectedMap.id}:${mapDifficulty.value}`:"";}
  function displaySelectedMap(){
    const map=state.selectedMap;
    selectedMapPanel.hidden=!map;
    if(!map)return;
    const meta=map.metadata||{};
    selectedMapName.textContent=`${meta.songName||map.name} — ${meta.songAuthorName||"Unknown artist"}`;
    const choices=BeatSaver.difficulties(map);
    mapDifficulty.replaceChildren(...choices.map(diff=>{const option=document.createElement("option");option.value=diff.difficulty;option.textContent=`${diff.difficulty}${Number.isFinite(diff.nps)?` · ${diff.nps.toFixed(1)} NPS`:""}`;return option;}));
    mapDifficulty.value=(choices.find(diff=>diff.difficulty==="Normal")||choices[0])?.difficulty||"";
  }
  function mapResultButton(map){
    const meta=map.metadata||{},version=map.versions?.[0],diffs=BeatSaver.difficulties(map);
    const button=document.createElement("button");button.type="button";button.className="map-result";button.setAttribute("aria-pressed",String(state.selectedMap?.id===map.id));
    const cover=document.createElement("img");cover.loading="lazy";cover.alt="";cover.src=version?.coverURL||"";
    const text=document.createElement("span"),title=document.createElement("strong"),byline=document.createElement("small"),stats=document.createElement("em");
    title.textContent=meta.songName||map.name||"Untitled map";byline.textContent=`${meta.songAuthorName||"Unknown artist"} · mapped by ${map.uploader?.name||meta.levelAuthorName||"Unknown"}`;stats.textContent=`${diffs.length?diffs.map(diff=>diff.difficulty).join(" / "):"No Standard map"}${meta.bpm?` · ${Math.round(meta.bpm)} BPM`:""}`;
    text.append(title,byline);button.append(cover,text,stats);button.disabled=!diffs.length;
    button.addEventListener("click",()=>{if(state.loadingMap)return;state.selectedMap=map;state.loadedMap=null;state.loadedMapKey="";state.songStarted=false;state.pausedElapsed=0;state.mode="song";document.querySelectorAll("[data-game-mode]").forEach(choice=>choice.setAttribute("aria-pressed",String(choice.dataset.gameMode==="song")));displaySelectedMap();for(const item of mapResults.querySelectorAll(".map-result"))item.setAttribute("aria-pressed",String(item===button));mapStatus.textContent="Selected from BeatSaver. The map and audio download only when you start.";});
    return button;
  }
  async function searchMaps(query=""){
    state.mapSearchAbort?.abort();state.mapSearchAbort=new AbortController();mapStatus.textContent="Searching BeatSaver…";mapResults.replaceChildren();
    try{
      const signal=state.mapSearchAbort.signal;
      const maps=await BeatSaver.browse(query,signal);
      if(signal.aborted)return;
      const playable=maps.filter(map=>BeatSaver.difficulties(map).length);
      mapResults.replaceChildren(...playable.map(mapResultButton));
      mapStatus.textContent=playable.length?`${playable.length} playable maps · supplied by BeatSaver`:`No supported Standard maps found${query?". Try another search.":" yet."}`;
    }catch(error){if(error.name!=="AbortError")mapStatus.textContent=error.message||"Could not reach BeatSaver. Check your connection and try again.";}
  }

  function makeTarget(index){
    const hand=index%2, kind=state.mode==="test"&&index%5===4?"dot":"arrow", direction=Core.DIRECTIONS[(index*7+Math.floor(index/3))%Core.DIRECTIONS.length], laneIndex=(index*3+1)%4;
    const material=hand===0?materials.cyan:materials.pink;
    const mesh=new T.Mesh(kind==="dot"?new T.SphereGeometry(.38,18,14):noteGeo,material);
    mesh.position.set(-2.2+laneIndex*1.46, .95+(index%3)*.84, -19);
    mesh.userData.rhythmTarget=true;
    const arrow=kind==="dot"?new T.Mesh(new T.SphereGeometry(.13,12,10),materials.white):arrowMesh(direction,material);arrow.userData.rhythmTarget=true;arrow.position.copy(mesh.position);arrow.position.z+=.33;
    scene.add(mesh,arrow);
    const target={hand,direction,kind,time:Core.practiceNoteTime(index,BEAT,state.mode==="test"),x:mesh.position.x,y:mesh.position.y,mesh,arrow,scored:false};state.targets.push(target);
  }
  function makeMapTarget(note){
    const material=note.hand===0?materials.cyan:materials.pink;
    const mesh=new T.Mesh(note.kind==="dot"?new T.SphereGeometry(.38,18,14):noteGeo,material);
    mesh.position.set(-2.2+note.lane*1.46,.65+note.row*.82,-19);mesh.userData.rhythmTarget=true;
    const arrow=note.kind==="dot"?new T.Mesh(new T.SphereGeometry(.13,12,10),materials.white):arrowMesh(note.direction,material);arrow.userData.rhythmTarget=true;arrow.position.copy(mesh.position);arrow.position.z+=.34;
    scene.add(mesh,arrow);state.targets.push({hand:note.hand,direction:note.direction,kind:note.kind,time:MAP_LEAD_IN+note.time,x:mesh.position.x,y:mesh.position.y,mesh,arrow,scored:false});
  }
  function removeTargetVisual(target){
    if(target.mesh){scene.remove(target.mesh);if(target.mesh.geometry!==noteGeo)target.mesh.geometry.dispose();}
    if(target.arrow){scene.remove(target.arrow);target.arrow.traverse?.(part=>{if(part.geometry)part.geometry.dispose();});}
    target.mesh=null;target.arrow=null;
  }
  function arrowMesh(direction, material){
    const group=new T.Group(), line=new T.Mesh(new T.BoxGeometry(.11,.42,.045),materials.white), head=new T.Mesh(new T.ConeGeometry(.18,.22,3),materials.white);
    line.position.y=-.05;head.position.y=.25;group.add(line,head);group.rotation.z=Core.ANGLES[direction]??0;return group;
  }

  async function createLandmarker(){
    const api=await import(moduleUrl), vision=await api.FilesetResolver.forVisionTasks(wasmUrl);
    const options={runningMode:"VIDEO",numPoses:1,minPoseDetectionConfidence:.45,minPosePresenceConfidence:.45,minTrackingConfidence:.45,baseOptions:{modelAssetPath:modelUrl,delegate:"GPU"}};
    try{return await api.PoseLandmarker.createFromOptions(vision,options);}catch{options.baseOptions={modelAssetPath:modelUrl};return api.PoseLandmarker.createFromOptions(vision,options);}
  }
  function newHand(){return {sumX:0,sumY:0,count:0,baseX:0,baseY:0,x:0,y:0,px:null,py:null,ptime:0,frames:0,last:0,ready:false,stroke:new Core.StrokeTracker(),blade:null};}
  function point(landmark){
    return {x:1-landmark.x,y:landmark.y};
  }

  function processPose(result,now){
    const pose=result.landmarks?.[0];
    if(!pose){state.hands.forEach(h=>h.stroke.reset());if(state.running&&now-state.lastPoseAt>500)pauseGame("I lost track of you. Step into frame, then reconnect the camera.");return;}
    const a=pose[11],b=pose[12],wrists=[pose[15],pose[16]];
    if(!a||!b||Math.min(a.visibility??1,b.visibility??1)<.4||wrists.some(w=>!w||(w.visibility??1)<.3)){state.hands.forEach(h=>h.stroke.reset());if(state.running&&now-state.lastPoseAt>650)pauseGame("Tracking lost. Reconnect with shoulders and wrists in view.");return;}
    const pa=point(a),pb=point(b),center={x:(pa.x+pb.x)/2,y:(pa.y+pb.y)/2},width=Math.max(.04,Math.abs(pa.x-pb.x));
    for(let i=0;i<2;i++){
      const p=point(wrists[i]),elbow=point(pose[i===0?13:14]),h=state.hands[i],rawX=(p.x-center.x)/width,rawY=(center.y-p.y)/width;
      if(!h.ready){h.sumX+=rawX;h.sumY+=rawY;h.count++;if(h.count>=20){h.baseX=h.sumX/h.count;h.baseY=h.sumY/h.count;h.ready=true;}continue;}
      const x=rawX-h.baseX,y=rawY-h.baseY,alpha=.35;h.x+=(x-h.x)*alpha;h.y+=(y-h.y)*alpha;
      const saber=stage.sabers[i];
      // Shoulder-relative movement keeps the reach usable at different camera distances.
      saber.group.position.set((i===0?-1:1)+h.x*2.5,Math.max(.35,Math.min(4.4,1.65+h.y*2.5)),Core.STRIKE_Z);
      const aspect=(video.videoHeight||480)/(video.videoWidth||640);
      saber.group.rotation.z=Math.atan2(-(p.y-elbow.y)*aspect,p.x-elbow.x)-Math.PI/2;
      h.blade=Core.bladeAt(saber.group.position.x,saber.group.position.y,saber.group.rotation.z);
      const stroke=h.stroke.sample({x,y,time:now,blade:h.blade});
      if(stroke&&state.running&&onSlash(i,stroke.direction,now,stroke))h.stroke.consume();
      const shoulder=point(pose[i===0?11:12]),isPoke=Math.hypot(p.x-shoulder.x,p.y-shoulder.y)>Math.hypot(elbow.x-shoulder.x,elbow.y-shoulder.y)*1.28;
      if(state.mode==="test"&&isPoke&&!state.lastPoke[i]&&!stroke&&state.running)onSlash(i,"poke",now,{from:h.blade,to:h.blade});
      state.lastPoke[i]=isPoke?now:0;
      h.px=x;h.py=y;h.ptime=now;
    }
    drawTracking(pose);
    state.lastPoseAt=now;
    const ready=state.hands.every(h=>h.ready);
    readyLabel.dataset.ready=String(ready);readyLabel.textContent=ready?"Both hands ready — wrists become your sabers":"Hold both hands near your chest to calibrate";
    startButton.disabled=!ready||state.loadingMap;
    if(ready&&state.stream&&!state.running){startButton.hidden=false;startButton.textContent=state.mode==="test"?"Start test":state.ended?"Play again":state.songStarted?"Resume song":"Start song";}
    if(ready&&state.stream&&!state.running)startButton.hidden=false;
    if(ready&&state.stream&&!state.running&&!state.loadingMap){cameraCopy.textContent="Both sabers are ready. Keep your arms clear and start the song.";}
  }
  function drawTracking(pose){
    const canvas=document.querySelector("#trackingOverlay"),ctx=canvas?.getContext("2d");if(!ctx)return;
    const w=canvas.width=video.videoWidth||640,h=canvas.height=video.videoHeight||480;ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(w,0);ctx.scale(-1,1);
    ctx.lineWidth=7;ctx.lineCap="round";ctx.strokeStyle="#d0f2df";
    for(const [a,b] of [[11,13],[13,15],[12,14],[14,16],[11,12]]){const p=pose[a],q=pose[b];if(p&&q){ctx.beginPath();ctx.moveTo(p.x*w,p.y*h);ctx.lineTo(q.x*w,q.y*h);ctx.stroke();}}
    for(const [i,index] of [15,16].entries()){const p=pose[index];if(p){ctx.fillStyle=i===0?"#62e8ff":"#ff4e9a";ctx.beginPath();ctx.arc(p.x*w,p.y*h,11,0,Math.PI*2);ctx.fill();}}
    ctx.restore();
  }
  function onSlash(hand,direction,now,sweep){
    if(!state.running)return;
    const elapsed=(now-state.startedAt)/1000;
    const best=Core.findTarget(state.targets,{hand,direction,time:elapsed,matchDirection:state.inputMode==="keyboard",...sweep});
    // Empty swings do not add misses: each uncut note is counted once when it passes.
    if(!best){setFeedback(state.inputMode==="keyboard"?"Press the arrow's direction as it crosses the line — cyan: W A S D · pink: arrow keys":"Swing through the block at the saber line");return false;}
    const outcome=Core.judgeTarget(best,{hand,direction,time:elapsed});
    best.scored=true;if(outcome==="hit")spawnCut(best,elapsed);removeTargetVisual(best);
    if(outcome==="hit"){
      const perfect=Math.abs(best.time-elapsed)<.1;
      state.score+=(perfect?120:100)+Math.min(100,state.combo*5);state.combo++;state.hits++;state.bestCombo=Math.max(state.bestCombo,state.combo);
      setFeedback(perfect?"Perfect cut":"Clean slice");playTone(hand===0?660:440,.09,"sine");
    }else{state.combo=0;state.misses++;setFeedback("Match the arrow direction");}
    setText("#score",state.score);setText("#combo",state.combo);setText("#misses",state.misses);
    return true;
  }

  function clearEffects(){for(const effect of state.effects){scene.remove(effect.mesh);effect.mesh.material.dispose();}state.effects=[];}
  function spawnCut(target,time){
    if(reducedMotion)return;
    if(state.effects.length>=30)clearEffects();
    for(const side of [-1,1]){
      const material=(target.hand===0?materials.cyan:materials.pink).clone();
      material.transparent=true;
      const mesh=new T.Mesh(shardGeo,material);mesh.position.copy(target.mesh.position);mesh.position.x+=side*.22;scene.add(mesh);
      state.effects.push({mesh,time,side,origin:mesh.position.clone()});
    }
  }
  function updateEffects(elapsed){
    state.effects=state.effects.filter(effect=>{
      const age=elapsed-effect.time;
      if(age>.32){scene.remove(effect.mesh);effect.mesh.material.dispose();return false;}
      effect.mesh.position.set(effect.origin.x+effect.side*age*2.6,effect.origin.y-age*age*8,effect.origin.z+age*2);
      effect.mesh.rotation.z=effect.side*age*3;effect.mesh.material.opacity=Math.max(0,1-age/.32);return true;
    });
  }

  function ensureAudio(){
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw new Error("Audio is unavailable");
    state.audio ||= new AC();return state.audio.resume();
  }
  async function loadPracticeTrack(){
    if(state.practiceBuffer)return state.practiceBuffer;
    if(!state.practiceLoad)state.practiceLoad=(async()=>{
      const response=await fetch(PRACTICE_TRACK_URL);
      if(!response.ok)throw new Error("The built-in track could not load.");
      const data=await response.arrayBuffer();
      state.practiceBuffer=await state.audio.decodeAudioData(data);
      return state.practiceBuffer;
    })().catch(error=>{state.practiceLoad=null;throw error;});
    return state.practiceLoad;
  }
  function stopTrack(){if(state.audioSource){try{state.audioSource.stop();}catch{}state.audioSource.disconnect();state.audioSource=null;}}
  function isMapRun(){return state.mode==="song"&&!!state.loadedMap&&!!state.selectedMap&&state.loadedMapKey===mapKey();}
  function isBuiltInTrack(){return state.mode==="song"&&!state.selectedMap&&!!state.practiceBuffer;}
  function startTrack(elapsed=0){
    const mapRun=!!(state.loadedMap&&state.selectedMap&&state.loadedMapKey===mapKey());
    const buffer=mapRun?state.loadedMap.audio:state.practiceBuffer;
    if(!buffer||!state.audio)return;
    stopTrack();const source=state.audio.createBufferSource();source.buffer=buffer;source.connect(state.audio.destination);
    if(mapRun){
      const untilStart=Math.max(0,MAP_LEAD_IN-elapsed),offset=Math.max(0,elapsed-MAP_LEAD_IN);
      if(offset>=source.buffer.duration)return;
      source.start(state.audio.currentTime+untilStart,offset);
    }else{
      if(elapsed>=source.buffer.duration)return;
      source.start(state.audio.currentTime,elapsed);
    }
    state.audioSource=source;
  }
  function playTone(freq,duration=.12,type="sine",when=0){
    if(!state.audio)return;const ctx=state.audio,osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=type;osc.frequency.value=freq;gain.gain.setValueAtTime(.0001,ctx.currentTime+when);gain.gain.exponentialRampToValueAtTime(.07,ctx.currentTime+when+.012);gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+when+duration);osc.connect(gain);gain.connect(ctx.destination);osc.start(ctx.currentTime+when);osc.stop(ctx.currentTime+when+duration+.02);
  }
  function musicBeat(beat,when=0){const root=[110,98,123,82][Math.floor(beat/4)%4];playTone(root,.2,"triangle",when);playTone(root*2,.14,"sine",when+.02);playTone(880,.035,"square",when);if(beat%4===0)playTone(55,.17,"sine",when);else if(beat%4===2)playTone(146,.09,"square",when);}
  function scheduleMusic(){
    if(!state.running||!state.audio||isMapRun()||isBuiltInTrack())return;
    const elapsed=(performance.now()-state.startedAt)/1000,now=state.audio.currentTime;
    const dueBeat=Math.ceil(Math.max(0,elapsed)/BEAT);
    state.nextMusicBeat=Math.max(state.nextMusicBeat,dueBeat);
    while(state.audioStartAt+state.nextMusicBeat*BEAT<=now+.12){
      const when=Math.max(0,state.audioStartAt+state.nextMusicBeat*BEAT-now);
      musicBeat(state.nextMusicBeat,when);state.nextMusicBeat++;
    }
  }
  async function startSong(){
    if(state.inputMode!=="keyboard"&&(!state.stream||!state.hands.length||!state.hands.every(h=>h.ready)))return;
    if(state.loadingMap)return;
    if(state.mode==="song"&&state.selectedMap&&state.loadedMapKey!==mapKey()){
      if(state.loadingMap)return;state.loadingMap=true;startButton.disabled=true;startButton.textContent="Loading song map…";cameraCopy.textContent="Downloading the map and audio directly from BeatSaver…";setFeedback("Loading BeatSaver map");
      const key=mapKey(),attempt=state.cameraAttempt,controller=new AbortController();
      state.loadAbort=controller;
      try{
        await ensureAudio();
        const loaded=await BeatSaver.load(state.selectedMap,mapDifficulty.value,state.audio,controller.signal);
        if(controller!==state.loadAbort||state.disposed||attempt!==state.cameraAttempt||key!==mapKey()||(state.inputMode!=="keyboard"&&!state.stream))return;
        state.loadedMap=loaded;state.loadedMapKey=key;
      }
      catch(error){
        if(controller!==state.loadAbort)return;
        if(error.name!=="AbortError"){state.loadedMap=null;cameraCopy.textContent=error.message||"Could not load this BeatSaver map.";startButton.textContent="Try map again";mapStatus.textContent=error.message||"Could not load the map.";}
        return;
      }finally{
        if(controller===state.loadAbort){state.loadAbort=null;state.loadingMap=false;startButton.disabled=state.inputMode!=="keyboard"&&!state.stream;}
      }
    }
    const resume=state.songStarted&&!state.ended;
    state.running=true;state.startedAt=performance.now()-(resume?state.pausedElapsed*1000:0);state.songTime=resume?state.pausedElapsed:0;state.hands.forEach(h=>{h.px=null;h.py=null;h.stroke.reset();});state.keysDown.clear();state.keyCombo={0:"",1:""};
    if(!resume){state.targets.forEach(removeTargetVisual);state.targets=[];state.mapCursor=0;clearEffects();state.score=0;state.combo=0;state.bestCombo=0;state.hits=0;state.misses=0;setText("#score",0);setText("#combo",0);setText("#misses",0);state.songStarted=true;}
    state.ended=false;document.querySelector("#runResult").hidden=true;startButton.hidden=true;cameraButton.hidden=true;keyboardButton.hidden=true;pauseButton.disabled=false;dialog.close();retryButton.hidden=true;preview.hidden=state.inputMode!=="camera";
    try {
      await ensureAudio();if(!state.running)return;
      if(state.mode==="song"&&!state.selectedMap&&!state.practiceBuffer){try{await loadPracticeTrack();}catch(error){console.warn(error.message);}if(!state.running)return;}
      const elapsed=(performance.now()-state.startedAt)/1000;
      clearInterval(state.songTimer);state.songTimer=0;
      if(isMapRun()||isBuiltInTrack())startTrack(elapsed);
      else {state.audioStartAt=state.audio.currentTime-elapsed;state.nextMusicBeat=Math.ceil(Math.max(0,elapsed)/BEAT);scheduleMusic();state.songTimer=window.setInterval(scheduleMusic,25);}
    } catch { pauseGame("Audio is unavailable. Enable browser audio, then try again.");return; }
    if(navigator.wakeLock?.request)navigator.wakeLock.request("screen").then(lock=>{if(state.running&&!document.hidden)state.wakeLock=lock;else lock.release().catch(()=>{});}).catch(()=>{});
    if(state.loadedMap)setFeedback(`${state.loadedMap.title} · ${state.loadedMap.artist}`);
    else if(isBuiltInTrack())setFeedback("Practice Run · 105 BPM — follow the arrows. "+ (state.inputMode==="keyboard"?"Cyan is W A S D; pink is the arrow keys.":"Cyan is your left hand; pink is your right."));
    else setFeedback("Follow the arrows. Cyan is your left hand; pink is your right.");
    state.gameRaf=requestAnimationFrame(animate);
  }
  function animate(now){
    if(!state.running)return;
    const elapsed=(now-state.startedAt)/1000;
    const travel=state.mode==="test"?TRAVEL*.72:TRAVEL,spacing=state.mode==="test"?.95:SPACING,lead=state.mode==="test"?1.8:LEAD_IN;
    const mapRun=state.mode==="song"&&state.loadedMap&&state.selectedMap&&state.loadedMapKey===mapKey();
    if(mapRun){while(state.mapCursor<state.loadedMap.chart.length&&state.loadedMap.chart[state.mapCursor].time+MAP_LEAD_IN-travel<=elapsed){makeMapTarget(state.loadedMap.chart[state.mapCursor++]);}}
    else {const desired=Math.min(NOTE_COUNT,Math.max(0,Math.floor((elapsed-lead+travel)/spacing)));while(state.targets.length<desired&&state.targets.length<24)makeTarget(state.targets.length);}
    for(const t of state.targets){if(t.scored)continue;t.mesh.position.z=Core.noteZ(t.time,elapsed,travel);t.arrow.position.copy(t.mesh.position);t.arrow.position.z+=.34;if(elapsed>t.time+Core.HIT_WINDOW){t.scored=true;removeTargetVisual(t);state.combo=0;state.misses++;setText("#combo",0);setText("#misses",state.misses);setFeedback("Missed beat — stay with the rhythm");}}
    const duration=mapRun?MAP_LEAD_IN+Math.max(state.loadedMap.duration,state.loadedMap.chart.at(-1)?.time||0)+1:(state.mode==="test"?30:DURATION);
    if(state.inputMode==="keyboard")animateKeyboardSabers(elapsed);
    updateEffects(elapsed);
    const progress=document.querySelector("#songProgress");progress.max=duration;progress.value=Math.min(elapsed,duration);
    if(elapsed>=duration){finishSong();return;}
    state.gameRaf=requestAnimationFrame(animate);
    renderer.render(scene,camera);
  }
  function finishSong(){state.running=false;state.ended=true;state.songStarted=false;state.pausedElapsed=0;stopTrack();cancelAnimationFrame(state.gameRaf);clearInterval(state.songTimer);pauseButton.disabled=true;state.keysDown.clear();state.keyCombo={0:"",1:""};stopCamera();if(state.inputMode==="keyboard"){cameraButton.hidden=true;keyboardButton.hidden=true;}else{cameraButton.hidden=false;cameraButton.disabled=false;cameraButton.textContent="Reconnect camera";}setFeedback(`Run complete · ${state.score} points · ${state.misses} misses`);document.querySelector("#runResult").hidden=false;document.querySelector("#runResult").textContent=`${state.hits} cuts · ${Math.round(state.hits/Math.max(1,state.hits+state.misses)*100)}% hit rate · best combo ${state.bestCombo}`;dialog.showModal();document.querySelector("#title").textContent="Run it back?";document.querySelector("#copy").textContent=state.mode==="song"&&state.loadedMap?`${state.loadedMap.title} · ${state.loadedMap.mapper}. Try again and beat your score.`:state.inputMode==="keyboard"?"Nice run. Play again and beat your score — no camera needed.":"The track is yours. Try to beat your score and keep the combo alive.";startButton.hidden=false;startButton.disabled=state.inputMode!=="keyboard";startButton.textContent=state.mode==="test"?"Run test again":"Play again";}

  function cancelMapLoad(){const controller=state.loadAbort;state.loadAbort=null;state.loadingMap=false;controller?.abort();}
  async function stopCamera(){state.cameraAttempt++;cancelMapLoad();cancelAnimationFrame(state.visionRaf);state.visionRaf=0;try{state.landmarker?.close();}catch{}state.landmarker=null;if(state.stream){state.stream.getTracks().forEach(t=>t.stop());state.stream=null;}video.pause();video.srcObject=null;preview.hidden=true;if(state.wakeLock){state.wakeLock.release().catch(()=>{});state.wakeLock=null;}}
  function showSetup(title,copy){document.querySelector("#title").textContent=title;document.querySelector("#copy").textContent=copy;if(!dialog.open)dialog.showModal();}
  async function cameraFailure(error){if(state.running){state.pausedElapsed=(performance.now()-state.startedAt)/1000;state.songStarted=true;}state.running=false;stopTrack();cancelAnimationFrame(state.gameRaf);clearInterval(state.songTimer);await stopCamera();pauseButton.disabled=true;cameraButton.hidden=false;cameraButton.disabled=false;cameraButton.textContent="Try camera again";startButton.hidden=true;retryButton.hidden=true;
    if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)cameraCopy.textContent="Camera access needs HTTPS or the installed Mac app. Reopen Game Yard, then try again.";
    else if(error?.name==="NotAllowedError"||error?.name==="SecurityError")cameraCopy.textContent="Camera access was blocked. Allow the camera in this site’s permissions, then try again.";
    else cameraCopy.textContent="The camera could not start. Check that it is connected and try again.";
    keyboardButton.hidden=false;showSetup("Camera paused.","Your camera is off. Check the message below, then try again — or play with your keyboard instead.");setFeedback("Camera is off");
  }
  async function startCamera(){
    if(state.stream||state.disposed)return;
    const attempt=++state.cameraAttempt;
    cameraButton.disabled=true;cameraButton.textContent="Starting camera…";cameraCopy.textContent="Allow camera access when your browser asks. The tracker loads after the camera starts.";
    try{
      if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new DOMException("Camera needs a secure context","SecurityError");
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user",width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}},audio:false});
      if(state.disposed||attempt!==state.cameraAttempt){stream.getTracks().forEach(track=>track.stop());return;}
      state.stream=stream;
      state.stream.getVideoTracks()[0]?.addEventListener("ended",()=>{if(attempt===state.cameraAttempt)cameraFailure(new DOMException("Camera disconnected","NotReadableError"));},{once:true});
      video.setAttribute("playsinline","true");video.setAttribute("autoplay","true");video.setAttribute("muted","true");video.srcObject=state.stream;await video.play();preview.hidden=false;
      cameraCopy.textContent="Loading the on-device pose tracker…";const landmarker=await createLandmarker();if(state.disposed||attempt!==state.cameraAttempt){landmarker.close();stream.getTracks().forEach(track=>track.stop());return;}state.landmarker=landmarker;state.hands=[newHand(),newHand()];state.lastInference=0;state.lastFrame=-1;cameraButton.hidden=true;cameraButton.disabled=false;pauseButton.disabled=false;setFeedback("Hold both hands near your chest to calibrate");
      const loop=now=>{if(!state.stream||document.hidden)return;if(now-state.lastInference>=1000/24&&video.readyState>=2&&video.currentTime!==state.lastFrame){state.lastInference=now;state.lastFrame=video.currentTime;try{const result=state.landmarker.detectForVideo(video,Math.floor(now));processPose(result,performance.now());}catch(e){cameraFailure(e);return;}}state.visionRaf=requestAnimationFrame(loop);};state.visionRaf=requestAnimationFrame(loop);
    }catch(error){if(!state.disposed&&attempt===state.cameraAttempt)cameraFailure(error);}
  }
  async function pauseGame(message="Paused. Your camera is off."){
    if(state.running){state.pausedElapsed=(performance.now()-state.startedAt)/1000;state.songStarted=true;}
    state.running=false;stopTrack();cancelAnimationFrame(state.gameRaf);clearInterval(state.songTimer);pauseButton.disabled=true;state.keysDown.clear();state.keyCombo={0:"",1:""};await stopCamera();
    if(state.inputMode==="keyboard"){
      cameraButton.hidden=true;keyboardButton.hidden=true;showSetup("Take a breath.",message==="Paused. Your camera is off."||message.startsWith("Game paused")?"The run is paused and your score is kept. Resume when you're ready.":message);
      cameraCopy.textContent="No camera needed — your keyboard controls are ready. Resume to continue the song.";
      setFeedback("Paused");updateStartButton();
    }else{
      cameraButton.hidden=false;cameraButton.disabled=false;cameraButton.textContent="Reconnect camera";keyboardButton.hidden=false;startButton.hidden=true;startButton.disabled=true;showSetup("Take a breath.",message);cameraCopy.textContent="The camera has stopped. Reconnect it to continue, or switch to keyboard play.";setFeedback("Paused · camera off");
    }
  }

  function updateStartButton(){
    if(state.disposed||state.inputMode!=="keyboard")return;
    startButton.hidden=false;startButton.disabled=state.loadingMap;
    startButton.textContent=state.loadingMap?"Loading song map…":state.mode==="test"?(state.ended?"Run test again":"Start test"):state.ended?"Play again":state.songStarted?"Resume song":"Start song";
  }
  function useKeyboard(){
    if(state.disposed)return;
    state.inputMode="keyboard";
    document.body.classList.add("keyboard-mode");
    stopCamera();
    readyLabel.dataset.ready="true";readyLabel.textContent="Keyboard mode — no camera needed";
    cameraButton.hidden=true;keyboardButton.hidden=true;keyTip.hidden=false;
    cameraCopy.textContent="Cyan left saber: W A S D · Pink right saber: arrow keys · Hold two keys for diagonals. Press the block's arrow direction just as it crosses the strike line.";
    setFeedback("Keyboard play ready");
    updateStartButton();
    if(!dialog.open)dialog.showModal();
  }
  const HAND_KEYS=[["KeyW","KeyS","KeyA","KeyD"],["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"]];
  function keyDirection(hand){
    const [up,down,left,right]=HAND_KEYS[hand],keys=state.keysDown;
    const v=(keys.has(up)?1:0)-(keys.has(down)?1:0),h=(keys.has(right)?1:0)-(keys.has(left)?1:0);
    if(v>0)return h>0?"up-right":h<0?"up-left":"up";
    if(v<0)return h>0?"down-right":h<0?"down-left":"down";
    return h>0?"right":h<0?"left":"";
  }
  function handForKey(code){
    if(HAND_KEYS[0].includes(code))return 0;
    if(HAND_KEYS[1].includes(code))return 1;
    return -1;
  }
  function keyboardSlash(hand,direction){
    if(!state.running)return;
    const now=performance.now(),elapsed=(now-state.startedAt)/1000;
    const best=Core.findTarget(state.targets,{hand,direction,time:elapsed,matchDirection:true});
    const angle=Core.ANGLES[direction]??(hand===0?.3:-.3);
    if(best&&best.mesh)state.keyboardSaber[hand]={x:best.x,y:best.y,angle,at:elapsed};
    else state.keyboardSaber[hand]={x:(hand===0?-1.1:1.1)+(Math.random()-.5)*.5,y:1.9,angle,at:elapsed};
    onSlash(hand,direction,now,null);
  }
  function onKeyDown(event){
    if(event.repeat)return;
    if(state.running&&state.inputMode==="keyboard"){
      if(event.code==="Escape"||event.code==="KeyP"){event.preventDefault();pauseGame("The run is paused and your score is kept. Resume when you're ready.");return;}
      if(event.code==="KeyR"&&state.ended)return;
    }
    if(state.inputMode!=="keyboard"||!state.running)return;
    const hand=handForKey(event.code);
    if(hand<0)return;
    event.preventDefault();
    state.keysDown.add(event.code);
    const direction=keyDirection(hand);
    if(direction&&direction!==state.keyCombo[hand]){state.keyCombo[hand]=direction;if(state.audio&&state.audio.state==="suspended")state.audio.resume().catch(()=>{});keyboardSlash(hand,direction);}
  }
  function onKeyUp(event){
    const hand=handForKey(event.code);
    if(hand<0)return;
    state.keysDown.delete(event.code);
    state.keyCombo[hand]=keyDirection(hand);
  }
  function animateKeyboardSabers(elapsed){
    for(let i=0;i<2;i++){
      const saber=stage.sabers[i],kb=state.keyboardSaber[i];if(!saber)continue;
      const homeX=i===0?-1.1:1.1,age=elapsed-kb.at,k=age<0||age>.34?0:Math.sin(Math.min(1,age/.34)*Math.PI);
      const strength=Math.min(1,1-Math.pow(1-k,2));
      const tx=homeX+(kb.x-homeX)*strength,ty=1.15+(kb.y-1.15)*strength,ta=(i===0?.3:-.3)+((kb.angle-(i===0?.3:-.3))*strength);
      saber.group.position.x+=(tx-saber.group.position.x)*.55;
      saber.group.position.y+=(ty-saber.group.position.y)*.55;
      saber.group.rotation.z+=(ta-saber.group.rotation.z)*.55;
    }
  }
  cameraButton.addEventListener("click",startCamera);
  keyboardButton.addEventListener("click",useKeyboard);
  window.addEventListener("keydown",onKeyDown);
  window.addEventListener("keyup",onKeyUp);
  window.addEventListener("blur",()=>{state.keysDown.clear();state.keyCombo={0:"",1:""};});
  mapBrowse.addEventListener("click",()=>{mapBrowser.hidden=!mapBrowser.hidden;mapBrowse.textContent=mapBrowser.hidden?"Browse songs":"Hide songs";if(!mapBrowser.hidden&&!mapResults.childElementCount)searchMaps();});
  mapSearch.addEventListener("submit",event=>{event.preventDefault();searchMaps(mapQuery.value);});
  mapQuery.addEventListener("input",()=>{clearTimeout(state.mapSearchTimer);state.mapSearchTimer=setTimeout(()=>searchMaps(mapQuery.value),350);});
  mapDifficulty.addEventListener("change",()=>{cancelMapLoad();state.loadedMap=null;state.loadedMapKey="";state.songStarted=false;state.pausedElapsed=0;});
  clearMapButton.addEventListener("click",()=>{cancelMapLoad();state.selectedMap=null;state.loadedMap=null;state.loadedMapKey="";state.songStarted=false;state.pausedElapsed=0;state.targets.forEach(removeTargetVisual);state.targets=[];displaySelectedMap();for(const item of mapResults.querySelectorAll(".map-result"))item.setAttribute("aria-pressed","false");mapStatus.textContent="Map cleared. Rhythm run uses the built-in practice track.";});
  for(const button of document.querySelectorAll("[data-game-mode]"))button.addEventListener("click",()=>{if(state.loadingMap)return;state.songStarted=false;state.pausedElapsed=0;state.mode=button.dataset.gameMode;for(const choice of document.querySelectorAll("[data-game-mode]"))choice.setAttribute("aria-pressed",String(choice===button));const keyMode=state.inputMode==="keyboard";document.querySelector("#title").textContent=state.mode==="test"?(keyMode?"Test your swings.":"Test your swings."):keyMode?"Ready when you are.":"Get in frame.";document.querySelector("#copy").textContent=state.mode==="test"?(keyMode?"Try eight arrow directions and glowing dots. Press the matching direction for arrows; any direction works for a dot — cyan is W A S D, pink is the arrow keys.":"Try eight arrow directions and glowing dots. Swing for arrows; poke forward through a dot from any angle."):keyMode?"Rhythm run is ready on your keyboard. Optionally pick a BeatSaver map, then start. Cyan left saber: W A S D. Pink right saber: arrow keys.":"Stand back so your shoulders and hands fit in view. Hold both hands near your chest while the camera calibrates.";updateStartButton();});
  startButton.addEventListener("click",startSong);
  pauseButton.addEventListener("click",()=>pauseGame());
  retryButton.addEventListener("click",startCamera);
  window.addEventListener("pagehide",()=>{state.disposed=true;state.cameraAttempt++;state.running=false;cancelAnimationFrame(state.gameRaf);clearInterval(state.songTimer);stopCamera();});
  if(!setupStage()){cameraButton.disabled=true;cameraCopy.textContent="This browser cannot create the 3D game view. Return to Game Yard and open this game in a browser with WebGL enabled.";}
  dialog.showModal();
})();
