/**
 * Court Pulse Tennis — 3D Perspective Tennis Engine, Physics, AI & Renderer
 */
(function (global) {
  "use strict";

  const COURT = {
    HALF_W: 4.115,      // Singles sideline
    DOUBLES_W: 5.485,   // Doubles sideline
    HALF_L: 11.885,     // Baseline
    SERVICE_L: 6.40,    // Service line
    NET_H_CENTER: 0.914,
    NET_H_POST: 1.07,
  };

  const SURFACES = {
    hard: {
      name: "Blue Hard",
      outer: "#133b6e",
      inner: "#1c5ca8",
      line: "rgba(255,255,255,0.92)",
      skyTop: "#081226",
      skyBot: "#12294d",
      restitution: 0.78,
      friction: 0.86,
      dust: "#88c5ff",
    },
    clay: {
      name: "Red Clay",
      outer: "#7d351e",
      inner: "#b84e2a",
      line: "rgba(255,248,240,0.92)",
      skyTop: "#1c1210",
      skyBot: "#3d241b",
      restitution: 0.84,
      friction: 0.77,
      dust: "#e6865e",
    },
    grass: {
      name: "Championship Grass",
      outer: "#134728",
      inner: "#1f6e3d",
      stripe: "#1a5e34",
      line: "rgba(255,255,255,0.94)",
      skyTop: "#091c14",
      skyBot: "#123827",
      restitution: 0.71,
      friction: 0.91,
      dust: "#7ee8a3",
    },
    neon: {
      name: "Neon Night",
      outer: "#090b1a",
      inner: "#101633",
      line: "#00f0ff",
      skyTop: "#04050c",
      skyBot: "#150e2e",
      restitution: 0.79,
      friction: 0.88,
      dust: "#00f0ff",
    },
  };

  const AI_LEVELS = {
    chill: { speed: 5.4, reaction: 0.32, power: 0.74, error: 0.28, accuracy: 0.65 },
    pro: { speed: 7.4, reaction: 0.16, power: 0.93, error: 0.14, accuracy: 0.84 },
    slam: { speed: 9.2, reaction: 0.08, power: 1.12, error: 0.06, accuracy: 0.95 },
  };

  const POINT_LABELS = ["0", "15", "30", "40"];

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  class TennisGame {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.cb = callbacks;

      this.surfaceKey = "hard";
      this.mode = "ai"; // "ai" | "pvp" | "practice"
      this.aiLevel = "pro";
      this.targetGames = 3; // First to 3 games wins set
      this.autoFootwork = true;

      this.players = {
        1: this._makePlayer(1),
        2: this._makePlayer(2),
      };

      this.ball = {
        active: false,
        x: 0,
        y: -11.6,
        z: 1.0,
        vx: 0,
        vy: 0,
        vz: 0,
        spin: 0,
        lastHitter: 1,
        bouncesOnTargetSide: 0,
        isServe: false,
        serveFaultChecked: false,
        trail: [],
      };

      this.score = {
        p1Points: 0,
        p2Points: 0,
        p1Games: 0,
        p2Games: 0,
        server: 1,
        faults: 0,
        winner: null,
        rallyCount: 0,
        bestRally: 0,
        lastSpeedKmh: 0,
      };

      // Phases: "idle" | "awaiting_serve" | "toss" | "rally" | "point_over" | "match_over"
      this.phase = "idle";
      this.phaseTimer = 0;
      this.netRipple = 0;
      this.cameraShake = 0;
      this.camX = 0;

      this.particles = [];
      this.callouts = [];
      this.keys = {};
      this.aiServeTimer = 0;
      this.aiTargetX = 0;
      this.aiSwingCooldown = 0;

      this._lastTs = 0;
      this._physicsAccumulator = 0;
      this._rafId = null;
      this._stateSyncTimer = 0;
    }

    _makePlayer(slot) {
      const sign = slot === 1 ? -1 : 1;
      return {
        slot,
        name: slot === 1 ? "Player 1" : "CPU Pro",
        connected: false,
        x: 1.5 * -sign,
        y: 11.4 * sign,
        vx: 0,
        vy: 0,
        moveInput: 0,
        moveDepth: 0,
        joystickMode: false,
        joystickUpdated: 0,
        tiltRoll: 0,
        swingAnim: 0,
        swingDir: 1, // 1 forehand, -1 backhand
        swingKind: "groundstroke",
        swingBufferTimer: 0,
        pendingSwing: null,
        hitCooldown: 0,
        color: slot === 1 ? "#2be4ff" : "#ff6b4a",
      };
    }

    startLoop() {
      if (this._rafId) return;
      this._lastTs = performance.now();
      const tick = (ts) => {
        const dt = Math.min(0.1, Math.max(0, (ts - this._lastTs) / 1000));
        this._lastTs = ts;
        this.update(dt);
        if (!this._rafId) return;
        this.render();
        this._rafId = requestAnimationFrame(tick);
      };
      this._rafId = requestAnimationFrame(tick);
    }

    stopLoop() {
      this._physicsAccumulator = 0;
      if (this._rafId) {
        cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
    }

    setSurface(key) {
      if (SURFACES[key]) this.surfaceKey = key;
    }

    setMode(mode) {
      this.mode = ["pvp", "practice"].includes(mode) ? mode : "ai";
      if (!this.players[2].connected && this.mode === "ai") {
        this.players[2].name = `CPU (${this.aiLevel.toUpperCase()})`;
      } else if (this.mode === "practice") {
        this.players[2].name = "Ball Machine";
      } else if (this.players[2].connected) {
        // Keep connected phone name
      } else {
        this.players[2].name = "Player 2";
      }
      this.emitState();
    }

    setAiLevel(level) {
      if (AI_LEVELS[level]) {
        this.aiLevel = level;
        if (this.mode === "ai" && !this.players[2].connected) {
          this.players[2].name = `CPU (${level.toUpperCase()})`;
        }
      }
    }

    setTargetGames(g) {
      this.targetGames = Number(g) || 3;
    }

    setAutoFootwork(enabled) {
      this.autoFootwork = !!enabled;
    }

    setPlayerConnected(slot, connected, name) {
      const p = this.players[slot];
      if (!p) return;
      p.connected = connected;
      if (!connected) { p.moveInput = 0; p.moveDepth=0; p.joystickMode=false; p.vx=p.vy=0; p.pendingSwing = null; p.swingBufferTimer = 0; }
      if (connected && name) {
        p.name = name;
      } else if (!connected) {
        p.name = slot === 2 && this.mode === "ai" ? `CPU (${this.aiLevel.toUpperCase()})` : `Player ${slot}`;
      }
      this.emitState();
    }

    startNewMatch() {
      this.score = {
        p1Points: 0,
        p2Points: 0,
        p1Games: 0,
        p2Games: 0,
        server: 1,
        faults: 0,
        winner: null,
        rallyCount: 0,
        bestRally: 0,
        lastSpeedKmh: 0,
      };
      this.particles = [];
      this.callouts = [];
      this._setupServe();
      this.addCallout("MATCH START!", "#2be4ff", 1.5);
      global.TennisAudio?.playWhistleCall("point");
      this.emitState();
    }

    _setupServe() {
      if (this.mode === "practice") this.score.server = 2;
      for(const p of Object.values(this.players)){p.hitCooldown=0;p.pendingSwing=null;p.swingBufferTimer=0;p.swingAnim=0;p.moveInput=0;p.moveDepth=0;p.vx=p.vy=0;}
      const srv = this.score.server;
      const rcv = srv === 1 ? 2 : 1;
      const totalPts = this.score.p1Points + this.score.p2Points;
      const deuceSide = totalPts % 2 === 0;

      // From P1's perspective: deuce is right (+x), ad is left (-x).
      // From P2's perspective (facing -y): deuce is P2's right (-x), ad is P2's left (+x).
      const srvSign = srv === 1 ? -1 : 1;
      const srvX = srv === 1 ? (deuceSide ? 1.65 : -1.65) : (deuceSide ? -1.65 : 1.65);
      const rcvX = -srvX * 0.95;

      this.players[srv].x = srvX;
      this.players[srv].y = 12.1 * srvSign;
      this.players[rcv].x = rcvX;
      this.players[rcv].y = 11.5 * -srvSign;

      this.ball.active = false;
      this.ball.x = srvX + (srv === 1 ? 0.35 : -0.35);
      this.ball.y = 11.7 * srvSign;
      this.ball.z = 1.05;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.ball.vz = 0;
      this.ball.spin = 0;
      this.ball.lastHitter = srv;
      this.ball.bouncesOnTargetSide = 0;
      this.ball.isServe = true;
      this.ball.serveFaultChecked = false;
      this.ball.trail = [];

      this.phase = "awaiting_serve";
      this.phaseTimer = 0;
      this.aiServeTimer = 0.85;
      this.score.rallyCount = 0;
      this.emitState();
    }

    handleInputSwing(slot, data = {}) {
      const p = this.players[slot];
      if (!p) return;
      if (this.phase === "idle" || this.phase === "match_over") return;
      if (p.hitCooldown > 0) return;

      const power = clamp(Number(data.power ?? 0.9), 0.35, 1.45);
      const angle = clamp(Number(data.angle ?? 0), -1, 1);
      const spin = clamp(Number(data.spin ?? 0.2), -1, 1);
      const hand = data.hand === "backhand" ? "backhand" : "forehand";
      const kind = data.kind || "groundstroke";

      p.swingAnim = 1.0;
      p.swingDir = hand === "backhand" ? -1 : 1;
      p.swingKind = kind;
      p.hitCooldown = 0.24;

      // Serve handling
      if (this.phase === "awaiting_serve" && this.score.server === slot) {
        if (kind === "toss") {
          this._startToss(slot);
          return;
        }
        // Instant one-motion serve: toss briefly and launch or strike immediately!
        this._executeServe(slot, power, angle, spin, 1.0);
        return;
      }

      if (this.phase === "toss" && this.score.server === slot) {
        // Quality based on ball height near sweet spot (~2.4m)
        const heightDiff = Math.abs(this.ball.z - 2.45);
        const tossBonus = heightDiff < 0.35 ? 1.18 : heightDiff < 0.7 ? 1.04 : 0.88;
        this._executeServe(slot, power, angle, spin, tossBonus);
        return;
      }

      if (this.phase === "rally") {
        // Buffer swing slightly (160ms) so slightly-early swings still connect naturally!
        p.swingBufferTimer = 0.16;
        p.pendingSwing = { power, angle, spin, hand, kind };
        this._tryHitBall(slot);
      }
    }

    handleAction(slot, action) {
      if (action === "toss" && this.phase === "awaiting_serve" && this.score.server === slot) {
        this._startToss(slot);
      } else if (action === "start" && (this.phase === "idle" || this.phase === "match_over")) {
        this.startNewMatch();
      }
    }

    handleTilt(slot, data) {
      const p = this.players[slot];
      if (!p) return;
      if(!p.joystickMode)p.moveInput = clamp(Number(data.move ?? 0)||0, -1, 1);
      p.tiltRoll = clamp(Number(data.roll ?? 0), -1, 1);
    }

    handleMove(slot, dir, depth=0, joystick=false, route="direct") {
      const p = this.players[slot];
      if (!p) return;
      p.joystickMode=!!joystick;
      p.joystickUpdated=performance.now();
      p.joystickTimeout=route==="online"?1800:550;
      let x=clamp(Number(dir)||0,-1,1),y=clamp(Number(depth)||0,-1,1);
      const directionOnly = joystick && route !== "pose";
      const magnitude=directionOnly?(Math.hypot(x,y)||1):Math.max(1,Math.hypot(x,y));
      p.moveInput=x/magnitude;p.moveDepth=y/magnitude;
      if(joystick&&!x&&!y){p.vx=p.vy=0;}
    }

    _startToss(slot) {
      const p = this.players[slot];
      this.phase = "toss";
      this.phaseTimer = 0;
      this.ball.active = true;
      this.ball.x = p.x + (slot === 1 ? 0.25 : -0.25);
      this.ball.y = p.y + (slot === 1 ? 0.35 : -0.35);
      this.ball.z = 1.15;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.ball.vz = 6.2;
      this.ball.spin = 0;
      this.ball.trail = [];
      this.emitState();
    }

    _executeServe(slot, power, angle, spin, tossBonus = 1.0) {
      const srv = this.players[slot];
      const forwardSign = slot === 1 ? 1 : -1;
      const totalPts = this.score.p1Points + this.score.p2Points;
      const deuceSide = totalPts % 2 === 0;

      // Target service box: cross-court diagonal!
      // P1 deuce (right, +x) aims into P2's right box (-x, y: 0..6.4)
      const boxCenterX = slot === 1 ? (deuceSide ? -2.05 : 2.05) : (deuceSide ? 2.05 : -2.05);
      const targetX = clamp(boxCenterX + angle * 1.95, -COURT.HALF_W - 0.35, COURT.HALF_W + 0.35);
      const targetY = (4.7 + (power - 0.85) * 1.1) * forwardSign;

      const startX = srv.x + (slot === 1 ? 0.22 : -0.22);
      const startY = srv.y + forwardSign * 0.4;
      const startZ = this.phase === "toss" ? clamp(this.ball.z, 1.8, 3.0) : 2.38;

      const speedFactor = clamp(power * tossBonus, 0.55, 1.45);
      const flightTime = lerp(0.84, 0.52, clamp((speedFactor - 0.55) / 0.9, 0, 1));

      this.ball.active = true;
      this.ball.x = startX;
      this.ball.y = startY;
      this.ball.z = startZ;
      this.ball.vx = (targetX - startX) / flightTime;
      this.ball.vy = (targetY - startY) / flightTime;

      const g = -11.2 - Math.max(0, spin) * 2.5;
      // Solve z(t) = startZ + vz*t + 0.5*g*t^2 = 0.04
      this.ball.vz = (0.04 - startZ - 0.5 * g * flightTime * flightTime) / flightTime;
      this.ball.spin = clamp(spin + 0.25, -0.6, 1.0);
      this.ball.lastHitter = slot;
      this.ball.bouncesOnTargetSide = 0;
      this.ball.isServe = true;
      this.ball.serveFaultChecked = false;
      this.ball.trail = [];

      const speedKmh = Math.round(Math.hypot(this.ball.vx, this.ball.vy) * 4.3);
      this.score.lastSpeedKmh = speedKmh;
      this.score.rallyCount = 1;

      this.phase = "rally";
      this.phaseTimer = 0;
      this.cameraShake = 0.25 * speedFactor;

      const quality = speedFactor > 1.15 ? "perfect" : "good";
      this._spawnBurst(startX, startY, startZ, quality === "perfect" ? "#ffd166" : "#b8ff3b", 12);
      this.addCallout(`${speedKmh} KM/H`, quality === "perfect" ? "#ffd166" : "#e8f4ff", 1.0);
      global.TennisAudio?.playHit(speedFactor, quality, true);
      this.cb.onFeedback?.(slot, {
        event: quality === "perfect" ? "perfect" : "hit",
        quality,
        speedKmh,
      });
      this.emitState();
    }

    _tryHitBall(slot) {
      const p = this.players[slot];
      if (!p || !p.pendingSwing || p.swingBufferTimer <= 0 || !this.ball.active) return false;
      // Can only hit ball moving toward your side (or after it bounced from opponent)
      if (this.ball.lastHitter === slot) return false;
      if ((slot === 1 ? this.ball.y > 0 : this.ball.y < 0)) return false;
      // A serve must land in the service box before the receiver may return it.
      if (this.ball.isServe && this.ball.bouncesOnTargetSide === 0) return false;

      const dy = Math.abs(this.ball.y - p.y);
      const dx = Math.abs(this.ball.x - p.x);
      if (dy > 3.1 || dx > 3.3 || this.ball.z > 3.5) return false;

      // Must not have bounced twice already
      if (this.ball.bouncesOnTargetSide >= 2) return false;

      const { power, angle, spin, hand } = p.pendingSwing;
      p.pendingSwing = null;
      p.swingBufferTimer = 0;

      // Evaluate timing quality
      const dist = Math.hypot(dx * 0.7, dy);
      let quality = "good";
      let timingBias = 0; // early pulls cross, late pushes
      const signedDy = (this.ball.y - p.y) * (slot === 1 ? 1 : -1); // positive = in front of player

      if (dist < 1.15 && signedDy > -0.2) {
        quality = "perfect";
      } else if (signedDy > 1.45) {
        quality = "early";
        timingBias = slot === 1 ? -0.32 : 0.32;
      } else if (signedDy < -0.45) {
        quality = "late";
        timingBias = slot === 1 ? 0.35 : -0.35;
      }

      const isSmash = this.ball.z > 1.85 && Math.abs(p.y) < 7.5;
      const forwardSign = slot === 1 ? 1 : -1;

      // Compute placement target on opponent's half
      const qMul = quality === "perfect" ? 1.18 : quality === "good" ? 1.0 : 0.88;
      const aimFactor = clamp(angle + timingBias * 0.7, -1.1, 1.1);

      // Slight risk of hitting out if overpowered + extreme angle
      const maxLateral = COURT.HALF_W - 0.28 + (power > 1.2 ? 0.65 : 0.15);
      const targetX = clamp(aimFactor * maxLateral, -COURT.HALF_W - 0.85, COURT.HALF_W + 0.85);
      const depth = clamp(lerp(5.2, 10.9, clamp((power * qMul - 0.45) / 0.95, 0, 1)), 3.2, COURT.HALF_L + 0.45);
      const targetY = depth * forwardSign;

      const speedScale = clamp(power * qMul * (isSmash ? 1.24 : 1.0), 0.5, 1.55);
      const flightTime = lerp(1.18, 0.56, clamp((speedScale - 0.5) / 1.05, 0, 1));

      const startX = this.ball.x;
      const startY = this.ball.y;
      const startZ = Math.max(0.35, this.ball.z);

      this.ball.vx = (targetX - startX) / flightTime;
      this.ball.vy = (targetY - startY) / flightTime;

      const effectiveSpin = isSmash ? 0.55 : spin;
      const g = -11.2 - (effectiveSpin > 0 ? effectiveSpin * 3.8 : effectiveSpin * 2.0);

      // Ensure ball clears net at y=0 (unless severely mis-hit)
      let vz = (0.04 - startZ - 0.5 * g * flightTime * flightTime) / flightTime;
      if (Math.abs(this.ball.vy) > 0.1) {
        const tNet = (0 - startY) / this.ball.vy;
        if (tNet > 0 && tNet < flightTime) {
          const zAtNet = startZ + vz * tNet + 0.5 * g * tNet * tNet;
          const minNetClear = power > 1.25 && quality !== "perfect" ? 0.95 : 1.18;
          if (zAtNet < minNetClear) {
            vz += (minNetClear - zAtNet) / tNet;
          }
        }
      }

      this.ball.vz = vz;
      this.ball.spin = effectiveSpin;
      this.ball.lastHitter = slot;
      this.ball.bouncesOnTargetSide = 0;
      this.ball.isServe = false;

      // Decide next AI destination
      if (this.mode === "ai" && slot === 1) {
        const lvl = AI_LEVELS[this.aiLevel];
        this.aiTargetX = clamp(targetX + (Math.random() - 0.5) * (1 - lvl.accuracy) * 2.2, -4.6, 4.6);
      }

      this.score.rallyCount += 1;
      if (this.score.rallyCount > this.score.bestRally) {
        this.score.bestRally = this.score.rallyCount;
      }

      const speedKmh = Math.round(Math.hypot(this.ball.vx, this.ball.vy) * 4.1);
      this.score.lastSpeedKmh = speedKmh;

      p.swingAnim = 1.0;
      p.swingDir = hand === "backhand" ? -1 : 1;
      p.swingKind = isSmash ? "smash" : "groundstroke";

      if (quality === "perfect" || isSmash) {
        this.cameraShake = isSmash ? 0.35 : 0.2;
        this.addCallout(isSmash ? `SMASH! ${speedKmh} KM/H` : `PERFECT!`, "#ffd166", 0.95);
        this._spawnBurst(startX, startY, startZ, "#ffd166", 14);
      } else {
        this._spawnBurst(startX, startY, startZ, "#c8ff3d", 7);
      }

      global.TennisAudio?.playHit(speedScale, quality, isSmash);
      this.cb.onFeedback?.(slot, {
        event: quality === "perfect" ? "perfect" : "hit",
        quality,
        speedKmh,
      });

      return true;
    }

    update(dt) {
      if (!Number.isFinite(dt) || dt <= 0) return;
      // Keep contacts and bounce outcomes stable at 30/60/120 Hz; never catch up a hidden tab.
      const step = 1 / 120;
      this._physicsAccumulator += Math.min(dt, .1);
      while (this._physicsAccumulator + 1e-10 >= step) {
        this._physicsAccumulator -= step;
        this._step(step);
      }
    }

    _step(dt) {
      // Decay visual timers
      this.netRipple = Math.max(0, this.netRipple - dt * 2.6);
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.4);

      this._updateParticles(dt);
      this._updateCallouts(dt);
      this._updatePlayers(dt);

      if (this.phase === "awaiting_serve") {
        if (this.mode === "practice" && this.score.server === 2) {
          this.aiServeTimer -= dt;
          if (this.aiServeTimer <= 0) {
            this.aiServeTimer = 1.15 + Math.random() * 0.3;
            this.handleInputSwing(2, {
              power: 0.72 + Math.random() * 0.22,
              angle: (Math.random() - 0.5) * 0.74,
              spin: 0.12,
              kind: "serve",
            });
          }
        }
        // AI auto-serves
        if (this.mode === "ai" && this.score.server === 2 && !this.players[2].connected) {
          this.aiServeTimer -= dt;
          if (this.aiServeTimer <= 0) {
            const lvl = AI_LEVELS[this.aiLevel];
            this.handleInputSwing(2, {
              power: lvl.power * (0.9 + Math.random() * 0.2),
              angle: (Math.random() - 0.5) * 0.8,
              spin: 0.3,
              kind: "serve",
            });
          }
        }
      } else if (this.phase === "toss") {
        this.ball.vz += -11.2 * dt;
        this.ball.z += this.ball.vz * dt;
        if (this.ball.z <= 0.1 && this.ball.vz < 0) {
          // Missed toss: reset serve without fault (friendly!)
          this.addCallout("TOSS RESET", "#94a3b8", 0.7);
          this._setupServe();
        }
      } else if (this.phase === "rally") {
        this._updateBall(dt);
        if (this.mode === "ai" && !this.players[2].connected) {
          this._updateAI(dt);
        }
      } else if (this.phase === "point_over") {
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) {
          this._setupServe();
        }
      }

      // Smooth camera horizontal follow
      const targetCamX = clamp(this.ball.x * 0.16, -1.2, 1.2);
      this.camX = lerp(this.camX, targetCamX, Math.min(1, dt * 4.5));

      this._stateSyncTimer += dt;
      if (this._stateSyncTimer >= 0.45) {
        this._stateSyncTimer = 0;
        this.emitState();
      }
    }

    _updatePlayers(dt) {
      // Keyboard controls for local testing / hybrid play
      const p1KeyMove = (this.keys["KeyD"] || this.keys["ArrowRight"] ? 1 : 0) - (this.keys["KeyA"] || this.keys["ArrowLeft"] ? 1 : 0);
      const p2KeyMove = (this.keys["KeyL"] ? 1 : 0) - (this.keys["KeyJ"] ? 1 : 0);

      for (const slot of [1, 2]) {
        const p = this.players[slot];
        p.hitCooldown = Math.max(0, p.hitCooldown - dt);
        p.swingAnim = Math.max(0, p.swingAnim - dt * 3.4);

        if (p.swingBufferTimer > 0) {
          p.swingBufferTimer -= dt;
          if (p.swingBufferTimer <= 0) {
            p.pendingSwing = null;
          } else if (this._tryHitBall(slot)) {
            continue;
          }
        }

        if (this.phase === "toss" || (this.phase === "awaiting_serve" && !p.joystickMode)) continue;
        if (slot === 2 && (this.mode === "practice" || (this.mode === "ai" && !p.connected))) continue;

        if(p.joystickMode && performance.now()-p.joystickUpdated>(p.joystickTimeout||550)){p.moveInput=p.moveDepth=0;p.vx=p.vy=0;}
        const keyDir = p.connected ? 0 : (slot === 1 ? p1KeyMove : p2KeyMove);
        const manualDir = Math.abs(keyDir) > 0.05 ? keyDir : p.moveInput;

        let desiredVx = manualDir * 7.8;
        let desiredVy = p.moveDepth * 7.8;

        // Wii-style Auto-Footwork: guide player gently toward incoming ball on their half
        if (this.autoFootwork && !p.joystickMode && Math.abs(manualDir) < 0.15 && this.phase === "rally") {
          const isIncoming = this.ball.lastHitter !== slot;
          if (isIncoming) {
            const diffX = this.ball.x - p.x;
            desiredVx = clamp(diffX * 4.2, -7.2, 7.2);
            // Step forward slightly for short balls, recover toward baseline for deep balls
            const homeY = slot === 1 ? -11.4 : 11.4;
            const idealY = slot === 1
              ? clamp(this.ball.y - 1.1, -12.6, -4.5)
              : clamp(this.ball.y + 1.1, 4.5, 12.6);
            const targetY = lerp(homeY, idealY, 0.45);
            desiredVy = clamp((targetY - p.y) * 2.5, -4.0, 4.0);
          } else {
            // Recover gently toward center baseline
            const homeY = slot === 1 ? -11.4 : 11.4;
            desiredVx = clamp((0 - p.x) * 1.4, -3.5, 3.5);
            desiredVy = clamp((homeY - p.y) * 2.0, -3.2, 3.2);
          }
        }

        if (p.connected && p.joystickMode) {
          p.vx = desiredVx;
          p.vy = desiredVy;
        } else {
          p.vx = lerp(p.vx, desiredVx, Math.min(1, dt * 11));
          p.vy = lerp(p.vy, desiredVy, Math.min(1, dt * 8));
        }
        p.x = clamp(p.x + p.vx * dt, -5.6, 5.6);
        p.y = slot === 1 ? clamp(p.y + p.vy * dt, -13.6, -2.0) : clamp(p.y + p.vy * dt, 2.0, 13.6);
        if(this.phase==="awaiting_serve"&&this.score.server===slot){
          p.y=slot===1?clamp(p.y,-13.6,-11.89):clamp(p.y,11.89,13.6);
          this.ball.x=p.x+(slot===1?.35:-.35);
          this.ball.y=p.y+(slot===1?.4:-.4);
        }
      }
    }

    _updateAI(dt) {
      const ai = this.players[2];
      const lvl = AI_LEVELS[this.aiLevel];
      this.aiSwingCooldown = Math.max(0, this.aiSwingCooldown - dt);

      const incoming = this.ball.lastHitter === 1;
      const targetX = incoming ? clamp(this.ball.x, -5.2, 5.2) : 0;
      const targetY = incoming ? clamp(this.ball.y + 0.9, 3.2, 12.6) : 11.5;

      const dx = targetX - ai.x;
      const dy = targetY - ai.y;
      ai.vx = clamp(dx * 5.0, -lvl.speed, lvl.speed);
      ai.vy = clamp(dy * 3.2, -lvl.speed * 0.65, lvl.speed * 0.65);
      ai.x = clamp(ai.x + ai.vx * dt, -5.5, 5.5);
      ai.y = clamp(ai.y + ai.vy * dt, 2.5, 13.5);

      if (incoming && this.aiSwingCooldown <= 0 && this.ball.y > 1.5) {
        const distY = Math.abs(this.ball.y - ai.y);
        const distX = Math.abs(this.ball.x - ai.x);
        if (distY < 1.8 && distX < 2.4 && this.ball.z < 2.8) {
          this.aiSwingCooldown = 0.45;
          // Occasional miss on lower difficulty or extreme wide balls
          if (distX > 2.15 && Math.random() < lvl.error) return;
          const aimX = (Math.random() - 0.5) * 1.65 * lvl.accuracy;
          const hand = this.ball.x > ai.x ? "backhand" : "forehand";
          this.handleInputSwing(2, {
            power: lvl.power * (0.88 + Math.random() * 0.25),
            angle: aimX,
            spin: Math.random() < 0.65 ? 0.35 : -0.2,
            hand,
            kind: "groundstroke",
          });
        }
      }
    }

    _updateBall(dt) {
      const b = this.ball;
      const surf = SURFACES[this.surfaceKey];
      const prevY = b.y;

      // Record trail
      b.trail.push({ x: b.x, y: b.y, z: b.z });
      if (b.trail.length > 16) b.trail.shift();

      const g = -11.2 - (b.spin > 0 ? b.spin * 3.8 : b.spin * 2.0);
      b.vz += g * dt;
      // Subtle air drag
      b.vx *= 1 - 0.05 * dt;
      b.vy *= 1 - 0.05 * dt;

      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;

      // Net collision check (crossing y = 0)
      if ((prevY < 0 && b.y >= 0) || (prevY > 0 && b.y <= 0)) {
        const netH = lerp(COURT.NET_H_CENTER, COURT.NET_H_POST, clamp(Math.abs(b.x) / COURT.DOUBLES_W, 0, 1));
        if (Math.abs(b.x) <= COURT.DOUBLES_W && b.z < netH + 0.03) {
          // Hit the net!
          this.netRipple = 1.0;
          global.TennisAudio?.playNet();
          b.y = prevY < 0 ? -0.15 : 0.15;
          b.vy *= -0.22;
          b.vx *= 0.35;
          b.vz = 1.5;

          const hitter = b.lastHitter;
          const winner = hitter === 1 ? 2 : 1;
          if (b.isServe) {
            this._registerServeFault(hitter, "NET FAULT!");
          } else {
            this._awardPoint(winner, "NET!");
          }
          return;
        }
      }

      // Ground bounce check
      if (b.z <= 0.035 && b.vz < 0) {
        b.z = 0.035;
        const hitter = b.lastHitter;
        const targetSide = hitter === 1 ? 1 : -1; // y > 0 if P1 hit it, y < 0 if P2 hit it
        const onTargetSide = (b.y * targetSide) > 0;

        global.TennisAudio?.playBounce(this.surfaceKey, Math.min(1.4, Math.abs(b.vz) / 8));
        this._spawnBurst(b.x, b.y, 0.05, surf.dust, 8);

        if (b.bouncesOnTargetSide === 0) {
          // First bounce — check IN vs OUT
          if (!onTargetSide) {
            // Bounced on own side before crossing net
            const winner = hitter === 1 ? 2 : 1;
            if (b.isServe) this._registerServeFault(hitter, "FAULT!");
            else this._awardPoint(winner, "SHORT!");
            return;
          }

          if (b.isServe && !b.serveFaultChecked) {
            b.serveFaultChecked = true;
            const inServiceDepth = Math.abs(b.y) <= COURT.SERVICE_L + 0.08;
            const totalPts = this.score.p1Points + this.score.p2Points;
            const deuceSide = totalPts % 2 === 0;
            // Validate correct diagonal service box
            const expectedSign = hitter === 1 ? (deuceSide ? -1 : 1) : (deuceSide ? 1 : -1);
            const inServiceBox = inServiceDepth && Math.abs(b.x) <= COURT.HALF_W + 0.08 && (b.x * expectedSign >= -0.2);
            if (!inServiceBox) {
              this._registerServeFault(hitter, "FAULT!");
              return;
            }
          } else {
            const inCourt = Math.abs(b.x) <= COURT.HALF_W + 0.08 && Math.abs(b.y) <= COURT.HALF_L + 0.08;
            if (!inCourt) {
              const winner = hitter === 1 ? 2 : 1;
              this._awardPoint(winner, "OUT!");
              return;
            }
          }
        }

        b.bouncesOnTargetSide += 1;
        if (b.bouncesOnTargetSide >= 2) {
          // Double bounce -> hitter wins point!
          const isAce = b.isServe && this.score.rallyCount === 1;
          this._awardPoint(hitter, isAce ? "ACE!" : "WINNER!");
          return;
        }

        // Bounce physics
        b.vz = Math.abs(b.vz) * surf.restitution;
        b.vx *= surf.friction;
        b.vy *= surf.friction + (b.spin > 0 ? b.spin * 0.08 : 0);
        b.spin *= 0.45;
      }

      // Way out-of-bounds safety check
      if (Math.abs(b.y) > 21 || Math.abs(b.x) > 13) {
        if (b.bouncesOnTargetSide === 0) {
          const hitter = b.lastHitter;
          if (b.isServe) this._registerServeFault(hitter, "FAULT!");
          else this._awardPoint(hitter === 1 ? 2 : 1, "OUT!");
        } else {
          this._awardPoint(b.lastHitter, "WINNER!");
        }
      }
    }

    _registerServeFault(serverSlot, label) {
      this.score.faults += 1;
      global.TennisAudio?.playWhistleCall("fault");
      if (this.score.faults === 1) {
        this.addCallout(`${label} — 2ND SERVE`, "#ff9f1c", 1.3);
        this.phase = "point_over";
        this.phaseTimer = 1.15;
        this.ball.active = false;
        this.emitState();
      } else {
        this.score.faults = 0;
        const receiver = serverSlot === 1 ? 2 : 1;
        this._awardPoint(receiver, "DOUBLE FAULT!");
      }
    }

    _awardPoint(winnerSlot, reason) {
      if (this.phase === "point_over" || this.phase === "match_over") return;
      this.score.faults = 0;
      const loserSlot = winnerSlot === 1 ? 2 : 1;

      if (winnerSlot === 1) this.score.p1Points += 1;
      else this.score.p2Points += 1;

      const p1 = this.score.p1Points;
      const p2 = this.score.p2Points;

      let gameWinner = null;
      if ((p1 >= 4 || p2 >= 4) && Math.abs(p1 - p2) >= 2) {
        gameWinner = p1 > p2 ? 1 : 2;
      }

      if (gameWinner) {
        if (gameWinner === 1) this.score.p1Games += 1;
        else this.score.p2Games += 1;
        this.score.p1Points = 0;
        this.score.p2Points = 0;
        this.score.server = this.score.server === 1 ? 2 : 1;

        const g1 = this.score.p1Games;
        const g2 = this.score.p2Games;
        if (g1 >= this.targetGames || g2 >= this.targetGames) {
          this.score.winner = gameWinner;
          this.phase = "match_over";
          const winName = this.players[gameWinner].name;
          this.addCallout(`${winName.toUpperCase()} WINS!`, "#ffd166", 3.5);
          global.TennisAudio?.playWhistleCall("win");
          global.TennisAudio?.playCrowd(1.1);
          this.cb.onFeedback?.(gameWinner, { event: "match_won" });
          this.cb.onFeedback?.(loserSlot, { event: "point_lost" });
          this.emitState();
          return;
        } else {
          this.addCallout(`GAME ${this.players[gameWinner].name.toUpperCase()}!`, "#2be4ff", 1.8);
          global.TennisAudio?.playWhistleCall("win");
          global.TennisAudio?.playCrowd(0.9);
        }
      } else {
        const bannerColor = winnerSlot === 1 ? "#2be4ff" : "#ff6b4a";
        this.addCallout(`${reason} (${this.players[winnerSlot].name})`, bannerColor, 1.35);
        global.TennisAudio?.playWhistleCall("point");
        if (this.score.rallyCount >= 4 || reason === "ACE!") {
          global.TennisAudio?.playCrowd(0.75);
        }
      }

      this.cb.onFeedback?.(winnerSlot, { event: "point_won", reason });
      this.cb.onFeedback?.(loserSlot, { event: "point_lost", reason });

      this.phase = "point_over";
      this.phaseTimer = 1.6;
      this.emitState();
    }

    getScoreText() {
      const p1 = this.score.p1Points;
      const p2 = this.score.p2Points;
      if (p1 >= 3 && p2 >= 3) {
        if (p1 === p2) return "DEUCE";
        return p1 > p2 ? "AD - 40" : "40 - AD";
      }
      return `${POINT_LABELS[Math.min(3, p1)]} - ${POINT_LABELS[Math.min(3, p2)]}`;
    }

    emitState() {
      this.cb.onStateChange?.({
        type: "state",
        phase: this.phase,
        servingSlot: this.score.server,
        faults: this.score.faults,
        scoreDisplay: this.getScoreText(),
        p1Points: this.score.p1Points,
        p2Points: this.score.p2Points,
        p1Games: this.score.p1Games,
        p2Games: this.score.p2Games,
        targetGames: this.targetGames,
        rallyCount: this.score.rallyCount,
        bestRally: this.score.bestRally,
        lastSpeedKmh: this.score.lastSpeedKmh,
        winner: this.score.winner,
        p1Name: this.players[1].name,
        p2Name: this.players[2].name,
        mode: this.mode,
      });
    }

    addCallout(text, color = "#ffffff", duration = 1.2) {
      this.callouts.push({ text, color, life: duration, maxLife: duration });
    }

    _spawnBurst(x, y, z, color, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 1.2 + Math.random() * 3.2;
        this.particles.push({
          x,
          y,
          z,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          vz: 1.0 + Math.random() * 2.8,
          life: 0.42 + Math.random() * 0.25,
          maxLife: 0.65,
          color,
          size: 2.5 + Math.random() * 3.5,
        });
      }
    }

    _updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.vz -= 9.5 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.z = Math.max(0, pt.z + pt.vz * dt);
        pt.life -= dt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }
    }

    _updateCallouts(dt) {
      for (let i = this.callouts.length - 1; i >= 0; i--) {
        this.callouts[i].life -= dt;
        if (this.callouts[i].life <= 0) this.callouts.splice(i, 1);
      }
    }

    // 3D Projection from elevated broadcast camera behind Player 1
    project(x, y, z) {
      const w = this.canvas.width;
      const h = this.canvas.height;
      const shakeX = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.35 : 0;
      const shakeZ = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.35 : 0;

      const camX = this.camX + shakeX;
      const camY = -20.8;
      const camZ = 9.4 + shakeZ;

      const lookX = this.camX * 0.35;
      const lookY = 1.6;
      const lookZ = 0.25;

      // Forward unit vector
      let fx = lookX - camX;
      let fy = lookY - camY;
      let fz = lookZ - camZ;
      const fLen = Math.hypot(fx, fy, fz);
      fx /= fLen; fy /= fLen; fz /= fLen;

      // Right = normalize(cross(f, (0,0,1))) = (fy, -fx, 0)
      let rx = fy;
      let ry = -fx;
      const rLen = Math.hypot(rx, ry);
      rx /= rLen; ry /= rLen;
      const rz = 0;

      // Up = cross(r, f)
      const ux = ry * fz - rz * fy;
      const uy = rz * fx - rx * fz;
      const uz = rx * fy - ry * fx;

      const dx = x - camX;
      const dy = y - camY;
      const dz = z - camZ;

      const cx = dx * rx + dy * ry + dz * rz;
      const cy = dx * ux + dy * uy + dz * uz;
      const cz = dx * fx + dy * fy + dz * fz;

      if (cz <= 0.6) return null;

      const focal = h * 1.18;
      return {
        x: w * 0.5 + (cx / cz) * focal,
        y: h * 0.51 - (cy / cz) * focal,
        scale: focal / cz,
        depth: cz,
      };
    }

    render() {
      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;
      const surf = SURFACES[this.surfaceKey];

      // Stadium sky & backdrop
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, surf.skyTop);
      sky.addColorStop(0.45, surf.skyBot);
      sky.addColorStop(1, "#070b14");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Stadium floodlight glow
      const glow = ctx.createRadialGradient(w * 0.5, h * 0.18, 20, w * 0.5, h * 0.25, w * 0.65);
      glow.addColorStop(0, this.surfaceKey === "neon" ? "rgba(0,240,255,0.16)" : "rgba(255,255,240,0.12)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      this._drawCourt(ctx, surf);

      // Depth-sorted entities: players, net, ball
      const drawList = [];
      drawList.push({ y: this.players[2].y, fn: () => this._drawPlayer(ctx, this.players[2]) });
      drawList.push({ y: 0, fn: () => this._drawNet(ctx, surf) });
      drawList.push({ y: this.players[1].y, fn: () => this._drawPlayer(ctx, this.players[1]) });

      if (this.ball.active || this.phase === "awaiting_serve") {
        drawList.push({ y: this.ball.y, fn: () => this._drawBall(ctx) });
      }

      // Draw far-to-near (larger y is farther away!)
      drawList.sort((a, b) => b.y - a.y);
      for (const item of drawList) item.fn();

      this._drawParticles(ctx);
      this._drawCallouts(ctx, w, h);
    }

    _poly(ctx, pts, fill, stroke = null, lineWidth = 2) {
      const projected = pts.map((p) => this.project(p[0], p[1], p[2] ?? 0));
      if (projected.some((p) => !p)) return;
      ctx.beginPath();
      ctx.moveTo(projected[0].x, projected[0].y);
      for (let i = 1; i < projected.length; i++) ctx.lineTo(projected[i].x, projected[i].y);
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
    }

    _line3D(ctx, p1, p2, color, width = 2) {
      const a = this.project(p1[0], p1[1], p1[2] ?? 0);
      const b = this.project(p2[0], p2[1], p2[2] ?? 0);
      if (!a || !b) return;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }

    _drawCourt(ctx, surf) {
      // Outer apron
      this._poly(
        ctx,
        [[-8.5, 16.5], [8.5, 16.5], [8.5, -16.5], [-8.5, -16.5]],
        surf.outer
      );

      // Playing court (doubles rectangle)
      this._poly(
        ctx,
        [
          [-COURT.DOUBLES_W, COURT.HALF_L],
          [COURT.DOUBLES_W, COURT.HALF_L],
          [COURT.DOUBLES_W, -COURT.HALF_L],
          [-COURT.DOUBLES_W, -COURT.HALF_L],
        ],
        surf.inner
      );

      // Mowed grass stripes
      if (surf.stripe) {
        for (let y = -COURT.HALF_L; y < COURT.HALF_L; y += 2.377) {
          const idx = Math.round((y + COURT.HALF_L) / 2.377);
          if (idx % 2 === 0) {
            this._poly(
              ctx,
              [
                [-COURT.DOUBLES_W, y + 2.377],
                [COURT.DOUBLES_W, y + 2.377],
                [COURT.DOUBLES_W, y],
                [-COURT.DOUBLES_W, y],
              ],
              surf.stripe
            );
          }
        }
      }

      // Court Lines
      const lc = surf.line;
      const lw = this.surfaceKey === "neon" ? 2.4 : 2.2;
      // Baselines & Doubles sidelines
      this._line3D(ctx, [-COURT.DOUBLES_W, COURT.HALF_L], [COURT.DOUBLES_W, COURT.HALF_L], lc, lw);
      this._line3D(ctx, [-COURT.DOUBLES_W, -COURT.HALF_L], [COURT.DOUBLES_W, -COURT.HALF_L], lc, lw + 0.8);
      this._line3D(ctx, [-COURT.DOUBLES_W, COURT.HALF_L], [-COURT.DOUBLES_W, -COURT.HALF_L], lc, lw);
      this._line3D(ctx, [COURT.DOUBLES_W, COURT.HALF_L], [COURT.DOUBLES_W, -COURT.HALF_L], lc, lw);
      // Singles sidelines
      this._line3D(ctx, [-COURT.HALF_W, COURT.HALF_L], [-COURT.HALF_W, -COURT.HALF_L], lc, lw);
      this._line3D(ctx, [COURT.HALF_W, COURT.HALF_L], [COURT.HALF_W, -COURT.HALF_L], lc, lw);
      // Service lines & center service line
      this._line3D(ctx, [-COURT.HALF_W, COURT.SERVICE_L], [COURT.HALF_W, COURT.SERVICE_L], lc, lw);
      this._line3D(ctx, [-COURT.HALF_W, -COURT.SERVICE_L], [COURT.HALF_W, -COURT.SERVICE_L], lc, lw);
      this._line3D(ctx, [0, COURT.SERVICE_L], [0, -COURT.SERVICE_L], lc, lw);
      // Center marks
      this._line3D(ctx, [0, COURT.HALF_L], [0, COURT.HALF_L - 0.4], lc, lw);
      this._line3D(ctx, [0, -COURT.HALF_L], [0, -COURT.HALF_L + 0.4], lc, lw);
    }

    _drawNet(ctx, surf) {
      const ripple = Math.sin(performance.now() * 0.045) * this.netRipple * 0.12;
      const netW = COURT.DOUBLES_W + 0.45;

      // Shadow under net
      this._poly(
        ctx,
        [[-netW, 0.25], [netW, 0.25], [netW, -0.08], [-netW, -0.08]],
        "rgba(0,0,0,0.32)"
      );

      // Net mesh backdrop
      const pBL = this.project(-netW, 0, 0.05);
      const pBR = this.project(netW, 0, 0.05);
      const pTL = this.project(-netW, ripple * 0.3, COURT.NET_H_POST);
      const pTM = this.project(0, ripple, COURT.NET_H_CENTER);
      const pTR = this.project(netW, ripple * 0.3, COURT.NET_H_POST);
      if (!pBL || !pBR || !pTL || !pTM || !pTR) return;

      ctx.beginPath();
      ctx.moveTo(pBL.x, pBL.y);
      ctx.lineTo(pTL.x, pTL.y);
      ctx.quadraticCurveTo(pTM.x, pTM.y, pTR.x, pTR.y);
      ctx.lineTo(pBR.x, pBR.y);
      ctx.closePath();
      ctx.fillStyle = "rgba(15, 23, 42, 0.42)";
      ctx.fill();

      // Subtle vertical net cords
      ctx.strokeStyle = "rgba(255,255,255,0.16)";
      ctx.lineWidth = 1;
      for (let x = -5.2; x <= 5.2; x += 0.65) {
        const hAtX = lerp(COURT.NET_H_CENTER, COURT.NET_H_POST, Math.abs(x) / netW);
        const b = this.project(x, 0, 0.06);
        const t = this.project(x, ripple * (1 - Math.abs(x) / netW), hAtX);
        if (b && t) {
          ctx.beginPath();
          ctx.moveTo(b.x, b.y);
          ctx.lineTo(t.x, t.y);
          ctx.stroke();
        }
      }

      // White top net tape
      ctx.beginPath();
      ctx.moveTo(pTL.x, pTL.y);
      ctx.quadraticCurveTo(pTM.x, pTM.y, pTR.x, pTR.y);
      ctx.strokeStyle = this.surfaceKey === "neon" ? "#00f0ff" : "#f8fafc";
      ctx.lineWidth = 4;
      ctx.stroke();

      // Posts
      for (const px of [-netW, netW]) {
        const pb = this.project(px, 0, 0);
        const pt = this.project(px, 0, COURT.NET_H_POST + 0.06);
        if (pb && pt) {
          ctx.beginPath();
          ctx.moveTo(pb.x, pb.y);
          ctx.lineTo(pt.x, pt.y);
          ctx.strokeStyle = "#cbd5e1";
          ctx.lineWidth = 5;
          ctx.stroke();
        }
      }
    }

    _drawPlayer(ctx, p) {
      const base = this.project(p.x, p.y, 0);
      const head = this.project(p.x, p.y, 1.72);
      if (!base || !head) return;

      const s = base.scale;
      const bodyH = base.y - head.y;

      // Timing sweet-spot ring when ball is approaching this player!
      if (this.phase === "rally" && this.ball.lastHitter !== p.slot) {
        const dist = Math.hypot(this.ball.x - p.x, this.ball.y - p.y);
        if (dist < 6.5) {
          const ready = dist < 2.3;
          ctx.beginPath();
          ctx.ellipse(base.x, base.y, s * 1.15, s * 0.42, 0, 0, Math.PI * 2);
          ctx.strokeStyle = ready ? "#ffd166" : "rgba(255,255,255,0.28)";
          ctx.lineWidth = ready ? 3 : 1.5;
          ctx.stroke();
        }
      }

      // Ground shadow
      ctx.beginPath();
      ctx.ellipse(base.x, base.y, s * 0.55, s * 0.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,0.38)";
      ctx.fill();

      // Legs (subtle stride animation)
      const stride = Math.sin(performance.now() * 0.015) * clamp(Math.hypot(p.vx, p.vy) / 7, 0, 1) * s * 0.16;
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = Math.max(2, s * 0.11);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(base.x - s * 0.12, base.y - bodyH * 0.36);
      ctx.lineTo(base.x - s * 0.16 - stride, base.y);
      ctx.moveTo(base.x + s * 0.12, base.y - bodyH * 0.36);
      ctx.lineTo(base.x + s * 0.16 + stride, base.y);
      ctx.stroke();

      // Torso jersey
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.roundRect(
        base.x - s * 0.24,
        base.y - bodyH * 0.78,
        s * 0.48,
        bodyH * 0.44,
        s * 0.1
      );
      ctx.fill();

      // Head
      ctx.beginPath();
      ctx.arc(head.x, head.y + bodyH * 0.11, s * 0.18, 0, Math.PI * 2);
      ctx.fillStyle = "#fde68a";
      ctx.fill();

      // Headband
      ctx.fillStyle = p.color;
      ctx.fillRect(head.x - s * 0.17, head.y + bodyH * 0.05, s * 0.34, s * 0.06);

      // Racket & swing arc
      const restAngle = p.slot === 1 ? -0.45 : 0.45;
      const swingProgress = p.swingAnim > 0 ? Math.sin((1 - p.swingAnim) * Math.PI) : 0;
      const racketAngle = restAngle + p.swingDir * swingProgress * 2.1 + p.tiltRoll * 0.35;
      const shoulderX = base.x + p.swingDir * s * 0.24;
      const shoulderY = base.y - bodyH * 0.68;
      const handX = shoulderX + Math.cos(racketAngle) * s * 0.58;
      const handY = shoulderY + Math.sin(racketAngle) * s * 0.45;

      // Arm + Racket shaft
      ctx.beginPath();
      ctx.moveTo(shoulderX, shoulderY);
      ctx.lineTo(handX, handY);
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = Math.max(2, s * 0.08);
      ctx.stroke();

      // Racket head oval
      ctx.save();
      ctx.translate(handX + Math.cos(racketAngle) * s * 0.2, handY + Math.sin(racketAngle) * s * 0.16);
      ctx.rotate(racketAngle);
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.22, s * 0.14, 0, 0, Math.PI * 2);
      ctx.strokeStyle = p.swingAnim > 0.2 ? "#ffd166" : p.color;
      ctx.lineWidth = Math.max(2, s * 0.06);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.fill();
      ctx.restore();

      // Player tag
      ctx.font = `700 ${Math.max(11, Math.round(s * 0.28))}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(255,255,255,0.88)";
      ctx.fillText(p.name, base.x, head.y - s * 0.18);
    }

    _drawBall(ctx) {
      const b = this.ball;
      const shadow = this.project(b.x, b.y, 0.01);
      const ballP = this.project(b.x, b.y, b.z);
      if (!ballP) return;

      // Shadow
      if (shadow) {
        const sScale = shadow.scale * clamp(1 - b.z * 0.1, 0.45, 1.0);
        ctx.beginPath();
        ctx.ellipse(shadow.x, shadow.y, sScale * 0.24, sScale * 0.1, 0, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0,0,0,${clamp(0.45 - b.z * 0.06, 0.12, 0.45)})`;
        ctx.fill();
      }

      // Motion trail
      for (let i = 0; i < b.trail.length; i++) {
        const tPt = this.project(b.trail[i].x, b.trail[i].y, b.trail[i].z);
        if (!tPt) continue;
        const alpha = ((i + 1) / b.trail.length) * 0.45;
        const r = Math.max(2, tPt.scale * 0.11 * ((i + 1) / b.trail.length));
        ctx.beginPath();
        ctx.arc(tPt.x, tPt.y, r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(205, 255, 56, ${alpha})`;
        ctx.fill();
      }

      // Ball sphere
      const r = Math.max(4.5, ballP.scale * 0.145);
      const grad = ctx.createRadialGradient(ballP.x - r * 0.3, ballP.y - r * 0.3, r * 0.15, ballP.x, ballP.y, r);
      grad.addColorStop(0, "#f5ff9e");
      grad.addColorStop(0.65, "#c6ff2b");
      grad.addColorStop(1, "#7ab800");

      ctx.beginPath();
      ctx.arc(ballP.x, ballP.y, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.65)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    _drawParticles(ctx) {
      for (const pt of this.particles) {
        const p = this.project(pt.x, pt.y, pt.z);
        if (!p) continue;
        ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1.5, pt.size * (p.scale / 35)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    _drawCallouts(ctx, w, h) {
      let yOffset = 0;
      for (const c of this.callouts) {
        const t = 1 - c.life / c.maxLife;
        const alpha = c.life < 0.25 ? c.life / 0.25 : 1;
        const popScale = t < 0.12 ? lerp(0.7, 1.08, t / 0.12) : 1.0;

        ctx.save();
        ctx.globalAlpha = clamp(alpha, 0, 1);
        ctx.translate(w * 0.5, h * 0.34 - yOffset);
        ctx.scale(popScale, popScale);
        ctx.font = "900 42px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 8;
        ctx.strokeStyle = "rgba(6, 10, 20, 0.85)";
        ctx.strokeText(c.text, 0, 0);
        ctx.fillStyle = c.color;
        ctx.fillText(c.text, 0, 0);
        ctx.restore();
        yOffset += 48;
      }
    }
  }

  global.TennisGame = TennisGame;
  global.TENNIS_SURFACES = SURFACES;
})(window);
