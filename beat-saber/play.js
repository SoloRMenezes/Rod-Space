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
  const BPM = 105, BEAT = 60 / BPM, SPACING = BEAT * 1.45, TRAVEL = 19 / 6, LEAD_IN = 6 * BEAT, NOTE_COUNT = 22, DURATION = LEAD_IN + NOTE_COUNT * SPACING;
  const MAP_LEAD_IN = TRAVEL + .85;
  const state = { running:false, ended:false, disposed:false, cameraAttempt:0, songStarted:false, pausedElapsed:0, lastPoseAt:0, landmarker:null, stream:null, visionRaf:0, gameRaf:0, lastInference:0, lastFrame:-1, hands:[], targets:[], score:0, combo:0, misses:0, startedAt:0, audio:null, audioStartAt:0, nextMusicBeat:0, wakeLock:null, songTime:0, mode:"song", lastPoke:[0,0], selectedMap:null, loadedMap:null, loadedMapKey:"", mapCursor:0, mapSearchAbort:null, mapSearchTimer:0, audioSource:null, loadingMap:false };

  const T = window.THREE, canvas = document.querySelector("#stage");
  let renderer = null, scene = null, camera = null, clock = null, lane = null, sabers = [];
  const makeMat = (color, emissive=color) => new T.MeshStandardMaterial({ color, emissive, emissiveIntensity:1.6, roughness:.25, metalness:.16 });
  const materials = { cyan:makeMat(0x66eaff,0x178aa8), pink:makeMat(0xff579d,0x981845), floor:new T.MeshStandardMaterial({color:0x12263a,roughness:.72}), white:makeMat(0xf6f2df,0x596875) };
  const noteGeo = new T.BoxGeometry(.78,.78,.62);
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
    sabers = [makeSaber(materials.cyan),makeSaber(materials.pink)];
    sabers.forEach(s=>{scene.add(s.group);stage.sabers.push(s);});
    new ResizeObserver(resize).observe(canvas); resize();
    document.addEventListener("visibilitychange",()=>{ if(document.hidden && state.running) pauseGame("Game paused while this tab was hidden."); else if(!document.hidden) render(); });
    canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();pauseGame("Graphics paused. Return to this tab to reconnect.");});
    render();
    return true;
  }
  function makeSaber(material){
    const group=new T.Group(), handle=new T.Mesh(new T.CylinderGeometry(.065,.08,.56,10),materials.white), blade=new T.Mesh(new T.CylinderGeometry(.035,.07,1.55,10),material);
    handle.position.y=-.37;blade.position.y=.6;group.add(handle,blade);return {group,blade};
  }
  function resize(){if(!renderer||!canvas.clientWidth)return;renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);camera.aspect=canvas.clientWidth/canvas.clientHeight;camera.updateProjectionMatrix();render();}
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
    button.addEventListener("click",()=>{state.selectedMap=map;state.loadedMap=null;state.loadedMapKey="";state.songStarted=false;state.pausedElapsed=0;state.mode="song";document.querySelectorAll("[data-game-mode]").forEach(choice=>choice.setAttribute("aria-pressed",String(choice.dataset.gameMode==="song")));displaySelectedMap();for(const item of mapResults.querySelectorAll(".map-result"))item.setAttribute("aria-pressed",String(item===button));mapStatus.textContent="Selected from BeatSaver. The map and audio download only when you start.";});
    return button;
  }
  async function searchMaps(query=""){
    state.mapSearchAbort?.abort();state.mapSearchAbort=new AbortController();mapStatus.textContent="Searching BeatSaver…";mapResults.replaceChildren();
    try{
      const maps=await BeatSaver.browse(query,state.mapSearchAbort.signal);
      if(state.mapSearchAbort.signal.aborted)return;
      const playable=maps.filter(map=>BeatSaver.difficulties(map).length);
      mapResults.replaceChildren(...playable.map(mapResultButton));
      mapStatus.textContent=playable.length?`${playable.length} playable maps · supplied by BeatSaver`:`No supported Standard maps found${query?". Try another search.":" yet."}`;
    }catch(error){if(error.name!=="AbortError")mapStatus.textContent=error.message||"Could not reach BeatSaver. Check your connection and try again.";}
  }

  function makeTarget(index, startTime){
    const hand=index%2, kind=state.mode==="test"&&index%5===4?"dot":"arrow", direction=Core.DIRECTIONS[(index*7+Math.floor(index/3))%Core.DIRECTIONS.length], laneIndex=(index*3+1)%4;
    const material=hand===0?materials.cyan:materials.pink;
    const mesh=new T.Mesh(kind==="dot"?new T.SphereGeometry(.38,18,14):noteGeo,material);
    mesh.position.set(-2.2+laneIndex*1.46, .95+(index%3)*.84, -19);
    mesh.userData.rhythmTarget=true;
    const arrow=kind==="dot"?new T.Mesh(new T.SphereGeometry(.13,12,10),materials.white):arrowMesh(direction,material);arrow.userData.rhythmTarget=true;arrow.position.copy(mesh.position);arrow.position.z+=.33;
    scene.add(mesh,arrow);
    const target={hand,direction,kind,time:startTime+(state.mode==="test"?1.8:LEAD_IN)+(index+1)*(state.mode==="test"?.95:SPACING),mesh,arrow,scored:false};state.targets.push(target);
  }
  function makeMapTarget(note){
    const material=note.hand===0?materials.cyan:materials.pink;
    const mesh=new T.Mesh(note.kind==="dot"?new T.SphereGeometry(.38,18,14):noteGeo,material);
    mesh.position.set(-2.2+note.lane*1.46,.65+note.row*.82,-19);mesh.userData.rhythmTarget=true;
    const arrow=note.kind==="dot"?new T.Mesh(new T.SphereGeometry(.13,12,10),materials.white):arrowMesh(note.direction,material);arrow.userData.rhythmTarget=true;arrow.position.copy(mesh.position);arrow.position.z+=.34;
    scene.add(mesh,arrow);state.targets.push({hand:note.hand,direction:note.direction,kind:note.kind,time:MAP_LEAD_IN+note.time,mesh,arrow,scored:false});
  }
  function removeTargetVisual(target){
    if(target.mesh){scene.remove(target.mesh);if(target.mesh.geometry!==noteGeo)target.mesh.geometry.dispose();}
    if(target.arrow){scene.remove(target.arrow);target.arrow.traverse?.(part=>{if(part.geometry)part.geometry.dispose();});}
    target.mesh=null;target.arrow=null;
  }
  function arrowMesh(direction, material){
    const group=new T.Group(), line=new T.Mesh(new T.BoxGeometry(.11,.45,.045),material), head=new T.Mesh(new T.ConeGeometry(.18,.22,4),material);
    if(direction==="left"||direction==="right"){line.rotation.z=Math.PI/2;head.rotation.z=direction==="left"?Math.PI/2:-Math.PI/2;}
    else head.rotation.z=direction==="up"?0:Math.PI;
    head.position.y=direction==="down"?-.29:.29;group.add(line,head);return group;
  }

  async function createLandmarker(){
    const api=await import(moduleUrl), vision=await api.FilesetResolver.forVisionTasks(wasmUrl);
    const options={runningMode:"VIDEO",numPoses:1,minPoseDetectionConfidence:.45,minPosePresenceConfidence:.45,minTrackingConfidence:.45,baseOptions:{modelAssetPath:modelUrl,delegate:"GPU"}};
    try{return await api.PoseLandmarker.createFromOptions(vision,options);}catch{options.baseOptions={modelAssetPath:modelUrl};return api.PoseLandmarker.createFromOptions(vision,options);}
  }
  function newHand(){return {sumX:0,sumY:0,count:0,baseX:0,baseY:0,x:0,y:0,px:null,py:null,ptime:0,frames:0,last:0,ready:false};}
  function point(landmark){
    const vw=video.clientWidth||640,vh=video.clientHeight||480,sw=video.videoWidth||640,sh=video.videoHeight||480;
    const scale=Math.max(vw/sw,vh/sh),cropX=(vw-sw*scale)/2,cropY=(vh-sh*scale)/2,x=landmark.x*sw*scale+cropX;
    return {x:(vw-x)/vw,y:(landmark.y*sh*scale+cropY)/vh};
  }
  function processPose(result,now){
    const pose=result.landmarks?.[0];
    if(!pose){if(state.running&&now-state.lastPoseAt>500)pauseGame("I lost track of you. Step into frame, then reconnect the camera.");return;}
    const a=pose[11],b=pose[12],wrists=[pose[15],pose[16]];
    if(!a||!b||Math.min(a.visibility??1,b.visibility??1)<.4||wrists.some(w=>!w||(w.visibility??1)<.3))return;
    const pa=point(a),pb=point(b),center={x:(pa.x+pb.x)/2,y:(pa.y+pb.y)/2},width=Math.max(.04,Math.abs(pa.x-pb.x));
    for(let i=0;i<2;i++){
      const p=point(wrists[i]),elbow=point(pose[i===0?13:14]),h=state.hands[i],rawX=(p.x-center.x)/width,rawY=(center.y-p.y)/width;
      if(!h.ready){h.sumX+=rawX;h.sumY+=rawY;h.count++;if(h.count>=20){h.baseX=h.sumX/h.count;h.baseY=h.sumY/h.count;h.ready=true;}continue;}
      const x=rawX-h.baseX,y=rawY-h.baseY,alpha=.35;h.x+=(x-h.x)*alpha;h.y+=(y-h.y)*alpha;
      const saber=stage.sabers[i];saber.group.position.set((p.x-.5)*8,Math.max(.7,3.25-p.y*4),4.3);saber.group.rotation.z=Math.atan2(-(p.y-elbow.y),p.x-elbow.x)-Math.PI/2;
      drawTracking(pose);
      if(h.px!==null&&state.running){
        const dt=Math.max(.016,Math.min(.12,(now-h.ptime)/1000)),speed=Math.hypot(x-h.px,y-h.py)/dt;
        h.frames=speed>1.35?h.frames+1:Math.max(0,h.frames-1);
        const shoulder=point(pose[i===0?11:12]),isPoke=Math.hypot(p.x-shoulder.x,p.y-shoulder.y)>Math.hypot(elbow.x-shoulder.x,elbow.y-shoulder.y)*1.28;
        if(state.mode==="test"&&isPoke&&state.lastPoke[i]===0&&now-h.last>420){onSlash(i,"poke",now);state.lastPoke[i]=now;}
        if(!isPoke)state.lastPoke[i]=0;
        if(h.frames>=3&&now-h.last>420){const direction=Core.classifyDirection(x-h.px,y-h.py);if(direction)onSlash(i,direction,now);h.frames=0;h.last=now;}
      }
      h.px=x;h.py=y;h.ptime=now;
    }
    state.lastPoseAt=now;
    const ready=state.hands.every(h=>h.ready);
    readyLabel.dataset.ready=String(ready);readyLabel.textContent=ready?"Both hands ready — wrists become your sabers":"Hold both hands near your chest to calibrate";
    startButton.disabled=!ready;
    if(ready&&state.stream&&!state.running){startButton.hidden=false;startButton.textContent=state.mode==="test"?"Start test":state.ended?"Play again":state.songStarted?"Resume song":"Start song";}
    if(ready&&state.stream&&!state.running)startButton.hidden=false;
    if(ready&&state.stream&&!state.running){cameraCopy.textContent="Both sabers are ready. Keep your arms clear and start the song.";}
  }
  function drawTracking(pose){
    const canvas=document.querySelector("#trackingOverlay"),ctx=canvas?.getContext("2d");if(!ctx)return;
    const w=canvas.width=video.videoWidth||640,h=canvas.height=video.videoHeight||480;ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(w,0);ctx.scale(-1,1);
    ctx.lineWidth=7;ctx.lineCap="round";ctx.strokeStyle="#d0f2df";
    for(const [a,b] of [[11,13],[13,15],[12,14],[14,16],[11,12]]){const p=pose[a],q=pose[b];if(p&&q){ctx.beginPath();ctx.moveTo(p.x*w,p.y*h);ctx.lineTo(q.x*w,q.y*h);ctx.stroke();}}
    for(const [i,index] of [15,16].entries()){const p=pose[index];if(p){ctx.fillStyle=i===0?"#62e8ff":"#ff4e9a";ctx.beginPath();ctx.arc(p.x*w,p.y*h,11,0,Math.PI*2);ctx.fill();}}
    ctx.restore();
  }
  function onSlash(hand,direction,now){
    const elapsed=(now-state.startedAt)/1000;
    let best=null,bestDelta=Infinity;
    for(const target of state.targets){if(target.scored||(direction==="poke"&&target.kind!=="dot"))continue;const delta=Math.abs(target.time-elapsed);if(delta<bestDelta){best=target;bestDelta=delta;}}
    if(!best||bestDelta>.48){state.combo=0;state.misses++;setFeedback("Miss — catch the next beat");}
    else {
      best.scored=true;removeTargetVisual(best);
      const outcome=Core.judgeTarget(best,{hand,direction,time:elapsed});
      if(outcome==="hit"){state.score+=100+Math.min(100,state.combo*5);state.combo++;setFeedback(["Nice cut","On beat","Clean slice","Keep it going"][state.combo%4]);playTone(hand===0?660:440,.09,"sine");}
      else {state.combo=0;state.misses++;setFeedback(outcome==="wrong-hand"?"Wrong saber color":"Match the arrow direction");}
    }
    setText("#score",state.score);setText("#combo",state.combo);setText("#misses",state.misses);
  }

  function ensureAudio(){
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw new Error("Audio is unavailable");
    state.audio ||= new AC();return state.audio.resume();
  }
  function stopTrack(){if(state.audioSource){try{state.audioSource.stop();}catch{}state.audioSource.disconnect();state.audioSource=null;}}
  function startTrack(elapsed=0){
    if(!state.loadedMap||!state.audio)return;
    stopTrack();const source=state.audio.createBufferSource();source.buffer=state.loadedMap.audio;source.connect(state.audio.destination);
    const untilStart=Math.max(0,MAP_LEAD_IN-elapsed),offset=Math.max(0,elapsed-MAP_LEAD_IN);
    if(offset>=source.buffer.duration)return;
    source.start(state.audio.currentTime+untilStart,offset);state.audioSource=source;
  }
  function playTone(freq,duration=.12,type="sine",when=0){
    if(!state.audio)return;const ctx=state.audio,osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=type;osc.frequency.value=freq;gain.gain.setValueAtTime(.0001,ctx.currentTime+when);gain.gain.exponentialRampToValueAtTime(.07,ctx.currentTime+when+.012);gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+when+duration);osc.connect(gain);gain.connect(ctx.destination);osc.start(ctx.currentTime+when);osc.stop(ctx.currentTime+when+duration+.02);
  }
  function musicBeat(beat,when=0){const root=[110,98,123,82][Math.floor(beat/4)%4];playTone(root,.2,"triangle",when);playTone(root*2,.14,"sine",when+.02);playTone(880,.035,"square",when);if(beat%4===0)playTone(55,.17,"sine",when);else if(beat%4===2)playTone(146,.09,"square",when);}
  function scheduleMusic(){
    if(!state.running||!state.audio||(state.mode==="song"&&state.loadedMap&&state.selectedMap&&state.loadedMapKey===mapKey()))return;
    const elapsed=(performance.now()-state.startedAt)/1000,now=state.audio.currentTime;
    const dueBeat=Math.ceil(Math.max(0,elapsed)/BEAT);
    state.nextMusicBeat=Math.max(state.nextMusicBeat,dueBeat);
    while(state.audioStartAt+state.nextMusicBeat*BEAT<=now+.12){
      const when=Math.max(0,state.audioStartAt+state.nextMusicBeat*BEAT-now);
      musicBeat(state.nextMusicBeat,when);state.nextMusicBeat++;
    }
  }
  async function startSong(){
    if(!state.hands.every(h=>h.ready))return;
    if(state.mode==="song"&&state.selectedMap&&state.loadedMapKey!==mapKey()){
      if(state.loadingMap)return;state.loadingMap=true;startButton.disabled=true;startButton.textContent="Loading song map…";cameraCopy.textContent="Downloading the map and audio directly from BeatSaver…";setFeedback("Loading BeatSaver map");
      try{await ensureAudio();state.loadedMap=await BeatSaver.load(state.selectedMap,mapDifficulty.value,state.audio);state.loadedMapKey=mapKey();}
      catch(error){state.loadedMap=null;cameraCopy.textContent=error.message||"Could not load this BeatSaver map.";startButton.disabled=false;startButton.textContent="Try map again";mapStatus.textContent=error.message||"Could not load the map.";state.loadingMap=false;return;}
      state.loadingMap=false;startButton.disabled=false;
    }
    const resume=state.songStarted&&!state.ended;
    state.running=true;state.startedAt=performance.now()-(resume?state.pausedElapsed*1000:0);state.songTime=resume?state.pausedElapsed:0;state.hands.forEach(h=>{h.px=null;h.py=null;});
    if(!resume){state.targets=[];scene.children.filter(c=>c.userData?.rhythmTarget).forEach(c=>scene.remove(c));state.mapCursor=0;state.score=0;state.combo=0;state.misses=0;setText("#score",0);setText("#combo",0);setText("#misses",0);state.songStarted=true;}
    state.ended=false;startButton.hidden=true;cameraButton.hidden=true;pauseButton.disabled=false;dialog.close();retryButton.hidden=true;preview.hidden=false;
    try {
      await ensureAudio();if(!state.running)return;
      const elapsed=(performance.now()-state.startedAt)/1000;
      if(state.mode==="song"&&state.loadedMap&&state.loadedMapKey===mapKey())startTrack(elapsed);
      else {state.audioStartAt=state.audio.currentTime-elapsed;state.nextMusicBeat=Math.ceil(Math.max(0,elapsed)/BEAT);scheduleMusic();state.songTimer=window.setInterval(scheduleMusic,25);}
    } catch { pauseGame("Audio is unavailable. Enable browser audio, then reconnect to resume.");return; }
    if(navigator.wakeLock?.request)navigator.wakeLock.request("screen").then(lock=>{state.wakeLock=lock;}).catch(()=>{});
    setFeedback(state.loadedMap?`${state.loadedMap.title} · ${state.loadedMap.artist}`:"Follow the arrows. Cyan is your left hand; pink is your right.");
    state.gameRaf=requestAnimationFrame(animate);
  }
  function animate(now){
    if(!state.running)return;
    const elapsed=(now-state.startedAt)/1000;
    const travel=state.mode==="test"?TRAVEL*.72:TRAVEL,spacing=state.mode==="test"?.95:SPACING,lead=state.mode==="test"?1.8:LEAD_IN;
    const mapRun=state.mode==="song"&&state.loadedMap&&state.selectedMap&&state.loadedMapKey===mapKey();
    if(mapRun){while(state.mapCursor<state.loadedMap.chart.length&&state.loadedMap.chart[state.mapCursor].time+MAP_LEAD_IN-travel<=elapsed){makeMapTarget(state.loadedMap.chart[state.mapCursor++]);}}
    else {const desired=Math.min(NOTE_COUNT,Math.max(0,Math.floor((elapsed-lead+travel)/spacing)));while(state.targets.length<desired&&state.targets.length<24)makeTarget(state.targets.length,state.startedAt);}
    for(const t of state.targets){if(t.scored)continue;const progress=elapsed-(t.time-travel);t.mesh.position.z=-19+progress*6;t.arrow.position.copy(t.mesh.position);t.arrow.position.z+=.34;if(elapsed>t.time+.5){t.scored=true;removeTargetVisual(t);state.combo=0;state.misses++;setText("#combo",0);setText("#misses",state.misses);setFeedback("Missed beat — stay with the rhythm");}}
    const duration=mapRun?MAP_LEAD_IN+state.loadedMap.duration:(state.mode==="test"?30:DURATION);
    if(elapsed>=duration){finishSong();return;}
    state.gameRaf=requestAnimationFrame(animate);
    renderer.render(scene,camera);
  }
  function finishSong(){state.running=false;state.ended=true;state.songStarted=false;state.pausedElapsed=0;stopTrack();cancelAnimationFrame(state.gameRaf);clearInterval(state.songTimer);pauseButton.disabled=true;stopCamera();cameraButton.hidden=false;cameraButton.disabled=false;cameraButton.textContent="Reconnect camera";setFeedback(`Run complete · ${state.score} points · ${state.misses} misses`);dialog.showModal();document.querySelector("#title").textContent="Run it back?";document.querySelector("#copy").textContent=state.mode==="song"&&state.loadedMap?`${state.loadedMap.title} · ${state.loadedMap.mapper}. Try again and beat your score.`:"The track is yours. Try to beat your score and keep the combo alive.";startButton.hidden=false;startButton.disabled=true;startButton.textContent=state.mode==="test"?"Run test again":"Play again";}

  async function stopCamera(){cancelAnimationFrame(state.visionRaf);state.visionRaf=0;state.landmarker?.close();state.landmarker=null;if(state.stream){state.stream.getTracks().forEach(t=>t.stop());state.stream=null;}video.pause();video.srcObject=null;preview.hidden=true;if(state.wakeLock){state.wakeLock.release().catch(()=>{});state.wakeLock=null;}}
  function showSetup(title,copy){document.querySelector("#title").textContent=title;document.querySelector("#copy").textContent=copy;if(!dialog.open)dialog.showModal();}
  async function cameraFailure(error){if(state.running){state.pausedElapsed=(performance.now()-state.startedAt)/1000;state.songStarted=true;}state.running=false;stopTrack();cancelAnimationFrame(state.gameRaf);clearInterval(state.songTimer);await stopCamera();pauseButton.disabled=true;cameraButton.hidden=false;cameraButton.disabled=false;cameraButton.textContent="Try camera again";startButton.hidden=true;retryButton.hidden=true;
    if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)cameraCopy.textContent="Camera access needs HTTPS or the installed Mac app. Reopen Game Yard, then try again.";
    else if(error?.name==="NotAllowedError"||error?.name==="SecurityError")cameraCopy.textContent="Camera access was blocked. Allow the camera in this site’s permissions, then try again.";
    else cameraCopy.textContent="The camera could not start. Check that it is connected and try again.";
    showSetup("Camera paused.","Your camera is off. Check the message below, then try again.");setFeedback("Camera is off");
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
      cameraCopy.textContent="Loading the on-device pose tracker…";const landmarker=await createLandmarker();if(state.disposed||attempt!==state.cameraAttempt){landmarker.close();await stopCamera();return;}state.landmarker=landmarker;state.hands=[newHand(),newHand()];state.lastInference=0;state.lastFrame=-1;cameraButton.hidden=true;cameraButton.disabled=false;pauseButton.disabled=false;setFeedback("Hold both hands near your chest to calibrate");
      const loop=now=>{if(!state.stream||document.hidden)return;if(now-state.lastInference>=1000/24&&video.readyState>=2&&video.currentTime!==state.lastFrame){state.lastInference=now;state.lastFrame=video.currentTime;try{const result=state.landmarker.detectForVideo(video,Math.floor(now));processPose(result,performance.now());}catch(e){cameraFailure(e);return;}}state.visionRaf=requestAnimationFrame(loop);};state.visionRaf=requestAnimationFrame(loop);
    }catch(error){if(!state.disposed&&attempt===state.cameraAttempt)cameraFailure(error);}
  }
  async function pauseGame(message="Paused. Your camera is off."){
    if(state.running){state.pausedElapsed=(performance.now()-state.startedAt)/1000;state.songStarted=true;}
    state.running=false;stopTrack();cancelAnimationFrame(state.gameRaf);clearInterval(state.songTimer);pauseButton.disabled=true;await stopCamera();cameraButton.hidden=false;cameraButton.disabled=false;cameraButton.textContent="Reconnect camera";startButton.hidden=true;startButton.disabled=true;showSetup("Take a breath.",message);cameraCopy.textContent="The camera has stopped. Reconnect it to continue.";setFeedback("Paused · camera off");
  }

  cameraButton.addEventListener("click",startCamera);
  mapBrowse.addEventListener("click",()=>{mapBrowser.hidden=!mapBrowser.hidden;mapBrowse.textContent=mapBrowser.hidden?"Browse songs":"Hide songs";if(!mapBrowser.hidden&&!mapResults.childElementCount)searchMaps();});
  mapSearch.addEventListener("submit",event=>{event.preventDefault();searchMaps(mapQuery.value);});
  mapQuery.addEventListener("input",()=>{clearTimeout(state.mapSearchTimer);state.mapSearchTimer=setTimeout(()=>searchMaps(mapQuery.value),350);});
  mapDifficulty.addEventListener("change",()=>{state.loadedMap=null;state.loadedMapKey="";state.songStarted=false;state.pausedElapsed=0;});
  clearMapButton.addEventListener("click",()=>{state.selectedMap=null;state.loadedMap=null;state.loadedMapKey="";state.songStarted=false;state.pausedElapsed=0;state.targets=[];displaySelectedMap();for(const item of mapResults.querySelectorAll(".map-result"))item.setAttribute("aria-pressed","false");mapStatus.textContent="Map cleared. Rhythm run uses the built-in practice track.";});
  for(const button of document.querySelectorAll("[data-game-mode]"))button.addEventListener("click",()=>{state.mode=button.dataset.gameMode;for(const choice of document.querySelectorAll("[data-game-mode]"))choice.setAttribute("aria-pressed",String(choice===button));document.querySelector("#title").textContent=state.mode==="test"?"Test your swings.":"Get in frame.";document.querySelector("#copy").textContent=state.mode==="test"?"Try eight arrow directions and glowing dots. Swing for arrows; poke forward through a dot from any angle.":"Stand back so your shoulders and hands fit in view. Hold both hands near your chest while the camera calibrates.";});
  startButton.addEventListener("click",startSong);
  pauseButton.addEventListener("click",()=>pauseGame());
  retryButton.addEventListener("click",startCamera);
  window.addEventListener("pagehide",()=>{state.disposed=true;state.cameraAttempt++;state.running=false;cancelAnimationFrame(state.gameRaf);clearInterval(state.songTimer);stopCamera();});
  if(!T||!Core){setFeedback("This game could not load. Return to Game Yard and try again.");return;}
  if(!setupStage()){cameraButton.disabled=true;cameraCopy.textContent="This browser cannot create the 3D game view. Return to Game Yard and open this game in a browser with WebGL enabled.";}
  dialog.showModal();
})();
