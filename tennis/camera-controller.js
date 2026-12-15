(() => {
  "use strict";

  const assetUrl = (path) => new URL(path, document.baseURI).href;
  const modelUrl = assetUrl("vendor/pose_landmarker_lite.task");
  const wasmUrl = assetUrl("vendor/wasm");
  const moduleUrl = assetUrl("vendor/vision_bundle.mjs");
  const cameraFacingMode = "user";
  const query = new URLSearchParams(location.search);
  const mode = query.get("mode") === "match" ? "match" : "practice";
  const requiredSlots = mode === "match" ? [1, 2] : [1];

  const dialog = document.getElementById("setupDialog");
  const cameraButton = document.getElementById("cameraButton");
  const startGameButton = document.getElementById("startGameButton");
  const cameraMessage = document.getElementById("cameraMessage");
  const playerOneState = document.getElementById("playerOneState");
  const playerTwoState = document.getElementById("playerTwoState");
  const secondZone = document.getElementById("secondZone");
  const previewFrame = document.getElementById("previewFrame");
  const video = document.getElementById("cameraPreview");
  const setupPreview = document.getElementById("setupPreview");
  const previewState = document.getElementById("previewState");
  const liveHint = document.getElementById("liveHint");
  const pauseButton = document.getElementById("pauseButton");
  const performanceReadout = document.getElementById("performanceReadout");
  const retryCameraButton = document.getElementById("retryCameraButton");
  const keyboardButton = document.getElementById("keyboardButton");

  const slots = {
    1: createSlot(1),
    2: createSlot(2),
  };
  let landmarker = null;
  let mediaStream = null;
  let inferenceFrame = 0;
  let lastInferenceAt = 0;
  let inferenceCount = 0;
  let renderCount = 0;
  let statsStartedAt = 0;
  let inferenceDuration = 0;
  let currentInferenceFps = 0;
  let currentRenderFps = 0;
  let activeGame = false;
  let gameStarted = false;
  let userPaused = false;
  let interrupted = false;
  let lastHint = "";
  let cameraRequest = 0;
  let requestingCamera = false;
  let lastVideoTime = -1;
  let screenLock = null;
  let inputMode = "camera";
  let keyboardPaused = false;
  const keyboardKeys = new Set();
  async function keepScreenAwake() {
    try {
      const lock = await navigator.wakeLock?.request("screen");
      if (activeGame && !document.hidden) screenLock = lock;
      else await lock?.release();
    } catch { /* Screen lock is optional on this device. */ }
  }

  function createSlot(slot) {
    return {
      slot,
      wristIndex: null,
      lastSeenAt: 0,
      samples: 0,
      baselineX: 0,
      baselineY: 0,
      sumX: 0,
      sumY: 0,
      calibrated: false,
      smoothX: 0,
      smoothY: 0,
      priorReachX: null,
      priorReachY: null,
      priorTime: 0,
      swingFrames: 0,
      lastSwingAt: 0,
      present: false,
    };
  }

  secondZone.hidden = mode !== "match";
  playerTwoState.hidden = mode !== "match";
  if (mode === "practice") {
    document.querySelector("#zonesGuide > div > span:last-child").textContent = "Stand in the center.";
    document.querySelector(".preview-zones").hidden = true;
    playerOneState.lastElementChild.textContent = "Waiting for your shoulders and hands";
  }
  document.getElementById("dialogTitle").textContent = mode === "match" ? "Find your side." : "Get in frame.";
  document.getElementById("dialogCopy").textContent = mode === "match"
    ? "Stand back so both players’ shoulders and hands are visible. Hold one hand near your chest while the game finds your position."
    : "Stand back so your shoulders and hands are visible. Hold one hand near your chest while the game finds your position.";
  startGameButton.textContent = mode === "match" ? "Start match" : "Start practice";
  if (!dialog.open) dialog.showModal();

  function setSlotState(element, slot, state) {
    const name = slot === 1 ? "Player 1" : "Player 2";
    let message;
    if (state === "ready") message = `${name}: ready in the ${slot === 1 ? "left" : "right"} zone`;
    else if (state === "calibrating") message = `${name}: hold still for calibration`;
    else if (state === "missing") message = `${name}: step into the ${slot === 1 ? "left" : "right"} zone`;
    else message = `${name}: waiting in the ${slot === 1 ? "left" : "right"} zone`;
    if (mode === "practice" && state !== "calibrating") message = state === "ready" ? "Player 1 is ready" : "Step into view with your shoulders and hands visible";
    element.classList.toggle("is-ready", state === "ready");
    element.lastElementChild.textContent = message;
  }

  function updateReadyUi(now) {
    for (const slot of [1, 2]) {
      if (!requiredSlots.includes(slot)) continue;
      const state = slots[slot];
      const element = slot === 1 ? playerOneState : playerTwoState;
      const isVisible = state.lastSeenAt && now - state.lastSeenAt < 500;
      state.present = Boolean(isVisible && state.calibrated);
      setSlotState(element, slot, !isVisible ? "missing" : state.calibrated ? "ready" : "calibrating");
    }

    const ready = requiredSlots.every((slot) => slots[slot].present);
    startGameButton.disabled = !ready;
    startGameButton.hidden = !mediaStream || userPaused || interrupted;
    if (ready) {
      cameraMessage.textContent = mode === "match"
        ? "Both sides are ready. Keep a little space around you, then start the match."
        : "You’re ready. Reach from your chest to move, then start practice.";
    } else if (requiredSlots.some((slot) => slots[slot].lastSeenAt && !slots[slot].calibrated)) {
      cameraMessage.textContent = "Hold one hand near your chest and stay still for a moment.";
    } else {
      cameraMessage.textContent = mode === "match"
        ? "Move into the left and right halves. Face a light source so both players stay clear."
        : "Stand in the center of the preview and face a light source.";
    }
    return ready;
  }

  function displayedPoint(landmark) {
    const viewWidth = video.clientWidth || 1;
    const viewHeight = video.clientHeight || 1;
    const sourceWidth = video.videoWidth || 640;
    const sourceHeight = video.videoHeight || 480;
    const scale = Math.max(viewWidth / sourceWidth, viewHeight / sourceHeight);
    const cropX = (viewWidth - sourceWidth * scale) / 2;
    const cropY = (viewHeight - sourceHeight * scale) / 2;
    const x = landmark.x * sourceWidth * scale + cropX;
    return {
      x: cameraFacingMode === "user" ? viewWidth - x : x,
      y: landmark.y * sourceHeight * scale + cropY,
      z: landmark.z || 0,
      viewWidth,
    };
  }

  function visible(landmark) {
    return Boolean(landmark && Number(landmark.visibility ?? 1) > 0.4);
  }

  function assignSlot(pose) {
    const leftShoulder = pose[11];
    const rightShoulder = pose[12];
    if (!visible(leftShoulder) || !visible(rightShoulder)) return null;
    if (mode === "practice") return 1;
    const left = displayedPoint(leftShoulder);
    const right = displayedPoint(rightShoulder);
    const center = ((left.x + right.x) / 2) / left.viewWidth;
    if (center < 0.48) return 1;
    if (center > 0.52) return 2;
    return null;
  }

  function chooseWrist(pose, state, shoulderCenter) {
    if (state.wristIndex !== null && visible(pose[state.wristIndex])) return pose[state.wristIndex];
    const options = [15, 16].filter((index) => visible(pose[index]));
    if (!options.length) return null;
    options.sort((a, b) => {
      const pa = displayedPoint(pose[a]);
      const pb = displayedPoint(pose[b]);
      const da = Math.hypot(pa.x - shoulderCenter.x, pa.y - shoulderCenter.y);
      const db = Math.hypot(pb.x - shoulderCenter.x, pb.y - shoulderCenter.y);
      return da - db;
    });
    state.wristIndex = options[0];
    return pose[state.wristIndex];
  }

  function deadZone(value, threshold = 0.16, fullReach = 0.62) {
    const magnitude = Math.abs(value);
    if (magnitude <= threshold) return 0;
    return Math.sign(value) * Math.min(1, (magnitude - threshold) / (fullReach - threshold));
  }

  function setMovement(slot, x, y) {
    if (!activeGame || !slots[slot].present) return;
    game.handleMove(slot, x, y, true, "pose");
  }

  function canSwing(slot) {
    if (!activeGame) return false;
    if (game.phase === "awaiting_serve" && game.score.server === slot) return true;
    if (game.phase !== "rally" || !game.ball.active || game.ball.lastHitter === slot) return false;
    // The engine owns reach and its 160 ms early-swing buffer.
    return game.ball.bouncesOnTargetSide < 2;
  }

  function updatePose(pose, slot, now) {
    const state = slots[slot];
    const shoulderA = displayedPoint(pose[11]);
    const shoulderB = displayedPoint(pose[12]);
    const shoulderCenter = { x: (shoulderA.x + shoulderB.x) / 2, y: (shoulderA.y + shoulderB.y) / 2 };
    const shoulderWidth = Math.max(8, Math.abs(shoulderA.x - shoulderB.x));
    const wrist = chooseWrist(pose, state, shoulderCenter);
    if (!wrist) return;
    const point = displayedPoint(wrist);
    const offsetX = (point.x - shoulderCenter.x) / shoulderWidth;
    const offsetY = (shoulderCenter.y - point.y) / shoulderWidth;
    if (now - state.lastSeenAt > 200) {
      state.priorReachX = null;
      state.priorTime = 0;
      state.swingFrames = 0;
    }
    state.lastSeenAt = now;

    if (!state.calibrated) {
      state.sumX += offsetX;
      state.sumY += offsetY;
      state.samples += 1;
      if (state.samples >= 20) {
        state.baselineX = state.sumX / state.samples;
        state.baselineY = state.sumY / state.samples;
        state.calibrated = true;
      }
      return;
    }

    const rawX = offsetX - state.baselineX;
    const rawY = offsetY - state.baselineY;
    const alpha = 0.35;
    state.smoothX += (rawX - state.smoothX) * alpha;
    state.smoothY += (rawY - state.smoothY) * alpha;
    setMovement(slot, deadZone(state.smoothX), deadZone(state.smoothY));

    if (state.priorReachX !== null && state.priorTime > 0) {
      const elapsed = Math.max(0.016, Math.min(0.12, (now - state.priorTime) / 1000));
      const speed = Math.hypot(rawX - state.priorReachX, rawY - state.priorReachY) / elapsed;
      state.swingFrames = speed > 1.75 ? state.swingFrames + 1 : Math.max(0, state.swingFrames - 1);
      if (state.swingFrames >= 3 && now - state.lastSwingAt > 650) {
        if (canSwing(slot)) {
          const power = Math.max(0.76, Math.min(1.3, 0.78 + speed * 0.1));
          game.handleInputSwing(slot, { power, angle: Math.max(-0.75, Math.min(0.75, state.smoothX * 0.65)), spin: 0.18 });
          state.lastSwingAt = now;
        }
        state.swingFrames = 0;
      }
    }
    state.priorReachX = rawX;
    state.priorReachY = rawY;
    state.priorTime = now;
  }

  function processPoses(result, now) {
    const seen = new Set();
    for (const pose of result.landmarks || []) {
      const slot = assignSlot(pose);
      if (!slot || !requiredSlots.includes(slot) || seen.has(slot)) continue;
      if (!visible(pose[15]) && !visible(pose[16])) continue;
      seen.add(slot);
      updatePose(pose, slot, now);
    }

    for (const slot of requiredSlots) {
      const state = slots[slot];
      if (!seen.has(slot) && (!state.lastSeenAt || now - state.lastSeenAt > 450)) {
        state.present = false;
        state.swingFrames = 0;
        state.priorReachX = null;
        state.priorTime = 0;
        game.players[slot].pendingSwing = null;
        game.players[slot].swingBufferTimer = 0;
        if (activeGame) game.handleMove(slot, 0, 0, true, "pose");
      }
    }
    const ready = updateReadyUi(now);
    const allPresent = requiredSlots.every((slot) => slots[slot].present);
    if (activeGame) {
      const hint = allPresent
        ? getActiveHint()
        : mode === "match" ? "A player left the camera view. Step back into your side to resume." : "Step back into the camera view to resume.";
      setHint(hint);
      retryCameraButton.hidden = allPresent;
      previewState.textContent = allPresent ? "CAMERA ON" : "FINDING PLAYERS";
      if (!allPresent) {
        for (const slot of requiredSlots) if (!slots[slot].present) game.handleMove(slot, 0, 0, true, "pose");
      }
    }
    return ready;
  }

  function keyboardHelp() {
    return mode === "match"
      ? "P1: WASD + Space or F (or click) · P2: arrows + Enter or /"
      : "Move: A/D or arrows, W/S step in/out · Swing: Space, F or click the court";
  }

  function getActiveHint() {
    if (inputMode === "keyboard") return keyboardHelp();
    if (mode === "practice") return "Reach from your chest to move. Swing when the ball is close.";
    if (game.phase === "awaiting_serve") return game.score.server === 1 ? "Player 1 serves. Make a quick arm swing." : "Player 2 serves. Make a quick arm swing.";
    return "Reach from your chest to move. Swing when the ball is close.";
  }

  function setHint(message) {
    if (lastHint !== message) {
      liveHint.textContent = message;
      lastHint = message;
    }
    liveHint.hidden = false;
  }

  function updateStats(now) {
    if (!statsStartedAt) statsStartedAt = now;
    const elapsed = now - statsStartedAt;
    if (elapsed < 1000) return;
    currentInferenceFps = Math.round((inferenceCount * 1000) / elapsed);
    currentRenderFps = Math.round((renderCount * 1000) / elapsed);
    const avgMs = inferenceCount ? Math.round(inferenceDuration / inferenceCount) : 0;
    performanceReadout.textContent = `Vision ${currentInferenceFps} fps · ${avgMs} ms  /  Render ${currentRenderFps} fps`;
    performanceReadout.hidden = false;
    inferenceCount = 0;
    renderCount = 0;
    inferenceDuration = 0;
    statsStartedAt = now;
  }

  function inferenceTick(now) {
    if (!landmarker || !mediaStream) return;
    if (video.readyState < 2 || lastVideoTime === video.currentTime) return;
    lastVideoTime = video.currentTime;
    const started = performance.now();
    const result = landmarker.detectForVideo(video, Math.floor(now));
    const elapsed = performance.now() - started;
    inferenceCount += 1;
    inferenceDuration += elapsed;
    processPoses(result, performance.now());
    updateStats(performance.now());
  }

  function startInference() {
    cancelAnimationFrame(inferenceFrame);
    let active = true;
    const tick = (now) => {
      if (!active || !landmarker || !mediaStream || document.hidden) return;
      if (now - lastInferenceAt >= 1000 / 24) {
        lastInferenceAt = now;
        try {
          inferenceTick(now);
        } catch (error) {
          active = false;
          cameraFailure(error);
          return;
        }
      }
      inferenceFrame = requestAnimationFrame(tick);
    };
    inferenceFrame = requestAnimationFrame(tick);
  }

  async function createLandmarker() {
    const { FilesetResolver, PoseLandmarker } = await import(moduleUrl);
    const vision = await FilesetResolver.forVisionTasks(wasmUrl);
    const options = {
      runningMode: "VIDEO",
      numPoses: requiredSlots.length,
      minPoseDetectionConfidence: 0.45,
      minPosePresenceConfidence: 0.45,
      minTrackingConfidence: 0.45,
      baseOptions: { modelAssetPath: modelUrl, delegate: "GPU" },
    };
    try {
      return await PoseLandmarker.createFromOptions(vision, options);
    } catch (gpuError) {
      options.baseOptions = { modelAssetPath: modelUrl };
      return PoseLandmarker.createFromOptions(vision, options);
    }
  }

  async function stopCamera() {
    cameraRequest += 1;
    requestingCamera = false;
    lastVideoTime = -1;
    for (const slot of requiredSlots) slots[slot] = createSlot(slot);
    if (screenLock) screenLock.release().catch(() => {});
    screenLock = null;
    cancelAnimationFrame(inferenceFrame);
    inferenceFrame = 0;
    if (landmarker) {
      try { landmarker.close(); } catch { /* The browser may already have released the task. */ }
      landmarker = null;
    }
    if (mediaStream) {
      mediaStream.getTracks().forEach((track) => track.stop());
      mediaStream = null;
    }
    video.pause();
    video.srcObject = null;
    setupPreview.srcObject = null;
    setupPreview.hidden = true;
    previewFrame.hidden = true;
    performanceReadout.hidden = true;
  }

  async function cameraFailure(error) {
    const interruptedGame = activeGame;
    activeGame = false;
    if (interruptedGame) {
      userPaused = true;
      game.stopLoop();
      document.getElementById("dialogKicker").textContent = "CAMERA STOPPED";
      document.getElementById("dialogTitle").textContent = "Reconnect to play.";
      document.getElementById("dialogCopy").textContent = "The camera tracker stopped during the game. Your camera is off. Check the message below, then try again.";
      if (!dialog.open) dialog.showModal();
    }
    await stopCamera();
    previewState.textContent = "CAMERA OFF";
    pauseButton.disabled = true;
    cameraButton.disabled = false;
    cameraButton.hidden = false;
    cameraButton.textContent = "Try camera again";
    startGameButton.hidden = true;
    keyboardButton.hidden = false;
    keyboardButton.disabled = false;
    keyboardButton.textContent = "Play with keyboard & mouse — no camera";
    if (window.__rodSpaceMacApp && (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)) {
      cameraMessage.textContent = "Quit Rod Space and reopen the updated app. Then choose Start camera.";
    } else if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      cameraMessage.textContent = "Camera access needs HTTPS or the installed Mac app. Reopen Game Yard from Rod Space, then try again.";
    } else if (error?.name === "NotAllowedError" || error?.name === "SecurityError") {
      cameraMessage.textContent = window.__rodSpaceMacApp
        ? "Allow Rod Space in System Settings › Privacy & Security › Camera, then reopen the app and try again."
        : "Camera access was blocked. Allow the camera in this site’s permissions, then try again.";
    } else if (error?.name === "NotFoundError" || error?.name === "OverconstrainedError") {
      cameraMessage.textContent = "No usable camera was found. Connect a camera, then try again.";
    } else {
      cameraMessage.textContent = "The camera tracker could not start. Check your connection and camera, then try again.";
    }
  }

  async function startCamera() {
    if (requestingCamera || mediaStream) return;
    requestingCamera = true;
    const request = ++cameraRequest;
    const reconnecting = userPaused || interrupted;
    const resumeMatch = reconnecting && gameStarted;
    cameraButton.disabled = true;
    cameraButton.textContent = "Starting camera…";
    cameraMessage.textContent = "Allow camera access when your browser asks. The tracker loads after the camera starts.";
    try {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new DOMException("Camera needs a secure context", "SecurityError");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: cameraFacingMode, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24, max: 30 } },
        audio: false,
      });
      if (request !== cameraRequest) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      mediaStream = stream;
      const track = stream.getVideoTracks()[0];
      track?.addEventListener("ended", () => {
        if (request === cameraRequest) cameraFailure(new DOMException("Camera disconnected", "NotReadableError"));
      }, { once: true });
      video.setAttribute("playsinline", "true");
      video.setAttribute("autoplay", "true");
      video.setAttribute("muted", "true");
      video.srcObject = mediaStream;
      await video.play();
      if (request !== cameraRequest) return;
      previewFrame.hidden = false;
      cameraMessage.textContent = "Loading the on-device pose tracker…";
      const tracker = await createLandmarker();
      if (request !== cameraRequest) {
        tracker.close();
        return;
      }
      landmarker = tracker;
      if (!resumeMatch) {
        setupPreview.hidden = false;
        setupPreview.srcObject = stream;
        setupPreview.play().catch(() => {});
      }
      lastInferenceAt = 0;
      statsStartedAt = 0;
      inferenceCount = 0;
      renderCount = 0;
      inferenceDuration = 0;
      cameraButton.hidden = true;
      cameraButton.disabled = false;
      cameraButton.textContent = "Start camera";
      pauseButton.disabled = false;
      startInference();
      if (reconnecting) {
        userPaused = false;
        interrupted = false;
        if (resumeMatch) {
          if (dialog.open) dialog.close();
          activeGame = true;
          game.startLoop();
          keepScreenAwake();
          setHint("Camera reconnected. Step into your side to resume.");
        } else {
          cameraButton.hidden = true;
          cameraMessage.textContent = "Camera connected. Step into your side, then start the game.";
        }
      }
    } catch (error) {
      if (request === cameraRequest) await cameraFailure(error);
    } finally {
      if (request === cameraRequest) requestingCamera = false;
    }
  }

  function cameraStartClicked() {
    if (userPaused || interrupted) {
      startCamera();
      return;
    }
    startCamera();
  }

  function startGame() {
    if (!requiredSlots.every((slot) => slots[slot].present)) return;
    inputMode = "camera";
    keyboardPaused = false;
    keyboardKeys.clear();
    document.body?.classList.remove("keyboard-mode");
    window.TennisAudio?.ensureContext?.();
    game.setMode(mode === "practice" ? "practice" : "pvp");
    game.setTargetGames(mode === "practice" ? 99999 : 3);
    game.setAutoFootwork(false);
    game.setPlayerConnected(1, true, "Player 1");
    if (mode === "match") game.setPlayerConnected(2, true, "Player 2");
    else game.players[2].name = "Ball Machine";
    game.startNewMatch();
    gameStarted = true;
    activeGame = true;
    setupPreview.srcObject = null;
    setupPreview.hidden = true;
    keepScreenAwake();
    dialog.close();
    game.startLoop();
    setHint(getActiveHint());
  }

  function startKeyboardGame() {
    if (inputMode === "keyboard" && keyboardPaused && gameStarted) {
      keyboardPaused = false;
      activeGame = true;
      keyboardKeys.clear();
      pauseButton.disabled = false;
      if (dialog.open) dialog.close();
      keepScreenAwake();
      game.startLoop();
      setHint(getActiveHint());
      return;
    }
    inputMode = "keyboard";
    keyboardPaused = false;
    keyboardKeys.clear();
    gameStarted = false;
    game.stopLoop();
    stopCamera();
    document.body.classList.add("keyboard-mode");
    window.TennisAudio?.ensureContext?.();
    game.setTargetGames(mode === "practice" ? 99999 : 3);
    game.setAutoFootwork(false);
    game.setPlayerConnected(1, false, "Player 1");
    game.setPlayerConnected(2, false, mode === "match" ? "Player 2" : "Ball Machine");
    game.setMode(mode === "practice" ? "practice" : "pvp");
    game.startNewMatch();
    gameStarted = true;
    activeGame = true;
    setupPreview.srcObject = null;
    setupPreview.hidden = true;
    previewFrame.hidden = true;
    cameraButton.hidden = true;
    startGameButton.hidden = true;
    startGameButton.disabled = true;
    keyboardButton.hidden = true;
    keyboardButton.disabled = false;
    pauseButton.disabled = false;
    cameraMessage.textContent = keyboardHelp();
    if (dialog.open) dialog.close();
    keepScreenAwake();
    game.startLoop();
    setHint(getActiveHint());
  }

  function swingAngleFor(slot) {
    const pressed = (code) => keyboardKeys.has(code);
    if (mode === "match") {
      const dir = slot === 1 ? (pressed("KeyD") ? 1 : 0) - (pressed("KeyA") ? 1 : 0) : (pressed("ArrowRight") ? 1 : 0) - (pressed("ArrowLeft") ? 1 : 0);
      return dir * 0.45;
    }
    return ((pressed("KeyD") || pressed("ArrowRight") ? 1 : 0) - (pressed("KeyA") || pressed("ArrowLeft") ? 1 : 0)) * 0.45;
  }

  function keyboardSwing(slot, angle = swingAngleFor(slot)) {
    if (!activeGame || inputMode !== "keyboard") return;
    if (game.phase === "idle" || game.phase === "match_over") return;
    if (slot === 2 && mode !== "match") return;
    game.handleInputSwing(slot, { power: 0.92, angle: Math.max(-0.85, Math.min(0.85, angle)), spin: 0.2, kind: "groundstroke" });
  }

  function applyKeyboardMovement() {
    const pressed = (code) => keyboardKeys.has(code);
    let p1x, p1y;
    if (mode === "match") {
      p1x = (pressed("KeyD") ? 1 : 0) - (pressed("KeyA") ? 1 : 0);
      p1y = (pressed("KeyW") ? 1 : 0) - (pressed("KeyS") ? 1 : 0);
      const p2x = (pressed("ArrowRight") ? 1 : 0) - (pressed("ArrowLeft") ? 1 : 0);
      const p2y = (pressed("ArrowUp") ? 1 : 0) - (pressed("ArrowDown") ? 1 : 0);
      game.handleMove(2, p2x, p2y, true, "keyboard");
    } else {
      p1x = ((pressed("KeyD") || pressed("ArrowRight")) ? 1 : 0) - ((pressed("KeyA") || pressed("ArrowLeft")) ? 1 : 0);
      p1y = ((pressed("KeyW") || pressed("ArrowUp")) ? 1 : 0) - ((pressed("KeyS") || pressed("ArrowDown")) ? 1 : 0);
    }
    game.handleMove(1, p1x, p1y, true, "keyboard");
  }

  function updateScore(state) {
    const pointText = (points, other) => points >= 4 && points > other ? "AD" : ["0", "15", "30", "40"][Math.min(3, points)];
    document.getElementById("scoreName1").textContent = mode === "practice" ? "PRACTICE" : "PLAYER 1";
    document.getElementById("scoreName2").textContent = mode === "practice" ? "BALL MACHINE" : "PLAYER 2";
    document.getElementById("score1").textContent = `${state.p1Games} · ${pointText(state.p1Points, state.p2Points)}`;
    document.getElementById("score2").textContent = `${state.p2Games} · ${pointText(state.p2Points, state.p1Points)}`;
    if (state.phase === "match_over" && mode === "match") endMatch(state.winner === 1 ? "Player 1 wins." : "Player 2 wins.");
  }

  function stopScreenLock() {
    if (screenLock) screenLock.release().catch(() => {});
    screenLock = null;
  }

  async function pauseGame(reason = "paused") {
    if (inputMode === "keyboard") {
      if (!activeGame && !keyboardPaused) return;
      activeGame = false;
      keyboardPaused = gameStarted;
      game.stopLoop();
      keyboardKeys.clear();
      stopScreenLock();
      pauseButton.disabled = true;
      document.getElementById("dialogKicker").textContent = "PAUSED";
      document.getElementById("dialogTitle").textContent = "Match paused.";
      document.getElementById("dialogCopy").textContent = reason === "background"
        ? "The match was paused when the app went out of view. Resume when you are ready."
        : "The match is paused and your score is kept. Resume when you are ready.";
      cameraMessage.textContent = keyboardHelp();
      cameraButton.hidden = true;
      startGameButton.hidden = true;
      startGameButton.disabled = true;
      keyboardButton.hidden = false;
      keyboardButton.disabled = false;
      keyboardButton.textContent = "Resume match";
      if (!dialog.open) dialog.showModal();
      setHint("Paused · keyboard ready");
      return;
    }
    if (!activeGame && !mediaStream && !requestingCamera) return;
    activeGame = false;
    userPaused = reason === "paused";
    interrupted = reason === "background";
    game.stopLoop();
    await stopCamera();
    pauseButton.disabled = true;
    document.getElementById("dialogKicker").textContent = "CAMERA OFF";
    document.getElementById("dialogTitle").textContent = reason === "background" ? "Camera stopped." : "Match paused.";
    document.getElementById("dialogCopy").textContent = reason === "background"
      ? "The camera was turned off when the app went out of view. Tap below when you’re ready to reconnect."
      : "Camera and tracking are off. Reconnect when you’re ready to play again.";
    cameraMessage.textContent = "The camera is off. Reconnect to continue.";
    cameraButton.hidden = false;
    cameraButton.disabled = false;
    cameraButton.textContent = "Resume with camera";
    startGameButton.hidden = true;
    startGameButton.disabled = true;
    keyboardButton.hidden = true;
    if (!dialog.open) dialog.showModal();
    setHint("Paused · camera off");
  }

  async function endMatch(result) {
    if (!activeGame) return;
    activeGame = false;
    gameStarted = false;
    game.stopLoop();
    if (inputMode === "keyboard") {
      keyboardPaused = false;
      keyboardKeys.clear();
      stopScreenLock();
      pauseButton.disabled = true;
      document.getElementById("dialogKicker").textContent = "MATCH COMPLETE";
      document.getElementById("dialogTitle").textContent = result;
      document.getElementById("dialogCopy").textContent = "Match complete. Play again or return to Game Yard.";
      cameraMessage.textContent = "Keyboard and mouse match finished.";
      cameraButton.hidden = true;
      startGameButton.hidden = true;
      startGameButton.disabled = true;
      keyboardButton.hidden = false;
      keyboardButton.disabled = false;
      keyboardButton.textContent = "Play again";
      if (!dialog.open) dialog.showModal();
      setHint(result);
      return;
    }
    await stopCamera();
    pauseButton.disabled = true;
    document.getElementById("dialogKicker").textContent = "MATCH COMPLETE";
    document.getElementById("dialogTitle").textContent = result;
    document.getElementById("dialogCopy").textContent = "Camera and tracking are off. Return to the lobby to play again.";
    cameraMessage.textContent = "Your camera has been disconnected.";
    cameraButton.hidden = true;
    startGameButton.hidden = true;
    startGameButton.disabled = true;
    keyboardButton.hidden = true;
    if (!dialog.open) dialog.showModal();
    setHint(result);
  }

  function drawOnce() {
    game.render();
  }

  const game = new window.TennisGame(document.getElementById("courtCanvas"), {
    onStateChange: updateScore,
    onFeedback: (slot, payload) => {
      if (payload.event === "perfect") setHint(`Player ${slot} · perfect return`);
    },
  });
  const draw3D = window.installTennis3D?.(document.getElementById("court3D"), game);
  if (draw3D) {
    game.render = draw3D;
    document.getElementById("courtCanvas").style.opacity = "0";
  } else {
    document.getElementById("court3D").hidden = true;
  }
  const render = game.render.bind(game);
  game.render = () => {
    render();
    renderCount += 1;
  };
  const update = game.update.bind(game);
  game.update = (delta) => {
    if (!activeGame) return;
    if (inputMode === "keyboard") {
      applyKeyboardMovement();
      update(delta);
      return;
    }
    if (!requiredSlots.every((slot) => slots[slot].present)) return;
    update(delta);
  };
  drawOnce();
  window.rodTennis = { game, slots, startKeyboardGame, get inputMode() { return inputMode; }, get active() { return activeGame; }, get paused() { return keyboardPaused; } };

  cameraButton.addEventListener("click", cameraStartClicked);
  keyboardButton.addEventListener("click", startKeyboardGame);
  startGameButton.addEventListener("click", startGame);
  window.addEventListener("keydown", (event) => {
    if (inputMode !== "keyboard" || !activeGame) return;
    if (event.code === "Escape" || event.code === "KeyP") {
      event.preventDefault();
      pauseGame("paused");
      return;
    }
    const gameCodes = ["Space", "KeyW", "KeyA", "KeyS", "KeyD", "KeyF", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter", "NumpadEnter", "Slash"];
    if (!gameCodes.includes(event.code)) return;
    event.preventDefault();
    if (event.repeat) return;
    keyboardKeys.add(event.code);
    if (event.code === "Space" || event.code === "KeyF") keyboardSwing(1);
    else if (mode === "match" && (event.code === "Enter" || event.code === "NumpadEnter" || event.code === "Slash")) keyboardSwing(2);
  });
  window.addEventListener("keyup", (event) => {
    keyboardKeys.delete(event.code);
  });
  window.addEventListener("blur", () => keyboardKeys.clear());
  window.addEventListener("pointerdown", (event) => {
    if (inputMode !== "keyboard" || !activeGame) return;
    if (event.target?.closest?.("button, a, dialog, input, select, textarea")) return;
    const angle = event.pointerType === "mouse" || Number.isFinite(event.clientX)
      ? Math.max(-0.8, Math.min(0.8, (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1))
      : swingAngleFor(1);
    keyboardSwing(1, angle);
  });
  pauseButton.addEventListener("click", () => pauseGame("paused"));
  retryCameraButton.addEventListener("click", () => pauseGame("paused"));
  function returnToLobby() {
    activeGame = false;
    game.stopLoop();
    stopCamera();
    location.href = "lobby.html";
  }
  document.getElementById("closeDialog").addEventListener("click", returnToLobby);
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    returnToLobby();
  });
  document.getElementById("backLink").addEventListener("click", async (event) => {
    event.preventDefault();
    activeGame = false;
    game.stopLoop();
    await stopCamera();
    location.href = "lobby.html";
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && (activeGame || mediaStream || requestingCamera)) pauseGame("background");
  });
  window.addEventListener("pagehide", () => {
    game.stopLoop();
    stopCamera();
  });

  if (mode === "match") {
    document.getElementById("scoreName1").textContent = "PLAYER 1";
    document.getElementById("scoreName2").textContent = "PLAYER 2";
  } else {
    document.getElementById("scoreName1").textContent = "PRACTICE";
    document.getElementById("scoreName2").textContent = "BALL MACHINE";
  }
})();
