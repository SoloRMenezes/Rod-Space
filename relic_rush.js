function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const {
  useState,
  useEffect,
  useRef
} = React;

// --- SYNTHESIZED AUDIO MODULE ---
const sfx = (() => {
  let isMuted = false;
  let ctx = null;
  function initContext() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (ctx.state === "suspended") {
      ctx.resume();
    }
  }
  function playTone(freq, duration, type = "sine", volume = 0.1, slideToFreq = null) {
    if (isMuted) return;
    try {
      initContext();
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideToFreq) {
        osc.frequency.exponentialRampToValueAtTime(slideToFreq, ctx.currentTime + duration);
      }
      gainNode.gain.setValueAtTime(volume, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (e) {
      console.warn("SFX failed to play:", e);
    }
  }
  return {
    playShoot: () => playTone(380, 0.11, "triangle", 0.08, 120),
    playHit: () => playTone(180, 0.07, "sawtooth", 0.06, 60),
    playHurt: () => playTone(140, 0.22, "sawtooth", 0.15, 45),
    playCoin: () => playTone(680, 0.15, "sine", 0.08, 920),
    playSpecial: () => playTone(450, 0.35, "sine", 0.09, 880),
    playLevelUp: () => {
      playTone(520, 0.2, "sine", 0.1, 780);
      setTimeout(() => playTone(650, 0.3, "sine", 0.1, 980), 120);
    },
    playLaser: () => playTone(850, 0.45, "sawtooth", 0.07, 180),
    playExplosion: () => playTone(95, 0.4, "triangle", 0.25, 30),
    toggleMute: () => {
      isMuted = !isMuted;
      return isMuted;
    },
    setMute: muted => {
      isMuted = muted;
    },
    getMute: () => isMuted
  };
})();

// --- COSMETIC DESCRIPTIONS ---
const EXPANSION_COST = 1000;
const skinsList = [{
  id: "vanguard",
  type: "skin",
  title: "Vanguard Gold",
  desc: "Gold command-deck UI, industrial grid world and plated battle chassis",
  cost: 0,
  color: "from-yellow-500 to-amber-600"
}, {
  id: "void_raider",
  type: "skin",
  title: "Void Raider",
  desc: "Purple void interface, starfield arena and corrupted enemy colours",
  cost: 150,
  color: "from-purple-600 to-indigo-800"
}, {
  id: "crimson_knight",
  type: "skin",
  title: "Crimson Knight",
  desc: "Red war-room interface, scorched arena and siege-force enemies",
  cost: 250,
  color: "from-red-500 to-rose-700"
}, {
  id: "neon_phantom",
  type: "skin",
  title: "Neon Phantom",
  desc: "Cyber-grid interface, circuit arena and neon enemy force",
  cost: 400,
  color: "from-emerald-400 to-cyan-600"
}, {
  id: "coral_depths",
  type: "skin",
  title: "Coral Depths",
  desc: "Undersea interface and reef arena; starts with Needle Barrage, +35% pickup range",
  cost: 650,
  expansion: true,
  color: "from-cyan-300 to-rose-500"
}, {
  id: "toxic_jungle",
  type: "skin",
  title: "Toxic Jungle",
  desc: "Overgrown interface and jungle arena; starts with Toxic Bloom, +12% damage, +3% crit",
  cost: 800,
  expansion: true,
  color: "from-lime-300 to-emerald-800"
}, {
  id: "frost_crypt",
  type: "skin",
  title: "Frost Crypt",
  desc: "Frozen interface and glacial crypt; starts with Frost Pulse, +20% max HP, 10 shield",
  cost: 950,
  expansion: true,
  color: "from-sky-200 to-indigo-700"
}];
const frontierGuardians = {
  coral_depths: {
    name: "REEF LEVIATHAN",
    color: "#fb7185",
    attack: "spiral",
    secondary: "fan",
    tertiary: "wall",
    hint: "Dodge the rotating pearl volleys"
  },
  toxic_jungle: {
    name: "THORN MATRIARCH",
    color: "#a3e635",
    attack: "brood",
    secondary: "mine",
    tertiary: "wall",
    hint: "Dodge the spreading thorn volleys"
  },
  frost_crypt: {
    name: "CRYPT SOVEREIGN",
    color: "#93c5fd",
    attack: "fan",
    secondary: "shock",
    tertiary: "wall",
    hint: "Sidestep the aimed ice fans"
  }
};
const lateEnemies = {
  bulwark: {
    hp: 260,
    speed: 1.05,
    size: 23,
    color: "#38bdf8",
    contact: 1.25,
    xp: 125
  },
  stalker: {
    hp: 125,
    speed: 2.55,
    size: 15,
    color: "#f472b6",
    contact: 1.1,
    xp: 95
  },
  bombardier: {
    hp: 185,
    speed: 1.2,
    size: 19,
    color: "#fb923c",
    contact: .85,
    xp: 115
  },
  disruptor: {
    hp: 210,
    speed: 1.55,
    size: 18,
    color: "#a3e635",
    contact: 1,
    xp: 140
  },
  juggernaut: {
    hp: 450,
    speed: 1.3,
    size: 28,
    color: "#f87171",
    contact: 1.8,
    xp: 200
  }
};
const BASE_ENEMY_TYPES = ["melee", "ranged", "seeker"];
const LATE_ENEMY_UNLOCKS = [["bombardier", 26], ["disruptor", 30], ["juggernaut", 38]];
function activeLateEnemyTypes(level) {
  return LATE_ENEMY_UNLOCKS.filter(([, unlock]) => level >= unlock).map(([type]) => type);
}
function activeEnemyTypes(level) {
  return [...BASE_ENEMY_TYPES, ...activeLateEnemyTypes(level)];
}
function canSpawnEnemyType(type, level) {
  return activeEnemyTypes(level).includes(type);
}
function phoenixUpgradeAvailable(player) {
  return !player.phoenixMatrixPicked;
}
function canAdvanceRound(state) {
  return !state.bossSpawned && !state.bossClearPending;
}
function shouldClearBossGate(state) {
  return state.bossClearPending && state.enemies.length === 0;
}
function elementalTheme(id) {
  return {
    vanguard: {
      name: "fire",
      color: "#fb923c"
    },
    void_raider: {
      name: "void",
      color: "#a78bfa"
    },
    crimson_knight: {
      name: "fire",
      color: "#ef4444"
    },
    neon_phantom: {
      name: "shock",
      color: "#2dd4bf"
    },
    coral_depths: {
      name: "water",
      color: "#67e8f9"
    },
    toxic_jungle: {
      name: "poison",
      color: "#a3e635"
    },
    frost_crypt: {
      name: "ice",
      color: "#93c5fd"
    }
  }[id] || {
    name: "fire",
    color: "#fb923c"
  };
}
function hazardImpactPattern(color) {
  return ["#f43f5e", "#ef4444", "#dc2626", "#f87171", "#fb7185", "#e11d48", "#be123c", "red"].includes(String(color).toLowerCase()) ? "split" : "single";
}
const BOSS_LIVES = 3;
const BOSS_DAMAGE_MULTIPLIER = 1.35;
const BOSS_HIT_DAMAGE = 10,
  BOSS_LIFE_HP = 2000,
  BOSS_HIT_INTERVAL = 6;
function fixedBossDamage(enemy, frame) {
  if (frame < (enemy.nextDamageFrame || 0)) return 0;
  enemy.nextDamageFrame = frame + BOSS_HIT_INTERVAL;
  return BOSS_HIT_DAMAGE;
}
function bossAttackFraction(base, contact = false) {
  return contact ? .10 : base >= 14 ? .10 : .05;
}
const bossAttackModes = ["ring", "dash", "siege", "fan", "cross", "orbit", "shock", "spiral", "mine", "cage", "brood", "wall"];
function thirdBossAttack(attack, secondary, number) {
  for (let step = 0; step < bossAttackModes.length; step++) {
    const mode = bossAttackModes[(number - 1 + step) % bossAttackModes.length];
    if (mode !== attack && mode !== secondary) return mode;
  }
  return "ring";
}
function bossAttacksForLife(boss, lives) {
  const currentLife = Math.max(1, Math.min(BOSS_LIVES, lives));
  return [boss.attack, boss.secondary, boss.tertiary].filter(Boolean).slice(0, BOSS_LIVES - currentLife + 1);
}
function advanceBossLife(boss) {
  if (boss.lives <= 1) return false;
  boss.lives--;
  boss.hp = boss.maxHp;
  boss.shootTimer = 0;
  boss.chargeTimer = 0;
  boss.isCharging = false;
  boss.contactTimer = 0;
  return true;
}
function bossDamageMultiplier(enemy) {
  return enemy.type === "boss" ? BOSS_DAMAGE_MULTIPLIER : 1;
}
function enemyAttackAmount(enemy, base, level, playerMaxHp, contact = false) {
  if (enemy.type === "boss") return playerMaxHp * bossAttackFraction(base, contact);
  const scaled = base * (enemy.damageScale || 1),
    multiplier = bossDamageMultiplier(enemy);
  if (level < 31) return scaled * multiplier;
  const minFraction = contact ? enemy.type === "boss" ? .045 : .025 : .065 + Math.min(.06, (level - 31) * .00022);
  return Math.min(playerMaxHp * (contact ? .23 : .52), Math.max(scaled, playerMaxHp * minFraction) * multiplier);
}
const bossRoster = [["VOID WARDEN", "#d946ef", "ring", "dash"], ["SIEGE TITAN", "#fb923c", "siege", "fan"], ["RIFT REAPER", "#f472b6", "dash", "cross"], ["SWARM ARCHITECT", "#a3e635", "orbit", "ring"], ["NULL COLOSSUS", "#38bdf8", "shock", "spiral"], ["EMBER HYDRA", "#f97316", "fan", "mine"], ["PHASE SENTINEL", "#818cf8", "cross", "dash"], ["IRON MONARCH", "#fbbf24", "shock", "fan"], ["ABYSSAL SIREN", "#2dd4bf", "spiral", "orbit"], ["GRAVITY TYRANT", "#c084fc", "cage", "siege"], ["CRIMSON HARBINGER", "#fb7185", "dash", "mine"], ["FROST BEHEMOTH", "#93c5fd", "cross", "shock"], ["PLASMA SERAPH", "#facc15", "ring", "cross"], ["TOXIC ORACLE", "#84cc16", "mine", "spiral"], ["ECLIPSE KNIGHT", "#a78bfa", "dash", "cage"], ["STORM REGENT", "#22d3ee", "spiral", "fan"], ["OBSIDIAN ENGINE", "#f87171", "siege", "shock"], ["ASTRAL WEAVER", "#e879f9", "orbit", "cage"], ["CHRONO DEVOURER", "#fda4af", "fan", "cross"], ["OMEGA LEVIATHAN", "#67e8f9", "shock", "ring"], ["VENOM EMPEROR", "#bef264", "mine", "orbit"], ["NOVA EXECUTIONER", "#fdba74", "dash", "siege"], ["SINGULARITY CORE", "#a5b4fc", "cage", "spiral"], ["INFERNAL MATRIX", "#f43f5e", "cross", "mine"], ["COSMIC JUDICATOR", "#fcd34d", "ring", "cage"], ["ENTROPY CONSTRUCT", "#94a3b8", "siege", "orbit"], ["STARLESS KING", "#c4b5fd", "spiral", "dash"], ["APOCALYPSE FRAME", "#fb923c", "shock", "cross"], ["EVENT HORIZON", "#60a5fa", "cage", "ring"], ["THE LAST RELIC", "#fef08a", "siege", "spiral"]].map(([name, color, attack, secondary], i) => ({
  name,
  color,
  attack,
  secondary,
  tertiary: "wall",
  number: i + 1,
  level: (i + 1) * 10,
  size: 32 + i % 5 * 3 + Math.floor(i / 6) * 2,
  shape: 3 + i % 7,
  period: Math.max(78, 150 - i * 2),
  phase: i * .37
}));
const nextBossLevel = defeated => (defeated + 1) * 10;
function chooseLateBoss(level, defeated) {
  return bossRoster[defeated % bossRoster.length];
}
function xpRequirement(level) {
  if (level <= 30) return Math.floor(100 * Math.pow(1.25, level - 1));
  return Math.floor(100 * Math.pow(1.25, 29) * Math.pow(1 + (level - 30) / 42, 1.35));
}
function difficultyAt(level, frames = 0) {
  const late = Math.max(0, level - 30),
    pressure = Math.max(0, frames / 3600 - 12);
  return {
    hp: (1 + level * .12) * Math.pow(1.07, Math.min(20, Math.max(0, level - 10))) * Math.pow(1 + late / 24, 2.4) * (1 + Math.min(2, pressure * .025)),
    damage: (1 + Math.max(0, level - 8) * .055) * Math.pow(1 + late / 65, 1.35) * (1 + Math.min(.5, pressure * .01)),
    spawn: Math.max(4, 6 - late * .08),
    cap: Math.min(105, 55 + Math.floor(late * 1.2))
  };
}
function effectiveDamage(player) {
  return Math.max(1, Math.min(Number.MAX_VALUE / 10000, player.bulletDamage));
}
function combatDps(player) {
  return effectiveDamage(player) * (60 / Math.max(5, player.fireRate)) * (1 + Math.min(11, Math.max(0, player.bulletCount - 1)) * .12) * (1 + Math.min(1, player.critChance) * 1.5);
}
function enemyHealth(base, level, frames, player, boss = false) {
  const floor = base * difficultyAt(level, frames).hp;
  if (level < 30) return floor;
  const late = level - 30;
  const build = combatDps(player);
  return Math.max(floor, boss ? build * (18 + Math.min(25, late * .10)) : build * (.15 + Math.min(.65, late * .0025)) * (base / 125));
}
function capCombatStats(p) {
  p.speed = Math.min(11, p.speed);
  p.fireRate = Math.max(5, p.fireRate);
  p.bulletCount = Math.min(12, p.bulletCount);
  p.bulletSpeed = Math.min(23, p.bulletSpeed);
  p.bulletSize = Math.min(27, p.bulletSize);
  p.bulletPierce = Math.min(8, p.bulletPierce);
  p.orbitSaws = Math.min(12, p.orbitSaws);
  p.pickupRange = Math.min(240, p.pickupRange);
  p.xpMult = Math.min(3, p.xpMult);
  p.lifesteal = Math.min(.09, p.lifesteal);
  p.revives = Math.min(3, p.revives);
  p.shield = Math.min(80, p.shield);
  p.dodge = Math.min(.55, p.dodge);
  p.critChance = Math.min(1, p.critChance);
}
const worldThemes = {
  vanguard: {
    bg: "#07070b",
    grid: "#25200f",
    glow: "#facc15",
    accent: "#22d3ee",
    enemyFilter: "none",
    motif: "rivets"
  },
  void_raider: {
    bg: "#090411",
    grid: "#2d1748",
    glow: "#a78bfa",
    accent: "#f472b6",
    enemyFilter: "hue-rotate(245deg) saturate(1.35)",
    motif: "stars"
  },
  crimson_knight: {
    bg: "#120506",
    grid: "#431319",
    glow: "#ef4444",
    accent: "#fb923c",
    enemyFilter: "hue-rotate(330deg) saturate(1.5)",
    motif: "embers"
  },
  neon_phantom: {
    bg: "#03110f",
    grid: "#0b4038",
    glow: "#2dd4bf",
    accent: "#a3e635",
    enemyFilter: "hue-rotate(95deg) saturate(1.45)",
    motif: "circuits"
  },
  coral_depths: {
    bg: "#04141d",
    grid: "#124352",
    glow: "#67e8f9",
    accent: "#fb7185",
    enemyFilter: "hue-rotate(145deg) saturate(1.25) brightness(1.15)",
    motif: "bubbles"
  },
  toxic_jungle: {
    bg: "#071307",
    grid: "#23451e",
    glow: "#a3e635",
    accent: "#facc15",
    enemyFilter: "hue-rotate(70deg) saturate(1.4)",
    motif: "vines"
  },
  frost_crypt: {
    bg: "#050b1b",
    grid: "#1c3158",
    glow: "#93c5fd",
    accent: "#818cf8",
    enemyFilter: "hue-rotate(205deg) saturate(.75) brightness(1.2)",
    motif: "ice"
  }
};
function drawWorldTerrain(ctx, width, height, camera, id, theme, frame) {
  ctx.save();
  const spacing = id === "void_raider" ? 170 : 240;
  const left = Math.floor(camera.x / spacing) - 1;
  const top = Math.floor(camera.y / spacing) - 1;
  for (let gx = left; gx <= left + Math.ceil(width / spacing) + 2; gx++) {
    for (let gy = top; gy <= top + Math.ceil(height / spacing) + 2; gy++) {
      const seed = Math.abs(Math.sin(gx * 127.1 + gy * 311.7));
      const x = gx * spacing - camera.x,
        y = gy * spacing - camera.y;
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = theme.grid;
      ctx.fillStyle = theme.grid;
      ctx.lineWidth = 2;
      if (id === "void_raider") {
        ctx.globalAlpha = .65;
        for (let j = 0; j < 5; j++) {
          ctx.fillStyle = j % 2 ? "#b9a2d9" : "#574074";
          ctx.beginPath();
          ctx.arc((seed * 143 + j * 37) % 170, (seed * 83 + j * 61) % 170, j === 0 ? 2 : 1, 0, Math.PI * 2);
          ctx.fill();
        }
        if (seed > .75) {
          ctx.fillStyle = "#21132f";
          ctx.strokeStyle = "#49315c";
          ctx.beginPath();
          ctx.ellipse(70, 85, 46, 23, seed * 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(60, 79, 10, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (id === "crimson_knight") {
        ctx.fillStyle = "#261013";
        ctx.fillRect(6, 6, 228, 228);
        ctx.strokeStyle = "#753322";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-10, 30);
        ctx.lineTo(65, 75);
        ctx.lineTo(110, 50);
        ctx.lineTo(163, 140);
        ctx.lineTo(245, 180);
        ctx.stroke();
        ctx.strokeStyle = "#d36430";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = "#3b2020";
        ctx.fillRect(145, 30, 43, 26);
        ctx.fillRect(25, 155, 55, 37);
      } else if (id === "neon_phantom") {
        ctx.fillStyle = "#09221f";
        ctx.fillRect(12, 12, 216, 216);
        ctx.strokeStyle = "#20574b";
        for (let j = 0; j < 3; j++) {
          ctx.beginPath();
          ctx.moveTo(20, 35 + j * 55);
          ctx.lineTo(70 + j * 25, 35 + j * 55);
          ctx.lineTo(100 + j * 25, 65 + j * 55);
          ctx.lineTo(220, 65 + j * 55);
          ctx.stroke();
        }
        ctx.fillStyle = "#113d33";
        ctx.fillRect(85, 85, 65, 65);
        ctx.strokeRect(90, 90, 55, 55);
        ctx.fillStyle = "#42715c";
        ctx.fillRect(109, 109, 17, 17);
      } else if (id === "coral_depths") {
        ctx.fillStyle = "#0a2935";
        ctx.beginPath();
        ctx.ellipse(110, 120, 110, 50, -.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#1c5360";
        ctx.beginPath();
        ctx.ellipse(110, 120, 88, 32, -.3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "#86404e";
        ctx.lineWidth = 5;
        for (let j = 0; j < 4; j++) {
          const bx = 35 + j * 13,
            by = 175 - j % 2 * 10;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx, by - 36 - j * 5);
          ctx.moveTo(bx, by - 14);
          ctx.lineTo(bx - 12, by - 27);
          ctx.moveTo(bx, by - 24);
          ctx.lineTo(bx + 12, by - 38);
          ctx.stroke();
        }
        ctx.strokeStyle = "#32717c";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(190, 50 - Math.sin(frame * .012 + seed) * 9, 7 + seed * 6, 0, Math.PI * 2);
        ctx.stroke();
      } else if (id === "toxic_jungle") {
        ctx.fillStyle = "#132a13";
        ctx.beginPath();
        ctx.ellipse(120, 115, 105, 66, seed, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#35502a";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(5, 20);
        ctx.bezierCurveTo(150, 90, 30, 190, 235, 225);
        ctx.stroke();
        for (let j = 0; j < 5; j++) {
          ctx.fillStyle = j % 2 ? "#264522" : "#1b391c";
          ctx.beginPath();
          ctx.ellipse(45 + j * 35, 50 + j * 29, 28, 10, j * .8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#526c23";
        ctx.beginPath();
        ctx.arc(180, 42, 12, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(178, 42, 4, 12);
      } else if (id === "frost_crypt") {
        ctx.fillStyle = "#102036";
        ctx.fillRect(8, 8, 224, 224);
        ctx.strokeStyle = "#28435d";
        ctx.strokeRect(16, 16, 208, 208);
        ctx.fillStyle = "#24455c";
        ctx.strokeStyle = "#4b7186";
        for (let j = 0; j < 3; j++) {
          const bx = 35 + j * 28,
            by = 45 + j % 2 * 17;
          ctx.beginPath();
          ctx.moveTo(bx, by - 32 - j * 5);
          ctx.lineTo(bx + 14, by + 9);
          ctx.lineTo(bx - 12, by + 9);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.strokeStyle = "#345471";
        ctx.beginPath();
        ctx.moveTo(140, 90);
        ctx.lineTo(170, 125);
        ctx.lineTo(151, 157);
        ctx.lineTo(205, 205);
        ctx.moveTo(170, 125);
        ctx.lineTo(207, 119);
        ctx.stroke();
      } else {
        ctx.fillStyle = "#15161b";
        ctx.fillRect(5, 5, 230, 230);
        ctx.strokeStyle = "#33312a";
        ctx.strokeRect(12, 12, 216, 216);
        ctx.fillStyle = "#57513a";
        for (const bx of [20, 218]) for (const by of [20, 218]) {
          ctx.beginPath();
          ctx.arc(bx, by, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#353020";
        ctx.fillRect(94, 8, 52, 5);
        ctx.fillRect(8, 94, 5, 52);
      }
      ctx.restore();
    }
  }
  ctx.restore();
}
const trailsList = [{
  id: "none",
  type: "trail",
  title: "No Jet-trail",
  desc: "Standard silent exhaust fumes",
  cost: 0,
  color: "from-slate-600 to-slate-800"
}, {
  id: "stardust",
  type: "trail",
  title: "Stardust",
  desc: "Ascending sequence of golden stellar particles",
  cost: 100,
  color: "from-yellow-400 to-amber-500"
}, {
  id: "ion_wake",
  type: "trail",
  title: "Ion Wake",
  desc: "Sizzling high-frequency cyan energy trail",
  cost: 200,
  color: "from-cyan-400 to-teal-500"
}, {
  id: "plasma_flame",
  type: "trail",
  title: "Plasma Flame",
  desc: "Volatile exhaust spitting orange fire sparks",
  cost: 300,
  color: "from-orange-500 to-red-600"
}];
const shopItems = [{
  key: "damage",
  title: "Aether Charge",
  desc: "+5% Output bullet damage per level",
  baseCost: 50,
  limit: 10,
  icon: "flame"
}, {
  key: "speed",
  title: "Nitro Boost",
  desc: "+4% Run velocity speed per level",
  baseCost: 40,
  limit: 10,
  icon: "zap"
}, {
  key: "armor",
  title: "Plated Armor",
  desc: "+4 damage resistance per level",
  baseCost: 60,
  limit: 10,
  icon: "shield"
}, {
  key: "regen",
  title: "Nano Repairs",
  desc: "+0.15 HP healed/sec per level",
  baseCost: 80,
  limit: 5,
  icon: "heart"
}, {
  key: "crit",
  title: "Precision Lens",
  desc: "+4% critical chance per level",
  baseCost: 100,
  limit: 8,
  icon: "sparkles"
}, {
  key: "coinBoost",
  title: "Seed Fund",
  desc: "+15% crystal value per level",
  baseCost: 60,
  limit: 10,
  icon: "coins"
}, {
  key: "luck",
  title: "Golden Compass",
  desc: "+10% loot chance; improves relic rolls",
  baseCost: 120,
  limit: 5,
  icon: "compass"
}];

// --- HELPER COMPONENT FOR SVG ICONS (Replaces Lucide inside React CDN) ---
function Icon({
  name,
  className = "w-5 h-5"
}) {
  if (name === "shield") {
    return /*#__PURE__*/React.createElement("svg", {
      className: className,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.5",
      viewBox: "0 0 24 24"
    }, /*#__PURE__*/React.createElement("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      d: "M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z"
    }));
  }
  if (name === "zap") {
    return /*#__PURE__*/React.createElement("svg", {
      className: className,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.5",
      viewBox: "0 0 24 24"
    }, /*#__PURE__*/React.createElement("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      d: "M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z"
    }));
  }
  if (name === "flame") {
    return /*#__PURE__*/React.createElement("svg", {
      className: className,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.5",
      viewBox: "0 0 24 24"
    }, /*#__PURE__*/React.createElement("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      d: "M15.362 5.214A8.252 8.252 0 0112 21 8.25 8.25 0 016.038 7.048 8.287 8.287 0 009 9.6a8.983 8.983 0 013.361-6.867 8.21 8.21 0 003 2.48z"
    }));
  }
  if (name === "heart") {
    return /*#__PURE__*/React.createElement("svg", {
      className: className,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.5",
      viewBox: "0 0 24 24"
    }, /*#__PURE__*/React.createElement("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      d: "M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z"
    }));
  }
  if (name === "sparkles") {
    return /*#__PURE__*/React.createElement("svg", {
      className: className,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.5",
      viewBox: "0 0 24 24"
    }, /*#__PURE__*/React.createElement("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      d: "M9.813 15.904L9 21l-.813-5.096L3.096 15.096 8.187 14.283 9 9.187l.813 5.096 5.096.813-5.096.813zM19.066 3.187l-.466 2.92-2.92.466 2.92.466.466 2.92.466-2.92 2.92-.466-2.92-.466-.466-2.92z"
    }));
  }
  if (name === "coins") {
    return /*#__PURE__*/React.createElement("svg", {
      className: className,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.5",
      viewBox: "0 0 24 24"
    }, /*#__PURE__*/React.createElement("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      d: "M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z"
    }));
  }
  if (name === "compass") {
    return /*#__PURE__*/React.createElement("svg", {
      className: className,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.5",
      viewBox: "0 0 24 24"
    }, /*#__PURE__*/React.createElement("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      d: "M15 15l-6 3 3-6 6-3-3 6zm-3-3a1.5 1.5 0 100-3 1.5 1.5 0 000 3zm9 0a9 9 0 11-18 0 9 9 0 0118 0z"
    }));
  }
  if (name === "play") {
    return /*#__PURE__*/React.createElement("svg", {
      className: className,
      fill: "currentColor",
      viewBox: "0 0 24 24"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M8 5v14l11-7z"
    }));
  }
  if (name === "pause") {
    return /*#__PURE__*/React.createElement("svg", {
      className: className,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.5",
      viewBox: "0 0 24 24"
    }, /*#__PURE__*/React.createElement("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      d: "M15.75 5.25v13.5m-7.5-13.5v13.5"
    }));
  }
  if (name === "volume2") {
    return /*#__PURE__*/React.createElement("svg", {
      className: className,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.5",
      viewBox: "0 0 24 24"
    }, /*#__PURE__*/React.createElement("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      d: "M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z"
    }));
  }
  if (name === "volumex") {
    return /*#__PURE__*/React.createElement("svg", {
      className: className,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.5",
      viewBox: "0 0 24 24"
    }, /*#__PURE__*/React.createElement("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      d: "M17.25 9.75L19.5 12m0 0l2.25 2.25M19.5 12l2.25-2.25M19.5 12l-2.25 2.25m-10.5-2.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z"
    }));
  }
  if (name === "award") {
    return /*#__PURE__*/React.createElement("svg", {
      className: className,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.5",
      viewBox: "0 0 24 24"
    }, /*#__PURE__*/React.createElement("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      d: "M16.5 18.75h-9m9 0a3 3 0 013 3h-15a3 3 0 013-3m9 0v-3.375c0-.621-.503-1.125-1.125-1.125h-6.75c-.622 0-1.125.504-1.125 1.125v3.375m9 0h-9M9 10.5a3 3 0 116 0c0 .621-.503 1.125-1.125 1.125h-3.75A1.125 1.125 0 019 10.5z"
    }));
  }
  if (name === "swords") {
    return /*#__PURE__*/React.createElement("svg", {
      className: className,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.5",
      viewBox: "0 0 24 24"
    }, /*#__PURE__*/React.createElement("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      d: "M10.5 3.75h3v16.5h-3zm-6 3h3v10.5h-3zm12 0h3v10.5h-3z"
    }));
  }
  if (name === "palette") {
    return /*#__PURE__*/React.createElement("svg", {
      className: className,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.5",
      viewBox: "0 0 24 24"
    }, /*#__PURE__*/React.createElement("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      d: "M9.53 16.122a3 3 0 00-5.78 1.128 2.25 2.25 0 01-2.4 1.8h-.15a9 9 0 1118-4.5 9 9 0 01-9 9h-.15a2.25 2.25 0 01-2.4-1.8 3 3 0 00-1.12-1.628z"
    }));
  }
  if (name === "rotate") {
    return /*#__PURE__*/React.createElement("svg", {
      className: className,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.5",
      viewBox: "0 0 24 24"
    }, /*#__PURE__*/React.createElement("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      d: "M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
    }));
  }
  return /*#__PURE__*/React.createElement("svg", {
    className: className,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2.5",
    viewBox: "0 0 24 24"
  }, /*#__PURE__*/React.createElement("path", {
    strokeLinecap: "round",
    strokeLinejoin: "round",
    d: "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
  }));
}
function Wallet({
  className,
  crystals,
  unlimitedAllowed,
  unlimited,
  onToggle,
  shop = false
}) {
  const content = /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(Icon, {
    name: "coins"
  }), /*#__PURE__*/React.createElement("strong", null, unlimited ? "∞" : crystals.toLocaleString()), shop ? /*#__PURE__*/React.createElement("span", null, "crystals") : " crystals");
  const props = {
    className
  };
  if (unlimitedAllowed) return /*#__PURE__*/React.createElement("button", _extends({
    type: "button"
  }, props, {
    "aria-label": unlimited ? "Restore normal crystal balance" : "Enable unlimited crystals",
    "aria-pressed": unlimited,
    onClick: onToggle
  }), content);
  return shop ? /*#__PURE__*/React.createElement("div", props, content) : /*#__PURE__*/React.createElement("span", props, content);
}
function Shop({
  upgrades,
  crystals,
  unlimitedAllowed,
  unlimited,
  onToggle,
  onPurchase,
  cosmetics,
  onBuyCosmetic,
  onEquipCosmetic,
  expansionOwned,
  onBuyExpansion,
  onClose
}) {
  const [activeTab, setActiveTab] = useState("upgrades");
  function product(item) {
    const skin = item.type === "skin";
    const owned = (skin ? cosmetics.unlockedSkins : cosmetics.unlockedTrails).includes(item.id) || item.cost === 0;
    const equipped = (skin ? cosmetics.equippedSkin : cosmetics.equippedTrail) === item.id;
    const locked = item.expansion && !expansionOwned;
    return /*#__PURE__*/React.createElement("button", {
      type: "button",
      key: item.id,
      className: "rr-product " + (equipped ? "is-equipped" : ""),
      disabled: locked || !owned && crystals < item.cost,
      onClick: () => {
        if (owned) {
          onEquipCosmetic(item.type, item.id);
          sfx.playHit();
        } else {
          onBuyCosmetic(item.type, item.id, item.cost);
          sfx.playSpecial();
        }
      }
    }, skin ? /*#__PURE__*/React.createElement("img", {
      src: "assets/game-art/relic-arena-" + item.id + ".png",
      alt: "",
      width: "160",
      height: "120",
      loading: "lazy",
      className: "rr-product-image"
    }) : /*#__PURE__*/React.createElement("span", {
      className: "rr-trail-icon"
    }, /*#__PURE__*/React.createElement(Icon, {
      name: "zap"
    })), /*#__PURE__*/React.createElement("span", {
      className: "rr-product-copy"
    }, /*#__PURE__*/React.createElement("strong", null, item.title), /*#__PURE__*/React.createElement("span", null, item.desc), item.expansion && /*#__PURE__*/React.createElement("small", null, frontierGuardians[item.id].name, " \xB7 ", (cosmetics.defeatedGuardians || []).includes(item.id) ? "Defeated" : "Guardian at level 10")), /*#__PURE__*/React.createElement("span", {
      className: "rr-product-price"
    }, locked ? "Expansion required" : equipped ? "Equipped" : owned ? "Equip" : item.cost + " crystals"));
  }
  return /*#__PURE__*/React.createElement("section", {
    id: "shop-panel",
    className: "rr-shop"
  }, /*#__PURE__*/React.createElement("header", {
    className: "rr-shop-header"
  }, /*#__PURE__*/React.createElement("h2", null, "Loadout & shop"), /*#__PURE__*/React.createElement(Wallet, {
    className: "rr-balance",
    crystals: crystals,
    unlimitedAllowed: unlimitedAllowed,
    unlimited: unlimited,
    onToggle: onToggle,
    shop: true
  })), /*#__PURE__*/React.createElement("div", {
    className: "rr-shop-tabs",
    role: "tablist",
    "aria-label": "Loadout sections"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    role: "tab",
    "aria-selected": activeTab === "upgrades",
    onClick: () => setActiveTab("upgrades")
  }, "Upgrades"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    role: "tab",
    "aria-selected": activeTab === "cosmetics",
    onClick: () => setActiveTab("cosmetics")
  }, "Worlds & trails")), /*#__PURE__*/React.createElement("div", {
    className: "rr-shop-scroll"
  }, !expansionOwned && /*#__PURE__*/React.createElement("div", {
    className: "rr-expansion"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", {
    className: "rr-eyebrow"
  }, "Frontiers expansion"), /*#__PURE__*/React.createElement("h3", null, "More ways to build a run."), /*#__PURE__*/React.createElement("p", null, "20 exclusive relics and a fourth DLC relic choice at every level."), /*#__PURE__*/React.createElement("details", null, /*#__PURE__*/React.createElement("summary", null, "Worlds, guardians & unlocks"), /*#__PURE__*/React.createElement("p", null, "Access Coral Depths (650), Toxic Jungle (800) and Frost Crypt (950). Buy each world separately to unlock its starting weapon and guardian. Guardian victories earn a 100-crystal bounty and a saved clear record."))), /*#__PURE__*/React.createElement("div", {
    className: "rr-expansion-action"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "rr-button rr-primary",
    disabled: expansionOwned || crystals < EXPANSION_COST,
    onClick: onBuyExpansion
  }, expansionOwned ? "Owned" : "1,000 crystals"), !expansionOwned && crystals < EXPANSION_COST && /*#__PURE__*/React.createElement("small", null, (EXPANSION_COST - crystals).toLocaleString(), " more needed"))), activeTab === "upgrades" ? /*#__PURE__*/React.createElement("div", {
    className: "rr-upgrades"
  }, shopItems.map(item => {
    const level = upgrades[item.key] || 0,
      cost = Math.floor(item.baseCost * Math.pow(1.6, level)),
      max = level >= item.limit;
    return /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "rr-upgrade",
      key: item.key,
      disabled: max || crystals < cost,
      onClick: () => {
        onPurchase(item.key, cost);
        sfx.playCoin();
      }
    }, /*#__PURE__*/React.createElement("span", {
      className: "rr-upgrade-icon"
    }, /*#__PURE__*/React.createElement(Icon, {
      name: item.icon
    })), /*#__PURE__*/React.createElement("span", {
      className: "rr-upgrade-copy"
    }, /*#__PURE__*/React.createElement("strong", null, item.title), /*#__PURE__*/React.createElement("span", null, item.desc)), /*#__PURE__*/React.createElement("span", {
      className: "rr-upgrade-price"
    }, /*#__PURE__*/React.createElement("small", null, level, " / ", item.limit), /*#__PURE__*/React.createElement("strong", null, max ? "Maxed" : cost + " crystals")));
  })) : /*#__PURE__*/React.createElement("div", {
    className: "rr-worlds"
  }, /*#__PURE__*/React.createElement("h3", null, "World themes"), /*#__PURE__*/React.createElement("div", {
    className: "rr-products"
  }, skinsList.map(product)), /*#__PURE__*/React.createElement("h3", null, "Jet trails"), /*#__PURE__*/React.createElement("div", {
    className: "rr-products"
  }, trailsList.map(product)))), /*#__PURE__*/React.createElement("footer", {
    className: "rr-shop-footer"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "rr-button rr-secondary",
    onClick: onClose
  }, "Back to menu")));
}

// --- GAME ENGINE CANVAS COMPONENT ---
function GameCanvas({
  upgrades,
  active,
  paused,
  equippedSkin,
  equippedTrail,
  expansionOwned,
  onFrontierClear,
  onGameOver,
  onLevelUp,
  onEarnCrystals,
  onUpdateHUD
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);

  // Core Game Stats Ref (Avoids slow React renders during game loop)
  const stateRef = useRef({
    player: createInitialPlayer(upgrades, equippedSkin, equippedTrail),
    enemies: [],
    bullets: [],
    enemyBullets: [],
    collectibles: [],
    particles: [],
    damageTexts: [],
    activeLasers: [],
    camera: {
      x: 0,
      y: 0
    },
    kills: 0,
    level: 1,
    xp: 0,
    xpToNext: 100,
    frameCount: 0,
    crystalsEarned: 0,
    gameTime: 0,
    bossSpawned: false,
    bossClearPending: false,
    bossesDefeated: 0,
    levelChoicePending: false,
    hazards: [],
    arenaWall: null,
    campX: 0,
    campY: 0,
    campFrames: 0,
    screenShake: 0,
    joystick: {
      active: false,
      startX: 0,
      startY: 0,
      currentX: 0,
      currentY: 0
    },
    keys: {}
  });
  const upgradesRef = useRef(upgrades);
  const skinRef = useRef(equippedSkin);
  const trailRef = useRef(equippedTrail);
  const expansionOwnedRef = useRef(expansionOwned);
  const activeRef = useRef(active);
  const pausedRef = useRef(paused);
  useEffect(() => {
    upgradesRef.current = upgrades;
  }, [upgrades]);
  useEffect(() => {
    skinRef.current = equippedSkin;
  }, [equippedSkin]);
  useEffect(() => {
    trailRef.current = equippedTrail;
  }, [equippedTrail]);
  useEffect(() => {
    expansionOwnedRef.current = expansionOwned;
  }, [expansionOwned]);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  const createInitialState = () => ({
    player: createInitialPlayer(upgradesRef.current, skinRef.current, trailRef.current),
    enemies: [],
    bullets: [],
    enemyBullets: [],
    collectibles: [],
    particles: [],
    damageTexts: [],
    activeLasers: [],
    camera: {
      x: 0,
      y: 0
    },
    kills: 0,
    level: 1,
    xp: 0,
    xpToNext: 100,
    frameCount: 0,
    crystalsEarned: 0,
    gameTime: 0,
    bossSpawned: false,
    bossClearPending: false,
    bossesDefeated: 0,
    levelChoicePending: false,
    hazards: [],
    arenaWall: null,
    campX: 0,
    campY: 0,
    campFrames: 0,
    screenShake: 0,
    joystick: {
      active: false,
      startX: 0,
      startY: 0,
      currentX: 0,
      currentY: 0
    },
    keys: {}
  });
  const wasActiveRef = useRef(false);
  useEffect(() => {
    if (active && !wasActiveRef.current) {
      stateRef.current = createInitialState();
      window.activePlayer = stateRef.current.player;
      onUpdateHUD(1, 0, 0);
    }
    wasActiveRef.current = active;
  }, [active]);
  function createInitialPlayer(u, skin, trail) {
    const baseHp = 100 + (u.armor || 0) * 15;
    const themedHp = skin === "frost_crypt" ? baseHp * 1.2 : baseHp;
    return {
      worldX: 0,
      worldY: 0,
      size: 18,
      speed: 3.2 * (1 + (u.speed || 0) * 0.04),
      hp: themedHp,
      maxHp: themedHp,
      fireRate: 35,
      fireTimer: 0,
      bulletSpeed: 8,
      bulletSize: 6,
      bulletDamage: 30 * (1 + (u.damage || 0) * 0.05) * (skin === "toxic_jungle" ? 1.12 : 1),
      bulletCount: 1,
      pickupRange: 85 * (skin === "coral_depths" ? 1.35 : 1),
      shield: (u.armor || 0) * 4 + (skin === "frost_crypt" ? 10 : 0),
      dodge: 0.02,
      lifesteal: 0,
      critChance: (u.crit || 0) * 0.04 + (skin === "toxic_jungle" ? 0.03 : 0),
      regen: (u.regen || 0) * 0.15,
      phoenixMatrixPicked: false,
      xpMult: 1.0,
      orbitSaws: 0,
      orbitAngle: 0,
      facing: 1,
      animFrame: 0,
      laserLevel: 0,
      bulletPierce: 0,
      revives: 0,
      prismVolley: false,
      arcChain: false,
      riftMine: false,
      starfallCannon: false,
      needleBarrage: skin === "coral_depths",
      frostPulse: skin === "frost_crypt",
      toxicBloom: skin === "toxic_jungle",
      leviathanWake: false,
      absoluteZero: false,
      laserCooldown: 7000,
      lastLaserTime: 0,
      equippedSkin: skin,
      equippedTrail: trail,
      powerups: {
        doubleDamage: 0,
        shield: 0,
        magnet: 0
      }
    };
  }

  // Live Level Up Skill Options List
  const baseSkills = [{
    id: "dmg",
    rarity: "common",
    title: "Overclock Core",
    desc: "+25% Output Bullet damage",
    effect: p => {
      p.bulletDamage *= 1.25;
    }
  }, {
    id: "spd",
    rarity: "common",
    title: "Auxiliary Jets",
    desc: "+15% Run speed velocity",
    effect: p => {
      p.speed *= 1.15;
    }
  }, {
    id: "rate",
    rarity: "common",
    title: "Rapid Reload",
    desc: "+20% Bullet firing speed",
    effect: p => {
      p.fireRate *= 0.8;
    }
  }, {
    id: "multi",
    rarity: "common",
    title: "Twin Chambers",
    desc: "+1 firing projectile",
    effect: p => {
      p.bulletCount++;
    }
  }, {
    id: "heavy_caliber",
    rarity: "common",
    title: "Heavy Caliber",
    desc: "+18% damage and +20% projectile size",
    effect: p => {
      p.bulletDamage *= 1.18;
      p.bulletSize *= 1.2;
    }
  }, {
    id: "field_repairs",
    rarity: "common",
    title: "Field Repairs",
    desc: "+0.3 HP regenerated per second",
    effect: p => {
      p.regen += 0.3;
    }
  }, {
    id: "longshot_barrel",
    rarity: "common",
    title: "Longshot Barrel",
    desc: "+25% bullet speed and +10% damage",
    effect: p => {
      p.bulletSpeed *= 1.25;
      p.bulletDamage *= 1.1;
    }
  }, {
    id: "scout_rig",
    rarity: "common",
    title: "Scout Rig",
    desc: "+10% movement speed and +25% pickup range",
    effect: p => {
      p.speed *= 1.1;
      p.pickupRange *= 1.25;
    }
  }, {
    id: "reef_capacitor",
    rarity: "common",
    expansion: true,
    title: "Reef Capacitor",
    desc: "+8% damage resistance",
    effect: p => {
      p.shield += 8;
    }
  }, {
    id: "jungle_metabolism",
    rarity: "common",
    expansion: true,
    title: "Jungle Metabolism",
    desc: "+0.4 HP regenerated per second",
    effect: p => {
      p.regen += 0.4;
    }
  }, {
    id: "cryo_lubricant",
    rarity: "common",
    expansion: true,
    title: "Cryo Lubricant",
    desc: "+10% fire rate",
    effect: p => {
      p.fireRate *= 0.9;
    }
  }, {
    id: "salvage_beacon",
    rarity: "common",
    expansion: true,
    title: "Salvage Beacon",
    desc: "+20% XP from collected biofuel",
    effect: p => {
      p.xpMult *= 1.2;
    }
  }, {
    id: "mag",
    rarity: "uncommon",
    title: "Tuning Magnet",
    desc: "+50% resource pickup range",
    effect: p => {
      p.pickupRange *= 1.5;
    }
  }, {
    id: "hull",
    rarity: "uncommon",
    title: "Reinforced Hull",
    desc: "+20 max HP and repair 20 HP",
    effect: p => {
      p.maxHp += 20;
      p.hp = Math.min(p.maxHp, p.hp + 20);
    }
  }, {
    id: "precision",
    rarity: "uncommon",
    title: "Precision Matrix",
    desc: "+8% critical hit chance",
    effect: p => {
      p.critChance += 0.08;
    }
  }, {
    id: "kinetic_shell",
    rarity: "uncommon",
    title: "Kinetic Shell",
    desc: "+12% resistance and +4% dodge chance",
    effect: p => {
      p.shield += 12;
      p.dodge += 0.04;
    }
  }, {
    id: "scavenger_protocol",
    rarity: "uncommon",
    title: "Scavenger Protocol",
    desc: "+25% XP and +35% pickup range",
    effect: p => {
      p.xpMult *= 1.25;
      p.pickupRange *= 1.35;
    }
  }, {
    id: "critical_feedback",
    rarity: "uncommon",
    title: "Critical Feedback",
    desc: "+7% critical chance and +12% fire rate",
    effect: p => {
      p.critChance += 0.07;
      p.fireRate *= 0.88;
    }
  }, {
    id: "emergency_reactor",
    rarity: "uncommon",
    title: "Emergency Reactor",
    desc: "+15 max HP, repair 15 HP and +0.25 regeneration",
    effect: p => {
      p.maxHp += 15;
      p.hp = Math.min(p.maxHp, p.hp + 15);
      p.regen += 0.25;
    }
  }, {
    id: "pearl_plating",
    rarity: "uncommon",
    expansion: true,
    title: "Pearl Plating",
    desc: "+30 max HP and repair 30 HP",
    effect: p => {
      p.maxHp += 30;
      p.hp = Math.min(p.maxHp, p.hp + 30);
    }
  }, {
    id: "venom_chamber",
    rarity: "uncommon",
    expansion: true,
    title: "Venom Chamber",
    desc: "+15% damage and +4% critical chance",
    effect: p => {
      p.bulletDamage *= 1.15;
      p.critChance += 0.04;
    }
  }, {
    id: "glacier_treads",
    rarity: "uncommon",
    expansion: true,
    title: "Glacier Treads",
    desc: "+12% speed and +5% dodge chance",
    effect: p => {
      p.speed *= 1.12;
      p.dodge += 0.05;
    }
  }, {
    id: "undertow_core",
    rarity: "uncommon",
    expansion: true,
    title: "Undertow Core",
    desc: "+40% pickup range and +15% bullet speed",
    effect: p => {
      p.pickupRange *= 1.4;
      p.bulletSpeed *= 1.15;
    }
  }, {
    id: "saw",
    rarity: "rare",
    title: "Orbit Drone",
    desc: "Gain +1 revolving blade",
    effect: p => {
      p.orbitSaws++;
    }
  }, {
    id: "vamp",
    rarity: "rare",
    title: "Soul Siphon",
    desc: "Heal 5% HP on every 5th kill",
    effect: p => {
      p.lifesteal += 0.05;
    }
  }, {
    id: "prism",
    rarity: "rare",
    expansion: true,
    title: "Prism Volley",
    desc: "Periodic eight-way energy burst",
    effect: p => {
      p.prismVolley = true;
    }
  }, {
    id: "needle_barrage",
    rarity: "rare",
    expansion: true,
    title: "Needle Barrage",
    desc: "Rapidly launches five homing needles",
    effect: p => {
      p.needleBarrage = true;
    }
  }, {
    id: "coral_guard",
    rarity: "rare",
    expansion: true,
    title: "Coral Guard",
    desc: "+1 orbit blade and +5% resistance",
    effect: p => {
      p.orbitSaws++;
      p.shield += 5;
    }
  }, {
    id: "frost_pulse",
    rarity: "rare",
    expansion: true,
    title: "Frost Pulse",
    desc: "Glacial shockwave damages and freezes nearby enemies",
    effect: p => {
      p.frostPulse = true;
    }
  }, {
    id: "laser",
    rarity: "legendary",
    title: "Nova Laser Strike",
    desc: "Orbital plasma beam smites nearest enemy",
    effect: p => {
      if (p.laserLevel === 0) {
        p.laserLevel = 1;
        p.laserCooldown = 5000;
        p.lastLaserTime = Date.now();
      } else {
        p.laserLevel++;
        p.laserCooldown = Math.max(1000, p.laserCooldown - 800);
      }
    }
  }, {
    id: "phase_rounds",
    rarity: "legendary",
    title: "Phase Rounds",
    desc: "Bullets pierce through 2 enemies",
    effect: p => {
      p.bulletPierce += 2;
    }
  }, {
    id: "guardian_halo",
    rarity: "legendary",
    title: "Guardian Halo",
    desc: "+20% resistance and +0.5 HP regeneration",
    effect: p => {
      p.shield += 20;
      p.regen += 0.5;
    }
  }, {
    id: "execution_protocol",
    rarity: "legendary",
    title: "Execution Protocol",
    desc: "+25% damage and +12% critical chance",
    effect: p => {
      p.bulletDamage *= 1.25;
      p.critChance += 0.12;
    }
  }, {
    id: "arc",
    rarity: "legendary",
    expansion: true,
    title: "Arc Chain",
    desc: "Periodic lightning strike against 3 targets",
    effect: p => {
      p.arcChain = true;
    }
  }, {
    id: "rift",
    rarity: "legendary",
    expansion: true,
    title: "Rift Mine",
    desc: "Periodic blast around the nearest enemy",
    effect: p => {
      p.riftMine = true;
    }
  }, {
    id: "toxic_bloom",
    rarity: "legendary",
    expansion: true,
    title: "Toxic Bloom",
    desc: "Periodic acid burst against 6 nearby enemies",
    effect: p => {
      p.toxicBloom = true;
    }
  }, {
    id: "cryo_aegis",
    rarity: "legendary",
    expansion: true,
    title: "Cryo Aegis",
    desc: "+25% resistance and +0.75 HP regeneration",
    effect: p => {
      p.shield += 25;
      p.regen += 0.75;
    }
  }, {
    id: "ascension",
    rarity: "mythic",
    title: "Relic Ascension",
    desc: "+35% damage, +20% fire rate and +1 projectile",
    effect: p => {
      p.bulletDamage *= 1.35;
      p.fireRate *= 0.8;
      p.bulletCount++;
    }
  }, {
    id: "singularity",
    rarity: "mythic",
    title: "Singularity Drive",
    desc: "+2 orbit blades and +25% movement speed",
    effect: p => {
      p.orbitSaws += 2;
      p.speed *= 1.25;
    }
  }, {
    id: "phoenix_matrix",
    rarity: "mythic",
    title: "Phoenix Matrix",
    desc: "Revive once at 50% HP",
    effect: p => {
      p.revives++;
      p.phoenixMatrixPicked = true;
    }
  }, {
    id: "chrono_engine",
    rarity: "mythic",
    title: "Chrono Engine",
    desc: "+35% fire rate and +15% dodge chance",
    effect: p => {
      p.fireRate *= 0.65;
      p.dodge += 0.15;
    }
  }, {
    id: "gravity_crown",
    rarity: "mythic",
    title: "Gravity Crown",
    desc: "+3 orbit blades and +100% pickup range",
    effect: p => {
      p.orbitSaws += 3;
      p.pickupRange *= 2;
    }
  }, {
    id: "starfall",
    rarity: "mythic",
    expansion: true,
    title: "Starfall Cannon",
    desc: "Bombards the 5 strongest enemies",
    effect: p => {
      p.starfallCannon = true;
    }
  }, {
    id: "leviathan_wake",
    rarity: "mythic",
    expansion: true,
    title: "Leviathan Wake",
    desc: "Periodic twelve-way crushing wave",
    effect: p => {
      p.leviathanWake = true;
    }
  }, {
    id: "apex_mutation",
    rarity: "mythic",
    expansion: true,
    title: "Apex Mutation",
    desc: "+40% damage, +25% fire rate and +1 projectile",
    effect: p => {
      p.bulletDamage *= 1.4;
      p.fireRate *= 0.75;
      p.bulletCount++;
    }
  }, {
    id: "absolute_zero",
    rarity: "mythic",
    expansion: true,
    title: "Absolute Zero",
    desc: "Periodic map-wide damage and freeze; bosses resist freezing",
    effect: p => {
      p.absoluteZero = true;
    }
  }];
  useEffect(() => {
    window.activePlayer = stateRef.current.player;
    return () => {
      delete window.activePlayer;
    };
  }, []);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let animId;
    let renderDpr = 1;
    const handleResize = () => {
      if (!containerRef.current || !canvas) return;
      const rect = containerRef.current.getBoundingClientRect();
      renderDpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = rect.width * renderDpr;
      canvas.height = rect.height * renderDpr;
      ctx.setTransform(renderDpr, 0, 0, renderDpr, 0, 0);
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
    };
    window.addEventListener("resize", handleResize);
    handleResize();
    const handlePointerDown = e => {
      if (!activeRef.current || pausedRef.current) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      stateRef.current.joystick = {
        active: true,
        startX: x,
        startY: y,
        currentX: x,
        currentY: y
      };
    };
    const handlePointerMove = e => {
      const s = stateRef.current;
      if (!s.joystick.active || pausedRef.current) return;
      const rect = canvas.getBoundingClientRect();
      s.joystick.currentX = e.clientX - rect.left;
      s.joystick.currentY = e.clientY - rect.top;
    };
    const handlePointerUp = () => {
      stateRef.current.joystick.active = false;
    };
    canvas.addEventListener("pointerdown", handlePointerDown);
    canvas.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    const handleKeyDown = e => {
      if (!activeRef.current || pausedRef.current || e.target.closest?.("input,textarea,select") || e.target.closest?.("button,summary") && [" ", "enter"].includes(e.key.toLowerCase())) return;
      stateRef.current.keys[e.key.toLowerCase()] = true;
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(e.key.toLowerCase())) e.preventDefault();
    };
    const handleKeyUp = e => {
      stateRef.current.keys[e.key.toLowerCase()] = false;
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    // Animation Loop
    let lastIdleDraw = 0;
    const loop = () => {
      const isRunning = activeRef.current && !pausedRef.current;
      if (isRunning) {
        updateGame();
        drawGame(ctx, canvas.width / renderDpr, canvas.height / renderDpr);
        animId = requestAnimationFrame(loop);
        return;
      }
      const now = performance.now();
      if (now - lastIdleDraw >= 250) {
        drawGame(ctx, canvas.width / renderDpr, canvas.height / renderDpr);
        lastIdleDraw = now;
      }
      animId = window.setTimeout(() => requestAnimationFrame(loop), 250);
    };
    animId = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener("resize", handleResize);
      canvas.removeEventListener("pointerdown", handlePointerDown);
      canvas.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      cancelAnimationFrame(animId);
      clearTimeout(animId);
    };
  }, []);
  function updateGame() {
    const s = stateRef.current;
    if (s.player.hp <= 0) return;
    s.frameCount++;
    s.gameTime++;
    capCombatStats(s.player);
    s.player.equippedSkin = skinRef.current;
    s.player.equippedTrail = trailRef.current;

    // Player vector movement
    let moveX = 0;
    let moveY = 0;
    if (s.joystick.active) {
      const dx = s.joystick.currentX - s.joystick.startX;
      const dy = s.joystick.currentY - s.joystick.startY;
      const dist = Math.hypot(dx, dy);
      if (dist > 6) {
        const maxDist = 55;
        const dragMultiplier = Math.min(dist, maxDist) / maxDist;
        moveX = dx / dist;
        moveY = dy / dist;
        const actSpeed = s.player.speed * dragMultiplier;
        s.player.worldX += moveX * actSpeed;
        s.player.worldY += moveY * actSpeed;
        s.player.animFrame += 0.16 * dragMultiplier;
        if (moveX !== 0) s.player.facing = moveX > 0 ? 1 : -1;
        if (s.frameCount % 2 === 0) {
          emitTrailParticles(s.player.worldX, s.player.worldY + 4, s.player.equippedTrail);
        }
      }
    }
    const keyX = (s.keys.d || s.keys.arrowright ? 1 : 0) - (s.keys.a || s.keys.arrowleft ? 1 : 0);
    const keyY = (s.keys.s || s.keys.arrowdown ? 1 : 0) - (s.keys.w || s.keys.arrowup ? 1 : 0);
    if ((keyX || keyY) && !s.joystick.active) {
      const length = Math.hypot(keyX, keyY);
      moveX = keyX / length;
      moveY = keyY / length;
      s.player.worldX += moveX * s.player.speed;
      s.player.worldY += moveY * s.player.speed;
      s.player.animFrame += 0.16;
      if (moveX) s.player.facing = moveX > 0 ? 1 : -1;
      if (s.frameCount % 2 === 0) emitTrailParticles(s.player.worldX, s.player.worldY + 4, s.player.equippedTrail);
    }

    // Remaining within one small area exposes the player to telegraphed rifts.
    if (Math.hypot(s.player.worldX - s.campX, s.player.worldY - s.campY) > 85) {
      s.campX = s.player.worldX;
      s.campY = s.player.worldY;
      s.campFrames = 0;
    } else s.campFrames++;
    if (s.arenaWall) {
      const wall = s.arenaWall;
      if (wall.delay > 0) wall.delay--;else {
        s.player.worldX = Math.max(wall.left + s.player.size, Math.min(wall.right - s.player.size, s.player.worldX));
        s.player.worldY = Math.max(wall.top + s.player.size, Math.min(wall.bottom - s.player.size, s.player.worldY));
        if (!s.bossSpawned) s.arenaWall = null;
      }
    }
    if (s.level >= 31 && s.campFrames >= 150 && (s.campFrames - 150) % 120 === 0) {
      const stage = Math.floor((s.campFrames - 150) / 120);
      const fraction = Math.min(1.2, .36 + stage * .18 + Math.min(.25, (s.level - 31) * .001));
      markHazard(s.player.worldX, s.player.worldY, 92, 58, s.player.maxHp * fraction, "#f43f5e", "camp");
      if (stage === 0) s.damageTexts.push({
        id: Math.random().toString(),
        worldX: s.player.worldX,
        worldY: s.player.worldY - 42,
        text: "RIFT DETECTED — MOVE",
        color: "#fb7185",
        life: 90,
        maxLife: 90,
        vy: -.3
      });
    }
    for (let i = s.hazards.length - 1; i >= 0; i--) {
      const h = s.hazards[i];
      h.timer--;
      if (h.field) {
        if (h.timer > 0 && h.timer % 30 === 0 && Math.hypot(s.player.worldX - h.x, s.player.worldY - h.y) < h.radius + s.player.size) playerRegisterHit(h.damage, h.piercing === "boss" ? "boss" : false);
        if (h.timer <= 0) s.hazards.splice(i, 1);
        continue;
      }
      if (h.timer === 0) {
        addExplosionSparks(h.x, h.y, h.color, h.fragment ? 20 : 30);
        s.screenShake = Math.max(s.screenShake, 10);
        if (h.splitOnImpact && !h.fragment) {
          for (let j = 0; j < 6; j++) {
            const a = j * Math.PI / 3 + Math.random() * .22,
              r = h.radius * .48;
            markHazard(h.x + Math.cos(a) * r, h.y + Math.sin(a) * r, h.radius * .24, 1, h.piercing === "boss" ? s.player.maxHp * .15 : h.damage * .7, h.color, h.piercing, {
              fragment: true,
              element: h.element
            });
          }
        } else {
          if (Math.hypot(s.player.worldX - h.x, s.player.worldY - h.y) < h.radius + s.player.size) playerRegisterHit(h.damage, h.piercing);
          if (h.piercing === "boss" && s.bossSpawned) {
            const wall = s.arenaWall;
            const x = wall ? Math.max(wall.left + 16, Math.min(wall.right - 16, h.x)) : h.x;
            const y = wall ? Math.max(wall.top + 16, Math.min(wall.bottom - 16, h.y)) : h.y;
            spawnEnemyChaser("seeker", x, y, true);
          }
          const element = h.element || elementalTheme(s.player.equippedSkin);
          s.hazards.push({
            x: h.x,
            y: h.y,
            radius: Math.max(24, h.radius * .7),
            timer: 150,
            damage: h.piercing === "boss" ? s.player.maxHp * .05 : h.damage * .28,
            piercing: h.piercing,
            color: element.color,
            field: true,
            element: element.name
          });
        }
      }
      if (h.timer <= -18) s.hazards.splice(i, 1);
    }

    // Camera Lock Center
    const rect = canvasRef.current?.getBoundingClientRect();
    const viewW = rect ? rect.width / 2 : 400;
    const viewH = rect ? rect.height / 2 : 300;
    if (!s.arenaWall) {
      s.camera.x += (s.player.worldX - s.camera.x - viewW) * 0.085;
      s.camera.y += (s.player.worldY - s.camera.y - viewH) * 0.085;
    }

    // Health ticks
    if (s.player.hp < s.player.maxHp && !(s.level >= 31 && s.campFrames >= 150)) {
      s.player.hp = Math.min(s.player.maxHp, s.player.hp + s.player.regen / 60);
    }
    if (s.player.powerups.doubleDamage > 0) s.player.powerups.doubleDamage--;
    if (s.player.powerups.shield > 0) s.player.powerups.shield--;
    if (s.player.powerups.magnet > 0) s.player.powerups.magnet--;

    // A boss is a progression gate, not a timed event.
    const difficulty = difficultyAt(s.level, s.gameTime);
    if (shouldClearBossGate(s)) s.bossClearPending = false;
    if (s.level >= nextBossLevel(s.bossesDefeated) && !s.bossSpawned && !s.bossClearPending) spawnBossWarden();
    if (canAdvanceRound(s) && !s.levelChoicePending && s.xp >= s.xpToNext) {
      triggerXpLevelUp();
      if (s.levelChoicePending) return;
    }
    if (canAdvanceRound(s) && s.level < nextBossLevel(s.bossesDefeated) && s.frameCount % Math.floor(difficulty.spawn) === 0 && s.enemies.length < difficulty.cap) spawnEnemyChaser();

    // Auto Fire Weapons Targeting
    s.player.fireTimer++;
    const actualFireRate = s.player.powerups.doubleDamage > 0 ? s.player.fireRate * 0.5 : s.player.fireRate;
    if (s.player.fireTimer >= actualFireRate) {
      let nearestTarget = null;
      let minDistance = 450;
      s.enemies.forEach(e => {
        const distToPlayer = Math.hypot(e.worldX - s.player.worldX, e.worldY - s.player.worldY);
        if (distToPlayer < minDistance) {
          minDistance = distToPlayer;
          nearestTarget = e;
        }
      });
      if (nearestTarget) {
        s.player.fireTimer = 0;
        sfx.playShoot();
        const tarX = nearestTarget.worldX;
        const tarY = nearestTarget.worldY;
        const baseAngle = Math.atan2(tarY - s.player.worldY, tarX - s.player.worldX);
        for (let i = 0; i < s.player.bulletCount && s.bullets.length < 500; i++) {
          const spreadOffset = (i - (s.player.bulletCount - 1) / 2) * 0.15;
          const bulletAngle = baseAngle + spreadOffset;
          const isCrit = Math.random() < s.player.critChance;
          const damageValue = s.player.bulletDamage * (isCrit ? 2.5 : 1.0) * (s.player.powerups.doubleDamage > 0 ? 2 : 1);
          s.bullets.push({
            worldX: s.player.worldX,
            worldY: s.player.worldY,
            vx: Math.cos(bulletAngle) * s.player.bulletSpeed,
            vy: Math.sin(bulletAngle) * s.player.bulletSpeed,
            life: 60,
            damage: damageValue,
            isCrit,
            size: s.player.bulletSize,
            pierce: s.player.bulletPierce,
            hitEnemyIds: []
          });
        }
      }
    }

    // Laser Strike
    if (s.player.laserLevel > 0) {
      const now = Date.now();
      if (now - s.player.lastLaserTime > s.player.laserCooldown) {
        triggerLaserBlast();
        s.player.lastLaserTime = now;
      }
    }

    // Expansion-exclusive weapon set.
    if (s.player.prismVolley && s.frameCount % 150 === 0) {
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        s.bullets.push({
          worldX: s.player.worldX,
          worldY: s.player.worldY,
          vx: Math.cos(angle) * 6,
          vy: Math.sin(angle) * 6,
          life: 55,
          damage: s.player.bulletDamage * .75,
          isCrit: false,
          size: 8
        });
      }
      s.damageTexts.push({
        id: Math.random().toString(),
        worldX: s.player.worldX,
        worldY: s.player.worldY - 24,
        text: "PRISM VOLLEY",
        color: "#22d3ee",
        life: 36,
        maxLife: 36,
        vy: -.5
      });
    }
    if (s.player.arcChain && s.frameCount % 240 === 0 && s.enemies.length) {
      const targets = s.enemies.map((enemy, index) => ({
        enemy,
        index,
        distance: Math.hypot(enemy.worldX - s.player.worldX, enemy.worldY - s.player.worldY)
      })).sort((a, b) => a.distance - b.distance).slice(0, 3).sort((a, b) => b.index - a.index);
      targets.forEach(({
        enemy,
        index
      }) => applyBulletDamageToEnemy(enemy, index, s.player.bulletDamage * 1.4, true));
      s.screenShake = Math.max(s.screenShake, 8);
    }
    if (s.player.riftMine && s.frameCount % 300 === 0 && s.enemies.length) {
      const anchor = s.enemies.reduce((closest, enemy) => {
        const distance = Math.hypot(enemy.worldX - s.player.worldX, enemy.worldY - s.player.worldY);
        return !closest || distance < closest.distance ? {
          enemy,
          distance
        } : closest;
      }, null).enemy;
      const blastTargets = s.enemies.map((enemy, index) => ({
        enemy,
        index,
        distance: Math.hypot(enemy.worldX - anchor.worldX, enemy.worldY - anchor.worldY)
      })).filter(({
        distance
      }) => distance <= 120).sort((a, b) => b.index - a.index);
      addExplosionSparks(anchor.worldX, anchor.worldY, "#d946ef", 28);
      blastTargets.forEach(({
        enemy,
        index
      }) => applyBulletDamageToEnemy(enemy, index, s.player.bulletDamage * 1.1, false));
      s.damageTexts.push({
        id: Math.random().toString(),
        worldX: anchor.worldX,
        worldY: anchor.worldY - 28,
        text: "RIFT MINE",
        color: "#e879f9",
        life: 42,
        maxLife: 42,
        vy: -.55
      });
      s.screenShake = Math.max(s.screenShake, 10);
    }
    if (s.player.starfallCannon && s.frameCount % 420 === 0 && s.enemies.length) {
      const targets = s.enemies.map((enemy, index) => ({
        enemy,
        index
      })).sort((a, b) => b.enemy.hp - a.enemy.hp).slice(0, 5).sort((a, b) => b.index - a.index);
      targets.forEach(({
        enemy,
        index
      }) => {
        addExplosionSparks(enemy.worldX, enemy.worldY, "#fef08a", 18);
        applyBulletDamageToEnemy(enemy, index, s.player.bulletDamage * 2.2, true);
      });
      s.damageTexts.push({
        id: Math.random().toString(),
        worldX: s.player.worldX,
        worldY: s.player.worldY - 28,
        text: "STARFALL CANNON",
        color: "#facc15",
        life: 48,
        maxLife: 48,
        vy: -.55
      });
      s.screenShake = Math.max(s.screenShake, 14);
    }
    if (s.player.needleBarrage && s.frameCount % 110 === 0 && s.enemies.length) {
      const target = s.enemies.reduce((nearest, enemy) => {
        const distance = Math.hypot(enemy.worldX - s.player.worldX, enemy.worldY - s.player.worldY);
        return !nearest || distance < nearest.distance ? {
          enemy,
          distance
        } : nearest;
      }, null).enemy;
      const baseAngle = Math.atan2(target.worldY - s.player.worldY, target.worldX - s.player.worldX);
      for (let i = -2; i <= 2; i++) {
        const angle = baseAngle + i * 0.09;
        s.bullets.push({
          worldX: s.player.worldX,
          worldY: s.player.worldY,
          vx: Math.cos(angle) * 10,
          vy: Math.sin(angle) * 10,
          life: 55,
          damage: s.player.bulletDamage * .45,
          isCrit: false,
          size: 4,
          pierce: 0,
          hitEnemyIds: []
        });
      }
    }
    if (s.player.frostPulse && s.frameCount % 300 === 0) {
      const targets = s.enemies.map((enemy, index) => ({
        enemy,
        index,
        distance: Math.hypot(enemy.worldX - s.player.worldX, enemy.worldY - s.player.worldY)
      })).filter(({
        distance
      }) => distance <= 190).sort((a, b) => b.index - a.index);
      targets.forEach(({
        enemy,
        index
      }) => {
        enemy.frozenFrames = enemy.type === "boss" ? 20 : 80;
        applyBulletDamageToEnemy(enemy, index, s.player.bulletDamage * .9, false);
      });
      addExplosionSparks(s.player.worldX, s.player.worldY, "#bae6fd", 32);
    }
    if (s.player.toxicBloom && s.frameCount % 360 === 0 && s.enemies.length) {
      const targets = s.enemies.map((enemy, index) => ({
        enemy,
        index,
        distance: Math.hypot(enemy.worldX - s.player.worldX, enemy.worldY - s.player.worldY)
      })).sort((a, b) => a.distance - b.distance).slice(0, 6).sort((a, b) => b.index - a.index);
      targets.forEach(({
        enemy,
        index
      }) => applyBulletDamageToEnemy(enemy, index, s.player.bulletDamage * 1.25, false));
      s.damageTexts.push({
        id: Math.random().toString(),
        worldX: s.player.worldX,
        worldY: s.player.worldY - 28,
        text: "TOXIC BLOOM",
        color: "#a3e635",
        life: 42,
        maxLife: 42,
        vy: -.55
      });
    }
    if (s.player.leviathanWake && s.frameCount % 210 === 0) {
      for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6;
        s.bullets.push({
          worldX: s.player.worldX,
          worldY: s.player.worldY,
          vx: Math.cos(angle) * 7,
          vy: Math.sin(angle) * 7,
          life: 70,
          damage: s.player.bulletDamage * 1.05,
          isCrit: false,
          size: 10,
          pierce: 1,
          hitEnemyIds: []
        });
      }
      s.screenShake = Math.max(s.screenShake, 9);
    }
    if (s.player.absoluteZero && s.frameCount % 600 === 0 && s.enemies.length) {
      const targets = s.enemies.map((enemy, index) => ({
        enemy,
        index
      })).sort((a, b) => b.index - a.index);
      targets.forEach(({
        enemy,
        index
      }) => {
        enemy.frozenFrames = enemy.type === "boss" ? 35 : 140;
        applyBulletDamageToEnemy(enemy, index, s.player.bulletDamage * 1.1, true);
      });
      s.damageTexts.push({
        id: Math.random().toString(),
        worldX: s.player.worldX,
        worldY: s.player.worldY - 32,
        text: "ABSOLUTE ZERO",
        color: "#e0f2fe",
        life: 55,
        maxLife: 55,
        vy: -.5
      });
      s.screenShake = Math.max(s.screenShake, 12);
    }

    // Friend bullets logic
    for (let i = s.bullets.length - 1; i >= 0; i--) {
      const b = s.bullets[i];
      b.worldX += b.vx;
      b.worldY += b.vy;
      b.life--;
      let hitResolved = false;
      for (let j = s.enemies.length - 1; j >= 0; j--) {
        const e = s.enemies[j];
        if (!b.hitEnemyIds) b.hitEnemyIds = [];
        if (!b.hitEnemyIds.includes(e.id) && Math.hypot(b.worldX - e.worldX, b.worldY - e.worldY) < e.size + b.size) {
          applyBulletDamageToEnemy(e, j, b.damage, b.isCrit);
          b.hitEnemyIds.push(e.id);
          if ((b.pierce || 0) > 0) b.pierce--;else hitResolved = true;
          break;
        }
      }
      if (hitResolved || b.life <= 0) {
        s.bullets.splice(i, 1);
      }
    }

    // Enemy bullets logic
    for (let i = s.enemyBullets.length - 1; i >= 0; i--) {
      const eb = s.enemyBullets[i];
      eb.worldX += eb.vx;
      eb.worldY += eb.vy;
      eb.life--;
      if (Math.hypot(eb.worldX - s.player.worldX, eb.worldY - s.player.worldY) < s.player.size + eb.size) {
        playerRegisterHit(eb.damage, eb.bossAttack ? "boss" : false);
        s.enemyBullets.splice(i, 1);
        continue;
      }
      if (eb.life <= 0) {
        s.enemyBullets.splice(i, 1);
      }
    }

    // Orbit Drones rotation
    s.player.orbitAngle += 0.05;
    if (s.player.orbitSaws > 0) {
      for (let idx = s.enemies.length - 1; idx >= 0; idx--) {
        const e = s.enemies[idx];
        for (let o = 0; o < s.player.orbitSaws; o++) {
          const sa = s.player.orbitAngle + o * Math.PI * 2 / s.player.orbitSaws;
          const sx = s.player.worldX + Math.cos(sa) * 75;
          const sy = s.player.worldY + Math.sin(sa) * 75;
          if (Math.hypot(e.worldX - sx, e.worldY - sy) < e.size + 12) {
            if (e.hitCooldown <= 0) {
              e.hitCooldown = 15;
              applyBulletDamageToEnemy(e, idx, s.player.bulletDamage * 0.45, false);
              break;
            }
          }
        }
      }
    }

    // Monsters behavior logic
    for (let i = s.enemies.length - 1; i >= 0; i--) {
      const e = s.enemies[i];
      if (e.hitCooldown > 0) e.hitCooldown--;
      if (e.flash > 0) e.flash--;
      const dist = Math.hypot(s.player.worldX - e.worldX, s.player.worldY - e.worldY);
      const angle = Math.atan2(s.player.worldY - e.worldY, s.player.worldX - e.worldX);
      e.angle = angle;
      if (dist < s.player.size + e.size) {
        if (e.type === "seeker") {
          if (!e.isCharging) {
            e.isCharging = true;
            e.chargeTimer = 35;
          }
        } else {
          if (!e.contactTimer || e.contactTimer <= s.frameCount) {
            e.contactTimer = s.frameCount + 12;
            playerRegisterHit(enemyAttackDamage(e, e.contact || (e.type === "boss" ? 12 : 6), true), e.type === "boss" ? "boss" : false);
          }
        }
      }
      if (e.frozenFrames > 0) {
        e.frozenFrames--;
        continue;
      }

      // Movement modes
      if (e.type === "seeker") {
        if (!e.isCharging) {
          e.worldX += Math.cos(angle) * e.speed;
          e.worldY += Math.sin(angle) * e.speed;
          if (dist < 90) {
            e.isCharging = true;
            e.chargeTimer = 45;
          }
        } else {
          e.chargeTimer--;
          if (e.chargeTimer <= 0) {
            sfx.playExplosion();
            addExplosionSparks(e.worldX, e.worldY, "#f97316", 16);
            s.screenShake = Math.max(s.screenShake, 12);
            if (dist < 125) {
              const severity = Math.max(0.1, 1 - dist / 125);
              playerRegisterHit(s.player.maxHp * Math.min(.60, .22 * (e.damageScale || 1)) * severity);
            }
            s.enemies.splice(i, 1);
            continue;
          }
        }
      } else if (e.type === "ranged") {
        if (dist > 280) {
          e.worldX += Math.cos(angle) * e.speed;
          e.worldY += Math.sin(angle) * e.speed;
        } else if (dist < 170) {
          e.worldX -= Math.cos(angle) * e.speed;
          e.worldY -= Math.sin(angle) * e.speed;
        } else {
          e.worldX += Math.cos(angle + Math.PI / 2) * e.speed * 0.4;
          e.worldY += Math.sin(angle + Math.PI / 2) * e.speed * 0.4;
        }
        e.shootTimer++;
        if (e.shootTimer > 115) {
          e.shootTimer = 0;
          s.enemyBullets.push({
            worldX: e.worldX,
            worldY: e.worldY,
            vx: Math.cos(angle) * 4.0,
            vy: Math.sin(angle) * 4.0,
            life: 130,
            damage: enemyAttackDamage(e, 9),
            size: 5
          });
        }
      } else if (e.type === "elite") {
        // Slowly tracks you, shooting a broad 3-way cluster
        e.worldX += Math.cos(angle) * e.speed;
        e.worldY += Math.sin(angle) * e.speed;
        e.shootTimer++;
        if (e.shootTimer > 90) {
          e.shootTimer = 0;
          sfx.playLaser();
          const spreadCount = 3;
          for (let b = 0; b < spreadCount; b++) {
            const spreadOffset = (b - (spreadCount - 1) / 2) * 0.25;
            const bulletAngle = angle + spreadOffset;
            s.enemyBullets.push({
              worldX: e.worldX,
              worldY: e.worldY,
              vx: Math.cos(bulletAngle) * 4.5,
              vy: Math.sin(bulletAngle) * 4.5,
              life: 140,
              damage: enemyAttackDamage(e, 12),
              size: 5.5
            });
          }
        }
      } else if (lateEnemies[e.type]) {
        e.shootTimer++;
        const drift = e.type === "bombardier" || e.type === "disruptor" ? dist > 310 ? 1 : dist < 210 ? -1 : 0 : 1;
        const a = e.type === "stalker" ? angle + Math.sin(s.frameCount * .055) * .55 : angle;
        const burst = e.type === "stalker" && e.shootTimer % 100 < 25 ? 2.3 : 1;
        e.worldX += Math.cos(a) * e.speed * drift * burst;
        e.worldY += Math.sin(a) * e.speed * drift * burst;
        if (e.type === "bombardier" && e.shootTimer % 135 < 1) markHazard(s.player.worldX, s.player.worldY, 75, 60, enemyAttackDamage(e, 18), e.color);
        if (e.type === "disruptor" && e.shootTimer % 105 < 1) for (let j = -2; j <= 2; j++) enemyShot(e, angle + j * .22, 4.7, 11, 6);
        if (e.type === "juggernaut" && e.shootTimer % 160 < 1 && dist < 210) markHazard(e.worldX, e.worldY, 120, 54, enemyAttackDamage(e, 24), e.color);
      } else if (e.type === "boss" && (e.variant || e.guardian)) {
        e.shootTimer++;
        const v = e.variant || e.guardian,
          t = e.shootTimer,
          phase = BOSS_LIVES - e.lives + 1;
        const attacks = bossAttacksForLife(v, e.lives);
        const period = Math.max(58, (v.period || 120) - (phase - 1) * 22);
        const dashCycle = t % 180;
        if (attacks.includes("dash") && dashCycle === 105) {
          e.dashAngle = angle;
          markHazard(s.player.worldX, s.player.worldY, 85, 50, s.player.maxHp * .15, e.color, "boss");
        }
        const dash = attacks.includes("dash") && dashCycle >= 155;
        const heading = dash ? e.dashAngle ?? angle : angle;
        const drift = dash ? 1 : dist > (e.guardian ? 235 : 255) ? 1 : dist < (e.guardian ? 160 : 125) ? -.4 : 0;
        e.worldX += Math.cos(heading) * e.speed * drift * (dash ? 3.5 : 1);
        e.worldY += Math.sin(heading) * e.speed * drift * (dash ? 3.5 : 1);
        attacks.forEach((mode, index) => {
          if (t % period === Math.floor(period * index / attacks.length)) bossAttack(e, mode, angle, phase);
        });
        if (phase > 1 && t % 210 === 0) markHazard(s.player.worldX, s.player.worldY, 82 + phase * 6, 60, s.player.maxHp * .15, e.color, "boss");
      } else if (e.type === "boss") {
        e.shootTimer++;
        if (e.isCharging) {
          e.chargeTimer--;
          e.worldX += Math.cos(e.dashAngle ?? angle) * e.speed * 2.7;
          e.worldY += Math.sin(e.dashAngle ?? angle) * e.speed * 2.7;
          if (e.chargeTimer <= 0) {
            e.isCharging = false;
            e.shootTimer = 0;
          }
        } else {
          e.worldX += Math.cos(angle) * e.speed;
          e.worldY += Math.sin(angle) * e.speed;
          if (e.shootTimer > 280) {
            e.isCharging = true;
            e.chargeTimer = 55;
            e.dashAngle = angle;
            sfx.playLaser();
          }
          if (e.shootTimer % 50 === 0) {
            const bulCount = 8;
            for (let b = 0; b < bulCount; b++) {
              const bAngle = b * Math.PI * 2 / bulCount + e.shootTimer * 0.04;
              s.enemyBullets.push({
                worldX: e.worldX,
                worldY: e.worldY,
                vx: Math.cos(bAngle) * 3.4,
                vy: Math.sin(bAngle) * 3.4,
                life: 150,
                damage: enemyAttackDamage(e, 14),
                bossAttack: true,
                size: 6
              });
            }
          }
        }
      } else {
        e.worldX += Math.cos(angle) * e.speed;
        e.worldY += Math.sin(angle) * e.speed;
      }
    }

    // Collectibles attraction magnet
    for (let i = s.collectibles.length - 1; i >= 0; i--) {
      const c = s.collectibles[i];
      c.pulseTimer += 0.055;
      const dist = Math.hypot(c.worldX - s.player.worldX, c.worldY - s.player.worldY);
      const activeRange = s.player.powerups.magnet > 0 ? s.player.pickupRange * 4 : s.player.pickupRange;
      if (dist < activeRange) {
        const pullA = Math.atan2(s.player.worldY - c.worldY, s.player.worldX - c.worldX);
        const magnetSpeed = Math.max(4.5, (1 - dist / activeRange) * 11.5);
        c.worldX += Math.cos(pullA) * magnetSpeed;
        c.worldY += Math.sin(pullA) * magnetSpeed;
        if (dist < s.player.size + c.size) {
          resolveItemAcquired(c);
          s.collectibles.splice(i, 1);
          if (s.levelChoicePending) break;
        }
      }
    }

    // Update secondary graphics lists
    for (let i = s.particles.length - 1; i >= 0; i--) {
      const p = s.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life--;
      if (p.life <= 0) s.particles.splice(i, 1);
    }
    for (let i = s.damageTexts.length - 1; i >= 0; i--) {
      const dt = s.damageTexts[i];
      dt.worldY += dt.vy;
      dt.life--;
      if (dt.life <= 0) s.damageTexts.splice(i, 1);
    }
    for (let i = s.activeLasers.length - 1; i >= 0; i--) {
      s.activeLasers[i].life--;
      if (s.activeLasers[i].life <= 0) s.activeLasers.splice(i, 1);
    }
    if (s.screenShake > 0) s.screenShake *= 0.9;

    // Dynamic layout DOM sync for ultimate mobile frame performance
    const hpBar = document.getElementById("hp-bar-fill");
    if (hpBar) {
      const hpPct = Math.max(0, Math.min(100, s.player.hp / s.player.maxHp * 100));
      hpBar.style.width = `${hpPct}%`;
    }
    const xpBar = document.getElementById("xp-bar-fill");
    if (xpBar) {
      const xpPct = Math.max(0, Math.min(100, s.xp / s.xpToNext * 100));
      xpBar.style.width = `${xpPct}%`;
    }
    const boss = s.enemies.find(e => e.type === "boss");
    const bar = document.getElementById("rr-boss-fill");
    if (bar) bar.style.width = (boss ? Math.max(0, boss.hp / boss.maxHp) * 100 : 0) + "%";
    const label = document.getElementById("rr-boss-label");
    if (label) label.textContent = boss ? "BOSS " + (s.bossesDefeated + 1) + " · " + (boss.guardian || boss.variant).name + " · LIFE " + (BOSS_LIVES - boss.lives + 1) + "/" + BOSS_LIVES + " · ATTACKS " + (BOSS_LIVES - boss.lives + 1) + "/" + BOSS_LIVES : "Next boss: level " + nextBossLevel(s.bossesDefeated);
    const meter = document.getElementById("rr-boss-meter");
    if (meter) meter.hidden = !boss;
    const livesDisplay = document.getElementById("rr-boss-lives");
    if (livesDisplay) {
      livesDisplay.hidden = !boss;
      const life = boss ? BOSS_LIVES - boss.lives + 1 : 0;
      const lifeKey = boss ? String(life) : "";
      if (livesDisplay.dataset.life !== lifeKey) {
        livesDisplay.dataset.life = lifeKey;
        livesDisplay.setAttribute("aria-label", boss ? "Boss life " + life + " of " + BOSS_LIVES + "; attacks unlocked " + life + " of " + BOSS_LIVES : "Boss lives");
        [...livesDisplay.children].forEach((segment, index) => {
          segment.className = "rr-boss-life" + (index < life ? " is-cleared" : "") + (index === life - 1 ? " is-current" : "");
        });
      }
    }
    onUpdateHUD(s.level, s.kills, s.crystalsEarned);
  }
  function applyBulletDamageToEnemy(e, idx, dmg, isCrit) {
    const s = stateRef.current;
    if (e.hp <= 0 || s.enemies[idx] !== e) return;
    if (e.type === "boss") {
      dmg = fixedBossDamage(e, s.frameCount);
      isCrit = false;
      if (!dmg) return;
    }
    if (e.type === "bulwark" && !isCrit) dmg *= .55;
    e.hp -= dmg;
    e.flash = 6;
    addExplosionSparks(e.worldX, e.worldY, e.type === "boss" ? "#d946ef" : "#dc2626", 3);
    s.damageTexts.push({
      id: Math.random().toString(),
      worldX: e.worldX + (Math.random() * 14 - 7),
      worldY: e.worldY - 8,
      text: (dmg >= 1e6 ? dmg.toExponential(1) : Math.floor(dmg).toString()) + (isCrit ? "!" : ""),
      color: isCrit ? "#fbbf24" : "#ffffff",
      life: 30,
      maxLife: 30,
      vy: -0.8 - Math.random() * 0.5
    });
    sfx.playHit();
    if (e.hp <= 0) {
      if (e.type === "boss" && advanceBossLife(e)) {
        s.enemyBullets = [];
        s.hazards = s.hazards.filter(h => h.piercing === "camp");
        s.screenShake = Math.max(s.screenShake, 16);
        sfx.playSpecial();
        const life = BOSS_LIVES - e.lives + 1;
        s.damageTexts.push({
          id: Math.random().toString(),
          worldX: e.worldX,
          worldY: e.worldY - 38,
          text: "LIFE " + life + " — ATTACK " + life + " UNLOCKED",
          color: e.color || "#d946ef",
          life: 120,
          maxLife: 120,
          vy: -.4
        });
        return;
      }
      resolveEnemySlain(e, idx);
    }
  }
  function resolveEnemySlain(e, idx) {
    const s = stateRef.current;
    s.kills++;
    addExplosionSparks(e.worldX, e.worldY, e.type === "boss" ? "#d946ef" : e.type === "elite" ? "#fbbf24" : "#dc2626", 8);
    const luckMultiplier = 1 + (upgradesRef.current.luck || 0) * 0.1;

    // Boss drops legendary chest AND massive XP
    if (e.type === "boss") {
      s.collectibles.push({
        id: Math.random().toString(),
        worldX: e.worldX,
        worldY: e.worldY,
        type: "chest",
        val: 0,
        size: 16,
        pulseTimer: 0
      });
      s.collectibles.push({
        id: Math.random().toString(),
        worldX: e.worldX,
        worldY: e.worldY,
        type: "xp",
        val: s.level >= 30 ? Math.round(s.xpToNext * .32) : Math.round(300 * (1 + Math.max(0, s.level - 15) * .15)),
        size: 12,
        pulseTimer: 0
      });
      sfx.playSpecial();
      s.screenShake = 22;
      s.bossSpawned = false;
      s.bossClearPending = true;
      s.arenaWall = null;
      s.bossesDefeated++;
      s.hazards = s.hazards.filter(h => h.piercing === "camp");
      s.enemyBullets = [];
      s.player.hp = Math.min(s.player.maxHp, s.player.hp + s.player.maxHp * .20);
      s.collectibles.push({
        id: Math.random().toString(),
        worldX: e.worldX,
        worldY: e.worldY,
        type: "gold",
        val: 10 + s.bossesDefeated * 3,
        size: 10,
        pulseTimer: 0
      });
      s.damageTexts.push({
        id: Math.random().toString(),
        worldX: e.worldX,
        worldY: e.worldY - 45,
        text: "BOSS " + s.bossesDefeated + " DEFEATED",
        color: e.color || "#d946ef",
        life: 160,
        maxLife: 160,
        vy: -.3
      });
      if (e.guardian) {
        onFrontierClear(e.frontierId);
        s.collectibles.push({
          id: Math.random().toString(),
          worldX: e.worldX,
          worldY: e.worldY,
          type: "gold",
          val: 100,
          size: 14,
          pulseTimer: 0
        });
        s.damageTexts.push({
          id: Math.random().toString(),
          worldX: e.worldX,
          worldY: e.worldY - 45,
          text: e.guardian.name + " DEFEATED",
          color: e.guardian.color,
          life: 160,
          maxLife: 160,
          vy: -.3
        });
      }
    } else {
      // 100% Guaranteed XP Drops with varying sizes/values!
      let xpValue = 15;
      let gemSize = 6;
      if (lateEnemies[e.type]) {
        xpValue = lateEnemies[e.type].xp;
        gemSize = 10;
      } else if (e.type === "ranged") {
        xpValue = 30;
        gemSize = 7.5;
      } else if (e.type === "seeker") {
        xpValue = 45;
        gemSize = 8.5;
      } else if (e.type === "elite") {
        xpValue = 90;
        gemSize = 10;
      }
      s.collectibles.push({
        id: Math.random().toString(),
        worldX: e.worldX,
        worldY: e.worldY,
        type: "xp",
        val: s.level >= 30 ? Math.max(xpValue, Math.ceil(s.xpToNext * (xpValue / 125) * .021)) : xpValue,
        size: gemSize,
        pulseTimer: 0
      });

      // Gold coins drops
      if (Math.random() < 0.16 * luckMultiplier) {
        s.collectibles.push({
          id: Math.random().toString(),
          worldX: e.worldX,
          worldY: e.worldY,
          type: "gold",
          val: Math.random() < 0.35 ? 2 : 1,
          size: 7,
          pulseTimer: 0
        });
      }

      // Elixir healing drops
      if (Math.random() < 0.035 * luckMultiplier) {
        s.collectibles.push({
          id: Math.random().toString(),
          worldX: e.worldX,
          worldY: e.worldY,
          type: "elixir",
          val: 0,
          size: 8,
          pulseTimer: 0
        });
      }

      // Rare elite ambush scrolls
      if (e.type === "elite" && Math.random() < 0.10 * luckMultiplier) {
        s.collectibles.push({
          id: Math.random().toString(),
          worldX: e.worldX,
          worldY: e.worldY,
          type: "tome",
          val: 0,
          size: 10,
          pulseTimer: 0
        });
      }
    }
    if (s.player.lifesteal > 0 && s.kills % 5 === 0 && !(s.level >= 31 && s.campFrames >= 150)) {
      s.player.hp = Math.min(s.player.maxHp, s.player.hp + s.player.maxHp * s.player.lifesteal);
    }
    s.enemies.splice(idx, 1);
  }
  function playerRegisterHit(amt, piercing = false) {
    const s = stateRef.current;
    if (s.player.hp <= 0 || piercing !== "camp" && s.player.powerups.shield > 0) return;
    if (!piercing && Math.random() < Math.min(.55, s.player.dodge)) {
      s.damageTexts.push({
        id: Math.random().toString(),
        worldX: s.player.worldX,
        worldY: s.player.worldY - 20,
        text: "EVADED",
        color: "#c084fc",
        life: 40,
        maxLife: 40,
        vy: -0.6
      });
      return;
    }
    const resistance = piercing === "camp" || piercing === "boss" ? 0 : Math.min(piercing ? .35 : .80, Math.max(0, s.player.shield / 100));
    const netDamage = amt * (1 - resistance);
    s.player.hp -= netDamage;
    sfx.playHurt();
    s.screenShake = Math.max(s.screenShake, 11);
    if (s.player.hp <= 0) {
      if (s.player.revives > 0) {
        s.player.revives--;
        s.player.hp = s.player.maxHp * 0.5;
        s.player.powerups.shield = 180;
        s.damageTexts.push({
          id: Math.random().toString(),
          worldX: s.player.worldX,
          worldY: s.player.worldY - 25,
          text: "PHOENIX REBOOT",
          color: "#fb7185",
          life: 70,
          maxLife: 70,
          vy: -.5
        });
      } else {
        s.player.hp = 0;
        onGameOver(s.level, s.kills);
      }
    }
  }
  function resolveItemAcquired(c) {
    const s = stateRef.current;
    if (c.type === "xp") {
      sfx.playHit();
      s.xp += c.val * s.player.xpMult;
      if (s.xp >= s.xpToNext && !s.levelChoicePending && canAdvanceRound(s) && s.level < nextBossLevel(s.bossesDefeated)) triggerXpLevelUp();
    } else if (c.type === "gold") {
      sfx.playCoin();
      const multiplier = 1 + (upgradesRef.current.coinBoost || 0) * 0.15;
      const earnings = Math.round(c.val * multiplier);
      s.crystalsEarned += earnings;
      onEarnCrystals(earnings);
    } else if (c.type === "elixir") {
      sfx.playSpecial();
      if (!(s.level >= 31 && s.campFrames >= 150)) s.player.hp = Math.min(s.player.maxHp, s.player.hp + s.player.maxHp * 0.35);
      s.damageTexts.push({
        id: Math.random().toString(),
        worldX: s.player.worldX,
        worldY: s.player.worldY - 18,
        text: "+35% HP",
        color: "#4ade80",
        life: 45,
        maxLife: 45,
        vy: -0.7
      });
    } else if (c.type === "tome") {
      sfx.playSpecial();
      s.xp = Math.max(s.xp, s.xpToNext);
      if (!s.levelChoicePending && canAdvanceRound(s) && s.level < nextBossLevel(s.bossesDefeated)) triggerXpLevelUp();
      s.damageTexts.push({
        id: Math.random().toString(),
        worldX: s.player.worldX,
        worldY: s.player.worldY - 25,
        text: "CURSE SPELL UNLEASHED!",
        color: "#f43f5e",
        life: 80,
        maxLife: 80,
        vy: -0.4
      });
      s.screenShake = 20;
      if (canAdvanceRound(s) && s.level < nextBossLevel(s.bossesDefeated)) for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        spawnEnemyChaser("seeker", s.player.worldX + Math.cos(a) * 330, s.player.worldY + Math.sin(a) * 330);
      }
    } else if (c.type === "chest") {
      sfx.playSpecial();
      s.screenShake = 14;
      const powerOptions = ["dmg", "shld", "mag"];
      const roll = powerOptions[Math.floor(Math.random() * powerOptions.length)];
      if (roll === "dmg") {
        s.player.powerups.doubleDamage = 600;
        s.damageTexts.push({
          id: Math.random().toString(),
          worldX: s.player.worldX,
          worldY: s.player.worldY - 20,
          text: "HYPERDRIVE ENGAGED (2x DMG)",
          color: "#f97316",
          life: 60,
          maxLife: 60,
          vy: -0.7
        });
      } else if (roll === "shld") {
        s.player.powerups.shield = 600;
        s.damageTexts.push({
          id: Math.random().toString(),
          worldX: s.player.worldX,
          worldY: s.player.worldY - 20,
          text: "FORCEFIELD IMMUNIZED",
          color: "#38bdf8",
          life: 60,
          maxLife: 60,
          vy: -0.7
        });
      } else if (roll === "mag") {
        s.player.powerups.magnet = 600;
        s.damageTexts.push({
          id: Math.random().toString(),
          worldX: s.player.worldX,
          worldY: s.player.worldY - 20,
          text: "MAGNETIC FIELD OVERLOAD",
          color: "#06b6d4",
          life: 60,
          maxLife: 60,
          vy: -0.7
        });
      }
    }
  }
  function triggerXpLevelUp() {
    const s = stateRef.current;
    if (s.levelChoicePending || !canAdvanceRound(s) || s.level >= nextBossLevel(s.bossesDefeated) || s.xp < s.xpToNext) return;
    s.levelChoicePending = true;
    s.xp -= s.xpToNext;
    s.level++;
    s.xpToNext = xpRequirement(s.level);
    if (s.level === nextBossLevel(s.bossesDefeated)) spawnBossWarden();
    sfx.playLevelUp();
    const luckBonus = (upgradesRef.current.luck || 0) * 0.02;
    const choices = [];
    const rarityOrder = ["common", "uncommon", "rare", "legendary", "mythic"];
    const highestRarity = s.level >= 16 ? "mythic" : s.level >= 11 ? "legendary" : s.level >= 7 ? "rare" : s.level >= 4 ? "uncommon" : "common";
    const unlockedRarities = rarityOrder.slice(0, rarityOrder.indexOf(highestRarity) + 1);
    const uniquePowers = {
      prism: "prismVolley",
      needle_barrage: "needleBarrage",
      frost_pulse: "frostPulse",
      arc: "arcChain",
      rift: "riftMine",
      toxic_bloom: "toxicBloom",
      starfall: "starfallCannon",
      leviathan_wake: "leviathanWake",
      absolute_zero: "absoluteZero"
    };
    let skillPool = baseSkills.filter(skill => (!skill.expansion || expansionOwnedRef.current) && !(uniquePowers[skill.id] && s.player[uniquePowers[skill.id]]) && (skill.id !== "phoenix_matrix" || phoenixUpgradeAvailable(s.player)));
    if (s.level >= 30) {
      const p = s.player;
      const exhausted = {
        spd: p.speed >= 11,
        rate: p.fireRate <= 5,
        multi: p.bulletCount >= 12,
        mag: p.pickupRange >= 240,
        precision: p.critChance >= 1,
        saw: p.orbitSaws >= 12,
        vamp: p.lifesteal >= .09,
        phase_rounds: p.bulletPierce >= 8,
        phoenix_matrix: !phoenixUpgradeAvailable(p),
        chrono_engine: p.fireRate <= 5 && p.dodge >= .55,
        singularity: p.orbitSaws >= 12 && p.speed >= 11,
        gravity_crown: p.orbitSaws >= 12 && p.pickupRange >= 240,
        scavenger_protocol: p.xpMult >= 3 && p.pickupRange >= 240,
        salvage_beacon: p.xpMult >= 3,
        glacier_treads: p.speed >= 11 && p.dodge >= .55,
        scout_rig: p.speed >= 11 && p.pickupRange >= 240,
        reef_capacitor: p.shield >= 80,
        kinetic_shell: p.shield >= 80 && p.dodge >= .55,
        cryo_lubricant: p.fireRate <= 5,
        coral_guard: p.shield >= 80 && p.orbitSaws >= 12,
        critical_feedback: p.fireRate <= 5 && p.critChance >= 1,
        undertow_core: p.pickupRange >= 240 && p.bulletSpeed >= 23
      };
      skillPool = skillPool.filter(skill => !exhausted[skill.id]);
    }
    if (s.player.laserLevel >= 5) {
      skillPool = skillPool.filter(sk => sk.id !== "laser");
    }
    const addRandomFrom = pool => {
      const available = pool.filter(skill => !choices.some(choice => choice.id === skill.id));
      if (!available.length) return;
      choices.push(available[Math.floor(Math.random() * available.length)]);
    };
    addRandomFrom(skillPool.filter(skill => skill.rarity === highestRarity));
    while (choices.length < 3) {
      const roll = Math.min(0.999, Math.random() + luckBonus);
      const weightedIndex = Math.min(unlockedRarities.length - 1, Math.floor(Math.pow(roll, 0.55) * unlockedRarities.length));
      const before = choices.length;
      addRandomFrom(skillPool.filter(skill => skill.rarity === unlockedRarities[weightedIndex]));
      if (choices.length === before) addRandomFrom(skillPool.filter(skill => unlockedRarities.includes(skill.rarity)));
      if (choices.length === before) break;
    }
    if (expansionOwnedRef.current) {
      addRandomFrom(skillPool.filter(skill => skill.expansion && unlockedRarities.includes(skill.rarity)));
    }
    pausedRef.current = true;
    onLevelUp(choices.map(choice => ({
      ...choice,
      effect: player => {
        choice.effect(player);
        capCombatStats(player);
        s.levelChoicePending = false;
      }
    })));
  }
  function triggerLaserBlast() {
    const s = stateRef.current;
    if (s.enemies.length === 0) return;
    let target = null;
    let minD = 400;
    s.enemies.forEach(e => {
      const dist = Math.hypot(e.worldX - s.player.worldX, e.worldY - s.player.worldY);
      if (dist < minD) {
        minD = dist;
        target = e;
      }
    });
    if (target) {
      sfx.playLaser();
      const radius = 65 + s.player.laserLevel * 10;
      s.activeLasers.push({
        worldX: target.worldX,
        worldY: target.worldY,
        life: 25,
        maxLife: 25,
        radius
      });
      s.screenShake = Math.max(s.screenShake, 14);
      for (let idx = s.enemies.length - 1; idx >= 0; idx--) {
        const enemy = s.enemies[idx];
        const distToImpact = Math.hypot(enemy.worldX - target.worldX, enemy.worldY - target.worldY);
        if (distToImpact < radius + enemy.size) {
          applyBulletDamageToEnemy(enemy, idx, s.player.bulletDamage * (4.2 + s.player.laserLevel * 0.5), true);
        }
      }
    }
  }
  function markHazard(x, y, radius, delay, damage, color, piercing = false, options = {}) {
    const s = stateRef.current;
    if (s.hazards.length >= 35) {
      if (!piercing) return;
      const replace = s.hazards.findIndex(h => !h.piercing);
      if (replace < 0) return;
      s.hazards.splice(replace, 1);
    }
    const element = options.element || elementalTheme(s.player.equippedSkin);
    s.hazards.push({
      x,
      y,
      radius,
      timer: delay,
      delay,
      damage,
      color,
      piercing,
      element,
      splitOnImpact: !options.fragment && hazardImpactPattern(color) === "split",
      fragment: !!options.fragment
    });
  }
  function enemyShot(e, angle, speed, damage, size) {
    const s = stateRef.current;
    if (s.enemyBullets.length >= 420) return;
    s.enemyBullets.push({
      worldX: e.worldX,
      worldY: e.worldY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 155,
      damage: enemyAttackDamage(e, damage),
      bossAttack: e.type === "boss",
      size,
      color: e.color
    });
  }
  function enemyAttackDamage(e, base, contact = false) {
    const s = stateRef.current;
    return enemyAttackAmount(e, base, s.level, s.player.maxHp, contact);
  }
  function bossAttack(e, mode, angle, phase) {
    const s = stateRef.current,
      v = e.variant || e.guardian,
      px = s.player.worldX,
      py = s.player.worldY;
    const number = v.number || 1;
    const count = 8 + Math.min(6, Math.floor(number / 5)) + phase * 2;
    const shot = (a, speed = 4, base = 12, size = 6) => enemyShot(e, a, speed + Math.min(1.2, number * .035), base, size);
    const hazard = (x, y, r, d, base) => markHazard(x, y, r, d, s.player.maxHp * .15, e.color, "boss");
    const spin = (v.phase || 0) + e.shootTimer * .017;
    if (mode === "ring") for (let j = 0; j < count; j++) shot(j * Math.PI * 2 / count + spin, 3.7);else if (mode === "spiral") for (let j = 0; j < 5 + phase; j++) {
      shot(j * 1.256 + spin, 3.2);
      shot(j * 1.256 - spin, 5, 10, 5);
    } else if (mode === "fan") for (let j = -3 - phase; j <= 3 + phase; j++) shot(angle + j * .19, 5.1, 13);else if (mode === "cross") for (let j = 0; j < 4; j++) for (let k = -1; k <= 1; k++) shot(j * Math.PI / 2 + spin + k * .14, 4.6, 13);else if (mode === "siege") {
      hazard(px, py, 90 + phase * 8, 65, 23);
      for (let j = 0; j < 3 + phase; j++) {
        const a = j * Math.PI * 2 / (3 + phase) + spin;
        hazard(px + Math.cos(a) * 145, py + Math.sin(a) * 145, 48, 82, 15);
      }
    } else if (mode === "shock") {
      hazard(e.worldX, e.worldY, 145 + phase * 15, 60, 25);
      hazard(px, py, 82, 74, 20);
    } else if (mode === "dash") {
      for (let j = -2; j <= 2; j++) shot(angle + j * .24, 5.2, 12);
      hazard(px, py, 68, 70, 16);
    } else if (mode === "mine") {
      for (let j = 0; j < 4 + phase; j++) {
        const a = j * Math.PI * 2 / (4 + phase) + spin;
        hazard(px + Math.cos(a) * 110, py + Math.sin(a) * 110, 50, 70 + j * 7, 19);
      }
    } else if (mode === "orbit") {
      for (let j = 0; j < count; j++) {
        const a = j * Math.PI * 2 / count + spin;
        shot(a, 3.5, 11);
        if (j % 3 === 0) hazard(px + Math.cos(a) * 135, py + Math.sin(a) * 135, 46, 76, 15);
      }
    } else if (mode === "cage") {
      for (let j = 0; j < 6; j++) {
        const a = j * Math.PI / 3 + spin;
        hazard(px + Math.cos(a) * 145, py + Math.sin(a) * 145, 48, 78, 18);
      }
      hazard(px, py, 55, 60, 16);
    } else if (mode === "brood") {
      for (let j = -2; j <= 2; j++) shot(angle + j * .3, 3.5, 12);
      for (let j = 0; j < 10; j++) shot(j * Math.PI / 5 + spin, 3.8, 12);
    } else if (mode === "wall") {
      if (!s.arenaWall) {
        const rect = canvasRef.current?.getBoundingClientRect(),
          width = rect?.width || 800,
          height = rect?.height || 600;
        const pad = 26,
          element = elementalTheme(s.player.equippedSkin);
        s.arenaWall = {
          left: s.camera.x + pad,
          top: s.camera.y + pad,
          right: s.camera.x + width - pad,
          bottom: s.camera.y + height - pad,
          delay: 0,
          timer: 330,
          color: element.color,
          element: element.name
        };
        s.damageTexts.push({
          id: Math.random().toString(),
          worldX: px,
          worldY: py - 42,
          text: element.name.toUpperCase() + " ARENA SEALED",
          color: element.color,
          life: 90,
          maxLife: 90,
          vy: -.3
        });
      }
    }
  }
  function spawnEnemyChaser(forcedType = null, x = null, y = null, fromBoss = false) {
    const s = stateRef.current,
      difficulty = difficultyAt(s.level, s.gameTime);
    if (s.bossSpawned && !fromBoss || !fromBoss && s.bossClearPending || !fromBoss && s.level >= nextBossLevel(s.bossesDefeated) || fromBoss && s.enemies.length >= difficulty.cap) return;
    const spawnAngle = Math.random() * Math.PI * 2,
      spawnDist = 440 + Math.random() * 60;
    const wx = x ?? s.player.worldX + Math.cos(spawnAngle) * spawnDist,
      wy = y ?? s.player.worldY + Math.sin(spawnAngle) * spawnDist;
    let type = "melee",
      baseHp = 45,
      speed = 1.6 + Math.random() * .45,
      size = 12,
      contact = 6,
      color;
    const pool = activeLateEnemyTypes(s.level);
    if (forcedType) type = canSpawnEnemyType(forcedType, s.level) ? forcedType : "melee";else if (pool.length && Math.random() < Math.min(.70, .20 + (s.level - 18) * .025)) type = pool[Math.floor(Math.random() * pool.length)];else if (s.level >= 10 && Math.random() < Math.min(.20, (s.level - 9) * .04)) type = "seeker";else if (s.level >= 5 && Math.random() < Math.min(.35, (s.level - 4) * .05)) type = "ranged";
    if (type === "seeker") {
      baseHp = 80;
      speed = Math.min(5.5, s.player.speed * 1.1);
      size = 15;
    } else if (type === "ranged") {
      baseHp = 30;
      speed = 1.15;
      size = 14;
    } else if (lateEnemies[type]) {
      const d = lateEnemies[type];
      baseHp = d.hp;
      speed = d.speed;
      size = d.size;
      contact = 7 * d.contact;
      color = d.color;
    }
    const hp = enemyHealth(baseHp, s.level, s.gameTime, s.player);
    speed *= 1 + Math.min(.55, Math.max(0, s.level - 20) * .012);
    s.enemies.push({
      id: Math.random().toString(),
      worldX: wx,
      worldY: wy,
      hp,
      maxHp: hp,
      speed,
      size,
      type,
      color,
      contact,
      damageScale: difficulty.damage,
      hitCooldown: 0,
      shootTimer: Math.floor(Math.random() * 60),
      chargeTimer: 0,
      isCharging: false,
      flash: 0,
      bossMinion: fromBoss
    });
  }
  function spawnBossWarden() {
    const s = stateRef.current;
    if (s.bossSpawned || s.level < nextBossLevel(s.bossesDefeated)) return;
    s.bossSpawned = true;
    s.enemyBullets = [];
    s.hazards = s.hazards.filter(h => h.piercing === "camp");
    sfx.playLevelUp();
    const angle = Math.random() * Math.PI * 2;
    const wx = s.player.worldX + Math.cos(angle) * 380;
    const wy = s.player.worldY + Math.sin(angle) * 380;
    const guardian = s.bossesDefeated === 0 && expansionOwnedRef.current ? frontierGuardians[s.player.equippedSkin] : null;
    const variant = guardian ? null : chooseLateBoss(s.level, s.bossesDefeated);
    const difficulty = difficultyAt(s.level, s.gameTime);
    const bossHp = BOSS_LIFE_HP;
    bossAttack({
      variant: variant || guardian,
      guardian,
      shootTimer: 0
    }, "wall", 0, 1);
    s.enemies.push({
      id: "boss-" + s.bossesDefeated,
      guardian,
      variant,
      color: variant?.color || guardian?.color,
      damageScale: difficulty.damage,
      contact: variant ? 14 : 12,
      frontierId: s.player.equippedSkin,
      worldX: wx,
      worldY: wy,
      hp: bossHp,
      maxHp: bossHp,
      speed: (variant?.attack === "reaper" ? 1.85 : 1.25) * (1 + Math.min(.5, Math.max(0, s.level - 20) * .012)),
      size: variant?.size || 32,
      type: "boss",
      lives: BOSS_LIVES,
      hitCooldown: 0,
      shootTimer: 0,
      chargeTimer: 0,
      isCharging: false,
      flash: 0
    });
    s.damageTexts.push({
      id: Math.random().toString(),
      worldX: s.player.worldX,
      worldY: s.player.worldY - 30,
      text: "BOSS " + (s.bossesDefeated + 1) + " — " + (guardian || variant).name,
      color: (guardian || variant)?.color || "#d946ef",
      life: 120,
      maxLife: 120,
      vy: -0.4
    });
  }
  function emitTrailParticles(wx, wy, trailType) {
    const s = stateRef.current;
    if (trailType === "none" || !trailType) {
      s.particles.push({
        x: wx + (s.player.facing === 1 ? -12 : 12),
        y: wy + 2,
        vx: (Math.random() - 0.5) * 1 - s.player.facing * 1,
        vy: (Math.random() - 0.5) * 1 + 1,
        life: 10 + Math.random() * 6,
        maxLife: 20,
        color: "rgba(100, 116, 139, 0.45)",
        size: 1.5 + Math.random() * 1.5
      });
      return;
    }
    const backX = wx + (s.player.facing === 1 ? -12 : 12);
    const backY = wy + 2;
    if (trailType === "stardust") {
      for (let k = 0; k < 2; k++) {
        s.particles.push({
          x: backX,
          y: backY,
          vx: (Math.random() - 0.5) * 3 - s.player.facing * 1.5,
          vy: Math.random() * 2 + 1,
          life: 15 + Math.random() * 12,
          maxLife: 30,
          color: Math.random() < 0.5 ? "#facc15" : "#fef08a",
          size: 1.4 + Math.random() * 1.4
        });
      }
    } else if (trailType === "ion_wake") {
      for (let k = 0; k < 2; k++) {
        s.particles.push({
          x: backX,
          y: backY,
          vx: (Math.random() - 0.5) * 2 - s.player.facing * 1.2,
          vy: Math.random() * 1.5 + 1.5,
          life: 12 + Math.random() * 10,
          maxLife: 25,
          color: "#22d3ee",
          size: 1.7 + Math.random() * 1.1
        });
      }
    } else if (trailType === "plasma_flame") {
      for (let k = 0; k < 2; k++) {
        s.particles.push({
          x: backX,
          y: backY,
          vx: (Math.random() - 0.5) * 4 - s.player.facing * 2,
          vy: Math.random() * 3 + 2,
          life: 10 + Math.random() * 8,
          maxLife: 20,
          color: Math.random() < 0.65 ? "#f97316" : "#ef4444",
          size: 2 + Math.random() * 2.3
        });
      }
    }
  }
  function addExplosionSparks(wx, wy, color, amt) {
    const s = stateRef.current;
    for (let i = 0; i < amt; i++) {
      const sp = 1.2 + Math.random() * 2.8;
      const angle = Math.random() * Math.PI * 2;
      s.particles.push({
        x: wx,
        y: wy,
        vx: Math.cos(angle) * sp,
        vy: Math.sin(angle) * sp,
        life: 20 + Math.random() * 15,
        maxLife: 35,
        color,
        size: 2 + Math.random() * 3
      });
    }
  }
  function drawGame(ctx, width, height) {
    const s = stateRef.current;
    ctx.save();
    if (s.screenShake > 0.4) {
      const sx = (Math.random() - 0.5) * s.screenShake;
      const sy = (Math.random() - 0.5) * s.screenShake;
      ctx.translate(sx, sy);
    }

    // Every equipped armor is a complete world theme, not just a player tint.
    const themeId = s.player.equippedSkin || "vanguard";
    const worldTheme = worldThemes[themeId] || worldThemes.vanguard;
    ctx.fillStyle = worldTheme.bg;
    ctx.fillRect(0, 0, width, height);
    const worldGlow = ctx.createRadialGradient(width * .5, height * .45, 20, width * .5, height * .45, Math.max(width, height) * .7);
    worldGlow.addColorStop(0, `${worldTheme.glow}18`);
    worldGlow.addColorStop(1, `${worldTheme.glow}00`);
    ctx.fillStyle = worldGlow;
    ctx.fillRect(0, 0, width, height);
    drawWorldTerrain(ctx, width, height, s.camera, themeId, worldTheme, s.frameCount);

    // Draw Crystals & Loot (No crates!)
    s.collectibles.forEach(col => {
      const cx = col.worldX - s.camera.x;
      const cy = col.worldY - s.camera.y;
      const pulse = Math.sin(col.pulseTimer) * 1.5;
      ctx.save();
      ctx.translate(cx, cy);
      if (col.type === "xp") {
        ctx.fillStyle = worldTheme.accent;
        ctx.shadowColor = worldTheme.accent;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(0, -col.size - pulse);
        ctx.lineTo(col.size, 0);
        ctx.lineTo(0, col.size + pulse);
        ctx.lineTo(-col.size, 0);
        ctx.closePath();
        ctx.fill();
      } else if (col.type === "gold") {
        ctx.fillStyle = "#fbbf24";
        ctx.shadowColor = "#ca8a04";
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.ellipse(0, 0, col.size + pulse * 0.4, col.size, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (col.type === "elixir") {
        ctx.fillStyle = "#f43f5e";
        ctx.shadowColor = "#e11d48";
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.roundRect(-col.size * 0.7, -col.size * 0.5, col.size * 1.4, col.size * 1.2, 2);
        ctx.fill();
        ctx.fillStyle = "#f1f5f9";
        ctx.fillRect(-2, -col.size * 0.5 - 4, 4, 4);
      } else if (col.type === "tome") {
        ctx.fillStyle = "#b91c1c";
        ctx.shadowColor = "#ef4444";
        ctx.shadowBlur = 14;
        ctx.rotate(col.pulseTimer * 0.5);
        ctx.beginPath();
        ctx.roundRect(-col.size, -col.size, col.size * 2, col.size * 2, 2);
        ctx.fill();
        ctx.strokeStyle = "#fca5a5";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-4, 0);
        ctx.lineTo(4, 0);
        ctx.moveTo(0, -4);
        ctx.lineTo(0, 4);
        ctx.stroke();
      } else if (col.type === "chest") {
        ctx.fillStyle = "#fbbf24";
        ctx.shadowColor = "#d97706";
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.roundRect(-col.size, -col.size * 0.7, col.size * 2, col.size * 1.4, 3);
        ctx.fill();
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-3, -1, 6, 7);
        ctx.fillStyle = "#f59e0b";
        ctx.fillRect(-2, 1, 4, 3);
      }
      ctx.restore();
    });

    // Bullets
    s.bullets.forEach(b => {
      ctx.fillStyle = worldTheme.glow;
      ctx.shadowColor = worldTheme.accent;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(b.worldX - s.camera.x, b.worldY - s.camera.y, b.size, 0, Math.PI * 2);
      ctx.fill();
    });

    // Enemy Bullets
    s.enemyBullets.forEach(eb => {
      ctx.fillStyle = eb.color || worldTheme.accent;
      ctx.shadowColor = worldTheme.glow;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(eb.worldX - s.camera.x, eb.worldY - s.camera.y, eb.size, 0, Math.PI * 2);
      ctx.fill();
    });

    // Active Lasers
    s.activeLasers.forEach(l => {
      const op = l.life / l.maxLife;
      const lx = l.worldX - s.camera.x;
      const ly = l.worldY - s.camera.y;
      const grad = ctx.createRadialGradient(lx, ly, 0, lx, ly, l.radius);
      grad.addColorStop(0, `rgba(168, 85, 247, ${op})`);
      grad.addColorStop(0.4, `rgba(139, 92, 246, ${op * 0.5})`);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(lx, ly, l.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 255, 255, ${op * 0.95})`;
      ctx.lineWidth = 14 * op;
      ctx.beginPath();
      ctx.moveTo(lx, ly - 800);
      ctx.lineTo(lx, ly);
      ctx.stroke();
    });

    // Warning rings stay visible even when the arena is crowded.
    s.hazards.forEach(h => {
      ctx.save();
      ctx.translate(h.x - s.camera.x, h.y - s.camera.y);
      ctx.shadowBlur = 0;
      if (h.field) {
        ctx.globalAlpha = .16 + .18 * (h.timer / 150);
        ctx.fillStyle = h.color;
        ctx.beginPath();
        ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = .65;
        ctx.strokeStyle = h.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        return;
      }
      ctx.fillStyle = h.color;
      ctx.globalAlpha = h.timer > 0 ? .13 : .36 * Math.max(0, 1 + h.timer / 18);
      ctx.beginPath();
      ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = .9;
      ctx.strokeStyle = h.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
      ctx.stroke();
      if (h.timer > 0) {
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, h.radius * Math.max(.1, h.timer / h.delay), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    });
    if (s.arenaWall) {
      const wall = s.arenaWall;
      ctx.save();
      ctx.strokeStyle = wall.color;
      ctx.shadowColor = wall.color;
      ctx.shadowBlur = wall.delay > 0 ? 7 : 18;
      ctx.globalAlpha = wall.delay > 0 ? .38 : .72 + .18 * Math.sin(s.frameCount * .2);
      ctx.lineWidth = wall.delay > 0 ? 5 : 18;
      if (wall.delay > 0) ctx.setLineDash([12, 10]);
      ctx.strokeRect(wall.left - s.camera.x, wall.top - s.camera.y, wall.right - wall.left, wall.bottom - wall.top);
      ctx.restore();
    }
    // Draw Monsters (melee, ranged, seekers, elites, bosses)
    s.enemies.forEach(e => {
      const ex = e.worldX - s.camera.x;
      const ey = e.worldY - s.camera.y;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.filter = worldTheme.enemyFilter;
      if (e.frozenFrames > 0) ctx.filter = "sepia(1) saturate(3) hue-rotate(155deg) brightness(1.4)";
      if (e.flash > 0) ctx.filter = "brightness(3)";
      if (e.type === "seeker") {
        const pulse = e.isCharging ? Math.sin(s.frameCount * 0.8) * 4 : 0;
        ctx.fillStyle = e.isCharging ? "#ef4444" : "#f97316";
        ctx.shadowColor = "#dc2626";
        ctx.shadowBlur = e.isCharging ? 16 : 8;
        ctx.beginPath();
        ctx.moveTo(0, -e.size - pulse);
        ctx.lineTo(e.size + pulse, e.size + pulse);
        ctx.lineTo(-e.size - pulse, e.size + pulse);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, e.size * 0.3, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === "ranged") {
        ctx.fillStyle = "#ef4444";
        ctx.shadowColor = "#991b1b";
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(0, 0, e.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(0, 0, e.size * 0.7, e.size * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#111827";
        ctx.beginPath();
        const lx = Math.cos(e.angle || 0) * 3;
        const ly = Math.sin(e.angle || 0) * 3;
        ctx.arc(lx, ly, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === "elite") {
        // Hexagonal heavy robot
        ctx.fillStyle = "#1e1e24";
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 2.5;
        ctx.shadowColor = "#f59e0b";
        ctx.shadowBlur = 12;
        ctx.beginPath();
        const sides = 8;
        for (let j = 0; j < sides; j++) {
          const a = j * Math.PI * 2 / sides + s.frameCount * 0.015;
          const rx = Math.cos(a) * e.size;
          const ry = Math.sin(a) * e.size;
          if (j === 0) ctx.moveTo(rx, ry);else ctx.lineTo(rx, ry);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath();
        ctx.arc(0, 0, 7 + Math.sin(s.frameCount * 0.15) * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#4b5563";
        ctx.fillRect(-e.size - 4, -4, 4, 8);
        ctx.fillRect(e.size, -4, 4, 8);
      } else if (lateEnemies[e.type]) {
        ctx.filter = e.flash > 0 ? "brightness(2)" : "none";
        ctx.shadowColor = e.color;
        ctx.shadowBlur = 11;
        ctx.fillStyle = "#141720";
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 2.5;
        const sides = {
          bulwark: 6,
          stalker: 3,
          bombardier: 4,
          disruptor: 5,
          juggernaut: 8
        }[e.type];
        ctx.beginPath();
        for (let j = 0; j < sides; j++) {
          const a = j * Math.PI * 2 / sides + (e.type === "stalker" ? e.angle : 0);
          const x = Math.cos(a) * e.size,
            y = Math.sin(a) * e.size;
          j ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.arc(0, 0, e.size * .32, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        if (e.type === "bulwark") {
          ctx.beginPath();
          ctx.arc(0, 0, e.size + 5, e.angle - .95, e.angle + .95);
          ctx.stroke();
        }
        if (e.type === "bombardier" || e.type === "disruptor") {
          ctx.beginPath();
          ctx.arc(0, 0, e.size + 4, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-e.size, -e.size - 9, e.size * 2, 3);
        ctx.fillStyle = e.color;
        ctx.fillRect(-e.size, -e.size - 9, e.size * 2 * Math.max(0, e.hp / e.maxHp), 3);
      } else if (e.type === "boss") {
        ctx.fillStyle = e.guardian ? worldTheme.grid : e.variant ? "#172033" : "#3b0764";
        ctx.shadowColor = (e.guardian || e.variant)?.color || "#d946ef";
        ctx.shadowBlur = 24;
        ctx.beginPath();
        ctx.arc(0, 0, e.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#701a75";
        ctx.beginPath();
        ctx.moveTo(-e.size, -5);
        ctx.lineTo(-e.size - 10, -12);
        ctx.lineTo(-e.size + 4, 10);
        ctx.moveTo(e.size, -5);
        ctx.lineTo(e.size + 10, -12);
        ctx.lineTo(e.size - 4, 10);
        ctx.fill();
        ctx.fillStyle = "#fb7185";
        ctx.fillRect(-12, -6, 24, 6);
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.moveTo(-16, -e.size + 2);
        ctx.lineTo(-12, -e.size - 12);
        ctx.lineTo(-4, -e.size - 3);
        ctx.lineTo(0, -e.size - 18);
        ctx.lineTo(4, -e.size - 3);
        ctx.lineTo(12, -e.size - 12);
        ctx.lineTo(16, -e.size + 2);
        ctx.closePath();
        ctx.fill();
        if (e.variant) {
          ctx.filter = "none";
          ctx.strokeStyle = e.variant.color;
          ctx.lineWidth = 4;
          ctx.beginPath();
          const sides = e.variant.shape;
          for (let j = 0; j < sides; j++) {
            const a = j * Math.PI * 2 / sides + s.frameCount * .008;
            const x = Math.cos(a) * (e.size + 8),
              y = Math.sin(a) * (e.size + 8);
            j ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.fillStyle = e.variant.color;
          ctx.textAlign = "center";
          ctx.font = "bold 11px sans-serif";
          ctx.fillText(e.variant.name, 0, -e.size - 35);
        }
        if (e.guardian) {
          ctx.filter = "none";
          ctx.strokeStyle = e.guardian.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, e.size + 7, 0, Math.PI * 2);
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.fillStyle = e.guardian.color;
          ctx.textAlign = "center";
          ctx.font = "bold 11px sans-serif";
          ctx.fillText(e.guardian.name, 0, -e.size - 35);
          const period = e.guardian.attack === "spiral" ? 36 : e.guardian.attack === "fan" ? 110 : 100;
          if (e.shootTimer % period > period - 28) {
            ctx.globalAlpha = .4;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(0, 0, e.size + 20 + e.shootTimer % period, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
        }
        const barW = e.size * 2;
        const pct = e.hp / e.maxHp;
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-barW / 2, -e.size - 25, barW, 5);
        ctx.fillStyle = (e.guardian || e.variant)?.color || "#d946ef";
        ctx.fillRect(-barW / 2, -e.size - 25, barW * Math.max(0, pct), 5);
      } else {
        // Standard melee crawler
        ctx.fillStyle = "#475569";
        ctx.shadowColor = "#0f172a";
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(0, 0, e.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#dc2626";
        const sw = Math.sin(s.frameCount * 0.18) * 5;
        ctx.fillRect(-e.size - 2, sw - 4, 4, 8);
        ctx.fillRect(e.size - 2, -sw - 4, 4, 8);
      }
      ctx.restore();
    });
    const px = s.player.worldX - s.camera.x;
    const py = s.player.worldY - s.camera.y;

    // Orbit saws drone logic
    if (s.player.orbitSaws > 0) {
      for (let i = 0; i < s.player.orbitSaws; i++) {
        const sa = s.player.orbitAngle + i * Math.PI * 2 / s.player.orbitSaws;
        const sx = px + Math.cos(sa) * 75;
        const sy = py + Math.sin(sa) * 75;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(s.frameCount * 0.2);
        ctx.fillStyle = "#f1f5f9";
        ctx.shadowColor = "#38bdf8";
        ctx.shadowBlur = 8;
        ctx.beginPath();
        const teeth = 12;
        for (let j = 0; j < teeth; j++) {
          const tA = j * Math.PI * 2 / teeth;
          const outerR = j % 2 === 0 ? 13 : 7;
          ctx.lineTo(Math.cos(tA) * outerR, Math.sin(tA) * outerR);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#94a3b8";
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Draw Player Ship / Mech
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(s.player.facing, 1);
    if (s.player.powerups.shield > 0) {
      ctx.strokeStyle = "rgba(56, 189, 248, 0.7)";
      ctx.lineWidth = 3;
      ctx.shadowColor = "#0ea5e9";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, s.player.size + 10 + Math.sin(s.frameCount * 0.2) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (s.player.powerups.doubleDamage > 0) {
      ctx.strokeStyle = "rgba(249, 115, 22, 0.6)";
      ctx.lineWidth = 2.5;
      ctx.shadowColor = "#f97316";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(0, 0, s.player.size + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    const bob = Math.sin(s.player.animFrame) * 2.2;
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-8, 6 + bob / 2, 5, 8);
    ctx.fillRect(3, 6 - bob / 2, 5, 8);
    const currentSkinId = s.player.equippedSkin || "vanguard";
    let bodyColor = "#eab308";
    let coreColor = "#ffffff";
    let visorColor = "#0284c7";
    if (currentSkinId === "void_raider") {
      bodyColor = "#581c87";
      coreColor = "#f472b6";
      visorColor = "#09090b";
    } else if (currentSkinId === "crimson_knight") {
      bodyColor = "#dc2626";
      coreColor = "#facc15";
      visorColor = "#111827";
    } else if (currentSkinId === "neon_phantom") {
      bodyColor = "#10b981";
      coreColor = "#22d3ee";
      visorColor = "#06b6d4";
    } else if (currentSkinId === "coral_depths") {
      bodyColor = "#67e8f9";
      coreColor = "#fb7185";
      visorColor = "#fff7ed";
    } else if (currentSkinId === "toxic_jungle") {
      bodyColor = "#65a30d";
      coreColor = "#d9f99d";
      visorColor = "#14532d";
    } else if (currentSkinId === "frost_crypt") {
      bodyColor = "#bae6fd";
      coreColor = "#818cf8";
      visorColor = "#172554";
    }
    ctx.fillStyle = bodyColor;
    ctx.shadowColor = bodyColor;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.roundRect(-10, -12 + bob, 20, 18, 4);
    ctx.fill();
    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.arc(0, -2 + bob, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#475569";
    ctx.fillRect(-14, -8 + bob, 4, 12);
    ctx.fillStyle = visorColor;
    ctx.fillRect(2, -8 + bob, 6, 6);
    ctx.restore();

    // Overlay Tactile Joystick graphic
    if (s.joystick.active) {
      ctx.beginPath();
      ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
      ctx.strokeStyle = "rgba(251, 191, 36, 0.45)";
      ctx.lineWidth = 3;
      ctx.arc(s.joystick.startX, s.joystick.startY, 35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.fillStyle = "#fbbf24";
      ctx.shadowColor = "#ca8a04";
      ctx.shadowBlur = 6;
      ctx.arc(s.joystick.currentX, s.joystick.currentY, 15, 0, Math.PI * 2);
      ctx.fill();
    }

    // Particle graphics
    s.particles.forEach(p => {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - s.camera.x, p.y - s.camera.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    });

    // Floating Damage texts
    s.damageTexts.forEach(dt => {
      ctx.fillStyle = dt.color;
      ctx.font = "bold 11px 'JetBrains Mono'";
      ctx.textAlign = "center";
      ctx.fillText(dt.text, dt.worldX - s.camera.x, dt.worldY - s.camera.y);
    });
    ctx.restore();
  }
  return /*#__PURE__*/React.createElement("div", {
    ref: containerRef,
    className: "absolute inset-0 z-10 w-full h-full cursor-grab active:cursor-grabbing"
  }, /*#__PURE__*/React.createElement("canvas", {
    ref: canvasRef,
    className: "block w-full h-full"
  }));
}

// --- MAIN REACT CORE APP ---
function App() {
  const [screen, setScreen] = useState("start");
  const [saveView, setSaveView] = useState({
    scope: 0,
    ready: false,
    status: "Connecting to account…",
    data: RelicRushSaves.blank()
  });
  const saveRef = useRef(null);
  const [unlimitedScope, setUnlimitedScope] = useState(null);
  const unlimitedAllowed = saveView.ready && saveView.unlimitedAllowed === true;
  const unlimited = unlimitedAllowed && unlimitedScope === saveView.scope;
  const toggleUnlimited = () => {
    if (unlimitedAllowed) setUnlimitedScope(prev => prev === saveView.scope ? null : saveView.scope);
  };
  const {
    crystals,
    upgrades,
    cosmetics,
    highScore,
    expansionOwned
  } = saveView.data;
  const [gameActive, setGameActive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [currentLevel, setCurrentLevel] = useState(1);
  const [currentKills, setCurrentKills] = useState(0);
  const [runCrystals, setRunCrystals] = useState(0);
  const [levelUpChoices, setLevelUpChoices] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetError, setResetError] = useState("");
  useEffect(() => {
    const selector = resetConfirmOpen ? ".rr-reset-dialog" : levelUpChoices ? ".rr-levelup" : paused && screen === "playing" ? ".rr-pause" : null;
    if (!selector) return;
    const previous = document.activeElement;
    const frame = requestAnimationFrame(() => document.querySelector(selector + " button:not(:disabled)")?.focus());
    const trap = event => {
      if (resetConfirmOpen && event.key === "Escape") {
        event.preventDefault();
        setResetConfirmOpen(false);
        setResetError("");
        return;
      }
      if (event.key !== "Tab") return;
      const buttons = [...document.querySelectorAll(selector + " button:not(:disabled)")].filter(button => button.getClientRects().length);
      const first = buttons[0],
        last = buttons[buttons.length - 1];
      if (!first) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", trap);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", trap);
      if (previous?.isConnected) previous.focus();
    };
  }, [levelUpChoices, paused, screen, resetConfirmOpen]);
  useEffect(() => {
    let previousScope = 0;
    const store = RelicRushSaves.connect({
      upgrades: shopItems,
      items: [...skinsList, ...trailsList],
      expansionCost: EXPANSION_COST
    }, next => {
      if (previousScope !== next.scope) {
        previousScope = next.scope;
        setUnlimitedScope(null);
        setGameActive(false);
        setPaused(false);
        setLevelUpChoices(null);
        setScreen("start");
      }
      if (!next.unlimitedAllowed) setUnlimitedScope(null);
      setSaveView(next);
    });
    saveRef.current = store;
    return () => {
      store.dispose();
      saveRef.current = null;
    };
  }, []);
  const updateSave = op => saveRef.current?.dispatch(saveView.scope, {
    ...op,
    unlimited: unlimited && ["upgrade", "buy", "expansion"].includes(op.type)
  });
  useEffect(() => {
    sfx.setMute(isMuted);
  }, [isMuted]);
  useEffect(() => {
    const handleKeyDown = e => {
      if (screen === "playing" && !levelUpChoices) {
        if (e.key.toLowerCase() === "p" || e.key === "Escape") {
          setPaused(prev => !prev);
          sfx.playHit();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [screen, levelUpChoices]);
  const toggleMute = e => {
    e.stopPropagation();
    const muted = sfx.toggleMute();
    setIsMuted(muted);
  };
  const handleStartGame = () => {
    if (!saveView.ready) return;
    sfx.playSpecial();
    setCurrentLevel(1);
    setCurrentKills(0);
    setRunCrystals(0);
    setLevelUpChoices(null);
    setPaused(false);
    setScreen("playing");
    setGameActive(true);
  };
  const handleOpenShop = () => {
    if (!saveView.ready) return;
    sfx.playCoin();
    setScreen("shop");
  };
  const handleCloseShop = () => {
    sfx.playHit();
    setScreen("start");
  };
  const handleResetProgress = () => {
    setResetError("");
    setResetConfirmOpen(true);
  };
  const confirmResetProgress = () => {
    if (!saveView.ready) {
      setResetError("Progress is still connecting. Try again when the save is ready.");
      return;
    }
    if (!updateSave({
      type: "reset"
    })) {
      setResetError("Progress could not be reset. Check your connection and try again.");
      return;
    }
    setResetConfirmOpen(false);
    setResetError("");
  };
  const handleFrontierClear = id => updateSave({
    type: "clear",
    id
  });
  const handleEarnCrystals = amount => updateSave({
    type: "earn",
    amount
  });
  const handleBuyUpgrade = (key, cost) => updateSave({
    type: "upgrade",
    key,
    cost
  });
  const handleBuyCosmetic = (kind, id, cost) => updateSave({
    type: "buy",
    kind,
    id,
    cost
  });
  const handleBuyExpansion = () => {
    if (updateSave({
      type: "expansion"
    })) sfx.playSpecial();
  };
  const handleEquipCosmetic = (kind, id) => updateSave({
    type: "equip",
    kind,
    id
  });
  const handleGameOver = (lvl, kills) => {
    setGameActive(false);
    updateSave({
      type: "score",
      lvl,
      kills
    });
    setScreen("gameover");
  };
  const handleLevelUp = choices => {
    setPaused(true);
    setLevelUpChoices(choices);
  };
  const selectSkill = choice => {
    sfx.playSpecial();
    const activePlayer = window.activePlayer;
    if (activePlayer) choice.effect(activePlayer);
    setLevelUpChoices(null);
    setPaused(false);
  };
  const handleUpdateHUD = (lvl, kills, crystalsEarned) => {
    setCurrentLevel(lvl);
    setCurrentKills(kills);
    setRunCrystals(crystalsEarned);
  };
  const getSkinsDisplayTitle = id => {
    if (id === "vanguard") return "Vanguard Gold";
    if (id === "void_raider") return "Void Raider";
    if (id === "crimson_knight") return "Crimson Knight";
    if (id === "neon_phantom") return "Neon Phantom";
    if (id === "coral_depths") return "Coral Depths";
    if (id === "toxic_jungle") return "Toxic Jungle";
    if (id === "frost_crypt") return "Frost Crypt";
    return id;
  };
  return /*#__PURE__*/React.createElement("div", {
    className: `relic-theme theme-${cosmetics.equippedSkin} rr-shell`,
    "data-screen": screen
  }, /*#__PURE__*/React.createElement("div", {
    className: "rr-frame"
  }, screen === "start" && /*#__PURE__*/React.createElement("section", {
    className: "rr-menu"
  }, /*#__PURE__*/React.createElement("header", {
    className: "rr-menu-header"
  }, /*#__PURE__*/React.createElement("span", null, "Survival roguelite"), /*#__PURE__*/React.createElement("div", {
    className: "rr-menu-tools"
  }, /*#__PURE__*/React.createElement(Wallet, {
    className: "rr-menu-wallet",
    crystals: crystals,
    unlimitedAllowed: unlimitedAllowed,
    unlimited: unlimited,
    onToggle: toggleUnlimited
  }), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "rr-icon-button",
    "aria-label": isMuted ? "Unmute sound" : "Mute sound",
    "aria-pressed": isMuted,
    onClick: toggleMute
  }, /*#__PURE__*/React.createElement(Icon, {
    name: isMuted ? "volumex" : "volume2"
  })))), /*#__PURE__*/React.createElement("div", {
    className: "rr-menu-body"
  }, /*#__PURE__*/React.createElement("div", {
    className: "rr-menu-copy"
  }, /*#__PURE__*/React.createElement("h1", null, "RELIC", /*#__PURE__*/React.createElement("br", null), "RUSH", /*#__PURE__*/React.createElement("span", null, ".")), /*#__PURE__*/React.createElement("div", {
    className: "rr-menu-actions"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "rr-button rr-primary",
    disabled: !saveView.ready,
    onClick: handleStartGame
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "play"
  }), "Start expedition"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "rr-button rr-secondary",
    disabled: !saveView.ready,
    onClick: handleOpenShop
  }, "Loadout & shop")), /*#__PURE__*/React.createElement("p", {
    className: "rr-controls"
  }, /*#__PURE__*/React.createElement("kbd", null, "WASD"), /*#__PURE__*/React.createElement("kbd", null, "Arrows"), /*#__PURE__*/React.createElement("span", null, "or drag to move \xB7 weapons fire automatically"))), /*#__PURE__*/React.createElement("div", {
    className: "rr-briefing"
  }, /*#__PURE__*/React.createElement("div", {
    className: "rr-arena-preview"
  }, /*#__PURE__*/React.createElement("img", {
    src: "assets/game-art/relic-arena-" + cosmetics.equippedSkin + ".png",
    alt: getSkinsDisplayTitle(cosmetics.equippedSkin) + " combat arena",
    width: "796",
    height: "696",
    fetchPriority: "high"
  }), /*#__PURE__*/React.createElement("span", {
    className: "rr-preview-caption"
  }, "Your next arena")), /*#__PURE__*/React.createElement("div", {
    className: "rr-world-summary"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("small", null, "Equipped world"), /*#__PURE__*/React.createElement("h2", null, getSkinsDisplayTitle(cosmetics.equippedSkin)))))), /*#__PURE__*/React.createElement("footer", {
    className: "rr-menu-footer"
  }, /*#__PURE__*/React.createElement("span", null, saveView.status), /*#__PURE__*/React.createElement("details", null, /*#__PURE__*/React.createElement("summary", null, "Progress settings"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "rr-danger-button",
    onClick: handleResetProgress
  }, "Reset all progress")))), screen === "shop" && /*#__PURE__*/React.createElement(Shop, {
    upgrades: upgrades,
    crystals: unlimited ? Infinity : crystals,
    unlimitedAllowed: unlimitedAllowed,
    unlimited: unlimited,
    onToggle: toggleUnlimited,
    onPurchase: handleBuyUpgrade,
    cosmetics: cosmetics,
    onBuyCosmetic: handleBuyCosmetic,
    onEquipCosmetic: handleEquipCosmetic,
    expansionOwned: expansionOwned,
    onBuyExpansion: handleBuyExpansion,
    onClose: handleCloseShop
  }), resetConfirmOpen && /*#__PURE__*/React.createElement("div", {
    className: "rr-reset-backdrop"
  }, /*#__PURE__*/React.createElement("section", {
    className: "rr-reset-dialog",
    role: "alertdialog",
    "aria-modal": "true",
    "aria-labelledby": "rr-reset-title",
    "aria-describedby": "rr-reset-description"
  }, /*#__PURE__*/React.createElement("h2", {
    id: "rr-reset-title"
  }, "Reset all progress?"), /*#__PURE__*/React.createElement("p", {
    id: "rr-reset-description"
  }, "This clears your crystals, upgrades, unlocked worlds and records for this save."), resetError && /*#__PURE__*/React.createElement("p", {
    className: "rr-reset-error",
    role: "alert"
  }, resetError), /*#__PURE__*/React.createElement("div", {
    className: "rr-reset-actions"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "rr-button rr-secondary",
    onClick: () => {
      setResetConfirmOpen(false);
      setResetError("");
    }
  }, "Cancel"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "rr-button rr-danger-button",
    disabled: !saveView.ready,
    onClick: confirmResetProgress
  }, "Reset progress")))), screen === "playing" && /*#__PURE__*/React.createElement("div", {
    className: "rr-hud"
  }, /*#__PURE__*/React.createElement("div", {
    className: "rr-hud-stats"
  }, /*#__PURE__*/React.createElement("span", null, "Level ", /*#__PURE__*/React.createElement("strong", null, currentLevel)), /*#__PURE__*/React.createElement("span", null, "Kills ", /*#__PURE__*/React.createElement("strong", null, currentKills)), /*#__PURE__*/React.createElement("span", {
    className: "rr-hud-crystals"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "coins"
  }), /*#__PURE__*/React.createElement("strong", null, runCrystals))), /*#__PURE__*/React.createElement("div", {
    className: "rr-hud-tools"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "rr-icon-button",
    onClick: () => {
      setPaused(p => !p);
      sfx.playHit();
    },
    "aria-label": paused ? "Resume expedition" : "Pause expedition"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: paused ? "play" : "pause"
  })), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "rr-icon-button",
    onClick: toggleMute,
    "aria-label": isMuted ? "Unmute sound" : "Mute sound",
    "aria-pressed": isMuted
  }, /*#__PURE__*/React.createElement(Icon, {
    name: isMuted ? "volumex" : "volume2"
  }))), /*#__PURE__*/React.createElement("div", {
    className: "rr-xp-track",
    "aria-label": "Experience"
  }, /*#__PURE__*/React.createElement("div", {
    id: "xp-bar-fill",
    style: {
      width: "0%"
    }
  })), /*#__PURE__*/React.createElement("div", {
    className: "rr-hp"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "heart"
  }), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    id: "hp-bar-fill",
    style: {
      width: "100%"
    }
  }))), /*#__PURE__*/React.createElement("div", {
    className: "rr-boss-status"
  }, /*#__PURE__*/React.createElement("span", {
    id: "rr-boss-label"
  }, "Next boss: level 10"), /*#__PURE__*/React.createElement("div", {
    id: "rr-boss-meter",
    hidden: true
  }, /*#__PURE__*/React.createElement("div", {
    id: "rr-boss-fill"
  })), /*#__PURE__*/React.createElement("div", {
    className: "rr-boss-lives",
    id: "rr-boss-lives",
    hidden: true,
    "aria-label": "Boss lives"
  }, /*#__PURE__*/React.createElement("span", {
    className: "rr-boss-life"
  }), /*#__PURE__*/React.createElement("span", {
    className: "rr-boss-life"
  }), /*#__PURE__*/React.createElement("span", {
    className: "rr-boss-life"
  })))), /*#__PURE__*/React.createElement(GameCanvas, {
    key: saveView.scope,
    upgrades: upgrades,
    active: gameActive,
    paused: paused,
    equippedSkin: cosmetics.equippedSkin,
    equippedTrail: cosmetics.equippedTrail,
    expansionOwned: expansionOwned,
    onFrontierClear: handleFrontierClear,
    onGameOver: handleGameOver,
    onLevelUp: handleLevelUp,
    onEarnCrystals: handleEarnCrystals,
    onUpdateHUD: handleUpdateHUD
  }), levelUpChoices && /*#__PURE__*/React.createElement("div", {
    className: "rr-levelup rr-dialog",
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "Choose a relic"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "text-2xl font-black text-yellow-400 tracking-widest font-display mb-1 flex items-center gap-2"
  }, "RELIC ACQUIRED"), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-slate-400 tracking-wider uppercase font-mono mb-8"
  }, "Choose one upgrade for this run."), /*#__PURE__*/React.createElement("div", {
    className: "rr-relic-options"
  }, levelUpChoices.map(choice => {
    const rarityStyles = {
      common: "bg-slate-900/40 border-slate-600 hover:border-slate-400 hover:bg-slate-900/80",
      uncommon: "bg-emerald-950/20 border-emerald-600 hover:border-emerald-400 hover:bg-emerald-950/40",
      rare: "bg-cyan-950/20 border-cyan-500 hover:border-cyan-300 hover:bg-cyan-950/40",
      legendary: "bg-yellow-950/20 border-yellow-500 hover:border-yellow-300 hover:bg-yellow-950/40 shadow-lg shadow-yellow-950/30",
      mythic: "bg-fuchsia-950/25 border-fuchsia-500 hover:border-fuchsia-300 hover:bg-fuchsia-950/45 shadow-lg shadow-fuchsia-950/30"
    };
    const rarityBadges = {
      common: "bg-slate-700 text-slate-200",
      uncommon: "bg-emerald-400 text-black",
      rare: "bg-cyan-400 text-black",
      legendary: "bg-yellow-400 text-black",
      mythic: "bg-fuchsia-500 text-white"
    };
    return /*#__PURE__*/React.createElement("button", {
      type: "button",
      key: choice.id,
      onClick: () => selectSkill(choice),
      className: `rr-relic-card p-4 rounded-2xl border transition-all duration-200 cursor-pointer text-left hover:-translate-y-1 ${rarityStyles[choice.rarity]}`
    }, /*#__PURE__*/React.createElement("div", {
      className: "flex justify-between items-center mb-1"
    }, /*#__PURE__*/React.createElement("span", {
      className: `text-[9px] font-black tracking-widest uppercase px-2 py-0.5 rounded ${rarityBadges[choice.rarity]}`
    }, choice.rarity)), /*#__PURE__*/React.createElement("h3", {
      className: "font-extrabold text-sm text-slate-200"
    }, choice.title), /*#__PURE__*/React.createElement("p", {
      className: "text-xs text-slate-400 mt-1"
    }, choice.desc));
  }))), paused && !levelUpChoices && screen === "playing" && /*#__PURE__*/React.createElement("div", {
    className: "rr-pause rr-dialog",
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "Expedition paused"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "text-3xl font-black text-yellow-400 tracking-widest font-display mb-1"
  }, "EXPEDITION PAUSED"), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-slate-400 tracking-wider uppercase font-mono mb-6"
  }, "Press 'P' or click resume to return"), /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col gap-3 w-full max-w-xs"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setPaused(false);
      sfx.playSpecial();
    },
    className: "bg-yellow-400 hover:bg-yellow-300 text-black font-black py-3 px-6 rounded-xl transition-all uppercase tracking-wider text-sm cursor-pointer"
  }, "RESUME"), /*#__PURE__*/React.createElement("button", {
    onClick: () => window.location.reload(),
    className: "bg-slate-800 hover:bg-slate-700 text-white font-black py-3 px-6 rounded-xl transition-all uppercase tracking-wider text-sm cursor-pointer"
  }, "QUIT TO MENU"))), screen === "gameover" && /*#__PURE__*/React.createElement("div", {
    className: "rr-gameover rr-dialog"
  }, /*#__PURE__*/React.createElement("div", {
    className: "p-4 bg-red-500/10 border border-red-500/20 rounded-full mb-4"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "swords",
    className: "w-10 h-10 text-red-500"
  })), /*#__PURE__*/React.createElement("h1", {
    className: "text-4xl font-black text-red-500 tracking-wider font-display mb-1"
  }, "EXPEDITION FAILED"), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-slate-500 font-mono uppercase tracking-wider mb-8"
  }, "Your run is over. Your crystals and upgrades are safe."), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-2 gap-4 bg-[#0e0e13] border border-[#1b1b26] p-6 rounded-2xl w-full max-w-sm mb-8 font-mono"
  }, /*#__PURE__*/React.createElement("div", {
    className: "text-left"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[10px] text-slate-500 uppercase"
  }, "Level Reached"), /*#__PURE__*/React.createElement("p", {
    className: "text-2xl font-black text-white"
  }, currentLevel)), /*#__PURE__*/React.createElement("div", {
    className: "text-left"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[10px] text-slate-500 uppercase"
  }, "Enemies Cleared"), /*#__PURE__*/React.createElement("p", {
    className: "text-2xl font-black text-red-400"
  }, currentKills)), /*#__PURE__*/React.createElement("div", {
    className: "text-left border-t border-[#1b1b26] pt-4 col-span-2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[10px] text-slate-500 uppercase"
  }, "Crystals Recovered"), /*#__PURE__*/React.createElement("p", {
    className: "text-2xl font-black text-yellow-400 flex items-center gap-1"
  }, runCrystals))), /*#__PURE__*/React.createElement("button", {
    onClick: () => window.location.reload(),
    className: "w-full max-w-sm bg-yellow-400 hover:bg-yellow-300 text-black font-black py-4 px-6 rounded-xl hover:scale-102 active:scale-95 transition-all uppercase tracking-widest text-sm flex items-center justify-center gap-2 cursor-pointer font-display"
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "rotate",
    className: "w-4 h-4 text-black"
  }), "MENU"))));
}
const container = document.getElementById('root');
const root = ReactDOM.createRoot(container);
root.render(/*#__PURE__*/React.createElement(App, null));
