(function () {
  "use strict";

  const joinScreen = document.getElementById("joinScreen");
  const racketScreen = document.getElementById("racketScreen");
  const joinError = document.getElementById("joinError");
  const inputRoom = document.getElementById("inputRoom");
  const inputName = document.getElementById("inputName");
  const btnJoin = document.getElementById("btnJoin");

  const playerTitle = document.getElementById("playerTitle");
  const connMeta = document.getElementById("connMeta");
  const miniScore = document.getElementById("miniScore");
  const miniGames = document.getElementById("miniGames");
  const serveBanner = document.getElementById("serveBanner");
  const httpsWarn = document.getElementById("httpsWarn");
  const httpsSwitchLink = document.getElementById("httpsSwitchLink");

  const btnMotion = document.getElementById("btnMotion");
  const btnCalibrate = document.getElementById("btnCalibrate");
  const btnSens = document.getElementById("btnSens");
  const racketPad = document.getElementById("racketPad");
  const racketVisual = document.getElementById("racketVisual");
  const feedbackToast = document.getElementById("feedbackToast");
  const gMeter = document.getElementById("gMeter");
  const padHint = document.getElementById("padHint");

  const btnLeft = document.getElementById("btnLeft");
  const btnRight = document.getElementById("btnRight");
  const btnServeAction = document.getElementById("btnServeAction");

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
  let lastTiltSent = 0;
  let moveDir = 0;
  let joystickMode=true;
  const btnControlMode=document.getElementById("btnControlMode");
  const stick=createFloatingStick({screen:racketScreen,enabled:()=>joystickMode&&racketScreen.classList.contains("active")&&ws?.confirmed&&!lastGameState.paused,send:(dir,depth)=>sendWs({type:"move",dir,depth,joystick:true})});
  function updateControlMode(){btnControlMode.textContent=joystickMode?"Movement: joystick":"Touch: flick to hit";btnControlMode.setAttribute("aria-pressed",String(joystickMode));padHint.textContent=joystickMode?"Press and drag anywhere to move. Swing your phone or tap Hit.":"Flick or tap the racket to swing. Tilt or use the move buttons."}
  btnControlMode.addEventListener("click",()=>{stick.release();joystickMode=!joystickMode;sendWs({type:"move",dir:0,depth:0,joystick:joystickMode});updateControlMode()});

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
    if(lastGameState.paused||!ws?.confirmed)return;
    const now = performance.now();
    if (now - lastSwingAt < 250) return;
    lastSwingAt = now;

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
    lastGameState = st || lastGameState;
    if (!st) return;
    btnServeAction.disabled=!!st.paused;btnLeft.disabled=!!st.paused;btnRight.disabled=!!st.paused;
    if(st.paused){stick.release();serveBanner.textContent="Match paused on court";serveBanner.classList.add("active");btnServeAction.textContent="Paused";return;}
    serveBanner.textContent="Your serve. Swing or flick up.";

    if (st.scoreDisplay) {
      miniScore.textContent = st.scoreDisplay;
    }
    if (typeof st.p1Games === "number") {
      miniGames.textContent = `Games ${st.p1Games} - ${st.p2Games}`;
    }

    const isMyServe = (st.phase === "awaiting_serve" || st.phase === "toss") && st.servingSlot === mySlot;
    serveBanner.classList.toggle("active", isMyServe);

    if (st.phase === "idle" || st.phase === "match_over") {
      btnServeAction.textContent = "🎾 START MATCH";
    } else if (isMyServe) {
      btnServeAction.textContent = st.phase === "toss" ? "💥 SMASH SERVE" : "🎾 TOSS BALL";
    } else {
      btnServeAction.textContent = "Hit";
    }
  }

  function connectRoom(code, name) {
    clearError();
    if (ws && (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN)) return;
    clearTimeout(reconnectTimer);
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
        mySlot = msg.slot;
        lastJoinName = msg.name || lastJoinName;
        const playerColor = mySlot === 1 ? "#2be4ff" : "#ff6b4a";
        document.documentElement.style.setProperty("--player", playerColor);
        playerTitle.textContent = msg.name || `Player ${mySlot}`;
        connMeta.textContent = `Room ${msg.room} · ${latencyMs} ms`;

        joinScreen.style.display = "none";
        racketScreen.classList.add("active");
        sendWs({type:"move",dir:0,depth:0,joystick:joystickMode});updateControlMode();
        requestWakeLock();
        checkHttpsSensorNotice();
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
        connMeta.textContent = `Room ${roomCode} · ${latencyMs} ms`;
      } else if (msg.type === "host_disconnected") {
        showToast("Host disconnected", "#fb7185");
      }
    };

    ws.onclose = () => {
      stick.release();
      btnJoin.disabled=false;btnJoin.textContent="Retry connection";
      if (racketScreen.classList.contains("active")) {
        connMeta.textContent = `Room ${roomCode} · Reconnecting...`;
        reconnectTimer = setTimeout(() => {
          if (!ws || ws.readyState === WebSocket.CLOSED) {
            connectRoom(roomCode, lastJoinName);
          }
        }, 1600);
      }
    };
  }

  // Periodic latency ping
  setInterval(() => {
    if (ws && ws.readyState === WebSocket.OPEN && racketScreen.classList.contains("active")) {
      sendWs({ type: "ping", t: performance.now() });
    }
  }, 2500);

  async function checkHttpsSensorNotice() {
    const isLocalhost = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    if (window.isSecureContext || isLocalhost) {
      httpsWarn.style.display = "none";
      return;
    }
    try {
      const info = await tennisServerInfo();
      if (info.httpsUrl) {
        httpsSwitchLink.href = `${info.httpsUrl}/racket.html?room=${encodeURIComponent(roomCode)}`;
        httpsWarn.style.display = "block";
      }
    } catch {}
  }

  // Motion Sensor Setup & Fusion
  async function enableMotionSensors() {
    window.TennisAudio?.ensureContext();

    if (!window.isSecureContext) {
      showToast("Motion needs trusted HTTPS. Use Touch Flick.", "#fbbf24");
      return;
    }
    if (typeof DeviceMotionEvent === "undefined") {
      showToast("Motion unavailable. Use Touch Flick.", "#fbbf24");
      return;
    }

    try {
      if (typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") {
        const res = await DeviceMotionEvent.requestPermission();
        if (res !== "granted") {
          showToast("Motion permission denied", "#fb7185");
          return;
        }
      }
      if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
        await DeviceOrientationEvent.requestPermission().catch(() => {});
      }
    } catch (err) {
      showToast("Sensors blocked (try HTTPS)", "#fbbf24");
      return;
    }

    if (!motionActive) {
      window.addEventListener("devicemotion", onDeviceMotion);
      window.addEventListener("deviceorientation", onDeviceOrientation);
      motionActive = true;
    }

    btnMotion.textContent = "Checking sensors…";
    setTimeout(() => { if (!sensorSeen) { btnMotion.textContent = "Enable Motion Sensors"; showToast("No sensor data. Try Touch Flick.", "#fbbf24"); } }, 2500);
  }

  function onDeviceOrientation(e) {
    if (e.beta == null || e.gamma == null) return;
    orient.beta = e.beta;
    orient.gamma = e.gamma;
    orient.alpha = e.alpha || 0;

    const relGamma = clamp((orient.gamma - orient.zeroGamma) / 45, -1, 1);
    const relBeta = clamp((orient.beta - orient.zeroBeta) / 45, -1, 1);

    // Subtle visual tilt when not mid-swing
    if (performance.now() - lastSwingAt > 240) {
      racketVisual.style.transform = `rotate(${relGamma * 28}deg) perspective(500px) rotateX(${relBeta * 18}deg)`;
    }

    const now = performance.now();
    if (!joystickMode && now - lastTiltSent > 50) {
      lastTiltSent = now;
      const moveVal = moveDir !== 0 ? moveDir : Math.abs(relGamma) > 0.22 ? relGamma : 0;
      sendWs({
        type: "tilt",
        move: Number(moveVal.toFixed(2)),
        roll: Number(relGamma.toFixed(2)),
        pitch: Number(relBeta.toFixed(2)),
      });
    }
  }

  function onDeviceMotion(e) {
    if (e.acceleration?.x == null && e.accelerationIncludingGravity?.x == null && e.rotationRate?.alpha == null) return;
    if (!sensorSeen) { sensorSeen = true; btnMotion.classList.add("active"); btnMotion.textContent = "Motion Racket Active"; updateControlMode(); showToast("Motion ready", "#4ade80"); }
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

    const now = performance.now();
    if (now - lastSwingAt < 270) return;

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

  // Touch-Flick Fallback (works everywhere, even without HTTPS or motion sensors)
  let touchStart = null;
  racketPad.addEventListener("pointerdown", (e) => {
    window.TennisAudio?.ensureContext();
    touchStart = { x: e.clientX, y: e.clientY, t: performance.now() };
  });

  racketPad.addEventListener("pointermove", (e) => {
    if (!touchStart) return;
    const dx = e.clientX - touchStart.x;
    const dy = e.clientY - touchStart.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 46) {
      const dt = Math.max(16, performance.now() - touchStart.t);
      const speedPxMs = dist / dt;
      const power = clamp(0.62 + speedPxMs * 0.42, 0.65, 1.35);
      const angle = clamp(dx / 130, -1, 1);
      const spin = dy < -20 ? 0.55 : dy > 25 ? -0.45 : 0.2;
      const hand = dx < -18 ? "backhand" : "forehand";

      touchStart = null;
      triggerSwing({
        power,
        angle,
        spin,
        hand,
        kind: lastGameState.phase === "awaiting_serve" || lastGameState.phase === "toss" ? "serve" : "groundstroke",
      });
    }
  });

  racketPad.addEventListener("pointerup", (e) => {
    if (!touchStart) return;
    const dt = performance.now() - touchStart.t;
    const dx = e.clientX - touchStart.x;
    const dy = e.clientY - touchStart.y;
    if (dt < 260 && Math.hypot(dx, dy) < 25) {
      // Quick tap on racket also triggers a clean medium swing (great for easy serving!)
      triggerSwing({ power: 0.92, angle: 0, spin: 0.25, hand: "forehand" });
    }
    touchStart = null;
  });

  racketPad.addEventListener("pointercancel", () => { touchStart = null; });
  window.addEventListener("blur", () => { moveDir = 0; sendWs({type:"move",dir:0,depth:0,joystick:joystickMode}); });

  // UI Buttons
  btnJoin.addEventListener("click", () => {
    window.TennisAudio?.ensureContext();
    connectRoom(inputRoom.value, inputName.value);
  });

  inputRoom.addEventListener("keydown", (e) => {
    if (e.key === "Enter") btnJoin.click();
  });

  btnMotion.addEventListener("click", enableMotionSensors);

  btnCalibrate.addEventListener("click", () => {
    orient.zeroBeta = orient.beta;
    orient.zeroGamma = orient.gamma;
    showToast("Neutral Grip Calibrated", "#2be4ff");
    vibrate(20);
  });

  btnSens.addEventListener("click", () => {
    sensIdx = (sensIdx + 1) % SENS_LEVELS.length;
    btnSens.textContent = SENS_LEVELS[sensIdx].label;
  });

  btnServeAction.addEventListener("click", () => {
    window.TennisAudio?.ensureContext();
    if (lastGameState.phase === "idle" || lastGameState.phase === "match_over") {
      sendWs({ type: "action", action: "start" });
    } else if (lastGameState.phase === "awaiting_serve" && lastGameState.servingSlot === mySlot) {
      sendWs({ type: "action", action: "toss" });
      showToast("BALL TOSSED — SWING!", "#c6ff2b");
    } else if (lastGameState.phase === "toss" && lastGameState.servingSlot === mySlot) {
      triggerSwing({ power: 1.15, angle: 0, spin: 0.4, hand: "forehand", kind: "serve" });
    } else {
      triggerSwing({ power: 0.95, angle: 0, spin: 0.25, hand: "forehand" });
    }
  });

  function bindMoveButton(btn, dir) {
    const start = (e) => {
      e.preventDefault();
      moveDir = dir;
      btn.classList.add("pressed");
      sendWs({ type: "move", dir:joystickMode?-dir:dir,depth:0,joystick:joystickMode });
    };
    const end = (e) => {
      e.preventDefault();
      if (moveDir === dir) moveDir = 0;
      btn.classList.remove("pressed");
      sendWs({ type: "move", dir: 0,depth:0,joystick:joystickMode });
    };
    btn.addEventListener("pointerdown", start);
    btn.addEventListener("pointerup", end);
    btn.addEventListener("pointercancel", end);
    btn.addEventListener("pointerleave", end);
  }
  bindMoveButton(btnLeft, -1);
  bindMoveButton(btnRight, 1);

  // Auto-join if ?room=XXXX in URL
  const params = new URLSearchParams(window.location.search);
  const urlRoom = (params.get("room") || "").trim().toUpperCase();
  if (urlRoom) {
    inputRoom.value = urlRoom;
    inputName.focus();
  }
})();
