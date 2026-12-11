(function () {
  "use strict";

  const canvas = document.getElementById("courtCanvas");
  const setupModal = document.getElementById("setupModal");
  const qrBox = document.getElementById("qrBox");
  const roomCodeBadge = document.getElementById("roomCodeBadge");
  const roomCodeBig = document.getElementById("roomCodeBig");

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

  let serverInfo = null;
  let roomCode = "";
  let controllerUrl="";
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
      statusPrompt.textContent = "Start a match";
    } else if (st.phase === "awaiting_serve" || st.phase === "toss") {
      const srvName = st.servingSlot === 1 ? st.p1Name : st.p2Name;
      const faultStr = st.faults === 1 ? " (2nd Serve)" : "";
      statusPrompt.textContent = `${srvName.toUpperCase()} TO SERVE${faultStr} — ${(st.servingSlot===1?game.players[1]:game.players[2]).connected?"Swing your phone":"Press Space"}`;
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
    p1Sub.textContent = p1Conn ? "Racket connected" : "Keyboard / mouse";
    slot1Status.textContent = p1Conn ? `Connected: ${game.players[1].name}` : "Waiting for racket";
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
      p2Sub.textContent = "Waiting for racket";
      slot2Status.textContent = "Waiting for racket";
      slot2Status.classList.remove("connected");
    }
  }

  function renderQr() {
    if (!roomCode) return;
    roomCodeBadge.textContent = roomCode;
    roomCodeBig.textContent = roomCode;

    if(!serverInfo?.httpsUrl)return;
    const fullUrl=serverInfo.httpsUrl+"/racket.html?room="+encodeURIComponent(roomCode);
    controllerUrl=fullUrl;
    try {
      qrBox.innerHTML = window.QRCodeGen.renderSvg(fullUrl, { margin: 2 });
    } catch (err) {
      qrBox.textContent = fullUrl;
    }
  }

  async function loadServerInfo() {
    try {
      serverInfo = await tennisServerInfo();
      renderQr();
    } catch (e) {
      console.warn("Could not fetch /api/info", e);
    }
  }

  const approval=document.getElementById("joinApproval");
  const joinQueue=[];
  function renderApproval(){
    if(!joinQueue.length){if(approval.open)approval.close();return;}
    document.getElementById("joinApprovalName").textContent=joinQueue[0].name+" wants to connect a racket.";
    if(!approval.open)approval.showModal();
  }
  function finishApproval(allow){
    const req=joinQueue.shift();if(!req)return;
    ws?.approveRequest(req.id,allow);renderApproval();
  }
  document.getElementById("allowJoin").addEventListener("click",()=>finishApproval(true));
  document.getElementById("declineJoin").addEventListener("click",()=>finishApproval(false));
  approval.addEventListener("cancel",e=>{e.preventDefault();finishApproval(false)});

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

      if(msg.type==="join_request"){joinQueue.push(msg);renderApproval();return;}
      if(msg.type==="join_request_closed"){const i=joinQueue.findIndex(r=>r.id===msg.id);if(i>=0)joinQueue.splice(i,1);renderApproval();return;}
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
        if(game.phase==="idle"&&!paused&&!setupModal.classList.contains("hidden"))hideSetup();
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
        if(!isBlocked()){if(game.phase==="idle"||game.phase==="match_over")game.startNewMatch();game.handleInputSwing(msg.slot,msg);}
      } else if (msg.type === "tilt") {
        if(!isBlocked())game.handleTilt(msg.slot, msg);
      } else if (msg.type === "move") {
        if(!isBlocked())game.handleMove(msg.slot, msg.dir, msg.depth, msg.joystick,msg.route);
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

  let copyTimer;
  async function copyRoomLink(){
    if(!controllerUrl)return;
    let copied=false;
    try{await navigator.clipboard.writeText(controllerUrl);copied=true}catch{
      const field=document.createElement("textarea");field.value=controllerUrl;field.style.cssText="position:fixed;opacity:0";document.body.append(field);field.select();
      try{copied=document.execCommand("copy")}catch{}field.remove();
    }
    const feedback=document.getElementById("copyFeedback");feedback.textContent=copied?"Link copied":"Could not copy link";feedback.hidden=false;
    clearTimeout(copyTimer);copyTimer=setTimeout(()=>feedback.hidden=true,1800);
  }
  roomCodeBig.addEventListener("click",copyRoomLink);
  document.getElementById("copyRoomBadge").addEventListener("click",copyRoomLink);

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
      if(game.players[1].connected)return;
      const aim = (game.keys["KeyD"] || game.keys["ArrowRight"] ? 0.65 : 0) -
                  (game.keys["KeyA"] || game.keys["ArrowLeft"] ? 0.65 : 0);
      const spin = game.keys["KeyQ"] ? 0.85 : game.keys["KeyE"] ? -0.65 : 0.25;
      game.handleInputSwing(1, {
        power: 0.96,
        angle: aim,
        spin,
        hand: game.ball.x < game.players[1].x ? "backhand" : "forehand",
      });
    } else if (e.code === "KeyT"&&!game.players[1].connected) {
      game.handleAction(1, "toss");
    } else if (e.code === "Enter" && game.mode === "pvp"&&!game.players[2].connected) {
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
    if(game.players[1].connected)return;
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
