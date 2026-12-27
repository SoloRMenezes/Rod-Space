import * as THREE from './assets/vendor/three.module.min.js';
import { GLTFLoader } from './assets/vendor/GLTFLoader-module.js';
import { FINISHES, configureSurface, setSurfaceFinish, markRoofPanels, setGlassFinish } from './tokyo-car-finishes.js?v=20261219-paintfix';
import { COSMO_CARS, loadCosmoCars, cloneCosmoCar, paintCosmoCar, disposeCosmoCar } from './tokyo-cosmo-cars.js?v=20261219-paintfix';
import { createVisibility, sectorKey } from './tokyo-visibility.js?v=20261226-culling';
import { createBaysideWorld } from './tokyo-bayside.js';
import { cityNames, getCityWorld } from './tokyo-city-districts.js?v=20261220-wide';
import { crossedCircuitGate } from './atomic-circuit-layout.js?v=20261220-wide';
import { advanceEngineSpeed, boxWallNormal, slideWallMotion } from './tokyo-driving.js?v=20261224-wallslide';

const NITRO_EFFECTS=[
  {id:'flame',label:'Flame'}, {id:'rings',label:'Shock rings'},
  {id:'sparks',label:'Sparks'}, {id:'helix',label:'Helix'}, {id:'twin',label:'Twin jets'}
];
let cosmoReady=false;
let rx7Template=null;
let resolveRx7Template;
let rx7TemplateLoadStarted=false;
const rx7TemplateReady=new Promise(resolve=>{resolveRx7Template=resolve;});
const HOSTED_ASSET_ROOT='https://raw.githubusercontent.com/SoloRMenezes/Rod-Space/main/';
async function loadRx7Template(){
  if(rx7TemplateLoadStarted)return;
  rx7TemplateLoadStarted=true;
  const loader=new GLTFLoader();
  const localModel='./assets/models/tokyo-rx7.glb';
  let gltf=null;
  if(navigator.onLine){
    try{gltf=await loader.loadAsync(`${HOSTED_ASSET_ROOT}assets/models/tokyo-rx7.glb?v=20261209-assets`);}
    catch(error){console.warn('Hosted RX-7 model unavailable; trying the local copy.',error);}
  }
  if(!gltf){
    try{gltf=await loader.loadAsync(localModel);}
    catch(error){console.error('RX-7 model could not load',error);resolveRx7Template(null);return;}
  }
  const model=gltf.scene;
  const bounds=new THREE.Box3().setFromObject(model);
  const size=bounds.getSize(new THREE.Vector3());
  if(size.x>size.z)model.rotation.y=Math.PI/2;
  model.updateMatrixWorld(true);
  const aligned=new THREE.Box3().setFromObject(model);
  const scale=4.2/aligned.getSize(new THREE.Vector3()).z;
  model.scale.multiplyScalar(scale);
  model.updateMatrixWorld(true);
  const fitted=new THREE.Box3().setFromObject(model);
  const centre=fitted.getCenter(new THREE.Vector3());
  model.position.sub(new THREE.Vector3(centre.x,fitted.min.y,centre.z));
  markRoofPanels(model);
  resolveRx7Template(model);
}


    // --- 1. SoundEngine with Web Audio API (Fully procedurally synthesized) ---
    class SoundEngine {
      constructor() {
        this.ctx = null;
        this.isMuted = false;
        this.engineOsc = null;
        this.engineFilter = null;
        this.engineGain = null;
        this.engineSubOsc = null;
        this.engineSubGain = null;
        this.enginePulseOsc = null;
        this.enginePulseGain = null;
        this.enginePulseFilter = null;
        this.squealOsc = null;
        this.squealGain = null;
        this.masterGain = null;
      }

      init() {
        if (this.ctx) return;
        try {
          const AudioContextClass = window.AudioContext || window.webkitAudioContext;
          this.ctx = new AudioContextClass();

          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.5, this.ctx.currentTime);
          this.masterGain.connect(this.ctx.destination);

          this.setupEngine();
          this.setupSqueal();
        } catch (e) {
          console.warn("Web Audio Context initialization error", e);
        }
      }

      toggleMute() {
        this.isMuted = !this.isMuted;
        if (this.masterGain && this.ctx) {
          this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.5, this.ctx.currentTime);
        }
        return this.isMuted;
      }

      setupEngine() {
        if (!this.ctx) return;
        this.engineOsc = this.ctx.createOscillator();
        this.engineOsc.type = 'sawtooth';
        this.engineOsc.frequency.setValueAtTime(40, this.ctx.currentTime);

        this.engineSubOsc = this.ctx.createOscillator();
        this.engineSubOsc.type = 'triangle';
        this.engineSubOsc.frequency.setValueAtTime(20, this.ctx.currentTime);

        this.enginePulseOsc = this.ctx.createOscillator();
        this.enginePulseOsc.type = 'square';
        this.enginePulseOsc.frequency.setValueAtTime(70, this.ctx.currentTime);

        this.engineFilter = this.ctx.createBiquadFilter();
        this.engineFilter.type = 'lowpass';
        this.engineFilter.frequency.setValueAtTime(250, this.ctx.currentTime);
        this.engineFilter.Q.setValueAtTime(3, this.ctx.currentTime);

        this.enginePulseFilter = this.ctx.createBiquadFilter();
        this.enginePulseFilter.type = 'bandpass';
        this.enginePulseFilter.frequency.setValueAtTime(520, this.ctx.currentTime);
        this.enginePulseFilter.Q.setValueAtTime(2.2, this.ctx.currentTime);

        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.setValueAtTime(0, this.ctx.currentTime);

        this.engineSubGain = this.ctx.createGain();
        this.engineSubGain.gain.setValueAtTime(0, this.ctx.currentTime);

        this.enginePulseGain = this.ctx.createGain();
        this.enginePulseGain.gain.setValueAtTime(0, this.ctx.currentTime);

        this.engineOsc.connect(this.engineFilter);
        this.engineFilter.connect(this.engineGain);
        this.engineGain.connect(this.masterGain);

        this.engineSubOsc.connect(this.engineSubGain);
        this.engineSubGain.connect(this.masterGain);

        this.enginePulseOsc.connect(this.enginePulseFilter);
        this.enginePulseFilter.connect(this.enginePulseGain);
        this.enginePulseGain.connect(this.masterGain);

        this.engineOsc.start(0);
        this.engineSubOsc.start(0);
        this.enginePulseOsc.start(0);
      }

      setupSqueal() {
        if (!this.ctx) return;
        this.squealOsc = this.ctx.createOscillator();
        this.squealOsc.type = 'triangle';
        this.squealOsc.frequency.setValueAtTime(800, this.ctx.currentTime);

        this.squealGain = this.ctx.createGain();
        this.squealGain.gain.setValueAtTime(0, this.ctx.currentTime);

        const vibrato = this.ctx.createOscillator();
        vibrato.frequency.value = 35;
        const vibratoGain = this.ctx.createGain();
        vibratoGain.gain.value = 90;

        vibrato.connect(vibratoGain);
        vibratoGain.connect(this.squealOsc.frequency);
        vibrato.start(0);

        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(450, this.ctx.currentTime);

        this.squealOsc.connect(hp);
        hp.connect(this.squealGain);
        this.squealGain.connect(this.masterGain);

        this.squealOsc.start(0);
      }

      startEngine() {
        this.init();
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();
        const t = this.ctx.currentTime;
        if (this.engineGain) this.engineGain.gain.linearRampToValueAtTime(0.11, t + 0.22);
        if (this.engineSubGain) this.engineSubGain.gain.linearRampToValueAtTime(0.18, t + 0.22);
        if (this.enginePulseGain) this.enginePulseGain.gain.linearRampToValueAtTime(0.035, t + 0.22);
      }

      stopEngine() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        if (this.engineGain) this.engineGain.gain.linearRampToValueAtTime(0, t + 0.3);
        if (this.engineSubGain) this.engineSubGain.gain.linearRampToValueAtTime(0, t + 0.3);
        if (this.enginePulseGain) this.enginePulseGain.gain.linearRampToValueAtTime(0, t + 0.3);
        if (this.squealGain) this.squealGain.gain.linearRampToValueAtTime(0, t + 0.1);
      }

      updateEngine(speedFraction, isBoosting) {
        if (!this.ctx || this.isMuted) return;
        const t = this.ctx.currentTime;
        const speed = Math.max(0, Math.min(1, speedFraction));
        const rpmFreq = 36 + speed * 150 + (isBoosting ? 72 : 0);
        const filterFreq = 220 + speed * 980 + (isBoosting ? 360 : 0);
        const pulseFreq = 62 + speed * 210 + (isBoosting ? 95 : 0);

        if (this.engineOsc) this.engineOsc.frequency.setValueAtTime(rpmFreq, t);
        if (this.engineSubOsc) this.engineSubOsc.frequency.setValueAtTime(rpmFreq / 2, t);
        if (this.engineFilter) this.engineFilter.frequency.setValueAtTime(filterFreq, t);
        if (this.enginePulseOsc) this.enginePulseOsc.frequency.setValueAtTime(pulseFreq, t);
        if (this.enginePulseFilter) this.enginePulseFilter.frequency.setValueAtTime(filterFreq * 0.72, t);

        const engineVol = 0.12 + speed * 0.17 + (isBoosting ? 0.1 : 0);
        const subVol = 0.18 + speed * 0.1 + (isBoosting ? 0.08 : 0);
        const pulseVol = 0.025 + speed * 0.055 + (isBoosting ? 0.03 : 0);

        if (this.engineGain) this.engineGain.gain.setValueAtTime(engineVol, t);
        if (this.engineSubGain) this.engineSubGain.gain.setValueAtTime(subVol, t);
        if (this.enginePulseGain) this.enginePulseGain.gain.setValueAtTime(pulseVol, t);
      }

      setDrifting(isDrifting, intensity = 1.0) {
        if (!this.ctx || this.isMuted || !this.squealGain) return;
        const t = this.ctx.currentTime;
        if (isDrifting) {
          const vol = Math.min(0.2, intensity * 0.15);
          this.squealGain.gain.setTargetAtTime(vol, t, 0.05);
          if (this.squealOsc) this.squealOsc.frequency.setValueAtTime(700 + intensity * 200, t);
        } else {
          this.squealGain.gain.setTargetAtTime(0, t, 0.15);
        }
      }

      playCrash() {
        this.init();
        if (!this.ctx || this.isMuted || !this.masterGain) return;
        const t = this.ctx.currentTime;

        // Impact low rumble
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(120, t);
        osc.frequency.exponentialRampToValueAtTime(30, t + 0.35);
        gain.gain.setValueAtTime(0.7, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.4);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.45);

        // Noise snap
        const bufferSize = this.ctx.sampleRate * 0.18;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.35, t);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, t + 0.15);
        noise.connect(noiseGain);
        noiseGain.connect(this.masterGain);
        noise.start(t);
        noise.stop(t + 0.2);
      }

      playCollect() {
        this.init();
        if (!this.ctx || this.isMuted || !this.masterGain) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, t); // C5
        osc.frequency.setValueAtTime(783.99, t + 0.08); // G5
        gain.gain.setValueAtTime(0.2, t);
        gain.gain.exponentialRampToValueAtTime(0.005, t + 0.25);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.28);
      }

      playBoost() {
        this.init();
        if (!this.ctx || this.isMuted || !this.masterGain) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, t);
        osc.frequency.exponentialRampToValueAtTime(650, t + 0.35);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(200, t);
        filter.frequency.exponentialRampToValueAtTime(2200, t + 0.35);

        gain.gain.setValueAtTime(0.18, t);
        gain.gain.exponentialRampToValueAtTime(0.005, t + 0.4);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.45);
      }

      playCheckpoint() {
        this.init();
        if (!this.ctx || this.isMuted || !this.masterGain) return;
        const t = this.ctx.currentTime;
        const chords = [329.63, 392.0, 523.25, 659.25]; // E4, G4, C5, E5
        chords.forEach((freq, idx) => {
          if (!this.ctx || !this.masterGain) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t + idx * 0.05);
          gain.gain.setValueAtTime(0, t);
          gain.gain.linearRampToValueAtTime(0.1, t + idx * 0.05 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45 + idx * 0.05);
          osc.connect(gain);
          gain.connect(this.masterGain);
          osc.start(t + idx * 0.05);
          osc.stop(t + 0.55 + idx * 0.05);
        });
      }
    }

    const audio = new SoundEngine();

    // --- 2. Game Configurations & Data Models ---
    const CAR_ARCHETYPES = [
      ...COSMO_CARS.map(([id,name],index) => ({
        id, name, description:'Cosmo · normal nitro.',
        topSpeed: [1.12,1.16,1.1,1.18,1.04,1.08,1.02,1.1,.94,.9,.88,1.03][index],
        acceleration: .017 + (index % 4) * .001,
        driftHandling: .5 + (index % 4) * .06, stability: 5 + index % 4,
        scale:{x:1,y:1,z:1}
      })),
      {id:'drift_king',name:'VeilSide RX-7',description:'Reach 750 km/h to unlock infinite nitro.',unlockSpeed:750,topSpeed:.98,acceleration:.017,driftHandling:.55,stability:6,scale:{x:1,y:.95,z:1}}
    ];
    function paintRx7(root) {
      if (!root) return;
      paintCosmoCar(root,state.customCarColor,state.secondaryCarColor,state);
      root.traverse(object => {
        if (!object.isMesh) return;
        for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
          if (mat.name === 'paint_2') {
            mat.color.set(state.customCarColor);
            setSurfaceFinish(mat,state.mainFinish,state.accentFinish,state.roofColor,state.bottomColor,state.bottomFinish,state.roofFinish,state.customCarColor);
          }
          if (mat.name === 'paint') {
            mat.color.set(state.secondaryCarColor);
            setSurfaceFinish(mat,state.mainFinish,state.accentFinish,state.roofColor,state.bottomColor,state.bottomFinish,state.roofFinish,state.customCarColor);
          }
          if (mat.userData.tokyoWindow) {
            mat.color.set(state.windowColor);
            setGlassFinish(mat,state.windowFinish);
          }
        }
      });
    }
    function isCarUnlocked(index) {
      return !CAR_ARCHETYPES[index].unlockSpeed || state.unlockedRX7;
    }
    function clonePaintedRx7() {
      const clone = rx7Template.clone(true), paints = new Map();
      clone.traverse(object => {
        if (!object.isMesh) return;
        const material = mat => {
          const windowGlass = ['ext_glass_tint','ext_glass','ext_glass_rear_tinted','int_windscreen','int_glass'].includes(mat.name);
          const wheel=/^(VS_RIM_|ext_tyres)/i.test(mat.name);
          if (!windowGlass && !wheel && mat.name !== 'paint' && mat.name !== 'paint_2') return mat;
          if (!paints.has(mat)) {
            const copy=mat.clone();
            if (wheel) copy.color.multiplyScalar(.42);
            else if (windowGlass) copy.userData.tokyoWindow=true;
            else configureSurface(copy,mat.name === 'paint_2' ? 'main' : 'accent');
            paints.set(mat,copy);
          }
          return paints.get(mat);
        };
        object.material = Array.isArray(object.material) ? object.material.map(material) : material(object.material);
      });
      paintRx7(clone);
      return clone;
    }

    // Global Interactive State
    const state = {
      isGameRunning: false,
      isPaused: false,
      activeScreen: 'main-menu', // main-menu, garage, manual
      cameraMode: 'chase', // chase, cockpit, overhead, orbital
      cameraZoom: 1.65,
      zoomSensitivity: 2,
      selectedArchetypeIndex: 0,
      garageIndex: 0,
      unlockedRX7: false,
      carTuning: {},
      customCarColor: '#e76c00',
      secondaryCarColor: '#00ff66',
      roofColor: '#e76c00',
      bottomColor: '#e76c00',
      windowColor: '#263b50',
      mainFinish: 'gloss',
      accentFinish: 'gloss',
      bottomFinish: 'gloss',
      roofFinish: 'gloss',
      windowFinish: 'gloss',
      nitroColor: '#35d7f4',
      nitroEffect: 'flame',
      isMuted: false,


      // Live match parameters
      checkpointMsgTimer: 0,
      currentSpeed: 0,
      infiniteNitro: false,
      turboAmount: 100,
      turboLocked: false,

      // Live keyboard mappings
      keys: { KeyW: false, KeyS: false, KeyA: false, KeyD: false, Space: false, ShiftLeft: false }
    };

    const storageKey = 'tokyo-drifter-records';

    state.brightness = 100;
    state.selectedMap = "bayside";
    function loadRecords() {
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
        if (/^#[0-9a-f]{6}$/i.test(saved.paint1 || '')) state.customCarColor = saved.paint1;
        state.roofColor=state.customCarColor;
        state.bottomColor=state.customCarColor;
        if (/^#[0-9a-f]{6}$/i.test(saved.paint4 || '')) state.bottomColor=saved.paint4;
        if (/^#[0-9a-f]{6}$/i.test(saved.paint3 || '')) state.roofColor=saved.paint3;
        if (/^#[0-9a-f]{6}$/i.test(saved.paint2 || '')) state.secondaryCarColor = saved.paint2;
        if (/^#[0-9a-f]{6}$/i.test(saved.windowColor || '')) state.windowColor = saved.windowColor;
        if (Object.hasOwn(FINISHES,saved.mainFinish)) state.mainFinish = saved.mainFinish;
        for (const key of ['bottomFinish','roofFinish','windowFinish']) {
          if (Object.hasOwn(FINISHES,saved[key])) state[key]=saved[key];
          else state[key]=key==='windowFinish' ? 'gloss' : state.mainFinish;
        }
        if (/^#[0-9a-f]{6}$/i.test(saved.nitroColor || '')) state.nitroColor=saved.nitroColor;
        if (NITRO_EFFECTS.some(effect=>effect.id===saved.nitroEffect)) state.nitroEffect=saved.nitroEffect;
        if (Object.hasOwn(FINISHES,saved.accentFinish)) state.accentFinish = saved.accentFinish;
        state.unlockedRX7 = saved.unlockedRX7 === true;
        const selected = saved.carSchema === 2 ? saved.selectedCar : (saved.selectedCar === 3 ? COSMO_CARS.length : 0);
        if (Number.isInteger(selected) && CAR_ARCHETYPES[selected] && isCarUnlocked(selected)) state.selectedArchetypeIndex = selected;
        state.garageIndex = state.selectedArchetypeIndex;
        for (const arch of CAR_ARCHETYPES) {
          const tuning = saved.carTuning?.[arch.id] || (arch.id === 'drift_king' ? saved.tuning : null);
          if (!tuning) continue;
          for (const [key,min,max] of [['topSpeed',.65,1.6],['acceleration',.008,.035],['driftHandling',.25,1.05],['stability',1,10]]) {
            if (Number.isFinite(tuning[key])) arch[key] = THREE.MathUtils.clamp(tuning[key],min,max);
          }
        }
        if (Number.isFinite(saved.brightness)) state.brightness = THREE.MathUtils.clamp(saved.brightness, 70, 180);
        if (Number.isFinite(saved.zoomSensitivity)) state.zoomSensitivity = THREE.MathUtils.clamp(saved.zoomSensitivity, 1, 4);
      } catch (e) {
      }
    }

    function saveRecords() {
      try { localStorage.setItem(storageKey, JSON.stringify({
        paint1: state.customCarColor, paint2: state.secondaryCarColor, paint3:state.roofColor, paint4:state.bottomColor,
        windowColor:state.windowColor, mainFinish:state.mainFinish, accentFinish:state.accentFinish,
        bottomFinish:state.bottomFinish, roofFinish:state.roofFinish, windowFinish:state.windowFinish,
        nitroColor:state.nitroColor, nitroEffect:state.nitroEffect,
        carSchema: 2, selectedCar: state.selectedArchetypeIndex, unlockedRX7: state.unlockedRX7,
        carTuning: Object.fromEntries(CAR_ARCHETYPES.map(({id,topSpeed,acceleration,driftHandling,stability}) => [id,{topSpeed,acceleration,driftHandling,stability}])),
        brightness: state.brightness,
        zoomSensitivity: state.zoomSensitivity
      })); } catch (_) { /* Private browsing must not interrupt a run. */ }
    }

    function refreshMenuRecords() {
      document.getElementById('zoom-sensitivity').value = state.zoomSensitivity;
      document.getElementById('zoom-sensitivity-val').innerText = `${state.zoomSensitivity.toFixed(2).replace(/\.?0+$/, '')}x`;
    }

    // --- 3. Three.js Scene Setup & Physics Core ---
    const canvas = document.getElementById('game-canvas');
    const mobileUserAgent = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    const iPadDesktopMode = /Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
    const isMobileDevice = Boolean(navigator.userAgentData?.mobile || mobileUserAgent || iPadDesktopMode);
    const ui = {
      speed: document.getElementById('speed-val'),
      gear: document.getElementById('gear-val'),
      turboPercent: document.getElementById('turbo-percent'),
      turboBar: document.getElementById('turbo-bar'),
      overlay: document.getElementById('screens-overlay'),
      hudLayer: document.getElementById('hud-layer'),
      alertBanner: document.getElementById('alert-banner'),
      alertText: document.getElementById('alert-text')
    };
    const hudCache = {
      speed: '',
      gear: '',
      turbo: '',
      turboWidth: '',
      turboLocked: null,
      lastUpdate: 0
    };
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    renderer.info.autoReset=false;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileDevice ? 1.05 : 1.3));
    renderer.shadowMap.enabled = false;

    const scene = new THREE.Scene();
    // Clear Tokyo night sky with enough lift to keep the track readable.
    const bgColor = 0x080e1c;
    scene.background = new THREE.Color(bgColor);
    scene.fog = new THREE.FogExp2(bgColor, 0.00165);

    const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 1200);

    function getViewportSize() {
      const viewport = window.visualViewport;
      return {
        width: Math.max(1, Math.round(viewport?.width || window.innerWidth || document.documentElement.clientWidth)),
        height: Math.max(1, Math.round(viewport?.height || window.innerHeight || document.documentElement.clientHeight))
      };
    }

    function syncTouchOrientationClass(width, height) {
      if (!isMobileDevice) return;
      document.body.classList.add('is-mobile-device');
      document.body.classList.toggle('is-touch-wide', width >= height);
      document.body.classList.toggle('is-touch-tall', height > width);
    }

    function syncViewportSize() {
      const rawSize = getViewportSize();
      syncTouchOrientationClass(rawSize.width, rawSize.height);
      const width = rawSize.width;
      const height = rawSize.height;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }

    async function requestLongestSideLaunch() {
      if (!isMobileDevice) return;
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
        } else if (!document.fullscreenElement && document.documentElement.webkitRequestFullscreen) {
          document.documentElement.webkitRequestFullscreen();
        }
      } catch (e) {
        // Some mobile browsers reject fullscreen, but can still rotate normally.
      }

      try {
        if (screen.orientation?.lock) {
          try {
            await screen.orientation.lock('landscape');
          } catch (e) {
            await screen.orientation.lock('landscape');
          }
        }
      } catch (e) {
        // Safari may reject locking; the landscape gate remains visible in portrait.
      }

      syncViewportSize();
      setTimeout(syncViewportSize, 120);
      setTimeout(syncViewportSize, 420);
    }

    syncViewportSize();
    window.addEventListener('resize', syncViewportSize);
    window.addEventListener('orientationchange', () => setTimeout(syncViewportSize, 250));
    window.visualViewport?.addEventListener('resize', syncViewportSize);

    // Ambient and moonlight keep the city nocturnal without crushing visibility.
    const ambient = new THREE.AmbientLight(0xb6c7df, 0.65);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xc7ddff, 0x43546d, 0.78);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xeaf3ff, 0.7);
    sun.position.set(120, 95, -180);
    scene.add(sun);

    // Procedural dark concrete grid landscape (high contrast, stylish)
    const groundGeo = new THREE.PlaneGeometry(2500, 2500);
    // Tiny canvas textures are cheap and keep the single-file game editable.
    function createGridTex() {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      const x = c.getContext('2d');
      x.fillStyle = '#233047'; x.fillRect(0, 0, 128, 128);
      x.strokeStyle = '#64748b'; x.lineWidth = 1;
      x.strokeRect(0, 0, 128, 128);
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(100, 100);
      return tex;
    }
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x3b4b64,
      map: createGridTex(),
      roughness: 0.85,
      metalness: 0.1
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    // --- Circular Tokyo neighbourhood: dense centre, houses at the rim. ---
    const worldRadius = 468, boundaryRadius = 464, outerRoadRadius = 447;
    const gridRoadHalfWidth = 8.2, sidewalkWidth = 3.2, trackWidth = gridRoadHalfWidth * 2;
    const cityLimit = outerRoadRadius;
    const streetCenters = Array.from({ length: 15 }, (_, i) => (i - 7) * 60);
    const roadSurfaceY = 0.365, vehicleScale = 1.65;
    const drivingDistanceScale = 2;
    const nitroDrainRate = 29, nitroRechargeRate = 8.5, nitroReadyThreshold = 45;
    const nitroBottleRespawnMs = 120000, nitroPickupRadius = 4.5;
    const solidColliders = [];
    const visibility = createVisibility();
    const citySummary = { buildings: [], parks: [], shrines: [], boundaryRadius, outerRoadRadius, roadWidth: trackWidth };
    scene.userData.city = citySummary;
    let citySeed = 9347;
    function cityRandom() { citySeed = (Math.imul(citySeed, 1664525) + 1013904223) >>> 0; return citySeed / 4294967296; }
    const trackPoints = Array.from({ length: 48 }, (_, i) => {
      const angle = Math.PI + i / 48 * Math.PI * 2;
      return new THREE.Vector3(Math.cos(angle) * (outerRoadRadius - 2.7), roadSurfaceY, Math.sin(angle) * (outerRoadRadius - 2.7));
    });
    const trackCurve = new THREE.CatmullRomCurve3(trackPoints, true, 'centripetal');
    const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
    const palette = {
      asphalt: new THREE.MeshStandardMaterial({ color: 0x141e29, roughness: 1 }),
      pavement: new THREE.MeshStandardMaterial({ color: 0x758080, roughness: 1 }),
      grass: new THREE.MeshStandardMaterial({ color: 0x344c3c, roughness: 1 }),
      bark: new THREE.MeshStandardMaterial({ color: 0x594134, roughness: 1 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x26303c, roughness: 0.9 }),
      stone: new THREE.MeshStandardMaterial({ color: 0x9c9c90, roughness: 1 }),
      red: new THREE.MeshStandardMaterial({ color: 0xd44424, roughness: 0.65 }),
      white: new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.7 }),
      yellow: new THREE.MeshBasicMaterial({ color: 0xe6c477 }),
      warm: new THREE.MeshBasicMaterial({ color: 0xffd7a3 })
    };
    const petals = [0xdba0b7, 0xeebbc9, 0xc886a4].map(color => new THREE.MeshStandardMaterial({ color, roughness: 1 }));
    function staticBox(w, h, d, x, y, z, mat, parent = scene) {
      const mesh = new THREE.Mesh(boxGeometry, mat); mesh.scale.set(w, h, d); mesh.position.set(x, y, z); parent.add(mesh); return mesh;
    }
    function staticCylinder(top, bottom, height, x, y, z, mat, segments = 8, parent = scene) {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(Number((top / bottom).toFixed(6)), 1, 1, segments), mat); mesh.scale.set(bottom, height, bottom); mesh.position.set(x, y, z); parent.add(mesh); return mesh;
    }
    function disk(radius, y, mat) {
      const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 128), mat); mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; scene.add(mesh); return mesh;
    }
    function ring(inner, outer, y, mat) {
      const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 192), mat); mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; scene.add(mesh); return mesh;
    }
    if (typeof ground !== 'undefined') { ground.material.map = null; ground.material.color.setHex(0x1d3026); }
    // One continuous paved surface: roads are painted as a union, so junctions
    // cannot leave overlapping kerbs or strips across the carriageway.
    const surfaceCanvas = document.createElement('canvas'); surfaceCanvas.width = surfaceCanvas.height = 4096;
    const surface = surfaceCanvas.getContext('2d'), surfaceScale = 4096 / (worldRadius * 2);
    surface.fillStyle = '#596069'; surface.fillRect(0, 0, 4096, 4096);
    surface.strokeStyle = '#505760'; surface.lineWidth = 1;
    for (let n = 0; n < 4096; n += 16) { surface.beginPath(); surface.moveTo(n, 0); surface.lineTo(n, 4096); surface.moveTo(0, n); surface.lineTo(4096, n); surface.stroke(); }
    surface.translate(2048, 2048); surface.scale(surfaceScale, surfaceScale);
    surface.strokeStyle = '#171e28'; surface.lineWidth = trackWidth; surface.lineCap = 'butt';
    streetCenters.forEach(center => {
      const extent = Math.sqrt(outerRoadRadius ** 2 - center ** 2);
      surface.beginPath(); surface.moveTo(-extent, center); surface.lineTo(extent, center); surface.moveTo(center, -extent); surface.lineTo(center, extent); surface.stroke();
    });
    for (const radius of [outerRoadRadius, 45]) { surface.beginPath(); surface.arc(0, 0, radius, 0, Math.PI * 2); surface.lineWidth = radius === 45 ? 14 : trackWidth; surface.stroke(); }
    surface.strokeStyle = '#c5ad65'; surface.lineWidth = 0.15;
    streetCenters.forEach(center => {
      const extent = Math.sqrt((outerRoadRadius - 12) ** 2 - center ** 2);
      for (let along = -Math.floor(extent / 10) * 10; along < extent; along += 10) {
        if (Math.hypot(along, center) < 57 || streetCenters.some(v => Math.abs(along - v) < 9)) continue;
        surface.beginPath(); surface.moveTo(along, center); surface.lineTo(along + 3.5, center); surface.moveTo(center, along); surface.lineTo(center, along + 3.5); surface.stroke();
      }
    });
    for (let i = 0; i < 280; i++) {
      const a = i / 280 * Math.PI * 2, x = Math.cos(a) * outerRoadRadius, z = Math.sin(a) * outerRoadRadius;
      if (streetCenters.some(v => Math.abs(x - v) < 9 || Math.abs(z - v) < 9)) continue;
      surface.beginPath(); surface.arc(0, 0, outerRoadRadius, a, a + 0.008); surface.stroke();
    }
    const surfaceMap = new THREE.CanvasTexture(surfaceCanvas); surfaceMap.colorSpace = THREE.SRGBColorSpace; surfaceMap.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    disk(worldRadius, roadSurfaceY, new THREE.MeshStandardMaterial({ map: surfaceMap, roughness: 0.94 }));
    // A raised island physically closes the old drive-through tower route.
    disk(52, roadSurfaceY + 0.05, palette.asphalt);
    staticCylinder(38, 38, 0.85, 0, 0.425, 0, palette.stone, 96);
    staticCylinder(37.2, 37.2, 0.08, 0, 0.89, 0, palette.grass, 96);
    solidColliders.push({ type: 'circle', x: 0, z: 0, radius: 38 });
    for (let i = 0; i < 30; i++) {
      const a = i / 30 * Math.PI * 2;
      const dash = staticBox(2.6, 0.02, 0.14, Math.cos(a) * 45, roadSurfaceY + 0.07, Math.sin(a) * 45, palette.white);
      dash.rotation.y = -a - Math.PI / 2;
    }
    function registerMeshBoxCollider(mesh) {
      mesh.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(mesh);
      solidColliders.push({
        type: 'box',
        minX: bounds.min.x,
        maxX: bounds.max.x,
        minZ: bounds.min.z,
        maxZ: bounds.max.z
      });
    }

    function registerCircleCollider(x, z, radius) {
      solidColliders.push({ type: 'circle', x, z, radius });
    }

    function registerLowBeamCollider(start, end, radius, collisionHeight = 2.4) {
      const heightSpan = end.y - start.y;
      const t = heightSpan > 0
        ? THREE.MathUtils.clamp((collisionHeight - start.y) / heightSpan, 0, 1)
        : 1;
      solidColliders.push({
        type: 'capsule',
        ax: start.x,
        az: start.z,
        bx: THREE.MathUtils.lerp(start.x, end.x, t),
        bz: THREE.MathUtils.lerp(start.z, end.z, t),
        radius
      });
    }

    // Oriented vehicle bounds follow the rendered model and rotate with it.
    function colliderOverlapsCar(collider, x, z, yaw) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      if (collider.type === 'boundary') {
        for (const lx of [carFootprint.min.x, carFootprint.max.x]) for (const lz of [carFootprint.min.z, carFootprint.max.z]) {
          if (Math.hypot(x + c * lx + s * lz, z - s * lx + c * lz) > collider.radius) return true;
        }
        return false;
      }
      const halfX = (carFootprint.max.x - carFootprint.min.x) / 2;
      const halfZ = (carFootprint.max.z - carFootprint.min.z) / 2;
      const midX = (carFootprint.max.x + carFootprint.min.x) / 2;
      const midZ = (carFootprint.max.z + carFootprint.min.z) / 2;
      x += c * midX + s * midZ;
      z += -s * midX + c * midZ;
      if (collider.type === 'box') {
        const bx = (collider.minX + collider.maxX) / 2;
        const bz = (collider.minZ + collider.maxZ) / 2;
        const bw = (collider.maxX - collider.minX) / 2;
        const bh = (collider.maxZ - collider.minZ) / 2;
        const dx = bx - x, dz = bz - z;
        // Separating axis test on both the road and vehicle axes.
        return Math.abs(dx) < bw + Math.abs(c) * halfX + Math.abs(s) * halfZ &&
          Math.abs(dz) < bh + Math.abs(s) * halfX + Math.abs(c) * halfZ &&
          Math.abs(c * dx - s * dz) < halfX + Math.abs(c) * bw + Math.abs(s) * bh &&
          Math.abs(s * dx + c * dz) < halfZ + Math.abs(s) * bw + Math.abs(c) * bh;
      }
      const local = (px, pz) => ({ x: c * (px - x) - s * (pz - z), z: s * (px - x) + c * (pz - z) });
      const a = collider.type === 'circle' ? local(collider.x, collider.z) : local(collider.ax, collider.az);
      const b = collider.type === 'circle' ? a : local(collider.bx, collider.bz);
      const pointRectDistanceSq = p => Math.max(0, Math.abs(p.x) - halfX) ** 2 + Math.max(0, Math.abs(p.z) - halfZ) ** 2;
      let distanceSq = Math.min(pointRectDistanceSq(a), pointRectDistanceSq(b));
      // Segment/rectangle intersection, then closest corner-to-segment distance.
      let tMin = 0, tMax = 1;
      for (const [start, delta, half] of [[a.x, b.x - a.x, halfX], [a.z, b.z - a.z, halfZ]]) {
        if (Math.abs(delta) < 1e-9) {
          if (Math.abs(start) > half) { tMin = 2; break; }
        } else {
          const t1 = (-half - start) / delta, t2 = (half - start) / delta;
          tMin = Math.max(tMin, Math.min(t1, t2));
          tMax = Math.min(tMax, Math.max(t1, t2));
        }
      }
      if (tMin <= tMax) return true;
      const dx = b.x - a.x, dz = b.z - a.z, lengthSq = dx * dx + dz * dz;
      for (const px of [-halfX, halfX]) for (const pz of [-halfZ, halfZ]) {
        const t = lengthSq ? Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / lengthSq)) : 0;
        distanceSq = Math.min(distanceSq, (px - a.x - dx * t) ** 2 + (pz - a.z - dz * t) ** 2);
      }
      return distanceSq < collider.radius * collider.radius;
    }

    function colliderOverlapsCircle(collider, x, z, radius) {
      if (collider.type === 'box') {
        return x + radius > collider.minX && x - radius < collider.maxX &&
          z + radius > collider.minZ && z - radius < collider.maxZ;
      }
      if (collider.type === 'circle') {
        const dx = x - collider.x;
        const dz = z - collider.z;
        const combinedRadius = radius + collider.radius;
        return dx * dx + dz * dz < combinedRadius * combinedRadius;
      }

      const abX = collider.bx - collider.ax;
      const abZ = collider.bz - collider.az;
      const lengthSq = abX * abX + abZ * abZ;
      const t = lengthSq > 0
        ? THREE.MathUtils.clamp(((x - collider.ax) * abX + (z - collider.az) * abZ) / lengthSq, 0, 1)
        : 0;
      const dx = x - (collider.ax + abX * t);
      const dz = z - (collider.az + abZ * t);
      const combinedRadius = radius + collider.radius;
      return dx * dx + dz * dz < combinedRadius * combinedRadius;
    }

    const blossomGeometry = new THREE.IcosahedronGeometry(1, 1);
    function cherryTree(x, z, size = 1, baseY = 0) {
      staticCylinder(0.24 * size, 0.42 * size, 4.7 * size, x, baseY + 2.35 * size, z, palette.bark);
      if (Math.hypot(x, z) < boundaryRadius) registerCircleCollider(x, z, 0.42 * size);
      for (let i = 0; i < 3; i++) {
        const canopy = new THREE.Mesh(blossomGeometry, petals[i]);
        canopy.position.set(x + (i - 1) * 1.5 * size, baseY + (5.1 + (i === 1 ? 0.7 : 0)) * size, z + (i % 2 ? 1 : -0.6) * size);
        canopy.scale.set(2.7 * size, 1.8 * size, 2.3 * size); scene.add(canopy);
      }
    }
    const facadeCache = new Map(), signCache = new Map();
    function facadeMaterial(style, tall, rural = false) {
      const key = `${style}:${tall}:${rural}`;
      if (facadeCache.has(key)) return facadeCache.get(key);
      const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 256;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = ['#4b565e', '#62534e', '#60686a', '#4b515a', '#807567'][style]; ctx.fillRect(0, 0, 128, 256);
      for (let row = 0; row < (rural ? 2 : 8); row++) {
        ctx.fillStyle = '#303a42'; ctx.fillRect(0, row * (rural ? 128 : 32) + (rural ? 124 : 30), 128, 2);
        for (let col = 0; col < 5; col++) {
          ctx.fillStyle = cityRandom() > 0.43 ? (style % 2 ? '#c7b382' : '#94adbc') : '#1d2b37';
          ctx.fillRect(7 + col * 24, (rural ? 28 : 6) + row * (rural ? 128 : 32), 14, (rural ? 50 : 18));
        }
      }
      const map = new THREE.CanvasTexture(canvas); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1, tall ? 3 : 1);
      const mat = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0x343434, emissiveIntensity: 0.24, roughness: 0.9 });
      facadeCache.set(key, mat); return mat;
    }
    function streetSign(text, color, vertical = false) {
      const key = `${text}:${color}:${vertical}`;
      if (!signCache.has(key)) {
        const canvas = document.createElement('canvas'); canvas.width = vertical ? 96 : 256; canvas.height = vertical ? 288 : 96;
        const ctx = canvas.getContext('2d'); ctx.fillStyle = '#101521'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = color; ctx.fillRect(4, 4, 248, 3); ctx.fillRect(4, 89, 248, 3);
        ctx.font = 'bold 42px "Hiragino Sans", "Yu Gothic", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if (vertical) [...text].forEach((letter, i) => ctx.fillText(letter, 48, 48 + i * 88)); else ctx.fillText(text, 128, 48);
        signCache.set(key, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), side: THREE.DoubleSide }));
      }
      return new THREE.Mesh(new THREE.PlaneGeometry(vertical ? 2.5 : 8, vertical ? 7.5 : 3), signCache.get(key));
    }
    // Keep the pickup/sign helpers available to the rest of the game.
    function createShopSign(text, color) { return streetSign(text, color); }
    const shopSigns = ['居酒屋', 'ラーメン', '喫茶店', '薬局', 'カラオケ', '寿司', 'ホテル', 'ゲーム'];
    const shopSignColors = ['#22d3ee', '#f472b6', '#facc15', '#a7f3d0'];
    function fenceRect(x, z, w, d) {
      for (const side of [-1, 1]) {
        staticBox(w, 0.16, 0.18, x, 1.25, z + side * d / 2, palette.dark);
        staticBox(0.18, 0.16, d, x + side * w / 2, 1.25, z, palette.dark);
      }
      for (let along = -w / 2; along <= w / 2; along += 3) for (const side of [-1, 1]) staticBox(0.15, 1.5, 0.15, x + along, 0.75, z + side * d / 2, palette.dark);
    }
    function park(x, z, playground) {
      const size = 42;
      const base = staticBox(size, 0.3, size, x, 0.3, z, palette.grass); registerMeshBoxCollider(base);
      citySummary.parks.push({ x, z, size, playground });
      fenceRect(x, z, size, size);
      staticBox(3, 0.04, size - 2, x, 0.49, z, palette.stone);
      for (const dx of [-13, 13]) for (const dz of [-13, 13]) cherryTree(x + dx, z + dz, 1.1);
      for (const dx of [-7, 7]) { staticBox(3, 0.25, 1, x + dx, 0.9, z - 7, palette.bark); staticBox(3, 0.8, 0.2, x + dx, 1.25, z - 7.5, palette.bark); }
      if (playground) {
        for (const dx of [-4, 4]) staticBox(0.25, 4, 0.3, x + dx, 2, z + 6, palette.red);
        staticBox(8.5, 0.3, 0.3, x, 4, z + 6, palette.red);
        for (const dx of [-1.5, 1.5]) {
          staticBox(0.06, 2.7, 0.06, x + dx, 2.6, z + 6, palette.dark);
          staticBox(1.5, 0.18, 0.8, x + dx, 1.1, z + 6, palette.yellow);
        }
        const slide = staticBox(1.5, 0.2, 6, x + 9, 1.8, z + 4, palette.red); slide.rotation.x = 0.45;
        // Small static park visitors stay behind the fence, outside driving space.
        for (const dx of [-6, 5]) {
          staticCylinder(0.22, 0.26, 0.9, x + dx, 0.9, z + 2, dx < 0 ? palette.red : palette.yellow);
          const head = new THREE.Mesh(blossomGeometry, palette.warm); head.scale.setScalar(0.23); head.position.set(x + dx, 1.6, z + 2); scene.add(head);
        }
      }
    }
    citySummary.parkingLots = [];
    const parkingSites = [{ x: 150, z: 150, cars: 0 }, { x: -150, z: 210, cars: 5 }, { x: 210, z: -150, cars: 12 }];
    function parkingLot(site) {
      const { x, z, cars } = site;
      staticBox(44, 0.03, 44, x, roadSurfaceY + 0.02, z, palette.asphalt);
      const parkedPaint = [palette.red, palette.white, palette.stone, palette.dark];
      for (let row = 0; row < 2; row++) for (let bay = 0; bay < 6; bay++) {
        const bx = x - 17.5 + bay * 7, bz = z + (row ? 13 : -13);
        staticBox(0.13, 0.02, 9, bx - 3.4, roadSurfaceY + 0.055, bz, palette.white);
        staticBox(6.8, 0.02, 0.13, bx, roadSurfaceY + 0.055, bz + (row ? 4.5 : -4.5), palette.white);
        if ((bay * 5 + row * 7) % 12 >= cars) continue;
        const body = staticBox(3.3, 1.1, 6.4, bx, 1.1, bz, parkedPaint[bay % 4]); registerMeshBoxCollider(body);
        staticBox(2.8, 1, 3.2, bx, 2, bz, palette.dark);
        for (const side of [-1, 1]) for (const end of [-1, 1]) staticBox(0.4, 1, 1.1, bx + side * 1.65, 0.85, bz + end * 2, palette.dark);
      }
      const sign = streetSign('P', '#67e8f9'); sign.scale.setScalar(0.6); sign.position.set(x + 20, 3, z - 22); scene.add(sign);
      citySummary.parkingLots.push(site);
    }
    const blockRanges = [];
    for (let i = 0; i < streetCenters.length - 1; i++) blockRanges.push({ center: streetCenters[i] + 30 });
    blockRanges.forEach((xr, ix) => blockRanges.forEach((zr, iz) => {
      const blockRadius = Math.hypot(xr.center, zr.center);
      const parkingSite = parkingSites.find(p => p.x === xr.center && p.z === zr.center);
      if (parkingSite) { parkingLot(parkingSite); return; }
      if (blockRadius + 30 < 415 && blockRadius > 88 && (ix * 7 + iz * 11) % 23 === 0) { park(xr.center, zr.center, (ix + iz) % 2 === 0); return; }
      for (const dx of [-11, 11]) for (const dz of [-11, 11]) {
        const x = xr.center + dx, z = zr.center + dz, radius = Math.hypot(x, z);
        const rural = radius > 345 || (radius > 255 && cityRandom() < (radius - 255) / 90);
        const w = rural ? 13 + cityRandom() * 3 : 17 + cityRandom() * 2;
        const d = rural ? 13 + cityRandom() * 3 : 17 + cityRandom() * 2;
        if (radius + Math.hypot(w, d) / 2 > outerRoadRadius - gridRoadHalfWidth - 3 || radius < 55 + Math.hypot(w, d) / 2) continue;
        const h = rural ? 6 + cityRandom() * 6 : radius > 250 ? 18 + cityRandom() * 32 : cityRandom() < 0.18 ? 18 + cityRandom() * 14 : 85 + cityRandom() * 78;
        const mat = facadeMaterial(Math.floor(cityRandom() * 5), h > 55, rural);
        const lowerHeight = h > 55 ? h * 0.72 : h;
        const building = staticBox(w, lowerHeight, d, x, roadSurfaceY + lowerHeight / 2, z, mat); registerMeshBoxCollider(building);
        visibility.addBlocker(x,roadSurfaceY,z,w,lowerHeight,d);
        citySummary.buildings.push({ x, z, w, d, h, rural });
        if (h > 55) staticBox(w * 0.76, h - lowerHeight, d * 0.76, x, roadSurfaceY + lowerHeight + (h - lowerHeight) / 2, z, mat);
        if (rural) {
          const roof = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4), palette.dark);
          roof.scale.set(w * 0.78, 3.5, d * 0.78); roof.rotation.y = Math.PI / 4; roof.position.set(x, h + 1.7 + roadSurfaceY, z); scene.add(roof);
          if (cityRandom() < 0.2) cherryTree(x + w / 2 + 1.4, z, 0.6);
        } else {
          const sc = h > 55 ? 0.76 : 1;
          staticBox(w * sc + 0.3, 0.5, d * sc + 0.3, x, h + 0.6, z, palette.dark);
          staticBox(3, 2, 4, x + 2, h + 1.5, z - 2, palette.stone);
        }
        const roadX = streetCenters.reduce((a, v) => Math.abs(v - x) < Math.abs(a - x) ? v : a);
        const roadZ = streetCenters.reduce((a, v) => Math.abs(v - z) < Math.abs(a - z) ? v : a);
        const facesX = Math.abs(roadX - x) < Math.abs(roadZ - z), direction = Math.sign(facesX ? roadX - x : roadZ - z);
        const front = new THREE.Group(); front.position.set(x + (facesX ? direction * (w / 2 + 0.1) : 0), 0, z + (facesX ? 0 : direction * (d / 2 + 0.1))); front.rotation.y = facesX ? direction * Math.PI / 2 : direction > 0 ? 0 : Math.PI; scene.add(front);
        staticBox(rural ? 1.8 : 8, rural ? 2.8 : 3.3, 0.08, 0, 1.9, 0, palette.dark, front);
        if (!rural) {
          const sign = streetSign(shopSigns[Math.floor(cityRandom() * shopSigns.length)], shopSignColors[Math.floor(cityRandom() * shopSignColors.length)]); sign.position.set(0, 5.1, 0.12); front.add(sign);
          staticBox(10, 0.18, 1, 0, 3.6, 0.5, palette.dark, front);
          if (h > 55 && cityRandom() > 0.65) { const blade = streetSign('ホテル', '#f472b6', true); blade.position.set(w * 0.35, 12, 0.3); front.add(blade); }
        }
      }
    }));
    // Small detached homes occupy the curved parcels left beyond the grid lots.
    for (let i = 0; i < 180; i++) {
      const a = i / 180 * Math.PI * 2, r = 428, x = Math.cos(a) * r, z = Math.sin(a) * r, w = 9, d = 9, h = 7;
      if (streetCenters.some(c => Math.abs(x - c) < 12 || Math.abs(z - c) < 12) || citySummary.buildings.some(b => Math.abs(b.x - x) < (b.w + w) / 2 + 2 && Math.abs(b.z - z) < (b.d + d) / 2 + 2)) continue;
      const house = staticBox(w, h, d, x, roadSurfaceY + h / 2, z, facadeMaterial(i % 5, false, true)); registerMeshBoxCollider(house);
      visibility.addBlocker(x,roadSurfaceY,z,w,h,d);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4), palette.dark); roof.scale.set(7, 3, 7); roof.rotation.y = Math.PI / 4; roof.position.set(x, h + 1.5 + roadSurfaceY, z); scene.add(roof);
      staticBox(1.7, 2.6, 0.15, x, 1.8, z + d / 2, palette.dark);
      citySummary.buildings.push({ x, z, w, d, h, rural: true });
    }
    // Sakura scenery outside a continuous physical boundary; never a traversable forest.
    ring(boundaryRadius, boundaryRadius + 1.0, 1.0, palette.stone);
    solidColliders.push({ type: 'boundary', radius: boundaryRadius });
    for (let i = 0; i < 240; i++) {
      const a = i / 240 * Math.PI * 2, x = Math.cos(a) * (boundaryRadius + 0.5), z = Math.sin(a) * (boundaryRadius + 0.5);
      staticBox(0.28, 2, 0.28, x, 1, z, palette.dark);
      const rail = staticBox(12.3, 0.18, 0.18, x, 1.6, z, palette.dark); rail.rotation.y = -a - Math.PI / 2;
      if (i % 20 === 0) { const sign = streetSign('立入禁止', '#facc15'); sign.scale.setScalar(0.6); sign.position.set(x, 2.5, z); sign.rotation.y = Math.atan2(-x, -z); scene.add(sign); }
    }
    for (let i = 0; i < 340; i++) {
      const angle = i / 340 * Math.PI * 2 + cityRandom() * 0.04, radius = worldRadius + 9 + cityRandom() * 90;
      cherryTree(Math.cos(angle) * radius, Math.sin(angle) * radius, 1.2 + cityRandom() * 1.5);
    }
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2, gateRadius = 482;
      const x = Math.cos(a) * gateRadius, z = Math.sin(a) * gateRadius;
      const hillRadius = 54, hillCentre = 511;
      const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), palette.grass); hill.scale.set(hillRadius, 13, hillRadius); hill.position.set(Math.cos(a) * hillCentre, -6, Math.sin(a) * hillCentre); scene.add(hill);
      const hillHeight = r => Math.max(0, 13 * Math.sqrt(Math.max(0, 1 - ((r - hillCentre) / hillRadius) ** 2)) - 6);
      // A continuous stone approach starts at the outer pavement, passes behind
      // the no-entry rail and climbs through the torii into the sakura grove.
      const pathVertices = [];
      for (let step = 0; step < 24; step++) {
        const r0 = 453 + step * 2.8, r1 = r0 + 2.8;
        const point = (r, side) => { const bend = r > 482 ? Math.sin((r - 482) / 38 * Math.PI) * 5 : 0; return [Math.cos(a) * r - Math.sin(a) * (bend + side * 2.4), Math.max(roadSurfaceY, hillHeight(r)) + 0.09, Math.sin(a) * r + Math.cos(a) * (bend + side * 2.4)]; };
        const l0 = point(r0, -1), r0p = point(r0, 1), l1 = point(r1, -1), r1p = point(r1, 1);
        pathVertices.push(...l0, ...l1, ...r0p, ...r0p, ...l1, ...r1p);
      }
      const pathGeometry = new THREE.BufferGeometry(); pathGeometry.setAttribute('position', new THREE.Float32BufferAttribute(pathVertices, 3)); pathGeometry.computeVertexNormals(); scene.add(new THREE.Mesh(pathGeometry, new THREE.MeshStandardMaterial({ color: 0x777871, roughness: 1, side: THREE.DoubleSide })));
      const gate = new THREE.Group(); gate.position.set(x, hillHeight(gateRadius), z); gate.rotation.y = Math.atan2(-x, -z); scene.add(gate);
      for (const side of [-1, 1]) { staticCylinder(0.45, 0.65, 10, side * 5, 5, 0, palette.red, 10, gate); staticCylinder(0.7, 0.8, 1.5, side * 5, 0.75, 0, palette.stone, 10, gate); }
      staticBox(14, 0.9, 1.5, 0, 10, 0, palette.dark, gate); staticBox(12, 0.65, 0.9, 0, 8, 0, palette.red, gate); staticBox(0.65, 2, 0.7, 0, 9, 0, palette.red, gate);
      citySummary.shrines.push({ x, z, angle: a, accessible: false });
      for (const side of [-1, 1]) cherryTree(x + side * 13, z + 5, 2.4, 2);
    }
    // Tokyo Tower: island visitor building, red lower lattice, alternating upper bands.
    const towerGroup = new THREE.Group(); scene.add(towerGroup);
    const towerRed = palette.red, towerWhite = palette.white;
    const towerUp = new THREE.Vector3(0, 1, 0);
    function addTowerBeam(start, end, radius, mat) {
      const delta = end.clone().sub(start);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6), mat);
      beam.scale.set(radius, delta.length(), radius);
      beam.position.copy(start).add(end).multiplyScalar(0.5); beam.quaternion.setFromUnitVectors(towerUp, delta.normalize()); towerGroup.add(beam); return beam;
    }
    // Foot Town's broad, layered visitor podium and central observation lifts.
    staticBox(34, 10, 28, 0, 5.9, 0, new THREE.MeshStandardMaterial({ color: 0x373034, roughness: 0.9 }), towerGroup);
    for (let floor = 0; floor < 4; floor++) {
      staticBox(34.6, 0.35, 28.6, 0, 2 + floor * 2.5, 0, palette.stone, towerGroup);
      for (const side of [-1, 1]) staticBox(31, 1.1, 0.12, 0, 3 + floor * 2.1, side * 14.1, palette.dark, towerGroup);
    }
    staticBox(29, 1.8, 23, 0, 11.6, 0, palette.white, towerGroup);
    staticBox(24, 0.4, 4, 0, 3.6, 15, palette.white, towerGroup);
    staticBox(13, 7, 0.2, 0, 7.3, 14.2, palette.stone, towerGroup);
    staticBox(8, 2.7, 0.2, 0, 2.3, 14.2, palette.dark, towerGroup);
    staticBox(2.6, 80, 2.6, 0, 52, 0, palette.stone, towerGroup);
    for (const side of [-1, 1]) staticBox(0.16, 80, 0.16, side * 1.5, 52, 1.5, towerRed, towerGroup);
    const towerName = streetSign('東京タワー', '#facc15'); towerName.position.set(0, 7.5, 14.25); towerGroup.add(towerName);
    const towerLevels = [{ y: 0.9, half: 24 }, { y: 56, half: 10 }, { y: 92, half: 3.8 }];
    function towerHalfAt(y) { return y <= 56 ? THREE.MathUtils.lerp(24, 10, (y - 0.9) / 55.1) : THREE.MathUtils.lerp(10, 3.8, (y - 56) / 36); }
    function towerBand(y) { return y < 5 ? towerWhite : y < 68 ? towerRed : y < 80 ? towerWhite : towerRed; }
    const corners = [[-1,-1],[1,-1],[1,1],[-1,1]];
    for (let y = 1; y < 92; y += 7) {
      const top = Math.min(92, y + 7), low = towerHalfAt(y), high = towerHalfAt(top), mat = towerBand((y + top) / 2);
      corners.forEach(([sx, sz], index) => {
        const next = corners[(index + 1) % 4];
        addTowerBeam(new THREE.Vector3(sx * low, y, sz * low), new THREE.Vector3(sx * high, top, sz * high), y < 56 ? 0.65 : 0.35, mat);
        if (y > 10) {
          addTowerBeam(new THREE.Vector3(sx * low, y, sz * low), new THREE.Vector3(next[0] * low, y, next[1] * low), 0.2, mat);
          addTowerBeam(new THREE.Vector3(sx * low, y, sz * low), new THREE.Vector3(next[0] * high, top, next[1] * high), 0.14, mat);
          addTowerBeam(new THREE.Vector3(next[0] * low, y, next[1] * low), new THREE.Vector3(sx * high, top, sz * high), 0.14, mat);
        }
      });
    }
    for (const [y, width] of [[56, 23], [92, 11]]) {
      staticBox(width, 3.4, width, 0, y, 0, palette.warm, towerGroup);
      for (const offset of [-2, 2]) staticBox(width + 1, 0.8, width + 1, 0, y + offset, 0, towerWhite, towerGroup);
      for (let offset = -width / 2; offset <= width / 2; offset += 2) for (const side of [-1, 1]) {
        staticBox(0.18, 3.4, 0.18, offset, y, side * (width / 2 + 0.08), towerRed, towerGroup);
        staticBox(0.18, 3.4, 0.18, side * (width / 2 + 0.08), y, offset, towerRed, towerGroup);
      }
    }
    staticCylinder(0.75, 2.6, 33, 0, 110.5, 0, towerRed, 10, towerGroup);
    staticCylinder(0.42, 0.75, 29, 0, 141.5, 0, towerWhite, 10, towerGroup);
    staticCylinder(0.1, 0.42, 23, 0, 167.5, 0, towerRed, 8, towerGroup);
    const lampGlowCanvas = document.createElement('canvas'); lampGlowCanvas.width = lampGlowCanvas.height = 64;
    const glowContext = lampGlowCanvas.getContext('2d'), glowGradient = glowContext.createRadialGradient(32, 32, 1, 32, 32, 32);
    glowGradient.addColorStop(0, 'rgba(255,211,139,0.12)'); glowGradient.addColorStop(1, 'rgba(255,211,139,0)'); glowContext.fillStyle = glowGradient; glowContext.fillRect(0, 0, 64, 64);
    const lampPoolMaterial = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(lampGlowCanvas), transparent: true, depthWrite: false });
    const lampPoolGeometry = new THREE.PlaneGeometry(8, 8);
    function addStreetLamp(x, z, faceX, faceZ) {
      if (Math.hypot(x, z) > outerRoadRadius - 10 || Math.hypot(x, z) < 55) return;
      staticCylinder(0.10, 0.15, 7.3, x, 3.65, z, palette.dark);
      const arm = staticBox(0.15, 0.15, 1.2, x + faceX * 0.6, 7.2, z + faceZ * 0.6, palette.dark); arm.rotation.y = Math.atan2(faceX, faceZ);
      const lamp = new THREE.Mesh(blossomGeometry, palette.warm); lamp.scale.setScalar(0.22); lamp.position.set(x + faceX * 1.2, 7.1, z + faceZ * 1.2); scene.add(lamp);
      staticCylinder(0.22, 0.28, 0.5, x, 0.25, z, palette.stone);
      const pool = new THREE.Mesh(lampPoolGeometry, lampPoolMaterial); pool.rotation.x = -Math.PI / 2; pool.position.set(x + faceX * 2, roadSurfaceY + 0.012, z + faceZ * 2); scene.add(pool);
      registerCircleCollider(x, z, 0.28);
    }
    streetCenters.forEach(center => {
      for (let along = -390; along <= 390; along += 60) {
        addStreetLamp(along, center + gridRoadHalfWidth + 1.4, 0, -1);
        addStreetLamp(center - gridRoadHalfWidth - 1.4, along, 1, 0);
      }
    });
    // One draw per repeated material/shape, including lamps, houses and sakura.
    function batchStaticWorld() {
      scene.updateMatrixWorld(true);
      const batches = new Map(), remove = [];
      scene.traverse(mesh => {
        if (!mesh.isMesh || mesh.isInstancedMesh || Array.isArray(mesh.material) || !mesh.geometry.parameters) return;
        const isBox = mesh.geometry.type === 'BoxGeometry';
        const p = mesh.geometry.parameters;
        if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
        const size=mesh.geometry.boundingBox.getSize(new THREE.Vector3()).multiply(new THREE.Vector3().setFromMatrixScale(mesh.matrixWorld));
        const detail=Math.max(size.x,size.y,size.z)<3;
        const key = sectorKey(mesh.matrixWorld.elements[12],mesh.matrixWorld.elements[14])+':'+detail+':'+mesh.material.uuid + ':' + (isBox ? 'box' : mesh.geometry.type + JSON.stringify(p));
        if (!batches.has(key)) batches.set(key, { geometry: isBox ? boxGeometry : mesh.geometry, material: mesh.material, matrices: [], detail });
        const matrix = mesh.matrixWorld.clone();
        if (isBox) { const p = mesh.geometry.parameters; matrix.multiply(new THREE.Matrix4().makeScale(p.width, p.height, p.depth)); }
        batches.get(key).matrices.push(matrix); remove.push(mesh);
      });
      remove.forEach(mesh => mesh.removeFromParent());
      batches.forEach(batch => {
        const instances = new THREE.InstancedMesh(batch.geometry, batch.material, batch.matrices.length);
        batch.matrices.forEach((matrix, i) => instances.setMatrixAt(i, matrix)); instances.instanceMatrix.needsUpdate = true; instances.computeBoundingSphere(); instances.computeBoundingBox(); scene.add(instances); visibility.register(instances,'tokyo',batch.detail);
      });
      citySummary.staticDrawBatches = batches.size;
    }
    batchStaticWorld();
    const tokyoMeshes = scene.children.filter(object => object.isMesh || object.isGroup);
    // Repeating concrete slabs give a clear sense of speed without obstacles.
    const practiceTile = document.createElement('canvas'); practiceTile.width = practiceTile.height = 512;
    const tile = practiceTile.getContext('2d'); tile.fillStyle = '#ddd9cd'; tile.fillRect(0, 0, 512, 512);
    let surfaceSeed = 71;
    const surfaceRandom = () => { surfaceSeed = (surfaceSeed * 1664525 + 1013904223) >>> 0; return surfaceSeed / 4294967296; };
    for (let i = 0; i < 6500; i++) {
      tile.fillStyle = i % 2 ? 'rgba(102,93,74,0.08)' : 'rgba(255,255,244,0.13)';
      tile.fillRect(surfaceRandom() * 512, surfaceRandom() * 512, 1 + surfaceRandom() * 5, 1 + surfaceRandom() * 3);
    }
    tile.strokeStyle = '#77786f'; tile.lineWidth = 2;
    for (let i = 0; i <= 512; i += 128) { tile.beginPath(); tile.moveTo(i, 0); tile.lineTo(i, 512); tile.moveTo(0, i); tile.lineTo(512, i); tile.stroke(); }
    const practiceTexture = new THREE.CanvasTexture(practiceTile); practiceTexture.colorSpace = THREE.SRGBColorSpace;
    practiceTexture.wrapS = practiceTexture.wrapT = THREE.RepeatWrapping; practiceTexture.repeat.set(worldRadius / 16, worldRadius / 16);
    practiceTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const trainingGround = new THREE.Mesh(new THREE.CircleGeometry(worldRadius, 128), new THREE.MeshStandardMaterial({ map: practiceTexture, roughness: 1 }));
    trainingGround.rotation.x = -Math.PI / 2; trainingGround.position.y = roadSurfaceY; trainingGround.visible = false; scene.add(trainingGround);
    const trainingEdge = new THREE.Mesh(new THREE.RingGeometry(boundaryRadius, worldRadius, 192), new THREE.MeshBasicMaterial({ color: 0xbba16a }));
    trainingEdge.rotation.x = -Math.PI / 2; trainingEdge.position.y = roadSurfaceY + 0.01; trainingEdge.visible = false; scene.add(trainingEdge);
    const practiceScenery = new THREE.Group(); practiceScenery.visible = false; scene.add(practiceScenery);
    const practiceRoad = new THREE.Mesh(new THREE.RingGeometry(428, 450, 256), new THREE.MeshStandardMaterial({ color: 0x35383a, roughness: 0.95 }));
    practiceRoad.rotation.x = -Math.PI / 2; practiceRoad.position.y = roadSurfaceY + 0.025; practiceScenery.add(practiceRoad);
    // One vertex-coloured mesh keeps both alternating racing kerbs inexpensive.
    const kerbPositions = [], kerbColors = [];
    for (const [inner, outer] of [[426, 428], [450, 452]]) {
      for (let i = 0; i < 256; i++) {
        const a = i / 256 * Math.PI * 2, b = (i + 1) / 256 * Math.PI * 2;
        const color = new THREE.Color(i % 2 ? 0xf4efe5 : 0xc92f32);
        for (const [radius, angle] of [[inner,a],[outer,a],[outer,b],[inner,a],[outer,b],[inner,b]]) {
          kerbPositions.push(Math.cos(angle)*radius, roadSurfaceY + 0.04, Math.sin(angle)*radius);
          kerbColors.push(color.r, color.g, color.b);
        }
      }
    }
    const kerbGeometry = new THREE.BufferGeometry();
    kerbGeometry.setAttribute('position', new THREE.Float32BufferAttribute(kerbPositions, 3));
    kerbGeometry.setAttribute('color', new THREE.Float32BufferAttribute(kerbColors, 3));
    kerbGeometry.computeVertexNormals();
    practiceScenery.add(new THREE.Mesh(kerbGeometry, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 })));
    const apron = new THREE.Mesh(new THREE.CircleGeometry(900, 96), new THREE.MeshStandardMaterial({ color: 0xaca994, roughness: 1 }));
    apron.rotation.x = -Math.PI / 2; apron.position.y = -0.05; practiceScenery.add(apron);
    const practicePaint = [0x74878d, 0xa77e5c, 0x829172].map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
    for (let i = 0; i < 12; i++) {
      const angle = i / 12 * Math.PI * 2, station = new THREE.Group();
      station.position.set(Math.cos(angle) * 495, 0, Math.sin(angle) * 495); station.rotation.y = -angle; practiceScenery.add(station);
      // Low storage sheds, stacked barriers and tall pennants beyond the edge.
      staticBox(12, 5, 8, 0, 2.5, 0, practicePaint[i % 3], station);
      staticBox(12.5, 0.35, 8.5, 0, 5.2, 0, palette.stone, station);
      staticBox(0.22, 15, 0.22, 10, 7.5, 0, palette.stone, station);
      staticBox(4, 2.4, 0.08, 12, 13.5, 0, i % 2 ? palette.red : palette.white, station);
      for (let j = 0; j < 3; j++) staticBox(4, 1, 1.4, -10, 0.5 + j, 0, j % 2 ? palette.white : practicePaint[i % 3], station);
    }

    const bayside = createBaysideWorld(roadSurfaceY);
    const cityWorlds = new Map();
    const circuitRun={gate:0,lap:1,elapsed:0,best:Infinity,started:false};
    function resetCircuitRun() {
      Object.assign(circuitRun,{gate:0,lap:1,elapsed:0,best:Infinity,started:false});
    }
    function updateCircuitRun(previous,current,dt) {
      const circuit=cityWorlds.get('circuit');
      const gates=circuit?.gates;
      if(!gates)return;
      if(!circuitRun.started && Math.hypot(current.x-previous.x,current.z-previous.z)>0.001)circuitRun.started=true;
      if(circuitRun.started)circuitRun.elapsed+=dt;
      if(crossedCircuitGate(previous,current,gates[circuitRun.gate],circuit.gateHalfWidth)){
        circuitRun.gate++;
        if(circuitRun.gate===gates.length){
          circuitRun.best=Math.min(circuitRun.best,circuitRun.elapsed);
          circuitRun.lap++;circuitRun.gate=0;circuitRun.elapsed=0;
          const ms=Math.round(circuitRun.best*1000);
          showNotification('LAP COMPLETE · BEST '+Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0'));
        }
      }
    }
    scene.add(bayside.group);
    visibility.registerWorld(bayside.group,'bayside');
    for(const b of bayside.buildings){
      visibility.addBlocker(b.x,roadSurfaceY,b.z,b.w,10,b.d,'bayside');
      visibility.addBlocker(b.x,roadSurfaceY+10,b.z,b.w*.86,b.h,b.d*.85,'bayside');
    }
    scene.userData.bayside = {radius:bayside.radius, roadWidth:bayside.roadWidth, buildings:bayside.buildings.length};

    // Query nearby geometry rather than scanning the entire city each frame.
    const collisionGrid = new Map();
    const collisionCellSize = 32;
    const worldBoundary = solidColliders.find(c => c.type === 'boundary');
    solidColliders.forEach(c => {
      if (c.type === 'boundary') return;
      const bounds = c.type === 'box' ? c : c.type === 'circle'
        ? { minX: c.x - c.radius, maxX: c.x + c.radius, minZ: c.z - c.radius, maxZ: c.z + c.radius }
        : { minX: Math.min(c.ax, c.bx) - c.radius, maxX: Math.max(c.ax, c.bx) + c.radius, minZ: Math.min(c.az, c.bz) - c.radius, maxZ: Math.max(c.az, c.bz) + c.radius };
      for (let x = Math.floor(bounds.minX / collisionCellSize); x <= Math.floor(bounds.maxX / collisionCellSize); x++) {
        for (let z = Math.floor(bounds.minZ / collisionCellSize); z <= Math.floor(bounds.maxZ / collisionCellSize); z++) {
          const key = `${x},${z}`;
          if (!collisionGrid.has(key)) collisionGrid.set(key, []);
          collisionGrid.get(key).push(c);
        }
      }
    });
    function findCarCollision(x, z, yaw) {
      if (state.selectedMap === 'bayside') return bayside.colliders.find(c => colliderOverlapsCar(c,x,z,yaw)) || null;
      if (cityWorlds.has(state.selectedMap)) {
        return cityWorlds.get(state.selectedMap).colliders.find(c=>colliderOverlapsCar(c,x,z,yaw)) || null;
      }
      if (worldBoundary && colliderOverlapsCar(worldBoundary, x, z, yaw)) return worldBoundary;
      if (state.selectedMap === "training") return null;
      const radius = Math.hypot(Math.max(Math.abs(carFootprint.min.x), Math.abs(carFootprint.max.x)), Math.max(Math.abs(carFootprint.min.z), Math.abs(carFootprint.max.z)));
      for (let gx = Math.floor((x - radius) / collisionCellSize); gx <= Math.floor((x + radius) / collisionCellSize); gx++) {
        for (let gz = Math.floor((z - radius) / collisionCellSize); gz <= Math.floor((z + radius) / collisionCellSize); gz++) {
          for (const collider of collisionGrid.get(`${gx},${gz}`) || []) if (colliderOverlapsCar(collider, x, z, yaw)) return collider;
        }
      }
      return null;
    }
    function contactNormal(c, x, z, dx, dz, yaw) {
      let nx, nz;
      if (c.type === 'boundary') { nx = -x; nz = -z; }
      else if (c.type === 'box') {
        const face=boxWallNormal(c,x,z,dx,dz,yaw,carFootprint);
        if(face) return face;
        nx = x - Math.max(c.minX, Math.min(c.maxX, x));
        nz = z - Math.max(c.minZ, Math.min(c.maxZ, z));
      } else if (c.type === 'circle') { nx = x - c.x; nz = z - c.z; }
      else {
        const ax = c.bx - c.ax, az = c.bz - c.az;
        const t = Math.max(0, Math.min(1, ((x - c.ax) * ax + (z - c.az) * az) / (ax * ax + az * az || 1)));
        nx = x - c.ax - ax * t; nz = z - c.az - az * t;
      }
      const length = Math.hypot(nx, nz);
      if (length < 1e-6) return Math.abs(dx) > Math.abs(dz) ? { x: -Math.sign(dx), z: 0 } : { x: 0, z: -Math.sign(dz) };
      return { x: nx / length, z: nz / length };
    }
    let contactActive = false, lastContactTime = -Infinity, lastImpactSound = -Infinity;
    const crashBurst = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff8a26, transparent: true, opacity: 0, depthWrite: false }));
    crashBurst.visible = false;
    scene.add(crashBurst);
    let crashBurstLife = 0;
    function triggerCrashReset() {
      crashBurst.position.copy(carGroup.position);
      crashBurst.scale.setScalar(0.35);
      crashBurst.material.opacity = 0.92;
      crashBurst.visible = true;
      crashBurstLife = 0.32;
      playImpactSound();
      resetCarToStart();
      contactActive = false;
      lastContactTime = -Infinity;
    }
    function playImpactSound() {
      if (runTime - lastImpactSound < 5) return false;
      lastImpactSound = runTime;
      audio.playCrash();
      return true;
    }

    // --- Dynamic Sakura Wind Particles ---
    const sakuraCount = 24;
    const sakuraGeometry = new THREE.BufferGeometry();
    const sakuraPositions = new Float32Array(sakuraCount * 3);
    for (let i = 0; i < sakuraCount * 3; i += 3) {
      sakuraPositions[i] = (Math.random() - 0.5) * 200;
      sakuraPositions[i + 1] = Math.random() * 15;
      sakuraPositions[i + 2] = (Math.random() - 0.5) * 200;
    }
    sakuraGeometry.setAttribute('position', new THREE.BufferAttribute(sakuraPositions, 3));
    const sakuraMaterial = new THREE.PointsMaterial({
      color: 0xfbcfe8,
      size: 0.35,
      transparent: true,
      opacity: 0.8
    });
    const sakuraSystem = new THREE.Points(sakuraGeometry, sakuraMaterial);
    scene.add(sakuraSystem);

    const styleZones = [];

    // --- Collectibles (Nitro bottles) ---
    const collectibles = [];
    const pickupRingGeometry = new THREE.RingGeometry(nitroPickupRadius - 0.10, nitroPickupRadius, 48);
    pickupRingGeometry.rotateX(-Math.PI / 2);
    const collectMats = {
      boost: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.45, metalness: 0.15, roughness: 0.22 }),
      cap: new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x93c5fd, emissiveIntensity: 0.28, roughness: 0.28 })
    };
    const bottleTrimMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.78, roughness: 0.28 });
    const bottleBodyGeometry = new THREE.LatheGeometry([
      new THREE.Vector2(0, 0.025), new THREE.Vector2(0.13, 0.025), new THREE.Vector2(0.19, 0.055),
      new THREE.Vector2(0.215, 0.12), new THREE.Vector2(0.215, 0.56), new THREE.Vector2(0.202, 0.625),
      new THREE.Vector2(0.14, 0.695), new THREE.Vector2(0.092, 0.72), new THREE.Vector2(0.092, 0.86),
      new THREE.Vector2(0.112, 0.88), new THREE.Vector2(0.112, 0.955), new THREE.Vector2(0.08, 0.99),
      new THREE.Vector2(0, 0.99)
    ], 24);
    const bottleCapGeometry = new THREE.CylinderGeometry(0.1, 0.1, 0.07, 18);
    const bottleValveGeometry = new THREE.CylinderGeometry(0.034, 0.034, 0.045, 12);
    const bottleFootGeometry = new THREE.TorusGeometry(0.18, 0.018, 7, 24);
    const bottleCollarGeometry = new THREE.TorusGeometry(0.095, 0.014, 7, 20);
    const bottleLabelGeometry = new THREE.PlaneGeometry(0.14, 0.09);
    const bottleLabelCanvas = document.createElement('canvas');
    bottleLabelCanvas.width = 256;
    bottleLabelCanvas.height = 160;
    const bottleLabelContext = bottleLabelCanvas.getContext('2d');
    bottleLabelContext.fillStyle = '#dff7ff';
    bottleLabelContext.beginPath();
    bottleLabelContext.moveTo(28, 12);
    bottleLabelContext.lineTo(228, 12);
    bottleLabelContext.quadraticCurveTo(244, 12, 244, 28);
    bottleLabelContext.lineTo(244, 132);
    bottleLabelContext.quadraticCurveTo(244, 148, 228, 148);
    bottleLabelContext.lineTo(28, 148);
    bottleLabelContext.quadraticCurveTo(12, 148, 12, 132);
    bottleLabelContext.lineTo(12, 28);
    bottleLabelContext.quadraticCurveTo(12, 12, 28, 12);
    bottleLabelContext.fill();
    bottleLabelContext.fillStyle = '#075985';
    bottleLabelContext.font = 'bold 76px system-ui, sans-serif';
    bottleLabelContext.textAlign = 'center';
    bottleLabelContext.textBaseline = 'middle';
    bottleLabelContext.fillText('N₂O', 128, 84);
    const bottleLabelTexture = new THREE.CanvasTexture(bottleLabelCanvas);
    bottleLabelTexture.colorSpace = THREE.SRGBColorSpace;
    const bottleLabelMat = new THREE.MeshBasicMaterial({ map: bottleLabelTexture, transparent: true, toneMapped: false, side: THREE.DoubleSide });

    function createNitroBottle() {
      const bottle = new THREE.Group();
      bottle.add(new THREE.Mesh(bottleBodyGeometry, collectMats.boost));

      const foot = new THREE.Mesh(bottleFootGeometry, bottleTrimMat);
      foot.rotation.x = Math.PI / 2;
      foot.position.y = 0.085;
      bottle.add(foot);

      const collar = new THREE.Mesh(bottleCollarGeometry, bottleTrimMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.875;
      bottle.add(collar);

      const cap = new THREE.Mesh(bottleCapGeometry, collectMats.cap);
      cap.position.y = 0.99;
      bottle.add(cap);

      const valve = new THREE.Mesh(bottleValveGeometry, bottleTrimMat);
      valve.position.y = 1.047;
      bottle.add(valve);

      const label = new THREE.Mesh(bottleLabelGeometry, bottleLabelMat);
      label.position.set(0, 0.385, 0.226);
      bottle.add(label);

      bottle.scale.setScalar(1.4);
      return bottle;
    }

    // Sparse city refills leave room to drive between pickups.
    const bottleSpots = [];
    for (let attempt = 0; attempt < 1600 && bottleSpots.length < 32; attempt++) {
      const angle = cityRandom() * Math.PI * 2;
      let x, z;
      if (cityRandom() < 0.2) { x = Math.cos(angle) * outerRoadRadius; z = Math.sin(angle) * outerRoadRadius; }
      else { const center = streetCenters[Math.floor(cityRandom() * streetCenters.length)]; const extent = Math.sqrt((outerRoadRadius - 14) ** 2 - center ** 2); const along = (cityRandom() * 2 - 1) * extent; if (cityRandom() < 0.5) { x = center; z = along; } else { x = along; z = center; } }
      if (!Number.isFinite(x + z) || Math.hypot(x, z) < 65 || bottleSpots.some(p => Math.hypot(p.x - x, p.z - z) < 85)) continue;
      bottleSpots.push({ x, z, rotation: angle });
    }
    bottleSpots.forEach(spot => { spot.map = 'tokyo'; });
    const practiceBottleSpots = [];
    for (let x = -392; x <= 392; x += 56) for (let z = -392; z <= 392; z += 56) {
      if (Math.hypot(x,z) > 414) continue;
      practiceBottleSpots.push({x,z,rotation:cityRandom()*Math.PI*2,map:'training'});
    }
    for (let i=0;i<64;i++) {
      const a=i/64*Math.PI*2;
      practiceBottleSpots.push({x:Math.cos(a)*439,z:Math.sin(a)*439,rotation:a,map:'training'});
    }
    function keepSpacedBottleSpots(spots) {
      const minSpacingSquared = 140 * 140;
      const accepted = [];
      for (const spot of spots) {
        const tooClose = accepted.some(other => other.map === spot.map &&
          (other.x - spot.x) ** 2 + (other.z - spot.z) ** 2 < minSpacingSquared);
        if (!tooClose) accepted.push(spot);
      }
      return accepted;
    }
    const spacedBottleSpots = keepSpacedBottleSpots([...bottleSpots, ...practiceBottleSpots, ...bayside.bottles]);
    let bottleId = 0;
    function addBottle(spot) {
      const mesh = createNitroBottle();
      mesh.position.set(spot.x, 1.05, spot.z);
      mesh.rotation.y = spot.rotation;
      scene.add(mesh);

      const ring = new THREE.Mesh(pickupRingGeometry, new THREE.MeshBasicMaterial({
        color: 0x38bdf8, transparent: true, opacity: 0.36, depthWrite: false
      }));
      ring.position.set(spot.x, roadSurfaceY + 0.02, spot.z);
      scene.add(ring);
      mesh.visible = ring.visible = spot.map === state.selectedMap;
      collectibles.push({
        id: `c_${bottleId++}`,
        type: 'boost',
        map: spot.map,
        mesh,
        ring,
        phase: spot.rotation,
        respawnRemaining: 0,
        collected: false
      });
    }
    spacedBottleSpots.forEach(addBottle);

    // --- Collision Traffic Cones ---
    const obstacles = [];
    const coneGeo = new THREE.ConeGeometry(0.35, 0.9, 10);
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0x7c2d12, emissiveIntensity: 0.12, roughness: 0.58 });
    const coneStripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

    function createTrafficCone() {
      const cone = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.08, 10), coneMat);
      base.position.y = 0.04;
      cone.add(base);
      const body = new THREE.Mesh(coneGeo, coneMat);
      body.position.y = 0.53;
      cone.add(body);
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.075, 10), coneStripeMat);
      stripe.position.y = 0.5;
      cone.add(stripe);
      return cone;
    }

    // Cone rows are intentionally placed in short lines, so dodging or
    // clipping them is readable and funny instead of feeling unfair.
    // Mark three curbside maintenance bays, clear of junctions and travel lanes.
    const coneLines = [{ x: -210, z: 184.4 }, { x: 90, z: -175.6 }, { x: 270, z: 64.4 }];
    let coneId = 0;
    coneLines.forEach(line => {
      for (let i = 0; i < 4; i++) {
        const mesh = createTrafficCone(); mesh.position.set(line.x - 9 + i * 6, roadSurfaceY, line.z); scene.add(mesh);
        obstacles.push({ id: `o_${coneId++}`, mesh, hit: false, settled: false, velocity: new THREE.Vector3() });
      }
    });

    // --- Car Rebuilding & Customizer Spawning ---
    let carGroup = new THREE.Group();
    scene.add(carGroup);
    carGroup.scale.setScalar(vehicleScale);
    carGroup.rotation.order = 'YXZ';
    const carFootprint = new THREE.Box3();

    let carWheels = [];
    let exhaustFlames = [];
    let carBodyMesh = null;
    const boostFlameGlowTexture = (() => {
      const glowCanvas = document.createElement('canvas');
      glowCanvas.width = glowCanvas.height = 64;
      const context = glowCanvas.getContext('2d');
      const glow = context.createRadialGradient(32, 32, 2, 32, 32, 32);
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
      glow.addColorStop(0.22, 'rgba(255, 255, 255, 0.58)');
      glow.addColorStop(0.58, 'rgba(255, 255, 255, 0.2)');
      glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      context.fillStyle = glow;
      context.fillRect(0, 0, 64, 64);
      const texture = new THREE.CanvasTexture(glowCanvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    })();

    // Selective, low-resolution bloom: only the nitro emitters enter the
    // glow buffer. The car writes depth so hidden exhausts do not glow through it.
    const NITRO_BLOOM_LAYER = 30, NITRO_OCCLUDER_LAYER = 29;
    const nitroBloomPasses = new WeakMap();
    function renderNitroBloom(renderer, scene, camera, car, active) {
      renderer.render(scene, camera);
      if (!active || !car) return;
      let pass = nitroBloomPasses.get(renderer);
      if (!pass) {
        const target = depthBuffer => new THREE.WebGLRenderTarget(1, 1, {
          minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer
        });
        const quadScene = new THREE.Scene();
        const quadCamera = new THREE.Camera();
        const vertexShader = 'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.0,1.0);}';
        const blur = new THREE.ShaderMaterial({
          uniforms: { source: {value:null}, stepUV: {value:new THREE.Vector2()} },
          vertexShader,
          fragmentShader: `
            varying vec2 vUv; uniform sampler2D source; uniform vec2 stepUV;
            void main(){
              vec3 c=texture2D(source,vUv).rgb*0.227027;
              c+=(texture2D(source,vUv+stepUV*1.384615).rgb+texture2D(source,vUv-stepUV*1.384615).rgb)*0.316216;
              c+=(texture2D(source,vUv+stepUV*3.230769).rgb+texture2D(source,vUv-stepUV*3.230769).rgb)*0.070270;
              gl_FragColor=vec4(c,1.0);
            }`,
          depthTest:false, depthWrite:false, toneMapped:false
        });
        const composite = new THREE.ShaderMaterial({
          uniforms: { source: {value:null} }, vertexShader,
          fragmentShader: `
            varying vec2 vUv; uniform sampler2D source;
            void main(){
              vec3 c=texture2D(source,vUv).rgb*1.65;
              gl_FragColor=vec4(c,clamp(max(max(c.r,c.g),c.b),0.0,1.0));
              #include <colorspace_fragment>
            }`,
          transparent:true, depthTest:false, depthWrite:false, toneMapped:false,
          blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneFactor,
          blendSrcAlpha:THREE.OneFactor, blendDstAlpha:THREE.OneMinusSrcAlphaFactor
        });
        const quad = new THREE.Mesh(new THREE.PlaneGeometry(2,2),blur);
        quad.frustumCulled=false; quadScene.add(quad);
        pass={mask:target(true), ping:target(false), quadScene, quadCamera, quad, blur, composite,
          depth:new THREE.MeshBasicMaterial({colorWrite:false,side:THREE.DoubleSide}),
          size:new THREE.Vector2(), clear:new THREE.Color()};
        nitroBloomPasses.set(renderer,pass);
      }
      renderer.getDrawingBufferSize(pass.size);
      const scale=Math.min(.29,640/Math.max(pass.size.x,pass.size.y));
      const w=Math.max(2,Math.round(pass.size.x*scale)), h=Math.max(2,Math.round(pass.size.y*scale));
      if(pass.mask.width!==w || pass.mask.height!==h){pass.mask.setSize(w,h);pass.ping.setSize(w,h);}
      const mask=camera.layers.mask, background=scene.background, override=scene.overrideMaterial;
      const autoClear=renderer.autoClear, clearAlpha=renderer.getClearAlpha();
      renderer.getClearColor(pass.clear);
      const changed=[];
      try {
        car.traverse(o=>{
          if(o.isMesh && !o.layers.isEnabled(NITRO_BLOOM_LAYER) && !o.layers.isEnabled(NITRO_OCCLUDER_LAYER)){
            o.layers.enable(NITRO_OCCLUDER_LAYER);changed.push(o);
          }
        });
        renderer.autoClear=false;
        scene.background=null;
        renderer.setClearColor(0x000000,0);
        renderer.setRenderTarget(pass.mask);
        renderer.clear(true,true,true);
        camera.layers.set(NITRO_OCCLUDER_LAYER);
        scene.overrideMaterial=pass.depth;
        renderer.render(scene,camera);
        camera.layers.set(NITRO_BLOOM_LAYER);
        scene.overrideMaterial=override;
        renderer.render(scene,camera);
        pass.quad.material=pass.blur;
        pass.blur.uniforms.source.value=pass.mask.texture;
        pass.blur.uniforms.stepUV.value.set(1.7/w,0);
        renderer.setRenderTarget(pass.ping);
        renderer.render(pass.quadScene,pass.quadCamera);
        pass.blur.uniforms.source.value=pass.ping.texture;
        pass.blur.uniforms.stepUV.value.set(0,1.7/h);
        renderer.setRenderTarget(pass.mask);
        renderer.render(pass.quadScene,pass.quadCamera);
        renderer.setRenderTarget(null);
        pass.quad.material=pass.composite;
        pass.composite.uniforms.source.value=pass.mask.texture;
        renderer.render(pass.quadScene,pass.quadCamera);
      } finally {
        for (const o of changed) o.layers.disable(NITRO_OCCLUDER_LAYER);
        camera.layers.mask=mask;
        scene.background=background;
        scene.overrideMaterial=override;
        renderer.setRenderTarget(null);
        renderer.setClearColor(pass.clear,clearAlpha);
        renderer.autoClear=autoClear;
      }
    }

    function createBoostFlame(length, radius) {
      const plume = new THREE.Group();
      const profile = [
        [0.05, -0.50], [0.48, -0.43], [0.82, -0.29], [1, -0.12],
        [0.91, 0.05], [0.73, 0.22], [0.51, 0.36], [0.30, 0.45],
        [0.12, 0.49], [0, 0.50]
      ];
      const addLayer = (layerLength, layerRadius, colors, opacity, offset = 0) => {
        const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r * layerRadius, y * layerLength)), 24);
        const position = geometry.getAttribute('position');
        const vertexColors = [];
        const colorStops = colors.map(value => new THREE.Color(value));
        const color = new THREE.Color();
        for (let i = 0; i < position.count; i++) {
          const t = THREE.MathUtils.clamp((position.getY(i) / layerLength) + 0.5, 0, 1);
          const stop = t * (colorStops.length - 1);
          const start = Math.min(Math.floor(stop), colorStops.length - 2);
          color.copy(colorStops[start]).lerp(colorStops[start + 1], stop - start);
          vertexColors.push(color.r, color.g, color.b);
        }
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(vertexColors, 3));
        const material = new THREE.MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          toneMapped: false
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.userData.isBoostFlame = true;
        mesh.userData.nitroLayer=plume.children.length;
        mesh.userData.baseOpacity=opacity;
        mesh.position.y = offset;
        mesh.renderOrder = 8;
        plume.add(mesh);
      };

      addLayer(length, radius, [0x0b4a85, 0x16b9e3, 0x4b8cff], 0.52);
      const innerLength = length * 0.78;
      addLayer(innerLength, radius * 0.62, [0x75edff, 0x35d7f4, 0x97eaff], 0.72, -(length - innerLength) / 2);
      const coreLength = length * 0.48;
      addLayer(coreLength, radius * 0.30, [0xffffff, 0xd8fbff, 0x74e9ff], 0.9, -(length - coreLength) / 2);

      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: boostFlameGlowTexture,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false
      }));
      glow.position.y = -length / 2;
      glow.scale.set(radius * 5.2, radius * 5.2, 1);
      plume.add(glow);
      const extras=new THREE.Group();
      extras.name='nitro-extras';
      plume.add(extras);
      const addEffect=(name,object)=>{object.userData.nitroEffect=name; extras.add(object);};
      const glowMat=()=>new THREE.MeshBasicMaterial({
        transparent:true,opacity:.8,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false
      });
      const rings=new THREE.Group();
      for (let i=0;i<3;i++) {
        const ring=new THREE.Mesh(new THREE.TorusGeometry(radius*(.8+i*.35),radius*.09,6,24),glowMat());
        ring.rotation.x=Math.PI/2; ring.position.y=-length*(.15+i*.32); rings.add(ring);
      }
      addEffect('rings',rings);
      const sparks=new THREE.Group();
      const sparkGeo=new THREE.SphereGeometry(radius*.09,5,4);
      for (let i=0;i<22;i++) {
        const a=i*2.39996, t=(i+1)/22;
        const spark=new THREE.Mesh(sparkGeo,glowMat());
        spark.position.set(Math.cos(a)*radius*(.5+t*1.6),-length*t*1.5,Math.sin(a)*radius*(.5+t*1.6));
        spark.scale.y=2.8; sparks.add(spark);
      }
      addEffect('sparks',sparks);
      const points=[];
      for (let i=0;i<=48;i++) {
        const t=i/48, a=t*Math.PI*5;
        points.push(new THREE.Vector3(Math.cos(a)*radius*.95,-length*t*1.45,Math.sin(a)*radius*.95));
      }
      const helix=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),64,radius*.075,5,false),glowMat());
      addEffect('helix',helix);
      const twin=new THREE.Group();
      for (const side of [-1,1]) {
        const jet=new THREE.Mesh(new THREE.ConeGeometry(radius*.45,length*1.25,10),glowMat());
        jet.rotation.z=Math.PI; jet.position.set(side*radius*.65,-length*.2,0); twin.add(jet);
      }
      addEffect('twin',twin);

      plume.rotation.x = Math.PI / 2;
      plume.visible = false;
      plume.userData.isBoostFlame = true;
      plume.traverse(object => object.layers.enable(NITRO_BLOOM_LAYER));
      styleNitro(plume,state.nitroColor,state.nitroEffect);
      return plume;
    }

    function disposeNitro(plume) {
      const geometries=new Set(), materials=new Set();
      plume.traverse(object=>{
        if (object.geometry) geometries.add(object.geometry);
        if (object.material) materials.add(object.material);
      });
      geometries.forEach(geometry=>geometry.dispose());
      materials.forEach(material=>material.dispose());
    }
    function styleNitro(plume,hex,effect) {
      const base=new THREE.Color(hex), white=new THREE.Color(0xffffff), shade=new THREE.Color();
      for (const child of plume.children) {
        if (child.userData.nitroLayer!==undefined) {
          const layer=child.userData.nitroLayer;
          const colors=child.geometry.getAttribute('color'), positions=child.geometry.getAttribute('position');
          for (let i=0;i<colors.count;i++) {
            const box=child.geometry.boundingBox;
            if (!box) child.geometry.computeBoundingBox();
            const bounds=child.geometry.boundingBox;
            const y=(positions.getY(i)-bounds.min.y)/Math.max(.0001,bounds.max.y-bounds.min.y);
            shade.copy(base).lerp(white,Math.min(.92,layer*.30+(1-y)*.16)).multiplyScalar(.55+y*.45+layer*.12);
            colors.setXYZ(i,shade.r,shade.g,shade.b);
          }
          colors.needsUpdate=true;
          child.material.opacity=child.userData.baseOpacity*(effect==='twin' ? .26 : effect==='sparks' ? .55 : 1);
        } else if (child.isSprite) child.material.color.copy(base);
        else if (child.name==='nitro-extras') {
          for (const group of child.children) {
            group.visible=group.userData.nitroEffect===effect;
            group.traverse(object=>{if(object.isMesh) object.material.color.copy(base).lerp(white,.16);});
          }
        }
      }
    }
    function animateNitro(plume,time) {
      const extras=plume.getObjectByName('nitro-extras');
      if (extras) for (const child of extras.children) {
        if (child.visible) child.rotation.y=time*5;
      }
    }

    let garageNitroFlame=null, nitroPreviewYaw=null;
    function setNitroPreview(enabled) {
      if (enabled && !nitroPreview) {
        nitroPreviewYaw=garagePreviewYaw;
        garagePreviewYaw+=Math.PI;
      } else if (!enabled && nitroPreview && nitroPreviewYaw!==null) {
        garagePreviewYaw=nitroPreviewYaw;
        nitroPreviewYaw=null;
      }
      nitroPreview=enabled;
      const button=document.getElementById('nitro-preview');
      button.setAttribute('aria-pressed',String(enabled));
      button.textContent=enabled ? 'Stop preview' : 'Preview nitro';
      if (garageNitroFlame) garageNitroFlame.visible=enabled;
    }

    let garagePreviewRenderer = null;
    let garagePreviewScene = null;
    let garagePreviewCamera = null;
    let garagePreviewCar = null;
    let garagePreviewShadow = null;
    let garagePreviewYaw = -0.65;
    let garagePreviewDragging = false;
    let garagePreviewLastX = 0;
    let carUnderglow, garageUnderglow, underglowPoolMaterial, underglowStripMaterial;

    function createUnderglow() {
      if (!underglowPoolMaterial) {
        const size=64, pixels=new Uint8Array(size*size*4);
        for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
          const dx=(x+.5)/size*2-1, dy=(y+.5)/size*2-1;
          const radius=Math.sqrt(dx*dx+dy*dy);
          const alpha=1-THREE.MathUtils.smoothstep(radius,.35,1);
          const i=(y*size+x)*4;
          pixels[i]=pixels[i+1]=pixels[i+2]=255;
          pixels[i+3]=Math.round(255*alpha);
        }
        const texture=new THREE.DataTexture(pixels,size,size,THREE.RGBAFormat);
        texture.magFilter=texture.minFilter=THREE.LinearFilter;
        texture.needsUpdate=true;
        underglowPoolMaterial=new THREE.MeshBasicMaterial({
          color:state.secondaryCarColor,map:texture,transparent:true,opacity:.7,
          blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false,
          polygonOffset:true,polygonOffsetFactor:-2
        });
        underglowStripMaterial=new THREE.MeshBasicMaterial({
          color:state.secondaryCarColor,toneMapped:false
        });
      }
      const glow=new THREE.Group();
      const pool=new THREE.Mesh(new THREE.PlaneGeometry(3.2,5.3),underglowPoolMaterial);
      pool.rotation.x=-Math.PI/2;
      pool.position.y=-.025;
      pool.renderOrder=2;
      glow.add(pool);
      for (const side of [-1,1]) {
        const strip=new THREE.Mesh(new THREE.BoxGeometry(.035,.035,2.85),underglowStripMaterial);
        strip.position.set(side*.76,.12,0);
        glow.add(strip);
      }
      glow.userData.isUnderglow=true;
      return glow;
    }

    function updateUnderglowColour() {
      underglowPoolMaterial?.color.set(state.secondaryCarColor);
      underglowStripMaterial?.color.set(state.secondaryCarColor);
    }

    function rebuildCar(archetypeId, colorHex) {
      carUnderglow?.removeFromParent();
      // Clear previous car parts
      exhaustFlames.forEach(disposeNitro);
      while (carGroup.children.length > 0) {
        disposeCosmoCar(carGroup.children[0]);
        carGroup.remove(carGroup.children[0]);
      }
      carWheels = [];
      exhaustFlames = [];

      const arch = CAR_ARCHETYPES.find(a => a.id === archetypeId) || CAR_ARCHETYPES[0];
      const sc = arch.scale;

      const bodyMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(colorHex),
        roughness: 0.15,
        metalness: 0.85
      });
      const blackMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.7 });
      const chromeMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.1 });
      const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, transparent: true, opacity: 0.85 });
      const lightMat = new THREE.MeshBasicMaterial({ color: 0xe0f7ff });
      const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const accentMat = new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.42, metalness: 0.35 });

      const bodyGroup = new THREE.Group();
      carGroup.add(bodyGroup);

      // Chassis frame
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.9 * sc.x, 0.22 * sc.y, 3.35 * sc.z), blackMat);
      frame.position.y = 0.3 * sc.y;
      bodyGroup.add(frame);

      // Front Hood section
      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.72 * sc.x, 0.2 * sc.y, 1.18 * sc.z), bodyMat);
      hood.position.set(0, 0.47 * sc.y, 1.03 * sc.z);
      bodyGroup.add(hood);

      // Trunk section
      const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.8 * sc.x, 0.28 * sc.y, 0.9 * sc.z), bodyMat);
      trunk.position.set(0, 0.46 * sc.y, -1.13 * sc.z);
      bodyGroup.add(trunk);

      // Center Passenger Cabin
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.55 * sc.x, 0.42 * sc.y, 1.25 * sc.z), bodyMat);
      cabin.position.set(0, 0.5 * sc.y, 0);
      bodyGroup.add(cabin);
      carBodyMesh = cabin;

      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.1 * sc.x, 0.36 * sc.y, 0.98 * sc.z), bodyMat);
      roof.position.set(0, 0.92 * sc.y, -0.1 * sc.z);
      bodyGroup.add(roof);

      const roofGlass = new THREE.Mesh(new THREE.BoxGeometry(0.82 * sc.x, 0.035, 0.62 * sc.z), glassMat);
      roofGlass.position.set(0, 1.12 * sc.y, -0.08 * sc.z);
      bodyGroup.add(roofGlass);

      // Windshield
      const wind = new THREE.Mesh(new THREE.BoxGeometry(1.08 * sc.x, 0.36 * sc.y, 0.62 * sc.z), glassMat);
      wind.position.set(0, 0.88 * sc.y, 0.48 * sc.z);
      wind.rotation.x = 0.5;
      bodyGroup.add(wind);

      const rearWind = new THREE.Mesh(new THREE.BoxGeometry(1.0 * sc.x, 0.3 * sc.y, 0.48 * sc.z), glassMat);
      rearWind.position.set(0, 0.85 * sc.y, -0.64 * sc.z);
      rearWind.rotation.x = -0.45;
      bodyGroup.add(rearWind);

      const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.22 * sc.x, 0.025, 1.05 * sc.z), accentMat);
      hoodStripe.position.set(0, 0.59 * sc.y, 1.04 * sc.z);
      bodyGroup.add(hoodStripe);

      const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.98 * sc.x, 0.06, 0.32 * sc.z), blackMat);
      splitter.position.set(0, 0.26 * sc.y, 1.72 * sc.z);
      bodyGroup.add(splitter);

      const grille = new THREE.Mesh(new THREE.BoxGeometry(0.74 * sc.x, 0.14, 0.06), accentMat);
      grille.position.set(0, 0.39 * sc.y, 1.68 * sc.z);
      bodyGroup.add(grille);

      [-1, 1].forEach(side => {
        const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.36 * sc.x, 0.09, 0.07), lightMat);
        headlight.position.set(side * 0.58 * sc.x, 0.49 * sc.y, 1.67 * sc.z);
        bodyGroup.add(headlight);

        const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 2.55 * sc.z), blackMat);
        skirt.position.set(side * 0.98 * sc.x, 0.3 * sc.y, 0);
        bodyGroup.add(skirt);

        const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28 * sc.y, 0.75 * sc.z), glassMat);
        sideGlass.position.set(side * 0.79 * sc.x, 0.88 * sc.y, -0.08 * sc.z);
        bodyGroup.add(sideGlass);

        const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.16), blackMat);
        mirror.position.set(side * 0.95 * sc.x, 0.83 * sc.y, 0.32 * sc.z);
        bodyGroup.add(mirror);

        [-1.08, 1.08].forEach(z => {
          const fender = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.72 * sc.z), accentMat);
          fender.position.set(side * 0.94 * sc.x, 0.51 * sc.y, z * sc.z);
          bodyGroup.add(fender);
        });
      });

      // Spoilers wing
      const wingPost = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.1), bodyMat);
      wingPost.position.set(0.5 * sc.x, 0.65, -1.4 * sc.z);
      bodyGroup.add(wingPost);
      const wingPostR = wingPost.clone();
      wingPostR.position.x = -0.5 * sc.x;
      bodyGroup.add(wingPostR);

      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.9 * sc.x, 0.055, 0.38 * sc.z), blackMat);
      wing.position.set(0, 0.86, -1.48 * sc.z);
      bodyGroup.add(wing);

      const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.6 * sc.x, 0.16, 0.22 * sc.z), blackMat);
      diffuser.position.set(0, 0.29 * sc.y, -1.65 * sc.z);
      bodyGroup.add(diffuser);

      // Taillight bar
      const tailRed = new THREE.Mesh(new THREE.BoxGeometry(1.3 * sc.x, 0.07, 0.05), tailMat);
      tailRed.position.set(0, 0.45 * sc.y, -1.56 * sc.z);
      bodyGroup.add(tailRed);

      // Dynamic exhaust pipe plus a separate rear-facing nitro flame. Keep
      // the flame outside the pipe group so pipe rotation cannot turn it up.
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.35, 8), chromeMat);
      pipe.rotateX(Math.PI / 2);
      pipe.position.set(0.45 * sc.x, 0.22 * sc.y, -1.6 * sc.z);
      bodyGroup.add(pipe);
      if (arch.id==='drift_king' && !rx7Template) {
        const flame=createBoostFlame(.62,.13);
        flame.position.set(.45*sc.x,.22*sc.y,-1.6*sc.z-.62/2);
        exhaustFlames.push(flame);
        bodyGroup.add(flame);
      }

      // Four Star Alloys Tires
      const tireGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.46, 18);
      tireGeo.rotateZ(Math.PI / 2);

      const positions = [
        { x: 0.96 * sc.x, y: 0.41, z: 1.13 * sc.z, isFront: true },
        { x: -0.96 * sc.x, y: 0.41, z: 1.13 * sc.z, isFront: true },
        { x: 0.96 * sc.x, y: 0.41, z: -1.13 * sc.z, isFront: false },
        { x: -0.96 * sc.x, y: 0.41, z: -1.13 * sc.z, isFront: false }
      ];

      positions.forEach(pos => {
        const pivot = new THREE.Group();
        pivot.position.set(pos.x, pos.y, pos.z);
        carGroup.add(pivot);

        const tire = new THREE.Mesh(tireGeo, blackMat);
        pivot.add(tire);
        carWheels.push(tire);

        if (pos.isFront) {
          tire.userData = { isFront: true, pivot };
        }

        const spokes = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.48, 10), chromeMat);
        spokes.rotateZ(Math.PI / 2);
        tire.add(spokes);

        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.5, 10), lightMat);
        hub.rotateZ(Math.PI / 2);
        tire.add(hub);
      });

      if (arch.id !== 'drift_king') {
        bodyGroup.visible = false;
        carWheels.forEach(wheel => { wheel.parent.visible = false; });
        const imported = cloneCosmoCar(arch.id,state.customCarColor,state.secondaryCarColor,state);
        if (imported) carGroup.add(imported);
        const importedFlame=createBoostFlame(.62,.13);
        importedFlame.position.set(0,.27,-2.36);
        carGroup.add(importedFlame);
        exhaustFlames=[importedFlame];
      }
      if(rx7Template && arch.id === 'drift_king'){
        bodyGroup.visible=false;
        carWheels.forEach(wheel=>{wheel.parent.visible=false;});
        const importedCar=clonePaintedRx7();
        importedCar.name='VeilSide RX-7';
        importedCar.updateMatrixWorld(true);
        const rx7Bounds=new THREE.Box3().setFromObject(importedCar);
        const rx7Size=rx7Bounds.getSize(new THREE.Vector3());
        carGroup.add(importedCar);
        // The fallback body is hidden for the RX-7, so its exhaust flame
        // must live beside the imported model instead of inside that body.
        const flameLength = 0.72;
        const rx7Flame = createBoostFlame(flameLength, 0.14);
        rx7Flame.position.set(
          rx7Bounds.getCenter(new THREE.Vector3()).x+rx7Size.x*.24,
          rx7Bounds.min.y+rx7Size.y*.3,
          rx7Bounds.min.z-flameLength/2-.025
        );
        carGroup.add(rx7Flame);
        exhaustFlames=[rx7Flame];
      }

      if (!carUnderglow) carUnderglow=createUnderglow();
      carGroup.add(carUnderglow);

      // Derive the driving footprint from the actual model, excluding visual effects.
      carGroup.updateMatrixWorld(true);
      const inverseCar = carGroup.matrixWorld.clone().invert();
      carFootprint.makeEmpty();
      carGroup.traverse(part => {
        let visible=part;
        while(visible && visible!==carGroup){
          if(!visible.visible)return;
          visible=visible.parent;
        }
        let effect=part;
        while (effect && effect!==carGroup && !effect.userData.isUnderglow) effect=effect.parent;
        if (!part.isMesh || part.userData.isBoostFlame || effect?.userData.isUnderglow) return;
        part.geometry.computeBoundingBox();
        const localBounds = part.geometry.boundingBox.clone().applyMatrix4(
          new THREE.Matrix4().multiplyMatrices(inverseCar, part.matrixWorld)
        );
        carFootprint.union(localBounds);
      });
      carFootprint.min.multiplyScalar(vehicleScale);
      carFootprint.max.multiplyScalar(vehicleScale);

      // Align to starting point on start
      resetCarToStart();
      updateGaragePreviewModel(arch, colorHex);
    }

    function updateGaragePreviewModel(arch, colorHex) {
      initGaragePreview();
      if (!garagePreviewScene) return;
      if (garagePreviewCar) {
        garageUnderglow?.removeFromParent();
        garagePreviewScene.remove(garagePreviewCar);
        disposeCosmoCar(garagePreviewCar);
      }
      garagePreviewCar = createGaragePreviewCar(arch, colorHex);
      if (!garageUnderglow) garageUnderglow=createUnderglow();
      garagePreviewCar.add(garageUnderglow);
      garagePreviewScene.add(garagePreviewCar);
      renderGaragePreview(true);
    }

    function initGaragePreview() {
      if (garagePreviewRenderer) return;
      const previewEl = document.getElementById('garage-preview-model');
      if (!previewEl) return;

      garagePreviewRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      garagePreviewRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      previewEl.appendChild(garagePreviewRenderer.domElement);

      garagePreviewScene = new THREE.Scene();
      garagePreviewCamera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
      garagePreviewCamera.position.set(0, 3.35, 9.2);
      garagePreviewCamera.lookAt(0, 1.55, 0);

      garagePreviewScene.add(new THREE.AmbientLight(0xffffff, 2.05));
      const key = new THREE.DirectionalLight(0xdbeafe, 1.85);
      key.position.set(4, 6, 5);
      garagePreviewScene.add(key);
      const rim = new THREE.DirectionalLight(0xfca5a5, 1.2);
      rim.position.set(-5, 2.4, -4);
      garagePreviewScene.add(rim);

      const shadowCanvas = document.createElement('canvas');
      shadowCanvas.width = shadowCanvas.height = 128;
      const ctx = shadowCanvas.getContext('2d');
      const gradient = ctx.createRadialGradient(64,64,15,64,64,63);
      gradient.addColorStop(0,'rgba(0,0,0,.8)');
      gradient.addColorStop(.65,'rgba(0,0,0,.48)');
      gradient.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0,0,128,128);
      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2,5.3),
        new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadowCanvas), transparent:true, depthWrite:false})
      );
      shadow.rotation.x = -Math.PI / 2;
      garagePreviewShadow = new THREE.Group();
      garagePreviewShadow.position.y = -0.015;
      garagePreviewShadow.add(shadow);
      garagePreviewScene.add(garagePreviewShadow);

      const dragStart = (clientX) => {
        garagePreviewDragging = true;
        garagePreviewLastX = clientX;
      };
      const dragMove = (clientX) => {
        if (!garagePreviewDragging) return;
        garagePreviewYaw += (clientX - garagePreviewLastX) * 0.012;
        garagePreviewLastX = clientX;
        renderGaragePreview(true);
      };
      const dragEnd = () => { garagePreviewDragging = false; };

      previewEl.addEventListener('pointerdown', (e) => {
        dragStart(e.clientX);
        previewEl.setPointerCapture?.(e.pointerId);
      });
      previewEl.addEventListener('pointermove', (e) => dragMove(e.clientX));
      previewEl.addEventListener('pointerup', dragEnd);
      previewEl.addEventListener('pointercancel', dragEnd);
      window.addEventListener('resize', () => renderGaragePreview(true));
    }

    function createGaragePreviewCar(arch, colorHex) {
      if (arch.id !== 'drift_king') return cloneCosmoCar(arch.id,state.customCarColor,state.secondaryCarColor,state) || new THREE.Group();
      if(rx7Template)return clonePaintedRx7();
      const group = new THREE.Group();
      const sc = arch.scale;
      const paintColor = new THREE.Color(colorHex);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: paintColor,
        emissive: paintColor.clone().multiplyScalar(0.18),
        roughness: 0.16,
        metalness: 0.58
      });
      const blackMat = new THREE.MeshStandardMaterial({ color: 0x05070c, roughness: 0.68 });
      const glassMat = new THREE.MeshStandardMaterial({ color: 0x111827, transparent: true, opacity: 0.88, roughness: 0.25 });
      const chromeMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.22 });
      const tailMat = new THREE.MeshBasicMaterial({ color: 0xff4242 });
      const headMat = new THREE.MeshBasicMaterial({ color: 0xe0f7ff });
      const cyanMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });

      const addBox = (name, size, pos, mat) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(size.x * sc.x, size.y * sc.y, size.z * sc.z), mat);
        mesh.name = name;
        mesh.position.set(pos.x * sc.x, pos.y * sc.y, pos.z * sc.z);
        group.add(mesh);
        return mesh;
      };
      const addCylinder = (name, radius, depth, pos, mat, radialSegments = 18) => {
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, depth, radialSegments), mat);
        mesh.name = name;
        mesh.rotateZ(Math.PI / 2);
        mesh.position.set(pos.x * sc.x, pos.y * sc.y, pos.z * sc.z);
        group.add(mesh);
        return mesh;
      };

      if (arch.id === 'urban_tank') {
        addBox('truck frame', { x: 2.5, y: 0.28, z: 3.55 }, { x: 0, y: 0.34, z: 0 }, blackMat);
        addBox('truck bed', { x: 2.25, y: 0.54, z: 1.45 }, { x: 0, y: 0.72, z: -0.85 }, bodyMat);
        addBox('truck nose', { x: 2.1, y: 0.5, z: 1.28 }, { x: 0, y: 0.68, z: 1.0 }, bodyMat);
        addBox('truck cabin', { x: 1.65, y: 0.8, z: 0.95 }, { x: 0, y: 1.14, z: 0.18 }, bodyMat);
        addBox('flat windshield', { x: 1.35, y: 0.42, z: 0.12 }, { x: 0, y: 1.16, z: 0.76 }, glassMat);
        addBox('roll bar', { x: 1.95, y: 0.1, z: 0.16 }, { x: 0, y: 1.18, z: -1.35 }, blackMat);
      } else if (arch.id === 'speed_demon') {
        addBox('long gt frame', { x: 2.18, y: 0.2, z: 4.05 }, { x: 0, y: 0.28, z: 0 }, blackMat);
        addBox('long hood', { x: 1.72, y: 0.2, z: 1.72 }, { x: 0, y: 0.47, z: 1.12 }, bodyMat);
        addBox('gt cabin', { x: 1.28, y: 0.42, z: 0.85 }, { x: 0, y: 0.86, z: -0.2 }, bodyMat);
        addBox('fastback deck', { x: 1.74, y: 0.24, z: 1.24 }, { x: 0, y: 0.5, z: -1.16 }, bodyMat);
        const wind = addBox('raked windshield', { x: 1.04, y: 0.28, z: 0.58 }, { x: 0, y: 0.82, z: 0.38 }, glassMat);
        wind.rotation.x = 0.58;
        addBox('supercharger', { x: 0.55, y: 0.28, z: 0.38 }, { x: 0, y: 0.72, z: 1.18 }, chromeMat);
        addBox('tall wing', { x: 2.42, y: 0.08, z: 0.42 }, { x: 0, y: 1.02, z: -1.82 }, blackMat);
      } else if (arch.id === 'hyper_boost') {
        addBox('ev floor', { x: 1.9, y: 0.18, z: 3.08 }, { x: 0, y: 0.28, z: 0 }, blackMat);
        addBox('ev wedge front', { x: 1.72, y: 0.28, z: 1.16 }, { x: 0, y: 0.5, z: 0.86 }, bodyMat);
        addBox('ev rear wedge', { x: 1.78, y: 0.3, z: 1.26 }, { x: 0, y: 0.5, z: -0.9 }, bodyMat);
        addBox('bubble glass', { x: 1.12, y: 0.42, z: 1.08 }, { x: 0, y: 0.88, z: -0.08 }, glassMat);
        addBox('cyan hood strip', { x: 0.18, y: 0.035, z: 1.05 }, { x: 0, y: 0.66, z: 0.86 }, cyanMat);
        addBox('cyan side glow l', { x: 0.06, y: 0.08, z: 2.2 }, { x: -0.92, y: 0.43, z: 0 }, cyanMat);
        addBox('cyan side glow r', { x: 0.06, y: 0.08, z: 2.2 }, { x: 0.92, y: 0.43, z: 0 }, cyanMat);
      } else {
        addBox('hachi frame', { x: 2.06, y: 0.22, z: 3.45 }, { x: 0, y: 0.28, z: 0 }, blackMat);
        addBox('short hood', { x: 1.64, y: 0.22, z: 1.08 }, { x: 0, y: 0.5, z: 0.98 }, bodyMat);
        addBox('hatch rear', { x: 1.78, y: 0.38, z: 1.5 }, { x: 0, y: 0.56, z: -0.56 }, bodyMat);
        addBox('boxy roof', { x: 1.12, y: 0.44, z: 0.92 }, { x: 0, y: 0.96, z: -0.16 }, bodyMat);
        const wind = addBox('coupe windshield', { x: 1.0, y: 0.31, z: 0.54 }, { x: 0, y: 0.86, z: 0.42 }, glassMat);
        wind.rotation.x = 0.48;
        addBox('little drift wing', { x: 2.0, y: 0.07, z: 0.35 }, { x: 0, y: 0.92, z: -1.48 }, blackMat);
      }

      addBox('tail light', { x: 1.35, y: 0.08, z: 0.06 }, { x: 0, y: 0.48, z: -1.62 }, tailMat);
      addBox('left headlight', { x: 0.34, y: 0.08, z: 0.06 }, { x: -0.55, y: 0.52, z: 1.69 }, headMat);
      addBox('right headlight', { x: 0.34, y: 0.08, z: 0.06 }, { x: 0.55, y: 0.52, z: 1.69 }, headMat);

      [
        [0.98, 0.4, 1.1],
        [-0.98, 0.4, 1.1],
        [0.98, 0.4, -1.1],
        [-0.98, 0.4, -1.1]
      ].forEach(([x, y, z]) => {
        const tire = addCylinder('wheel', arch.id === 'urban_tank' ? 0.49 : 0.42, arch.id === 'urban_tank' ? 0.52 : 0.42, { x, y, z }, blackMat);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, arch.id === 'urban_tank' ? 0.54 : 0.44, 10), chromeMat);
        hub.rotateZ(Math.PI / 2);
        tire.add(hub);
      });

      group.rotation.y = garagePreviewYaw;
      group.position.y = -0.15;
      return group;
    }

    function renderGaragePreview(force = false) {
      if (!garagePreviewRenderer || !garagePreviewScene || !garagePreviewCamera) return;
      const previewEl = document.getElementById('garage-preview-model');
      if (!previewEl || (!force && state.activeScreen !== 'garage')) return;
      const rect = previewEl.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      garagePreviewRenderer.setSize(rect.width, rect.height, false);
      garagePreviewCamera.aspect = rect.width / rect.height;
      garagePreviewCamera.updateProjectionMatrix();
      // Horizontal pointer movement turns the car around the floor normal.
      // Pitch and roll stay fixed, including during touch drags.
      if (garagePreviewCar) {
        garagePreviewCar.rotation.set(0, garagePreviewYaw, 0);
        garagePreviewCar.position.y = 0;
      }
      if (garagePreviewShadow) garagePreviewShadow.rotation.y = garagePreviewYaw;
      if (nitroPreview && garagePreviewCar) {
        if (!garageNitroFlame) garageNitroFlame=createBoostFlame(.85,.18);
        if (garageNitroFlame.parent!==garagePreviewCar) {
          garagePreviewCar.add(garageNitroFlame);
          garageNitroFlame.position.set(0,.27,-2.5);
        }
        garageNitroFlame.visible=true;
        animateNitro(garageNitroFlame,performance.now()/1000);
      } else if (garageNitroFlame) garageNitroFlame.visible=false;
      renderNitroBloom(garagePreviewRenderer, garagePreviewScene, garagePreviewCamera, garagePreviewCar, nitroPreview && garageNitroFlame?.visible);
    }

    function resetCarToStart() {
      resetCircuitRun();
      const spawn=cityWorlds.get(state.selectedMap)?.spawn;
      const p = spawn ? new THREE.Vector3(spawn.x,0,spawn.z) : state.selectedMap === "training" ? new THREE.Vector3() : state.selectedMap === "bayside" ? new THREE.Vector3(0,0,-580) : trackCurve.getPointAt(0);
      const tang = trackCurve.getTangentAt(0).normalize();
      carGroup.position.copy(p);
      carGroup.position.y = roadSurfaceY + 0.04 * vehicleScale;
      carGroup.rotation.set(0, spawn ? spawn.yaw : state.selectedMap === "bayside" ? 0 : Math.atan2(tang.x, tang.z), 0);
      velocity.set(0, 0, 0);
      state.currentSpeed = 0;
      if (state.isGameRunning) {
        const offset = new THREE.Vector3(0,2.15*state.cameraZoom,-6.3*state.cameraZoom).applyQuaternion(carGroup.quaternion);
        camera.position.copy(carGroup.position).add(offset);
        camera.lookAt(carGroup.position.x,carGroup.position.y+.65*vehicleScale,carGroup.position.z);
      }
    }

    // --- Dynamic Physics Engine & Particles ---
    const velocity = new THREE.Vector3();
    const heading = new THREE.Vector3();
    const driftHeading = new THREE.Vector3();
    const targetVel = new THREE.Vector3();
    const nextPos = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();
    const cameraOffset = new THREE.Vector3();
    const targetCam = new THREE.Vector3();
    const headHeading = new THREE.Vector3();
    const wheelWorldL = new THREE.Vector3();
    const wheelWorldR = new THREE.Vector3();
    const tmpVec = new THREE.Vector3();
    // Runtime vectors and effect pools live outside the loop to avoid
    // per-frame garbage collection spikes during long drifts.
    const smokeParticles = [];
    const smokePool = [];
    const pGeo = new THREE.SphereGeometry(0.12, 4, 4);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xd1d5db, transparent: true, opacity: 0.6 });

    function getSmokeParticle() {
      const pooled = smokePool.pop();
      if (pooled) return pooled;
      const mesh = new THREE.Mesh(pGeo, pMat.clone());
      return {
        mesh,
        v: new THREE.Vector3(),
        life: 0
      };
    }

    function releaseSmokeParticle(p) {
      p.mesh.visible = false;
      scene.remove(p.mesh);
      smokePool.push(p);
    }

    function emitSmoke(pos) {
      if (smokeParticles.length > 42) releaseSmokeParticle(smokeParticles.shift());
      const p = getSmokeParticle();
      p.mesh.position.copy(pos);
      p.mesh.scale.set(1, 1, 1);
      p.mesh.material.opacity = 0.6;
      p.mesh.visible = true;
      p.v.set((Math.random() - 0.5) * 1.5, Math.random() * 1.0 + 0.5, (Math.random() - 0.5) * 1.5);
      p.life = 1.0;
      scene.add(p.mesh);
      smokeParticles.push(p);
    }

    // --- Dynamic Skidmark segment buffers ---
    const skidmarkSegments = [];
    const skidMaterial = new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.65 });
    const skidGeometry = new THREE.PlaneGeometry(0.4, 0.8);
    skidGeometry.rotateX(-Math.PI / 2);
    const skidPool = [];

    function getSkidmark() {
      const pooled = skidPool.pop();
      if (pooled) return pooled;
      return {
        m: new THREE.Mesh(skidGeometry, skidMaterial.clone()),
        life: 0
      };
    }

    function releaseSkidmark(sk) {
      sk.m.visible = false;
      scene.remove(sk.m);
      skidPool.push(sk);
    }

    function addSkidmark(leftWheelWorld, rightWheelWorld) {
      while (skidmarkSegments.length > 90) releaseSkidmark(skidmarkSegments.shift());
      const sk1 = getSkidmark();
      sk1.m.position.copy(leftWheelWorld);
      sk1.m.position.y = roadSurfaceY + 0.015;
      sk1.m.material.opacity = 0.65;
      sk1.m.visible = true;
      sk1.life = 1.0;
      scene.add(sk1.m);

      const sk2 = getSkidmark();
      sk2.m.position.copy(rightWheelWorld);
      sk2.m.position.y = roadSurfaceY + 0.015;
      sk2.m.material.opacity = 0.65;
      sk2.m.visible = true;
      sk2.life = 1.0;
      scene.add(sk2.m);

      skidmarkSegments.push(sk1, sk2);
    }

    // --- 4. User Interfaces & Dynamic DOM Binder ---
    // HUD writes are throttled and value-checked. Gameplay still updates every
    // frame, but the browser only repaints text when the text actually changes.
    function updateHUD(now, force = false) {
      if (!force && now - hudCache.lastUpdate < 66) return;
      hudCache.lastUpdate = now;
      if(state.selectedMap==='circuit'){
        const ms=Math.floor(circuitRun.elapsed*1000);
        document.getElementById('circuit-time').textContent=
          Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
        document.getElementById('circuit-progress').textContent='LAP '+circuitRun.lap+' · '+circuitRun.gate+'/8';
      }

      const speed = Math.floor(Math.abs(state.currentSpeed) * 230);
      const gear = `G${Math.max(1, Math.min(5, Math.floor(Math.abs(state.currentSpeed) * 4.2) + 1))}`;
      const turbo = state.turboLocked ? 'RECHARGING' : `${Math.floor(state.turboAmount)}%`;
      const turboWidth = `${state.turboAmount}%`;

      if (hudCache.speed !== speed) {
        ui.speed.innerText = speed;
        hudCache.speed = speed;
      }
      if (hudCache.gear !== gear) {
        ui.gear.innerText = gear;
        hudCache.gear = gear;
      }
      if (hudCache.turbo !== turbo) {
        ui.turboPercent.innerText = turbo;
        hudCache.turbo = turbo;
      }
      if (hudCache.turboWidth !== turboWidth) {
        ui.turboBar.style.width = turboWidth;
        hudCache.turboWidth = turboWidth;
      }
      if (hudCache.turboLocked !== state.turboLocked) {
        ui.turboBar.className = `h-full transition-all duration-75 ${state.turboLocked ? 'bg-neutral-500' : 'bg-cyan-300'}`;
        hudCache.turboLocked = state.turboLocked;
      }

    }

    function showScreen(screenId) {
      state.activeScreen = screenId;
      ui.overlay.classList.remove('hidden');
      syncRodSpaceReturn(screenId === 'main-menu');

      // Hide all screens
      ['screen-main-menu', 'screen-garage', 'screen-manual'].forEach(id => {
        document.getElementById(id).classList.add('hidden');
      });

      // Show target screen
      document.getElementById(`screen-${screenId}`).classList.remove('hidden');

      if (screenId !== 'garage') setNitroPreview(false);
      if (screenId === 'main-menu') {
        refreshMenuRecords();
        ui.hudLayer.classList.add('hidden');
        resetCarToStart();
      }
      if (screenId === 'garage') {
        showGaragePage(0);
        showGaragePart(0);
        state.garageIndex = state.selectedArchetypeIndex;
        updateGarageControls();
        renderGaragePreview(true);
        loadRx7Template();
      }
    }

    let rodSpaceReturnTimer = 0;
    const rodSpaceReturnButton = document.getElementById('rodspace-return');
    function resetRodSpaceReturn() {
      rodSpaceReturnButton.setAttribute('aria-pressed', 'false');
      rodSpaceReturnButton.setAttribute('aria-label', 'Activate return button. Click again within 3 seconds to return to Rod Space.');
      rodSpaceReturnButton.title = 'Click twice within 3 seconds to return to Rod Space';
    }
    function syncRodSpaceReturn(visible) {
      rodSpaceReturnButton.classList.toggle('hidden', !visible);
      window.clearTimeout(rodSpaceReturnTimer);
      resetRodSpaceReturn();
    }
    rodSpaceReturnButton.addEventListener('click', () => {
      if (rodSpaceReturnButton.getAttribute('aria-pressed') === 'true') {
        window.clearTimeout(rodSpaceReturnTimer);
        window.location.href = './';
        return;
      }
      rodSpaceReturnButton.setAttribute('aria-pressed', 'true');
      rodSpaceReturnButton.setAttribute('aria-label', 'Click again within 3 seconds to return to Rod Space.');
      rodSpaceReturnButton.title = 'Click again within 3 seconds to return to Rod Space';
      rodSpaceReturnTimer = window.setTimeout(resetRodSpaceReturn, 3000);
    });

    function showNotification(text) {
      ui.alertText.innerText = text;
      ui.alertBanner.classList.remove('hidden');
      setTimeout(() => {
        ui.alertBanner.classList.add('translate-y-0', 'opacity-100');
      }, 50);

      state.checkpointMsgTimer = 3.0;
    }

    function hideNotification() {
      ui.alertBanner.classList.remove('translate-y-0', 'opacity-100');
      setTimeout(() => {
        ui.alertBanner.classList.add('hidden');
      }, 300);
    }

    // Format Lap Time ms to MM:SS.CC
    function formatTime(ms) {
      if (ms === Infinity || ms === 0) return '--:--.--';
      const m = Math.floor(ms / 60000);
      const s = Math.floor((ms % 60000) / 1000);
      const c = Math.floor((ms % 1000) / 10);
      return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${c.toString().padStart(2, '0')}`;
    }

    function applyBrightness() {
      const level = state.brightness / 100;
      const day = ['training','builder','kaykit','circuit'].includes(state.selectedMap), bay = state.selectedMap === 'bayside';
      const district=Object.hasOwn(cityNames,state.selectedMap);
      ambient.intensity = (day ? 1.1 : bay ? .9 : district ? 1.05 : .65) * level; hemi.intensity = (day ? .8 : bay ? .85 : district ? .8 : .42) * level; sun.intensity = (day ? 1.3 : bay ? 1.4 : district ? 1 : .7) * level; sun.color.setHex(bay ? 0xffd5aa : 0xeaf3ff);
      scene.background.setHex(day ? 0xb8d5e8 : bay ? 0x7d9bac : bgColor); scene.fog.color.copy(scene.background); scene.fog.density = day || bay ? .00065 : district ? .00095 : .00165;
      document.getElementById('brightness').value = state.brightness;
      document.getElementById('brightness-value').textContent = `${state.brightness}%`;
    }
    document.getElementById('brightness').oninput = e => { state.brightness = Number(e.target.value); applyBrightness(); saveRecords(); };
    loadRecords();
    applyBrightness();
    refreshMenuRecords();

    const garagePageNames=['Specs','Customise'];
    const garageParts=[
      {key:'customCarColor',label:'Body top',finish:'mainFinish'},
      {key:'bottomColor',label:'Body bottom',finish:'bottomFinish'},
      {key:'roofColor',label:'Roof',finish:'roofFinish'},
      {key:'secondaryCarColor',label:'Details',finish:'accentFinish'},
      {key:'windowColor',label:'Windows',finish:'windowFinish'},
      {key:'nitroColor',label:'Nitro'}
    ];
    let garagePage=0, garagePart=0, nitroPreview=false;
    function showGaragePage(index) {
      garagePage=(index+garagePageNames.length)%garagePageNames.length;
      document.querySelectorAll('[data-garage-page]').forEach(page=>{
        page.hidden=Number(page.dataset.garagePage)!==garagePage;
      });
      document.getElementById('garage-page-name').textContent=garagePageNames[garagePage];
      document.getElementById('garage-page-count').textContent=String(garagePage+1).padStart(2,'0')+' / 02';
      if (garagePage===0) setNitroPreview(false);
    }
    function showGaragePart(index) {
      garagePart=(index+garageParts.length)%garageParts.length;
      const part=garageParts[garagePart];
      document.getElementById('garage-part-name').textContent=part.label;
      document.getElementById('garage-part-count').textContent=String(garagePart+1).padStart(2,'0')+' / 06';
      document.querySelectorAll('[data-colour-part]').forEach(group=>{
        group.hidden=group.dataset.colourPart!==part.key;
      });
      const finish=document.getElementById('part-finish');
      document.getElementById('part-finish-control').hidden=!part.finish;
      finish.replaceChildren();
      if (part.finish) {
        const choices=Object.keys(FINISHES);
        for (const key of choices) finish.add(new Option(FINISHES[key].label,key));
        finish.value=state[part.finish];
      }
      document.getElementById('nitro-controls').hidden=part.key!=='nitroColor';
      if (part.key!=='nitroColor') setNitroPreview(false);
      syncRGBControls();
    }
    document.getElementById('garage-page-prev').onclick=()=>showGaragePage(garagePage-1);
    document.getElementById('garage-page-next').onclick=()=>showGaragePage(garagePage+1);
    document.getElementById('garage-part-prev').onclick=()=>showGaragePart(garagePart-1);
    document.getElementById('garage-part-next').onclick=()=>showGaragePart(garagePart+1);
    document.getElementById('part-finish').onchange=e=>{
      const key=garageParts[garagePart].finish;
      if (key) { state[key]=e.target.value; updatePaintControls(); }
    };
    function syncNitroControls() {
      const index=NITRO_EFFECTS.findIndex(effect=>effect.id===state.nitroEffect);
      document.getElementById('nitro-effect-name').textContent=NITRO_EFFECTS[index].label;
      document.getElementById('nitro-effect-count').textContent=String(index+1).padStart(2,'0')+' / 05';
    }
    function cycleNitroEffect(delta) {
      const index=NITRO_EFFECTS.findIndex(effect=>effect.id===state.nitroEffect);
      state.nitroEffect=NITRO_EFFECTS[(index+delta+NITRO_EFFECTS.length)%NITRO_EFFECTS.length].id;
      updatePaintControls();
    }
    document.getElementById('nitro-effect-prev').onclick=()=>cycleNitroEffect(-1);
    document.getElementById('nitro-effect-next').onclick=()=>cycleNitroEffect(1);
    document.getElementById('nitro-preview').onclick=()=>setNitroPreview(!nitroPreview);
    function syncRGBControls() {
      for (const {key} of garageParts) {
        const color=state[key];
        const channels=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
        const hex=document.getElementById('rgb-hex-'+key);
        if (hex) { hex.textContent=color.toUpperCase(); hex.style.borderBottomColor=color; }
        for (let i=0;i<3;i++) {
          const slider=document.getElementById('rgb-'+key+'-'+i);
          if (slider) { slider.value=channels[i]; slider.nextElementSibling.textContent=channels[i]; }
        }
      }
    }
    const rgbControls=document.getElementById('rgb-controls');
    for (const {key,label} of garageParts) {
      const group=document.createElement('fieldset');
      group.className='rgb-group';
      group.dataset.colourPart=key;
      const legend=document.createElement('legend'); legend.textContent=label;
      const hex=document.createElement('span'); hex.id='rgb-hex-'+key; hex.className='rgb-hex';
      group.append(legend,hex);
      for (const [i,channel] of ['R','G','B'].entries()) {
        const row=document.createElement('label');
        const name=document.createElement('span'); name.textContent=channel;
        const slider=document.createElement('input'); slider.type='range'; slider.min=0; slider.max=255; slider.step=1;
        slider.id='rgb-'+key+'-'+i; slider.setAttribute('aria-label',label+' '+channel);
        const value=document.createElement('output');
        slider.oninput=()=>{
          const values=[0,1,2].map(n=>Number(document.getElementById('rgb-'+key+'-'+n).value));
          state[key]='#'+values.map(v=>v.toString(16).padStart(2,'0')).join('');
          updatePaintControls();
        };
        row.append(name,slider,value); group.append(row);
      }
      rgbControls.append(group);
    }
    function updatePaintControls() {
      syncRGBControls();
      syncNitroControls();
      document.getElementById('menu-car-color').style.backgroundColor=state.customCarColor;
      document.getElementById('menu-car-name').textContent=CAR_ARCHETYPES[state.selectedArchetypeIndex].name;
      document.getElementById('menu-car-desc').textContent=CAR_ARCHETYPES[state.selectedArchetypeIndex].description;
      paintRx7(carGroup); paintRx7(garagePreviewCar);
      updateUnderglowColour();
      exhaustFlames.forEach(flame=>styleNitro(flame,state.nitroColor,state.nitroEffect));
      if (garageNitroFlame) styleNitro(garageNitroFlame,state.nitroColor,state.nitroEffect);
      renderGaragePreview(true);
      saveRecords();
    }
    showGaragePage(0);
    showGaragePart(0);
    syncNitroControls();
    document.getElementById('zoom-sensitivity').oninput = (e) => {
      state.zoomSensitivity = Number(e.target.value);
      document.getElementById('zoom-sensitivity-val').innerText = `${state.zoomSensitivity.toFixed(2).replace(/\.?0+$/, '')}x`;
      saveRecords();
    };

    function updateGarageControls() {
      const arch=CAR_ARCHETYPES[state.garageIndex];
      document.getElementById('garage-car-name').textContent=arch.name;
      document.getElementById('garage-car-desc').textContent=arch.description;
      for(const [id,key] of [['speed','topSpeed'],['accel','acceleration'],['drift','driftHandling'],['stability','stability']]) document.getElementById('tune-'+id).value=arch[key];
      updateTuningLabels();
      document.getElementById('garage-index').textContent = String(state.garageIndex + 1).padStart(2,'0') + ' / ' + String(CAR_ARCHETYPES.length).padStart(2,'0');
      const unlocked = isCarUnlocked(state.garageIndex);
      document.getElementById('btn-save-garage').disabled = !unlocked;
      document.getElementById('btn-save-garage').textContent = unlocked ? 'EQUIP & SAVE' : 'LOCKED · REACH 750 KM/H';
      document.getElementById('garage-car-desc').textContent = unlocked && arch.unlockSpeed ? 'Speed challenge complete · infinite nitro.' : arch.description;
      updateGaragePreviewModel(arch,state.customCarColor);
      updatePaintControls();
    }
    function updateTuningLabels() {
      const arch=CAR_ARCHETYPES[state.garageIndex];
      document.getElementById('spec-speed-num').textContent=Math.round(arch.topSpeed*230)+' km/h';
      document.getElementById('spec-accel-num').textContent=Math.round(arch.acceleration/.035*100)+'%';
      document.getElementById('spec-drift-num').textContent=Math.round(arch.driftHandling*100)+'%';
      document.getElementById('spec-stability-num').textContent=arch.stability+' / 10';
    }
    for(const [id,key] of [['speed','topSpeed'],['accel','acceleration'],['drift','driftHandling'],['stability','stability']]) {
      document.getElementById('tune-'+id).oninput=e=>{CAR_ARCHETYPES[state.garageIndex][key]=Number(e.target.value);updateTuningLabels();saveRecords()};
    }

    // Screen navigation clicks
    document.getElementById('btn-goto-garage').onclick = () => showScreen('garage');
    document.getElementById('btn-goto-manual').onclick = () => showScreen('manual');
    document.getElementById('btn-garage-back').onclick = () => {
      // Sync configurations back to Lobby Card UI
      const arch = CAR_ARCHETYPES[state.selectedArchetypeIndex];
      document.getElementById('menu-car-name').innerText = arch.name;
      document.getElementById('menu-car-desc').innerText = arch.description;
      document.getElementById('menu-car-color').style.backgroundColor = state.customCarColor;
      showScreen('main-menu');
    };
    for (const [id,delta] of [['garage-prev',-1],['garage-next',1]]) {
      document.getElementById(id).onclick = () => {
        state.garageIndex = (state.garageIndex + delta + CAR_ARCHETYPES.length) % CAR_ARCHETYPES.length;
        garagePreviewYaw = -0.65;
        updateGarageControls();
      };
    }
    document.getElementById('btn-save-garage').onclick = () => {
      if (!isCarUnlocked(state.garageIndex)) return;
      state.selectedArchetypeIndex = state.garageIndex;
      rebuildCar(CAR_ARCHETYPES[state.selectedArchetypeIndex].id,state.customCarColor);
      saveRecords();
      document.getElementById('btn-garage-back').click();
    };
    document.getElementById('btn-manual-back').onclick = () => showScreen('main-menu');
    document.getElementById('btn-manual-ok').onclick = () => showScreen('main-menu');

    // Mute toggle click
    document.getElementById('mute-btn').onclick = (e) => {
      e.stopPropagation();
      const muted = audio.toggleMute();
      state.isMuted = muted;
      const button = document.getElementById('mute-btn');
      button.innerHTML = '<i class="w-4 h-4"></i>';
      button.setAttribute('aria-pressed', String(muted));
      const icon = button.querySelector('i');
      if (muted) {
        icon.setAttribute('data-lucide', 'volume-x');
        icon.className = 'w-4 h-4 text-red-500';
      } else {
        icon.setAttribute('data-lucide', 'volume-2');
        icon.className = 'w-4 h-4 text-emerald-400';
      }
      lucide.createIcons();
    };

    // Home back click
    document.getElementById('home-btn').onclick = () => {
      state.isGameRunning = false;
      document.getElementById('mobile-centre').style.visibility = 'hidden';
      document.getElementById('pause-overlay').classList.add('hidden');
      motionRequestId++;
      state.isPaused = false;
      clearInputs();
      saveRecords();
      audio.setDrifting(false);
      audio.stopEngine();
      showScreen('main-menu');
    };

    function resetRunPosition() {
      if (!state.isGameRunning) return;
      resetCarToStart();
      state.currentSpeed = 0;
      clearInputs();
      contactActive = false;
      state.turboAmount = Math.max(state.turboAmount, nitroReadyThreshold);
      state.turboLocked = false;
      showNotification("CAR RESET TO START LINE");
    }

    document.getElementById('reset-btn').onclick = (e) => {
      e.stopPropagation();
      resetRunPosition();
    };

    // Camera Switch click
    document.getElementById('cam-btn').onclick = () => {
      const modes = ['chase', 'cockpit', 'overhead'];
      const idx = (modes.indexOf(state.cameraMode) + 1) % modes.length;
      state.cameraMode = modes[idx];
    };

    function launchRun() {
      if (!cosmoReady) return;
      // Hide Lobby Screens overlay
      ui.overlay.classList.add('hidden');
      ui.hudLayer.classList.remove('hidden');
      syncRodSpaceReturn(false);

      // Setup vehicle match parameters
      const arch = CAR_ARCHETYPES[state.selectedArchetypeIndex];
      state.turboAmount = 100;
      state.turboLocked = false;
      state.infiniteNitro = arch.id === 'drift_king' && state.unlockedRX7;
      infiniteNitroButton.classList.toggle('hidden', !state.infiniteNitro);
      infiniteNitroButton.setAttribute('aria-pressed', String(state.infiniteNitro));
      infiniteNitroButton.classList.toggle('text-cyan-300', state.infiniteNitro);

      // Launch match
      clearInputs();
      state.isPaused = false;
      state.isGameRunning = true;
      document.getElementById('mobile-centre').style.visibility = 'visible';
      audio.startEngine();
      resetCarToStart();
      updateHUD(performance.now(), true);
      showNotification("FREE DRIFT STARTED");
    }
    document.getElementById('btn-start').onclick = () => {
      launchRun();
      if (isMobileDevice) {
        // Start immediately; Centre requests sensor permission from its own tap.
        void requestLongestSideLaunch();
        showNotification('TAP CENTRE WHEEL TO ENABLE AND CENTRE STEERING');
      }
    };

    // --- Key Event Listeners ---
    window.addEventListener('keydown', (e) => {
      const code = e.code || ({ ' ': 'Space', Shift: 'ShiftLeft' }[e.key] || (/^[a-z]$/i.test(e.key) ? `Key${e.key.toUpperCase()}` : e.key));
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (code === 'Escape' && !e.repeat) { togglePause(); return; }
      if (!state.isGameRunning || state.isPaused) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault();
      audio.startEngine();
      if (code === 'KeyW' || code === 'ArrowUp') state.keys.KeyW = true;
      if (code === 'KeyS' || code === 'ArrowDown') state.keys.KeyS = true;
      if (code === 'KeyA' || code === 'ArrowLeft') state.keys.KeyA = true;
      if (code === 'KeyD' || code === 'ArrowRight') state.keys.KeyD = true;
      if (code === 'Space') state.keys.Space = true;
      if (code === 'ShiftLeft' || code === 'ShiftRight') state.keys.ShiftLeft = true;
      if (code === 'KeyR' && !e.repeat) resetRunPosition();
      if (code === 'KeyC' && !e.repeat) document.getElementById('cam-btn').click();
      if (code === 'KeyM' && !e.repeat) document.getElementById('mute-btn').click();
    });

    window.addEventListener('keyup', (e) => {
      const code = e.code || ({ ' ': 'Space', Shift: 'ShiftLeft' }[e.key] || (/^[a-z]$/i.test(e.key) ? `Key${e.key.toUpperCase()}` : e.key));
      if (code === 'KeyW' || code === 'ArrowUp') state.keys.KeyW = false;
      if (code === 'KeyS' || code === 'ArrowDown') state.keys.KeyS = false;
      if (code === 'KeyA' || code === 'ArrowLeft') state.keys.KeyA = false;
      if (code === 'KeyD' || code === 'ArrowRight') state.keys.KeyD = false;
      if (code === 'Space') state.keys.Space = false;
      if (code === 'ShiftLeft' || code === 'ShiftRight') state.keys.ShiftLeft = false;
    });

    function clearInputs() {
      Object.keys(state.keys).forEach(key => state.keys[key] = false);
      Object.keys(touchState).forEach(key => touchState[key] = false);
      tiltState.steer = tiltState.target = 0;
      heldPointers.clear();
      ['touch-up', 'touch-down', 'touch-nitro'].forEach(id => document.getElementById(id).classList.remove('ring-2', 'ring-cyan-200'));
      pinchStartDistance = 0;
    }

    function togglePause(force) {
      if (!state.isGameRunning) return;
      if (force === false && isMobileDevice && !tiltState.calibrated) centreMotion();
      state.isPaused = typeof force === 'boolean' ? force : !state.isPaused;
      clearInputs();
      document.getElementById('pause-overlay').classList.toggle('hidden', !state.isPaused);
      if (state.isPaused) {
        audio.setDrifting(false);
        audio.stopEngine();
        saveRecords();
      } else {
        lastTime = performance.now();
        audio.startEngine();
      }
    }
    const infiniteNitroButton = document.getElementById('infinite-nitro-btn');
    infiniteNitroButton.onclick = () => {
      if (CAR_ARCHETYPES[state.selectedArchetypeIndex].id !== 'drift_king' || !state.unlockedRX7) return;
      state.infiniteNitro = !state.infiniteNitro;
      if (state.infiniteNitro) { state.turboAmount = 100; state.turboLocked = false; }
      infiniteNitroButton.setAttribute('aria-pressed', String(state.infiniteNitro));
      infiniteNitroButton.classList.toggle('text-cyan-300', state.infiniteNitro);
    };
    document.getElementById('pause-btn').onclick = () => togglePause();
    document.getElementById('resume-btn').onclick = () => togglePause(false);
    document.getElementById('pause-menu-btn').onclick = () => document.getElementById('home-btn').click();
    // Browser chrome and overlays can blur the window without hiding the game.
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { clearInputs(); togglePause(true); saveRecords(); }
    });

    // Mobile uses screen-relative gravity, not compass heading (alpha).
    // https://www.w3.org/TR/orientation-event/
    // W3C Rz(alpha) Rx(beta) Ry(gamma): the last row gives world-up in device axes.
    const touchState = { up: false, down: false, nitro: false };
    const heldPointers = new Map();
    const tiltState = { steer: 0, target: 0, neutral: 0, roll: 0, valid: false,
      listening: false, status: 'idle', lastSample: 0, screenAngle: null, calibrated: false, stableSince: 0 };
    let centrePending = false;
    let motionRequestId = 0;

    function screenAngle() {
      return Number.isFinite(screen.orientation?.angle) ? screen.orientation.angle : Number(window.orientation) || 0;
    }
    function readWheelPose(beta, gamma, angle) {
      if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return null;
      const b = beta * Math.PI / 180, g = gamma * Math.PI / 180, a = angle * Math.PI / 180;
      const upX = -Math.cos(b) * Math.sin(g), upY = Math.sin(b);
      const x = Math.cos(a) * upX - Math.sin(a) * upY;
      const y = Math.sin(a) * upX + Math.cos(a) * upY;
      const projection = Math.hypot(x, y);
      return { roll: Math.atan2(x, y) * 180 / Math.PI, pitch: Math.asin(Math.max(-1, Math.min(1, Math.cos(b) * Math.cos(g)))) * 180 / Math.PI, upright: projection > 0.12 };
    }
    function wheelSteering(roll, neutral) {
      const delta = ((roll - neutral + 540) % 360) - 180;
      const magnitude = Math.max(0, Math.abs(delta) - 3);
      return Math.sign(delta) * Math.min(1, magnitude / 29);
    }
    function updateTiltSteer(e) {
      const angle = screenAngle();
      const pose = readWheelPose(e.beta, e.gamma, angle);
      if (!pose) return;
      const now = performance.now();
      if (tiltState.screenAngle !== angle) {
        tiltState.screenAngle = angle;
        tiltState.calibrated = false;
        tiltState.stableSince = 0;
      }
      const landscape = getViewportSize().width > getViewportSize().height;
      tiltState.valid = landscape;
      tiltState.pitch = pose.pitch;
      tiltState.handbrake = tiltState.calibrated && pose.pitch - (tiltState.neutralPitch || 0) > 25;
      if (!tiltState.valid || Math.abs(pose.roll - tiltState.roll) > 2) tiltState.stableSince = now;
      if (pose.upright) tiltState.roll = pose.roll;
      tiltState.lastSample = now;
      tiltState.status = 'receiving';
      if (state.isGameRunning && !tiltState.calibrated && landscape) centreMotion();
      tiltState.target = tiltState.valid && tiltState.calibrated ? wheelSteering(tiltState.roll, tiltState.neutral) : 0;
      if (!tiltState.valid) tiltState.steer = 0;
      if (centrePending && landscape && centreMotion()) {
        centrePending = false;
        showNotification('STEERING CENTRED');
      }
    }
    function setMotionStatus(text) { showNotification(text); }
    async function enableTiltControls() {
      if (!isMobileDevice) return;
      const requestId = ++motionRequestId;
      if (!window.isSecureContext) { setMotionStatus('Motion requires HTTPS. Open the published HTTPS game on your phone; a computer’s local HTTP address cannot provide sensors.'); return; }
      if (typeof DeviceOrientationEvent === 'undefined') { setMotionStatus('This browser does not provide orientation sensors. Try Safari or Chrome on your device.'); return; }
      try {
        if (typeof DeviceOrientationEvent.requestPermission === 'function') {
          const permission = await DeviceOrientationEvent.requestPermission();
          if (permission !== 'granted') { setMotionStatus('Motion permission was denied. Allow Motion & Orientation for this site, then tap Centre Wheel.'); return; }
        }
        if (!tiltState.listening) {
          window.addEventListener('deviceorientation', updateTiltSteer, true);
          tiltState.listening = true;
        }
        tiltState.status = 'waiting';
        setMotionStatus('Waiting for sensors. Hold sideways at your preferred angle.');
        setTimeout(() => {
          if (requestId === motionRequestId && state.isGameRunning && performance.now() - tiltState.lastSample > 2500) setMotionStatus('No sensor readings received. Check this site’s motion permission and tap Centre Wheel again.');
        }, 3000);
      } catch (_) { setMotionStatus('Could not enable motion. Check this site’s permission, then try again.'); }
    }
    function centreMotion() {
      if (!tiltState.valid || performance.now() - tiltState.lastSample > 1500) return false;
      tiltState.neutral = tiltState.roll; tiltState.neutralPitch = tiltState.pitch || 0;
      tiltState.calibrated = true; tiltState.handbrake = false; tiltState.steer = tiltState.target = 0;
      return true;
    }
    document.getElementById('mobile-centre').onclick = () => {
      if (!state.isGameRunning) return;
      if (centreMotion()) { showNotification('STEERING CENTRED'); return; }
      centrePending = true;
      tiltState.calibrated = false;
      // iOS permission is invoked synchronously inside this button gesture.
      void enableTiltControls();
    };
    function mapTouch(elId, field) {
      const el = document.getElementById(elId);
      el.addEventListener('pointerdown', e => {
        if (!state.isGameRunning || state.isPaused) return;
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        heldPointers.set(e.pointerId, field);
        touchState[field] = true;
        el.classList.add('ring-2', 'ring-cyan-200');
        audio.startEngine();
      });
      const release = e => {
        heldPointers.delete(e.pointerId);
        touchState[field] = [...heldPointers.values()].includes(field);
        if (!touchState[field]) el.classList.remove('ring-2', 'ring-cyan-200');
      };
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => el.addEventListener(type, release));
      el.addEventListener('contextmenu', e => e.preventDefault());
    }
    mapTouch('touch-up', 'up'); mapTouch('touch-down', 'down'); mapTouch('touch-nitro', 'nitro');
    document.getElementById('touch-controls').classList.toggle('hidden', !isMobileDevice);
    if (isMobileDevice) document.getElementById('touch-controls').classList.remove('md:hidden');

    let pinchStartDistance = 0;
    let pinchStartZoom = 1;

    function clampCameraZoom(value) {
      return THREE.MathUtils.clamp(value, 0.34, 4.4);
    }

    function getTouchDistance(touches) {
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.hypot(dx, dy);
    }

    window.addEventListener('wheel', (e) => {
      if (!state.isGameRunning) return;
      e.preventDefault();
      state.cameraZoom = clampCameraZoom(state.cameraZoom + e.deltaY * 0.003 * state.zoomSensitivity);
    }, { passive: false });

    canvas.addEventListener('touchstart', (e) => {
      if (state.isGameRunning && !state.isPaused && e.touches.length === 2 && [...e.touches].every(t => t.target === canvas)) {
        pinchStartDistance = getTouchDistance(e.touches);
        pinchStartZoom = state.cameraZoom;
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      if (state.isGameRunning && !state.isPaused && e.touches.length === 2 && [...e.touches].every(t => t.target === canvas) && pinchStartDistance > 0) {
        e.preventDefault();
        const currentDistance = getTouchDistance(e.touches);
        if (currentDistance > 0) {
          state.cameraZoom = clampCameraZoom(pinchStartZoom * Math.pow(currentDistance / pinchStartDistance, 1 + 0.65 * state.zoomSensitivity));
        }
      }
    }, { passive: false });

    canvas.addEventListener('touchend', (e) => {
      if (e.touches.length < 2) pinchStartDistance = 0;
    }, { passive: false });

    canvas.addEventListener('touchcancel', () => { pinchStartDistance = 0; });

    // --- 5. Main Game Loop Frame Updates ---
    // Loop order: read input, update physics, resolve collisions, update
    // effects/HUD, then move the camera and render.

    const visibilityOverlay=document.getElementById('visibility-debug');
    let debugVisible=false,debugNext=0;
    function toggleVisibilityDebug(){
      debugVisible=!debugVisible;visibilityOverlay.hidden=!debugVisible;debugNext=0;
    }
    window.addEventListener('keydown',e=>{
      if(e.code==='F3'&&!e.repeat){e.preventDefault();toggleVisibilityDebug();}
    });
    document.getElementById('visibility-toggle').addEventListener('click',toggleVisibilityDebug);
    let runTime = 0;
    let lastTime = performance.now();

    function loop(now) {
      requestAnimationFrame(loop);

      const frameMs=Math.max(0,now-lastTime);
      const dt = Math.min(0.05, frameMs / 1000);
      lastTime = now;
      if (isMobileDevice && state.isGameRunning && !state.isPaused) {
        const size = getViewportSize();
        if (size.height > size.width || !tiltState.calibrated || performance.now() - tiltState.lastSample > 1500) {
          tiltState.target = tiltState.steer = 0;
          tiltState.valid = false; tiltState.handbrake = false;
        }
        tiltState.steer = THREE.MathUtils.lerp(tiltState.steer, tiltState.valid ? tiltState.target : 0, 1 - Math.exp(-dt * 12));
      }
      if (state.isPaused) return;
      const frameScale = dt * 60;
      const smooth = (amount) => 1 - Math.pow(1 - amount, frameScale);

      const arch = CAR_ARCHETYPES[state.selectedArchetypeIndex];

      // Keyboard or Touch mappings combined
      const handbrake = isMobileDevice && tiltState.handbrake;
      const isFwd = !handbrake && (state.keys.KeyW || (touchState.up && tiltState.valid));
      const isBwd = state.keys.KeyS || (touchState.down && tiltState.valid);
      const isL = state.keys.KeyA;
      const isR = state.keys.KeyD;
      const wantsTurbo = state.keys.Space || touchState.nitro;
      if (state.infiniteNitro) { state.turboAmount = 100; state.turboLocked = false; }
      if (state.turboLocked && state.turboAmount >= nitroReadyThreshold) state.turboLocked = false;
      const isTurbo = !handbrake && !isBwd && wantsTurbo && !state.turboLocked && state.turboAmount > 0 && (isFwd || state.currentSpeed > 0.05);

      // 1. CAR PHYSICS & ENGINE LOOP
      if (state.isGameRunning) {
        const previousYaw = carGroup.rotation.y;
        runTime += dt;
        // Drive acceleration
        if (handbrake) {
          state.currentSpeed *= Math.exp(-dt * 9); velocity.multiplyScalar(Math.exp(-dt * 9));
          if (Math.abs(state.currentSpeed) < 0.005) { state.currentSpeed = 0; velocity.set(0, 0, 0); }
        } else if (isBwd) {
          const braking = state.currentSpeed > 0;
          state.currentSpeed = Math.max(-0.075, state.currentSpeed - arch.acceleration * (braking ? 0.45 : 0.035) * frameScale);
        } else {
          state.currentSpeed = advanceEngineSpeed(state.currentSpeed,arch,isTurbo,isFwd,frameScale,state.infiniteNitro);
        }

        // Steer angle wheels pivot
        const turnRadius = Math.min(Math.abs(state.currentSpeed) * 4.9, 1);
        const isShift = state.keys.ShiftLeft || state.currentSpeed > 0.3; // automatic sliding at speed
        const steerFactor = 0.058 * arch.driftHandling * turnRadius * (isShift ? 2.05 : 1.1);

        let keyboardSteer = (isL ? 1 : 0) - (isR ? 1 : 0);
        if (state.currentSpeed < -0.03) keyboardSteer *= -1;
        const tiltSteer = isMobileDevice ? tiltState.steer * (state.currentSpeed < -0.03 ? -1 : 1) : 0;
        const steerInput = THREE.MathUtils.clamp(keyboardSteer + tiltSteer, -1, 1);
        carGroup.rotation.y += steerFactor * steerInput * frameScale;
        const driftLean = THREE.MathUtils.clamp(steerInput * Math.abs(state.currentSpeed) * -0.09, -0.08, 0.08);


        // Steer front wheel rotation mesh simulation
        if (carWheels.length >= 2) {
          const targetAngle = steerInput * 0.35;
          carWheels[0].parent.rotation.y = THREE.MathUtils.lerp(carWheels[0].parent.rotation.y, targetAngle, 0.2);
          carWheels[1].parent.rotation.y = THREE.MathUtils.lerp(carWheels[1].parent.rotation.y, targetAngle, 0.2);
        }

        // Spin wheels based on physical speed
        carWheels.forEach(w => w.rotation.x += state.currentSpeed * 2.5);

        // Exhaust turbo fire
        exhaustFlames.forEach(flame=>{
          flame.visible=isTurbo;
          if (isTurbo) {
            animateNitro(flame,runTime);
            const pulse = Math.sin(runTime * 34) * 0.5 + Math.sin(runTime * 19) * 0.5;
            const width = 0.96 + pulse * 0.08;
            flame.scale.set(width, 0.96 + pulse * 0.1, width);
            flame.rotation.z = Math.sin(runTime * 13) * 0.025;
          } else {
            flame.rotation.z = 0;
          }
        });

        // 2. SLIP-ANGLE & DRIFT DETECTOR
        heading.set(Math.sin(carGroup.rotation.y), 0, Math.cos(carGroup.rotation.y));
        targetVel.copy(heading).multiplyScalar(state.currentSpeed);

        const slip = (0.042 + (1 - Math.min(arch.driftHandling, 1)) * 0.052) * (.65 + arch.stability * .075);
        velocity.lerp(targetVel, smooth(isShift ? slip * 0.42 : slip));

        const movingForward = state.currentSpeed >= 0;
        driftHeading.copy(heading);
        if (!movingForward) driftHeading.multiplyScalar(-1);
        const slipDiff = velocity.lengthSq() > 0.0001 ? velocity.angleTo(driftHeading) : 0;
        const speedKmh = Math.floor(Math.abs(state.currentSpeed) * 230);
        if (speedKmh >= 750 && !state.unlockedRX7) {
          state.unlockedRX7 = true;
          saveRecords();
          showNotification('VEILSIDE RX-7 UNLOCKED — INFINITE NITRO');
        }
        const isDrifting = slipDiff > 0.16 && speedKmh > 20;

        if (isDrifting) {
          audio.setDrifting(true, slipDiff * 2);

          // Emit smokes
          if (carWheels.length >= 4) {
            wheelWorldL.copy(carWheels[2].parent.position).applyMatrix4(carGroup.matrixWorld);
            wheelWorldR.copy(carWheels[3].parent.position).applyMatrix4(carGroup.matrixWorld);
            wheelWorldL.y = wheelWorldR.y = roadSurfaceY + 0.06;
            if (Math.random() > 0.16) {
              emitSmoke(wheelWorldL);
              emitSmoke(wheelWorldR);
            }
            if (Math.random() > 0.22) {
              addSkidmark(wheelWorldL, wheelWorldR);
            }
          }

          // Drifting helps recharge nitro, but not while actively burning it.
          if (!isTurbo) state.turboAmount = Math.min(100, state.turboAmount + dt * 10);

        } else {
          audio.setDrifting(false);
        }

        // Use turbo
        if (isTurbo) {
          if (!state.infiniteNitro) state.turboAmount = Math.max(0, state.turboAmount - dt * nitroDrainRate);
          if (state.turboAmount <= 0) state.turboLocked = true;
          if (Math.random() > 0.65) audio.playBoost();
        } else {
          state.turboAmount = Math.min(100, state.turboAmount + dt * nitroRechargeRate);
        }

        // Reject rotation into geometry, then remove only blocked movement.
        if (findCarCollision(carGroup.position.x, carGroup.position.z, carGroup.rotation.y)) carGroup.rotation.y = previousYaw;
        const motion = slideWallMotion(carGroup.position.x, carGroup.position.z,
          velocity.x, velocity.z, frameScale * drivingDistanceScale, carGroup.rotation.y,
          findCarCollision, contactNormal);
        nextPos.set(motion.x, carGroup.position.y, motion.z);
        if (motion.crash) {
          triggerCrashReset();
          nextPos.copy(carGroup.position);
        } else if (motion.hit) {
          velocity.set(motion.vx,0,motion.vz);
          const direction=Math.sign(state.currentSpeed)||1;
          state.currentSpeed=direction*velocity.length();
          if (!contactActive) {
            audio.setDrifting(false);
            playImpactSound();
          }
          // Let a glancing car straighten into the slide rather than repeatedly
          // forcing its nose into the same wall. Never rotate through geometry.
          if(motion.grazing && velocity.lengthSq()>.0001){
            const targetYaw=Math.atan2(velocity.x*direction,velocity.z*direction);
            const delta=Math.atan2(Math.sin(targetYaw-carGroup.rotation.y),Math.cos(targetYaw-carGroup.rotation.y));
            const candidateYaw=carGroup.rotation.y+delta*smooth(.28);
            if(!findCarCollision(motion.x,motion.z,candidateYaw)) carGroup.rotation.y=candidateYaw;
          }
          contactActive = true;
          lastContactTime = runTime;
        } else if (runTime - lastContactTime > 0.25) contactActive = false;

        if(state.selectedMap==='circuit' && !motion.hit) {
          updateCircuitRun(carGroup.position,nextPos,dt);
        }
        carGroup.position.copy(nextPos);
        // Support each wheel on the road or curb. The difference across the axles
        // tilts the body as it climbs, while steering and sliding stay on the XZ plane.
        const heightAt=cityWorlds.get(state.selectedMap)?.heightAt;
        let terrainRoll=0, terrainPitch=0, terrainHeight=0;
        if(heightAt) {
          const yaw=carGroup.rotation.y, c=Math.cos(yaw), s=Math.sin(yaw);
          const halfWidth=(carFootprint.max.x-carFootprint.min.x)*0.38;
          const halfLength=(carFootprint.max.z-carFootprint.min.z)*0.34;
          const sample=(lx,lz)=>heightAt(carGroup.position.x+c*lx+s*lz,carGroup.position.z-s*lx+c*lz);
          const fl=sample(-halfWidth,halfLength), fr=sample(halfWidth,halfLength);
          const rl=sample(-halfWidth,-halfLength), rr=sample(halfWidth,-halfLength);
          terrainHeight=(fl+fr+rl+rr)/4;
          terrainRoll=Math.atan2((fr+rr-fl-rl)/2,2*halfWidth);
          terrainPitch=-Math.atan2((fl+fr-rl-rr)/2,2*halfLength);
        }
        carGroup.position.y=roadSurfaceY+0.04*vehicleScale+terrainHeight;
        carGroup.rotation.x=THREE.MathUtils.lerp(carGroup.rotation.x,terrainPitch,smooth(0.28));
        carGroup.rotation.z=THREE.MathUtils.lerp(carGroup.rotation.z,terrainRoll+driftLean,smooth(0.28));

        // Style zones reward committing to a drift through marked neon strips.
        styleZones.forEach(zone => {
          zone.cooldown = Math.max(0, zone.cooldown - dt);
          zone.mesh.material.opacity = zone.cooldown > 0 ? 0.14 : 0.42 + Math.sin(now * 0.006) * 0.08;
        });

        // Pickups use ground-plane distance so bobbing never changes reach.
        collectibles.forEach(col => {
          if (col.map !== state.selectedMap) return;
          const inView = Math.hypot(carGroup.position.x-col.mesh.position.x,carGroup.position.z-col.mesh.position.z) < (isMobileDevice ? 170 : 230);
          col.mesh.visible = inView && !col.collected;
          col.ring.visible = inView;
          if (col.collected) {
            col.respawnRemaining = Math.max(0, col.respawnRemaining - dt);
            const respawnSeconds=(col.map==='training'?30000:nitroBottleRespawnMs)/1000;
            col.ring.material.opacity = 0.05 + 0.15 * (1 - col.respawnRemaining / respawnSeconds);
            if (col.respawnRemaining > 0) return;
            col.collected = false;
            col.mesh.visible = inView;
          }
          if (!inView) return;
          col.mesh.rotation.y += dt * 1.15;
          col.mesh.position.y = 1.05 + Math.sin(runTime * 2.4 + col.phase) * 0.3;
          col.ring.material.opacity = 0.28 + Math.sin(runTime * 2.4 + col.phase) * 0.08;
          const dx = carGroup.position.x - col.mesh.position.x;
          const dz = carGroup.position.z - col.mesh.position.z;
          if (dx * dx + dz * dz < nitroPickupRadius * nitroPickupRadius && state.turboAmount < 98) {
            col.collected = true;
            col.respawnRemaining = (col.map==='training'?30000:nitroBottleRespawnMs) / 1000;
            col.mesh.visible = false;
            audio.playCollect();
            state.turboAmount = 100;
            state.turboLocked = false;
            showNotification("NITRO REFILLED — FULL TANK");
          }
        });

        // Obstacle cones physics
        obstacles.forEach(o => {
          if (state.selectedMap !== "tokyo") return;
          if (!o.hit && !o.settled && colliderOverlapsCar({ type: 'circle', x: o.mesh.position.x, z: o.mesh.position.z, radius: 0.35 }, carGroup.position.x, carGroup.position.z, carGroup.rotation.y)) {
            // hit cone
            o.hit = true;
            playImpactSound();
            const headingAngle = Math.atan2(o.mesh.position.z - carGroup.position.z, o.mesh.position.x - carGroup.position.x);
            o.velocity.set(Math.cos(headingAngle) * 20, 8, Math.sin(headingAngle) * 20);
          }

          if (o.hit && !o.settled) {
            o.mesh.position.addScaledVector(o.velocity, dt);
            o.velocity.y -= 18 * dt; // gravity
            o.mesh.rotation.x += 0.1;
            o.mesh.rotation.y += 0.05;

            if (o.mesh.position.y <= roadSurfaceY) {
              o.mesh.position.y = roadSurfaceY;
              o.velocity.set(0, 0, 0);
              o.settled = true;
            }
          }
        });

        // Decay alerts
        if (state.checkpointMsgTimer > 0) {
          state.checkpointMsgTimer -= dt;
          if (state.checkpointMsgTimer <= 0) hideNotification();
        }

        // Live HUD panels update
        updateHUD(now);
      }

      // 2. MAIN MENU IDLE SPIN CAM OR CAR UPDATE
      if (!state.isGameRunning) {
        carGroup.rotation.y += 0.005;
        carWheels.forEach(w => w.rotation.x += 0.01);

        // Orbital camera spin
        camera.position.set(carGroup.position.x+12*Math.cos(now*.0003),carGroup.position.y+4.2,carGroup.position.z+12*Math.sin(now*.0003));
        camera.lookAt(carGroup.position.x,carGroup.position.y+.5,carGroup.position.z);
      } else {
        // Update Chase/Cockpit following mode camera
        lookTarget.copy(carGroup.position);
        lookTarget.y += 0.65 * vehicleScale;
        const cameraZoom = state.cameraZoom;
        const speedFov = 60 + Math.min(13, Math.abs(state.currentSpeed) * 10);
        const nextFov = THREE.MathUtils.lerp(camera.fov, speedFov, smooth(0.05));
        if (Math.abs(nextFov - camera.fov) > 0.01) { camera.fov = nextFov; camera.updateProjectionMatrix(); }

        if (state.cameraMode === 'chase') {
          cameraOffset.set(0, 2.15 * cameraZoom, -6.3 * cameraZoom).applyQuaternion(carGroup.quaternion);
          targetCam.copy(carGroup.position).add(cameraOffset);
          camera.position.lerp(targetCam, smooth(0.12));
          camera.lookAt(lookTarget);
        } else if (state.cameraMode === 'cockpit') {
          cameraOffset.set(0, 1.18 * arch.scale.y * vehicleScale, 0.6 * arch.scale.z * vehicleScale).applyQuaternion(carGroup.quaternion);
          camera.position.copy(carGroup.position).add(cameraOffset);
          headHeading.set(0, 0, 10).applyQuaternion(carGroup.quaternion);
          tmpVec.copy(camera.position).add(headHeading);
          camera.lookAt(tmpVec);
        } else {
          // Overhead Mode
          cameraOffset.set(0, 30 * cameraZoom, -2.4 * cameraZoom).applyQuaternion(carGroup.quaternion);
          targetCam.copy(carGroup.position).add(cameraOffset);
          camera.position.lerp(targetCam, smooth(0.1));
          camera.lookAt(lookTarget);
        }
      }

      // 3. RENDER AND WIND PARTICLES ANIMATE
      const sakuraPos = sakuraGeometry.attributes.position.array;
      for (let i = 0; i < sakuraCount * 3; i += 3) {
        sakuraPos[i] += dt * 8; // drift speed
        sakuraPos[i + 1] -= dt * 2; // slow fall
        sakuraPos[i + 2] += dt * 3;

        if (sakuraPos[i + 1] < 0) {
          sakuraPos[i] = carGroup.position.x + (Math.random() - 0.5) * 160;
          sakuraPos[i + 1] = 15;
          sakuraPos[i + 2] = carGroup.position.z + (Math.random() - 0.5) * 160;
        }
      }
      sakuraGeometry.attributes.position.needsUpdate = true;

      if (crashBurstLife > 0) {
        crashBurstLife = Math.max(0, crashBurstLife - dt);
        const age = 1 - crashBurstLife / 0.32;
        crashBurst.scale.setScalar(0.35 + age * 5.2);
        crashBurst.material.opacity = crashBurstLife / 0.32 * 0.92;
        if (crashBurstLife === 0) crashBurst.visible = false;
      }

      // Animate smoke particles life
      for (let i = smokeParticles.length - 1; i >= 0; i--) {
        const p = smokeParticles[i];
        p.mesh.position.addScaledVector(p.v, dt);
        p.life -= dt * 1.5;
        p.mesh.scale.set(p.life, p.life, p.life);
        p.mesh.material.opacity = p.life * 0.6;

        if (p.life <= 0) {
          releaseSmokeParticle(p);
          smokeParticles.splice(i, 1);
        }
      }

      // Skidmarks trails life decay
      for (let i = skidmarkSegments.length - 1; i >= 0; i--) {
        const sk = skidmarkSegments[i];
        sk.life -= dt * 0.1; // decay slowly
        sk.m.material.opacity = sk.life * 0.65;
        if (sk.life <= 0) {
          releaseSkidmark(sk);
          skidmarkSegments.splice(i, 1);
        }
      }

      // Update synth volumes based on live speed
      if (state.isGameRunning) {
        const absoluteFraction = Math.abs(state.currentSpeed) / (arch.topSpeed * 1.3);
        audio.updateEngine(absoluteFraction, isTurbo);
      }

      drawMinimap(now);
      renderGaragePreview();
      const visibilityStats=visibility.update(camera,state.selectedMap,state.currentSpeed,now/1000);
      renderer.info.reset();
      const renderMain=()=>renderNitroBloom(renderer, scene, camera, carGroup, state.isGameRunning && exhaustFlames.some(flame => flame.visible));
      if(renderer.shadowMap.enabled)visibility.withFullScene(state.selectedMap,renderMain);
      else renderMain();
      if(debugVisible && now>=debugNext){
        debugNext=now+250;
        visibilityOverlay.textContent='Draw calls '+renderer.info.render.calls+' · Static batches '+visibilityStats.batches+
          '\nVisible '+visibilityStats.visible+' · Culled '+visibilityStats.culled+' (static instances)'+
          '\nFrame '+frameMs.toFixed(1)+' ms';
      }
    }

    const minimap = document.getElementById('minimap'), mini = minimap.getContext('2d');
    const miniBase = document.createElement('canvas'); miniBase.width = miniBase.height = 320;
    const baseMap = miniBase.getContext('2d');
    baseMap.fillStyle = '#0a101b'; baseMap.fillRect(0, 0, 320, 320);
    baseMap.save(); baseMap.translate(160, 160); baseMap.scale(0.31, 0.31);
    baseMap.drawImage(surfaceCanvas, -worldRadius, -worldRadius, worldRadius * 2, worldRadius * 2);
    baseMap.fillStyle = '#b8c2cc';
    citySummary.buildings.forEach(b => baseMap.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d));
    baseMap.fillStyle = '#446d52'; citySummary.parks.forEach(p => baseMap.fillRect(p.x - 21, p.z - 21, 42, 42));
    baseMap.fillStyle = '#111923'; citySummary.parkingLots.forEach(p => baseMap.fillRect(p.x - 22, p.z - 22, 44, 44));
    baseMap.fillStyle = '#f08062'; baseMap.beginPath(); baseMap.arc(0, 0, 16, 0, Math.PI * 2); baseMap.fill(); baseMap.restore();
    const bayMini=document.createElement('canvas');bayMini.width=bayMini.height=320;
    const bm=bayMini.getContext('2d');bm.fillStyle='#264b62';bm.fillRect(0,0,320,320);bm.drawImage(bayside.surfaceCanvas,0,0,320,320);
    bm.save();bm.translate(160,160);bm.scale(320/1520,320/1520);bm.fillStyle='#cad2d5';bayside.buildings.forEach(b=>bm.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d));bm.restore();
    let lastMinimapFrame = 0;
    function drawMinimap(now) {
      if (isMobileDevice || !state.isGameRunning || now - lastMinimapFrame < 80) return;
      const district=cityWorlds.get(state.selectedMap);
      lastMinimapFrame = now; mini.clearRect(0, 0, 320, 320); if (district) mini.drawImage(district.mini,0,0); else if (state.selectedMap === "bayside") mini.drawImage(bayMini,0,0); else if (state.selectedMap === "tokyo") mini.drawImage(miniBase, 0, 0); else { mini.fillStyle = "#ddd9cd"; mini.fillRect(0, 0, 320, 320); mini.beginPath(); mini.arc(160, 160, 439 * 0.31, 0, Math.PI * 2); mini.strokeStyle = "#35383a"; mini.lineWidth = 22 * 0.31; mini.stroke(); }
      mini.fillStyle = '#ffffff'; mini.font = 'bold 22px sans-serif'; mini.textAlign = 'center'; mini.fillText('N', 160, 23);
      const mapScale=district ? 160/district.radius : state.selectedMap === "bayside" ? 320/1520 : .31;
      mini.save(); mini.translate(160 + carGroup.position.x * mapScale, 160 + carGroup.position.z * mapScale); mini.rotate(-carGroup.rotation.y);
      mini.beginPath(); mini.moveTo(0, 10); mini.lineTo(-7, -7); mini.lineTo(0, -3); mini.lineTo(7, -7); mini.closePath(); mini.fillStyle = '#67e8f9'; mini.strokeStyle = '#000'; mini.lineWidth = 2; mini.fill(); mini.stroke(); mini.restore();
    }

    function applyMap() {
      const city=state.selectedMap==='tokyo',training=state.selectedMap==='training';
      document.getElementById('circuit-hud').classList.toggle('hidden',state.selectedMap!=='circuit');
      tokyoMeshes.forEach(mesh=>{mesh.visible=city});
      trainingGround.visible=trainingEdge.visible=practiceScenery.visible=training;
      bayside.group.visible=state.selectedMap==='bayside';
      for(const [id,world] of cityWorlds) world.group.visible=state.selectedMap===id;
      applyBrightness();sakuraSystem.visible=city;
      collectibles.forEach(c=>{c.mesh.visible=c.map===state.selectedMap&&!c.collected;c.ring.visible=c.map===state.selectedMap});
      obstacles.forEach(o=>{o.mesh.visible=city});
      document.getElementById('change-map').value=state.selectedMap;
      document.getElementById('district-kicker').textContent=cityNames[state.selectedMap] ||
        ({bayside:'BAYSIDE WATERFRONT',tokyo:'SHUTO LOOP',training:'PRACTICE CIRCUIT'}[state.selectedMap]);
      resetCarToStart();
    }
    const mapPicker=document.getElementById('change-map'), mapStatus=document.getElementById('map-status');
    mapPicker.onchange=async()=>{
      const id=mapPicker.value;
      if(id===state.selectedMap)return;
      if(Object.hasOwn(cityNames,id) && !cityWorlds.has(id)){
        const startButton=document.getElementById('btn-start');
        mapPicker.disabled=true;startButton.disabled=true;mapStatus.textContent='Loading '+cityNames[id]+'…';
        try {
          const world=await getCityWorld(id,roadSurfaceY);
          const miniCanvas=document.createElement('canvas');miniCanvas.width=miniCanvas.height=320;
          const ctx=miniCanvas.getContext('2d');ctx.drawImage(world.canvas,0,0,320,320);
          ctx.translate(160,160);ctx.scale(160/world.radius,160/world.radius);ctx.fillStyle='#c2c9c4';
          for(const c of world.colliders)if(c.type==='box')ctx.fillRect(c.minX,c.minZ,c.maxX-c.minX,c.maxZ-c.minZ);
          world.mini=miniCanvas;scene.add(world.group);visibility.registerWorld(world.group,id);cityWorlds.set(id,world);
          const bottles=world.bottles || Array.from({length:7},(_,i)=>({x:0,z:-270+i*90,rotation:0,map:id}));
          bottles.forEach(addBottle);
        } catch(e) {
          console.error('District load failed',id,e);mapStatus.textContent='Could not load district. Try again.';
          mapPicker.value=state.selectedMap;mapPicker.disabled=false;startButton.disabled=false;return;
        }
        mapPicker.disabled=false;startButton.disabled=false;
      }
      state.selectedMap=id;mapStatus.textContent='';applyMap();
    };
    // --- 6. Initialization Entry Point ---
    rebuildCar(CAR_ARCHETYPES[state.selectedArchetypeIndex].id, state.customCarColor);
    const startRunButton = document.getElementById('btn-start');
    startRunButton.disabled = true;
    document.getElementById('map-status').textContent = 'Loading 12 Cosmo vehicles…';
    loadCosmoCars().then(() => {
      cosmoReady = true;
      rebuildCar(CAR_ARCHETYPES[state.selectedArchetypeIndex].id,state.customCarColor);
      updateGarageControls();
      startRunButton.disabled = false;
      document.getElementById('map-status').textContent = '';
    }).catch(error => {
      console.error('Cosmo vehicle loading failed',error);
      document.getElementById('map-status').textContent = 'Vehicle files could not load. Reload to retry.';
    });
    rx7TemplateReady.then(model=>{
      if(!model || !carGroup.parent) return;
      rx7Template=model;
      rebuildCar(CAR_ARCHETYPES[state.selectedArchetypeIndex].id,state.customCarColor);
      updateGarageControls();
      renderGaragePreview(true);
    });
    updateGarageControls();
    applyMap();
    showScreen('main-menu');
    if (window.requestIdleCallback) window.requestIdleCallback(loadRx7Template, { timeout: 2500 });
    else window.setTimeout(loadRx7Template, 1000);
    lucide.createIcons();

    // Start request animation frame loop
    requestAnimationFrame(loop);
