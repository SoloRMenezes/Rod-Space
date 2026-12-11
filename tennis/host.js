(function () {
  "use strict";

  const canvas = document.getElementById("courtCanvas");
  const setupModal = document.getElementById("setupModal");
  const qrBox = document.getElementById("qrBox");
  const roomCodeBadge = document.getElementById("roomCodeBadge");
  const roomCodeBig = document.getElementById("roomCodeBig");
  const phoneUrlText = document.getElementById("phoneUrlText");
  const certNote = document.getElementById("certNote");

  const p1Dot = document.getElementById("p1Dot");
  const p2Dot = document.getElementById("p2Dot");
  const p1Name = document.getElementById("p1Name");
  const p2Name = document.getElementById("p2Name");
  const p1Sub = document.getElementById("p1Sub");
  const p2Sub = document.getElementById("p2Sub");
  const p1ServePip = document.getElementById("p1ServePip");
  const p2ServePip = document.getElementById("p2ServePip");
  const p1Games = document.getElementById("p1Games");
  const p2Games = document.getElementById("p2Games");
  const p1Pts = document.getElementById("p1Pts");
  const p2Pts = document.getElementById("p2Pts");
  const rallyLabel = document.getElementById("rallyLabel");
  const speedVal = document.getElementById("speedVal");
  const statusPrompt = document.getElementById("statusPrompt");
  const slot1Status = document.getElementById("slot1Status");
  const slot2Status = document.getElementById("slot2Status");
  const aiDiffGroup = document.getElementById("aiDiffGroup");

  const btnMute = document.getElementById("btnMute");
  const btnSetup = document.getElementById("btnSetup");
  const btnCloseModal = document.getElementById("btnCloseModal");
  const btnStartMatch = document.getElementById("btnStartMatch");
  const btnResume = document.getElementById("btnResume");
  const btnProtoHttps = document.getElementById("btnProtoHttps");
  const btnProtoHttp = document.getElementById("btnProtoHttp");

  let serverInfo = null;
  let roomCode = "";
  let useHttpsQr = true;
  let ws = null;
  let muted = false;

  const POINT_STRINGS = ["0", "15", "30", "40"];

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
  }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  function sendWs(obj) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(obj));
    }
  }

  let paused=false;
  const isBlocked=()=>paused||!setupModal.classList.contains("hidden");
  const game = new window.TennisGame(canvas, {
    onStateChange(st) {
      updateHud(st);
      sendWs({...st,paused:isBlocked()});
    },
    onFeedback(slot, payload) {
      sendWs({ type: "feedback", slot, ...payload });
    },
  });
  const court3D=document.getElementById("court3D");
  const draw3D=window.installTennis3D?.(court3D,game);
  if(draw3D){game.render=draw3D;canvas.style.opacity="0";}else court3D.hidden=true;
  game.startLoop();
  const pauseMenu=document.getElementById("pauseMenu"),btnPause=document.getElementById("btnPause");
  const update=game.update.bind(game);
  game.update=dt=>{if(!isBlocked())update(dt)};
  function syncPause(){game.keys={};for(const p of Object.values(game.players)){p.moveInput=p.moveDepth=0;p.vx=p.vy=0;}game.emitState()}
  function openPause(){paused=true;pauseMenu.showModal();syncPause()}
  function resumePause(){paused=false;pauseMenu.close();syncPause()}
  btnPause.addEventListener("click",openPause);
  document.getElementById("pauseResume").addEventListener("click",resumePause);
  document.getElementById("pauseSettings").addEventListener("click",()=>{resumePause();setupModal.classList.remove("hidden");syncPause()});
  document.getElementById("pauseRestart").addEventListener("click",()=>{resumePause();game.startNewMatch()});
  pauseMenu.addEventListener("cancel",e=>{e.preventDefault();resumePause()});
  document.getElementById("btnRetryRoom").addEventListener("click",()=>{ws?.close();connectHostWs()});

  function formatPoint(pMine, pOther) {
    if (pMine >= 3 && pOther >= 3) {
      if (pMine === pOther) return "40";
      return pMine > pOther ? "AD" : "40";
    }
    return POINT_STRINGS[Math.min(3, pMine)];
  }

  function updateHud(st) {
    p1Name.textContent = st.p1Name;
    p2Name.textContent = st.p2Name;
    p1Games.textContent = st.p1Games;
    p2Games.textContent = st.p2Games;
    p1Pts.textContent = formatPoint(st.p1Points, st.p2Points);
    p2Pts.textContent = formatPoint(st.p2Points, st.p1Points);

    p1ServePip.classList.toggle("active", st.servingSlot === 1 && st.phase !== "match_over");
    p2ServePip.classList.toggle("active", st.servingSlot === 2 && st.phase !== "match_over");

    rallyLabel.textContent = `RALLY ${st.rallyCount}`;
    speedVal.textContent = st.lastSpeedKmh > 0 ? `${st.lastSpeedKmh} KM/H` : "— KM/H";

    if (st.phase === "idle") {
      statusPrompt.textContent = "Scan QR code with your phone or press START MATCH / SPACE";
    } else if (st.phase === "awaiting_serve" || st.phase === "toss") {
      const srvName = st.servingSlot === 1 ? st.p1Name : st.p2Name;
      const faultStr = st.faults === 1 ? " (2nd Serve)" : "";
      statusPrompt.textContent = `${srvName.toUpperCase()} TO SERVE${faultStr} — Swing racket or press SPACE`;
    } else if (st.phase === "match_over") {
      const winnerName = st.winner === 1 ? st.p1Name : st.p2Name;
      statusPrompt.textContent = `🏆 ${winnerName.toUpperCase()} WINS! Press SPACE or START MATCH for a rematch`;
    } else {
      statusPrompt.textContent = `Best Rally: ${st.bestRally} shots · First to ${st.targetGames} games`;
    }
  }

  function refreshPairingUi() {
    const p1Conn = game.players[1].connected;
    const p2Conn = game.players[2].connected;

    p1Dot.classList.toggle("online", p1Conn);
    p1Sub.textContent = p1Conn ? "Phone Racket Connected" : "Keyboard / Mouse Ready";
    slot1Status.textContent = p1Conn ? `Connected: ${game.players[1].name}` : "Waiting for phone... (Keyboard ready)";
    slot1Status.classList.toggle("connected", p1Conn);

    p2Dot.classList.toggle("online", p2Conn);
    if (p2Conn) {
      p2Sub.textContent = "Phone 2 Connected";
      slot2Status.textContent = `Connected: ${game.players[2].name}`;
      slot2Status.classList.add("connected");
    } else if (game.mode === "ai") {
      p2Sub.textContent = "AI Opponent";
      slot2Status.textContent = `CPU (${game.aiLevel.toUpperCase()}) active`;
      slot2Status.classList.remove("connected");
    } else {
      p2Sub.textContent = "Waiting for Phone 2 (or J/L/Enter)";
      slot2Status.textContent = "Waiting for 2nd phone... (Keys J/L + Enter ready)";
      slot2Status.classList.remove("connected");
    }
  }

  function renderQr() {
    if (!roomCode) return;
    roomCodeBadge.textContent = roomCode;
    roomCodeBig.textContent = roomCode;

    let base = "";
    if (serverInfo) {
      base = useHttpsQr && serverInfo.httpsUrl ? serverInfo.httpsUrl : serverInfo.httpUrl;
    } else {
      base = window.location.origin;
    }

    if (useHttpsQr && serverInfo && !serverInfo.httpsUrl) {
      useHttpsQr = false;
    }

    btnProtoHttps.parentElement.hidden=true;
    btnProtoHttps.classList.toggle("active", useHttpsQr);
    btnProtoHttp.classList.toggle("active", !useHttpsQr);
    btnProtoHttps.disabled = !(serverInfo && serverInfo.httpsUrl);

    certNote.style.display = useHttpsQr ? "block" : "none";

    const fullUrl = `${base}/racket.html?room=${roomCode}`;
    phoneUrlText.textContent = fullUrl;
    try {
      qrBox.innerHTML = window.QRCodeGen.renderSvg(fullUrl, { margin: 2 });
    } catch (err) {
      qrBox.textContent = fullUrl;
    }
  }

  async function loadServerInfo() {
    try {
      serverInfo = await tennisServerInfo();
      useHttpsQr = Boolean(serverInfo.httpsUrl);
      renderQr();
    } catch (e) {
      console.warn("Could not fetch /api/info", e);
    }
  }

  function connectHostWs() {
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const saved = "";
    const qs = saved ? `role=host&room=${encodeURIComponent(saved)}` : "role=host";
    ws = new TennisSocket(`${proto}//${window.location.host}/ws?${qs}`);

    ws.onmessage = (ev) => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }

      if(msg.type==="connection_status"){document.getElementById("pairStatus").textContent=msg.message;return;}
      if (msg.type === "error") { document.getElementById("pairStatus").textContent=msg.message;document.getElementById("btnRetryRoom").hidden=false;return; }
      if (msg.type === "room_ready") {
        roomCode = msg.room;
        document.getElementById("pairStatus").textContent="Online room ready. Scan or enter code.";
        document.getElementById("btnRetryRoom").hidden=true;
        sessionStorage.setItem("cpt_room", roomCode);
        if (msg.players) {
          if (msg.players["1"]) game.setPlayerConnected(1, true, msg.players["1"]);
          if (msg.players["2"]) {
            game.setPlayerConnected(2, true, msg.players["2"]);
            setModeUi("pvp");
          }
        }
        renderQr();
        refreshPairingUi();
        game.emitState();
      } else if (msg.type === "player_joined") {
        game.setPlayerConnected(msg.slot, true, msg.name);
        if (msg.slot === 2 && game.mode === "ai") {
          setModeUi("pvp");
        }
        refreshPairingUi();
        game.addCallout(`${msg.name || "Racket " + msg.slot} CONNECTED!`, "#4ade80", 1.3);
        window.TennisAudio.playWhistleCall("point");
      } else if (msg.type === "player_left") {
        game.setPlayerConnected(msg.slot, false);
        refreshPairingUi();
      } else if (msg.type === "rename") {
        game.setPlayerConnected(msg.slot, true, msg.name);
        refreshPairingUi();
      } else if (msg.type === "swing") {
        if(!isBlocked())game.handleInputSwing(msg.slot, msg);
      } else if (msg.type === "tilt") {
        if(!isBlocked())game.handleTilt(msg.slot, msg);
      } else if (msg.type === "move") {
        if(!isBlocked())game.handleMove(msg.slot, msg.dir, msg.depth, msg.joystick);
      } else if (msg.type === "action") {
        if(!isBlocked())game.handleAction(msg.slot, msg.action);
      }
    };

    ws.onclose = () => {
      setTimeout(connectHostWs, 1500);
    };
  }

  function setActiveChip(groupName, val) {
    const row = document.querySelector(`.chip-row[data-group="${groupName}"]`);
    if (!row) return;
    row.querySelectorAll(".chip").forEach((b) => {
      b.classList.toggle("active", b.dataset.val === val);
    });
  }

  function setModeUi(mode) {
    game.setMode(mode);
    setActiveChip("mode", mode);
    aiDiffGroup.style.display = mode === "ai" ? "flex" : "none";
    refreshPairingUi();
  }

  document.querySelectorAll(".chip-row .chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      const group = btn.closest(".chip-row").dataset.group;
      const val = btn.dataset.val;
      setActiveChip(group, val);

      if (group === "mode") setModeUi(val);
      else if (group === "ai") {
        game.setAiLevel(val);
        refreshPairingUi();
      } else if (group === "surface") game.setSurface(val);
      else if (group === "games") game.setTargetGames(val);
      else if (group === "footwork") game.setAutoFootwork(val === "auto");
    });
  });

  btnProtoHttps.addEventListener("click", () => {
    useHttpsQr = true;
    renderQr();
  });
  btnProtoHttp.addEventListener("click", () => {
    useHttpsQr = false;
    renderQr();
  });

  btnMute.addEventListener("click", () => {
    muted = !muted;
    window.TennisAudio.setMuted(muted);
    btnMute.textContent = muted ? "Muted" : "Sound";
  });

  btnSetup.addEventListener("click", () => {
    setupModal.classList.remove("hidden");syncPause();
  });

  function hideSetup() {
    window.TennisAudio.ensureContext();
    setupModal.classList.add("hidden");syncPause();
  }

  btnCloseModal.addEventListener("click", hideSetup);
  btnResume.addEventListener("click", hideSetup);
  window.addEventListener("keydown",e=>{if(e.key==="Escape"&&!pauseMenu.open){e.preventDefault();if(!setupModal.classList.contains("hidden"))hideSetup();else openPause()}});
  window.addEventListener("blur",()=>{game.keys={}});

  btnStartMatch.addEventListener("click", () => {
    hideSetup();
    game.startNewMatch();
  });

  // Keyboard & Mouse controls for solo play / testing
  window.addEventListener("keydown", (e) => {
    if(isBlocked()||e.target.closest?.("button,input,a,select")||e.repeat&&e.code==="Space")return;
    game.keys[e.code] = true;
    if (e.code === "Space") {
      e.preventDefault();
      window.TennisAudio.ensureContext();
      if (game.phase === "idle" || game.phase === "match_over") {
        hideSetup();
        game.startNewMatch();
        return;
      }
      const aim = (game.keys["KeyD"] || game.keys["ArrowRight"] ? 0.65 : 0) -
                  (game.keys["KeyA"] || game.keys["ArrowLeft"] ? 0.65 : 0);
      const spin = game.keys["KeyQ"] ? 0.85 : game.keys["KeyE"] ? -0.65 : 0.25;
      game.handleInputSwing(1, {
        power: 0.96,
        angle: aim,
        spin,
        hand: game.ball.x < game.players[1].x ? "backhand" : "forehand",
      });
    } else if (e.code === "KeyT") {
      game.handleAction(1, "toss");
    } else if (e.code === "Enter" && game.mode === "pvp") {
      const aim = (game.keys["KeyL"] ? 0.65 : 0) - (game.keys["KeyJ"] ? 0.65 : 0);
      game.handleInputSwing(2, { power: 0.95, angle: aim, spin: 0.25 });
    }
  });

  window.addEventListener("keyup", (e) => {
    game.keys[e.code] = false;
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (isBlocked()) return;
    window.TennisAudio.ensureContext();
    if (game.phase === "idle" || game.phase === "match_over") {
      game.startNewMatch();
      return;
    }
    const nx = (e.clientX / window.innerWidth - 0.5) * 2;
    game.handleInputSwing(1, {
      power: 0.98,
      angle: Math.max(-1, Math.min(1, nx * 1.15)),
      spin: 0.3,
      hand: nx < 0 ? "backhand" : "forehand",
    });
  });

  loadServerInfo();
  connectHostWs();
  refreshPairingUi();
})();
