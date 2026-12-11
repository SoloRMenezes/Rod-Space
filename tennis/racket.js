(function () {
  "use strict";
  window.prewarmTennisRooms?.();

  const joinScreen = document.getElementById("joinScreen");
  const racketScreen = document.getElementById("racketScreen");
  const joinError = document.getElementById("joinError");
  const inputRoom = document.getElementById("inputRoom");
  const inputName = document.getElementById("inputName");
  const btnJoin = document.getElementById("btnJoin");

  const btnCalibrate = document.getElementById("btnCalibrate");
  const racketPad = document.getElementById("racketPad");
  const racketVisual = document.getElementById("racketVisual");
  const feedbackToast = document.getElementById("feedbackToast");
  const gMeter = document.getElementById("gMeter");

  let ws = null;
  let mySlot = 1;
  let roomCode = "";
  let latencyMs = "--";
  let lastGameState = { phase: "idle", servingSlot: 1 };
  let wakeLock = null;

  // Motion sensor state
  let motionActive = false;
  let sensorSeen = false;
  let reconnectTimer = null;
  let lastJoinName = "";
  let lastSwingAt = 0;
  let swingTimeoutId = null;
  let toastTimeoutId = null;

  const SENS_LEVELS = [
    { label: "Sens: High", accelThresh: 7.5, gyroThresh: 155 },
    { label: "Sens: Med", accelThresh: 11.5, gyroThresh: 215 },
    { label: "Sens: Hard", accelThresh: 16.5, gyroThresh: 290 },
  ];
  let sensIdx = 1;

  // Gravity high-pass filter for devices without linear acceleration
  const grav = { x: 0, y: 0, z: 0, init: false };
  const orient = { beta: 45, gamma: 0, alpha: 0, zeroBeta: 45, zeroGamma: 0 };
  let calibratePending=true;
  let calibrationUntil=0;
  let permissionPending=false;
  let sensorTimer;
  const tilt=createTiltMovement({
    enabled:()=>racketScreen.classList.contains("active")&&ws?.confirmed&&ws.readyState===1&&!document.hidden,
    send:(dir,depth)=>sendWs({type:"move",dir,depth,joystick:true})
  });
  setInterval(()=>tilt.tick(),25);
  window.addEventListener("blur",()=>tilt.stop());
  window.addEventListener("pagehide",()=>tilt.stop());
  document.addEventListener("visibilitychange",()=>{if(document.hidden)tilt.stop();else tilt.calibrate()});


  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function showError(msg) {
    joinError.textContent = msg;
    joinError.style.display = "block";
  }

  function clearError() {
    joinError.style.display = "none";
  }

  function showToast(text, color = "#c6ff2b") {
    feedbackToast.textContent = text;
    feedbackToast.style.color = color;
    feedbackToast.classList.add("show");
    clearTimeout(toastTimeoutId);
    toastTimeoutId = setTimeout(() => feedbackToast.classList.remove("show"), 950);
  }

  function flashRacket(hand = "forehand", angle = 0) {
    racketPad.classList.add("flash");
    const swingDeg = (hand === "backhand" ? -55 : 55) + angle * 20;
    racketVisual.style.transform = `rotate(${swingDeg}deg) scale(1.12)`;
    clearTimeout(swingTimeoutId);
    swingTimeoutId = setTimeout(() => {
      racketPad.classList.remove("flash");
      racketVisual.style.transform = "rotate(0deg) scale(1)";
    }, 180);
  }

  function vibrate(pattern) {
    if (navigator.vibrate) {
      try {
        navigator.vibrate(pattern);
      } catch {}
    }
  }

  async function requestWakeLock() {
    if (!("wakeLock" in navigator)) return;
    try {
      wakeLock = await navigator.wakeLock.request("screen");
    } catch {}
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && racketScreen.classList.contains("active")) {
      requestWakeLock();
    }
  });

  function sendWs(payload) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function triggerSwing({ power, angle, spin, hand, kind }) {
    if(!ws?.confirmed||ws.readyState!==1||!racketScreen.classList.contains("active"))return;
    const now = performance.now();
    if (now - lastSwingAt < 250) return;
    lastSwingAt = now;
    tilt.suppress(300);

    const p = clamp(power, 0.4, 1.4);
    const a = clamp(angle, -1, 1);
    const s = clamp(spin, -1, 1);

    flashRacket(hand, a);
    vibrate(25);
    try{window.TennisAudio?.playHit(p * 0.75, "good", false)}catch{}

    sendWs({
      type: "swing",
      power: Number(p.toFixed(2)),
      angle: Number(a.toFixed(2)),
      spin: Number(s.toFixed(2)),
      hand: hand || "forehand",
      kind: kind || "groundstroke",
      ts: Date.now(),
    });
  }

  function updateServeUi(st) {
    if(!st)return;
    const wasPaused=lastGameState.paused;
    if(st.revision!=null&&lastGameState.revision!=null&&st.revision<lastGameState.revision)return;
    lastGameState=st;
    if(st.paused){
      tilt.stop();
      if(!wasPaused)showToast("Match paused");
    }else if(wasPaused){
      showToast("Match resumed");
    }
  }

  function connectRoom(code, name) {
    clearError();
    if (ws && (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN)) return;
    clearTimeout(reconnectTimer);
    lastGameState={phase:'idle'};
    lastJoinName = name || lastJoinName;
    roomCode = code.trim().toUpperCase();
    if (!/^[A-Z2-9]{6}$/.test(roomCode)) {
      showError("Enter the six-character room code from the court.");
      return;
    }

    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const qs = `role=racket&room=${encodeURIComponent(roomCode)}&name=${encodeURIComponent(lastJoinName || "Player")}&slot=${racketScreen.classList.contains("active") ? mySlot : "auto"}`;
    btnJoin.disabled=true;btnJoin.textContent="Connecting…";document.getElementById("joinStatus").textContent="Looking for online room…";
    ws = new TennisSocket(`${proto}//${window.location.host}/ws?${qs}`);

    ws.onmessage = (ev) => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }

      if(msg.type==="connection_status"){document.getElementById("joinStatus").textContent=msg.message;return;}
      if (msg.type === "error") {
        btnJoin.disabled=false;btnJoin.textContent="Retry connection";document.getElementById("joinStatus").textContent="Not connected";
        showError(msg.message || "Could not join room.");
        if (racketScreen.classList.contains("active")) { racketScreen.classList.remove("active"); joinScreen.style.display = ""; }
        return;
      }

      if (msg.type === "joined") {
        btnJoin.disabled=false;btnJoin.textContent="Connect racket";
        const firstJoin=!racketScreen.classList.contains("active");
        mySlot = msg.slot;
        lastJoinName = msg.name || lastJoinName;
        const playerColor = mySlot === 1 ? "#2be4ff" : "#ff6b4a";
        document.documentElement.style.setProperty("--player", playerColor);

        joinScreen.style.display = "none";
        racketScreen.classList.add("active");
        if(firstJoin)tilt.calibrate();
        sendWs({type:"move",dir:0,depth:0,joystick:true});
        requestWakeLock();
        if(!sensorSeen)showToast("Tap Recalibrate to enable motion");
        else if(firstJoin)showToast("Tilt to move");
        if (msg.state) updateServeUi(msg.state);
      } else if (msg.type === "state") {
        updateServeUi(msg);
      } else if (msg.type === "feedback") {
        if (msg.event === "perfect") {
          showToast(`PERFECT! ${msg.speedKmh || ""} KM/H`, "#ffd166");
          vibrate([20, 30, 55]);
        } else if (msg.event === "hit") {
          showToast(`${msg.speedKmh || ""} KM/H`, "#c6ff2b");
        } else if (msg.event === "point_won") {
          showToast(`POINT WON! (${msg.reason || ""})`, "#4ade80");
          vibrate([45, 40, 80]);
        } else if (msg.event === "point_lost") {
          showToast(msg.reason || "POINT LOST", "#fb7185");
        } else if (msg.event === "match_won") {
          showToast("🏆 MATCH WINNER!", "#ffd166");
          vibrate([80, 50, 80, 50, 140]);
        }
      } else if (msg.type === "pong") {
        latencyMs = Math.max(1, Math.round(performance.now() - msg.t));
        if(msg.state)updateServeUi(msg.state);

      } else if (msg.type === "host_disconnected") {
        showToast("Host disconnected", "#fb7185");
      }
    };

    ws.onclose = () => {
      tilt.stop();
      btnJoin.disabled=false;btnJoin.textContent="Retry connection";
      if (racketScreen.classList.contains("active")) {
        showToast("Reconnecting…");
        reconnectTimer = setTimeout(() => {
          if (!ws || ws.readyState === WebSocket.CLOSED) {
            connectRoom(roomCode, lastJoinName);
          }
        }, 1600);
      }
    };
  }

  async function enableMotionSensors(){
    if(permissionPending)return;
    if(!window.isSecureContext||typeof DeviceMotionEvent==="undefined"){
      showToast("Motion sensors require a supported phone and HTTPS","#fbbf24");
      return;
    }
    permissionPending=true;
    try{
      const motion=typeof DeviceMotionEvent.requestPermission==="function"?DeviceMotionEvent.requestPermission():Promise.resolve("granted");
      const orientation=typeof DeviceOrientationEvent!=="undefined"&&typeof DeviceOrientationEvent.requestPermission==="function"?DeviceOrientationEvent.requestPermission().catch(()=>null):Promise.resolve(null);
      const [result]=await Promise.all([motion,orientation]);
      if(result!=="granted"){showToast("Motion permission denied","#fb7185");return;}
      if(!motionActive){
        window.addEventListener("devicemotion",onDeviceMotion);
        window.addEventListener("deviceorientation",onDeviceOrientation);
        motionActive=true;
      }
      clearTimeout(sensorTimer);
      sensorTimer=setTimeout(()=>{if(!sensorSeen)showToast("No motion data. Check sensor permissions.","#fbbf24")},2500);
    }catch{showToast("Motion permission unavailable","#fb7185")}
    finally{permissionPending=false;}
  }

  function recalibrate(){
    tilt.calibrate();
    orient.zeroBeta=orient.beta;orient.zeroGamma=orient.gamma;
    calibratePending=true;calibrationUntil=performance.now()+500;
    grav.init=false;gMeter.style.height="0%";
    gMeter.parentElement.setAttribute("aria-valuenow","0");
    racketVisual.style.transform="none";
    if(sensorSeen){showToast("Recalibrated");vibrate(20);}
    else enableMotionSensors();
  }

  function onDeviceOrientation(e) {
    if (e.beta == null || e.gamma == null) return;
    orient.beta = e.beta;
    orient.gamma = e.gamma;
    orient.alpha = e.alpha || 0;
    const screenAngle=screen.orientation?.angle ?? window.orientation ?? 0;
    tilt.sample(e.beta,e.gamma,screenAngle);
    if(calibratePending){orient.zeroBeta=orient.beta;orient.zeroGamma=orient.gamma;calibratePending=false;}

    const relGamma = clamp((orient.gamma - orient.zeroGamma) / 45, -1, 1);
    const relBeta = clamp((orient.beta - orient.zeroBeta) / 45, -1, 1);

    // Subtle visual tilt when not mid-swing
    if (performance.now() - lastSwingAt > 240) {
      racketVisual.style.transform = `rotate(${relGamma * 28}deg) perspective(500px) rotateX(${relBeta * 18}deg)`;
    }

  }

  function onDeviceMotion(e) {
    if (e.acceleration?.x == null && e.accelerationIncludingGravity?.x == null && e.rotationRate?.alpha == null) return;
    tilt.sensorAlive();
    if (!sensorSeen) { sensorSeen = true; clearTimeout(sensorTimer); calibrationUntil=performance.now()+500; if(racketScreen.classList.contains("active"))showToast("Motion ready"); }
    let ax = 0, ay = 0, az = 0;
    const acc = e.acceleration;
    if (acc && acc.x != null) {
      ax = acc.x;
      ay = acc.y || 0;
      az = acc.z || 0;
    } else if (e.accelerationIncludingGravity && e.accelerationIncludingGravity.x != null) {
      const raw = e.accelerationIncludingGravity;
      if (!grav.init) {
        grav.x = raw.x;
        grav.y = raw.y || 0;
        grav.z = raw.z || 0;
        grav.init = true;
      }
      const alpha = 0.82;
      grav.x = alpha * grav.x + (1 - alpha) * raw.x;
      grav.y = alpha * grav.y + (1 - alpha) * (raw.y || 0);
      grav.z = alpha * grav.z + (1 - alpha) * (raw.z || 0);
      ax = raw.x - grav.x;
      ay = (raw.y || 0) - grav.y;
      az = (raw.z || 0) - grav.z;
    }

    const linMag = Math.hypot(ax, ay, az);
    const rot = e.rotationRate || {};
    const rx = rot.alpha || 0;
    const ry = rot.beta || 0;
    const rz = rot.gamma || 0;
    const gyroMag = Math.hypot(rx, ry, rz);

    const sens = SENS_LEVELS[sensIdx];
    const meterPct = clamp(Math.max(linMag / (sens.accelThresh * 1.9), gyroMag / (sens.gyroThresh * 1.9)) * 100, 4, 100);
    gMeter.style.height = `${meterPct}%`;
    gMeter.parentElement.setAttribute("aria-valuenow",String(Math.round(meterPct)));

    const now = performance.now();
    if (now < calibrationUntil || now - lastSwingAt < 270) return;

    const triggered = linMag > sens.accelThresh || gyroMag > sens.gyroThresh;
    if (!triggered) return;

    const powerNorm = Math.max(linMag / sens.accelThresh, gyroMag / sens.gyroThresh);
    const power = clamp(0.65 + (powerNorm - 1) * 0.48, 0.65, 1.38);

    // Infer forehand vs backhand & lateral aim from horizontal swing axis
    const lateralSignal = Math.abs(rx) > Math.abs(rz) ? rx / 260 : ax / 14;
    const hand = lateralSignal < -0.15 ? "backhand" : "forehand";
    const wristRoll = clamp((orient.gamma - orient.zeroGamma) / 40, -1, 1);
    const angle = clamp(wristRoll * 0.75 + clamp(lateralSignal * 0.35, -0.5, 0.5), -1, 1);
    const spin = clamp((orient.beta - orient.zeroBeta) / 45, -0.8, 0.9);

    triggerSwing({
      power,
      angle,
      spin,
      hand,
      kind: lastGameState.phase === "awaiting_serve" || lastGameState.phase === "toss" ? "serve" : "groundstroke",
    });
  }

  btnJoin.addEventListener("click", () => {
    window.TennisAudio?.ensureContext();
    if(/^[A-Z2-9]{6}$/.test(inputRoom.value.trim().toUpperCase())&&!motionActive)enableMotionSensors();
    connectRoom(inputRoom.value,inputName.value);
  });
  inputRoom.addEventListener("keydown",e=>{if(e.key==="Enter")btnJoin.click()});
  btnCalibrate.addEventListener("click",recalibrate);

  // Auto-join if ?room=XXXX in URL
  const params = new URLSearchParams(window.location.search);
  const urlRoom = (params.get("room") || "").trim().toUpperCase();
  if (urlRoom) {
    inputRoom.value = urlRoom;
    inputName.focus();
  }
})();
