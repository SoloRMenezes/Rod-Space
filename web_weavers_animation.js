(function (root) {
  'use strict';

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const movementClips = new Set(['Walk', 'Run', 'Wall_Crawl', 'Wall_Run']);
  const airClips = new Set(['Jump_Air', 'Air_Fall', 'Air_Glide', 'Air_Glide_Deploy',
    'Air_Glide_Dive', 'Air_Glide_Brake', 'Air_Glide_Left', 'Air_Glide_Right']);
  const wallClips = new Set(['Wall_Cling', 'Wall_Crawl', 'Wall_Run']);
  const swingClips = new Set(['Swing_Attach', 'Swing_Pump', 'Swing_Hang', 'Swing_Release']);

  function isLandingTransition(state, touchingGround) {
    return touchingGround && state === 'air';
  }

  function chooseClip(s) {
    if (s.state === 'ground') {
      if (s.recovering) return 'Air_Flip';
      if (s.chargingJump) return 'Jump_Takeoff';
      if (s.landing) return 'Jump_Land';
      if (!s.moving) return 'Idle';
      return s.running || s.flatSpeed >= 8.5 ? 'Run' : 'Walk';
    }
    if (s.state === 'climb') {
      if (!s.moving && !s.autoWallRun) return 'Wall_Cling';
      return s.running || s.autoWallRun ? 'Wall_Run' : 'Wall_Crawl';
    }
    if (s.state === 'swing') {
      if (s.swingAge < 0.32) return 'Swing_Attach';
      return s.swingPumping ? 'Swing_Pump' : 'Swing_Hang';
    }
    if (s.state === 'zip') return 'Jump_Air';
    if (s.state === 'air') {
      if (s.wallFlip) return 'Air_Flip';
      if (s.swingRelease) return 'Swing_Release';
      if (s.zipExit) return 'Jump_Air';
      if (s.gliding) {
        if (s.glideDeploy) return 'Air_Glide_Deploy';
        if (s.glidePitch > 0.28) return 'Air_Glide_Dive';
        if (s.glidePitch < -0.24) return 'Air_Glide_Brake';
        if (s.glideBank > 0.27) return 'Air_Glide_Right';
        if (s.glideBank < -0.27) return 'Air_Glide_Left';
        return 'Air_Glide';
      }
      if (s.diving) return 'Air_Glide_Dive';
      if (s.verticalSpeed < -2) return 'Air_Fall';
      if (s.takeoff || s.verticalSpeed > 2) return 'Jump_Takeoff';
      return 'Jump_Air';
    }
    if (s.state === 'downed' || s.state === 'defeated') return 'Jump_Land';
    return 'Idle';
  }

  function transitionDuration(previous, next) {
    if (!previous || previous === next) return 0;
    const from = String(previous).replace(/^WW_/, '');
    const to = String(next).replace(/^WW_/, '');
    if ((from === 'Idle' && movementClips.has(to)) || (to === 'Idle' && movementClips.has(from))) return 0.18;
    if (wallClips.has(from) && wallClips.has(to)) return 0.14;
    if ((wallClips.has(from) && (airClips.has(to) || swingClips.has(to))) ||
        (wallClips.has(to) && (airClips.has(from) || swingClips.has(from)))) return 0.2;
    if (swingClips.has(from) && swingClips.has(to)) return to === 'Swing_Release' ? 0.08 : 0.12;
    if ((from.startsWith('Air_Glide') && to.startsWith('Air_Glide')) ||
        (from.startsWith('Air_Glide') && to === 'Air_Fall') ||
        (to.startsWith('Air_Glide') && from === 'Air_Fall')) return 0.16;
    if (to === 'Jump_Land' || from === 'Jump_Land') return 0.08;
    if (to === 'Jump_Takeoff' || from === 'Jump_Takeoff') return 0.1;
    return 0.14;
  }

  function playbackRate(clip, speed, flatSpeed) {
    if (clip === 'Walk') return clamp(flatSpeed / 5.8, 0.72, 1.4);
    if (clip === 'Run') return clamp(flatSpeed / 10.5, 0.72, 1.55);
    if (clip === 'Wall_Crawl') return clamp(speed / 5.5, 0.72, 1.4);
    if (clip === 'Wall_Run') return clamp(speed / 12, 0.75, 1.5);
    if (clip === 'Swing_Pump') return clamp(speed / 20, 0.82, 1.35);
    return 1;
  }

  root.WebWeaversAnimation = Object.freeze({ chooseClip, transitionDuration, playbackRate, isLandingTransition });
})(typeof window !== 'undefined' ? window : globalThis);
