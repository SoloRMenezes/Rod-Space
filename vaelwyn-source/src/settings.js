import { languages, setLocale, translatePage } from './locale.js';

const defaults={music:100,sfx:0,sensitivity:100,fov:60,shadows:true,invert:false,leftShoulder:false,touchLayout:'joystick',language:'en'};
const storageKey='vaelwyn-mini-settings-v1';
function load() {
  try {
    const saved=JSON.parse(localStorage.getItem(storageKey))||{};
    return {
      music:Number.isFinite(saved.music)?Math.max(0,Math.min(100,saved.music)):defaults.music,
      sfx:Number.isFinite(saved.sfx)?Math.max(0,Math.min(100,saved.sfx)):defaults.sfx,
      sensitivity:Number.isFinite(saved.sensitivity)?Math.max(25,Math.min(250,saved.sensitivity)):defaults.sensitivity,
      fov:Number.isFinite(saved.fov)?Math.max(50,Math.min(100,saved.fov)):defaults.fov,
      shadows:typeof saved.shadows==='boolean'?saved.shadows:defaults.shadows,
      invert:typeof saved.invert==='boolean'?saved.invert:defaults.invert,
      leftShoulder:typeof saved.leftShoulder==='boolean'?saved.leftShoulder:defaults.leftShoulder,
      touchLayout:saved.touchLayout==='arrows'?'arrows':'joystick',
      language:languages.includes(saved.language)?saved.language:defaults.language
    };
  } catch {return {...defaults};}
}
export const settings=load();
setLocale(settings.language);

export function bindSettings(onChange) {
  const el=id=>document.getElementById(id);
  const music=el('setting-music'),sfx=el('setting-sfx');
  music.value=settings.music;sfx.value=settings.sfx;
  const sensitivity=el('setting-sensitivity'),fov=el('setting-fov');
  const shadows=el('setting-shadows'),invert=el('setting-invert'),language=el('setting-language');
  const leftShoulder=el('setting-left-shoulder'),touchLayout=el('setting-touch-layout');
  touchLayout.value=settings.touchLayout;
  leftShoulder.checked=settings.leftShoulder;
  sensitivity.value=settings.sensitivity;fov.value=settings.fov;
  shadows.checked=settings.shadows;invert.checked=settings.invert;language.value=settings.language;
  function apply() {
    el('music-value').value=settings.music+'%';el('sfx-value').value=settings.sfx+'%';
    el('sensitivity-value').value=settings.sensitivity+'%';
    el('fov-value').value=settings.fov+'°';
    setLocale(settings.language);translatePage();onChange();
    try {localStorage.setItem(storageKey,JSON.stringify(settings));} catch {}
  }
  music.addEventListener('input',()=>{settings.music=Number(music.value);apply();});
  sfx.addEventListener('input',()=>{settings.sfx=Number(sfx.value);apply();});
  sensitivity.addEventListener('input',()=>{settings.sensitivity=Number(sensitivity.value);apply();});
  fov.addEventListener('input',()=>{settings.fov=Number(fov.value);apply();});
  shadows.addEventListener('change',()=>{settings.shadows=shadows.checked;apply();});
  invert.addEventListener('change',()=>{settings.invert=invert.checked;apply();});
  leftShoulder.addEventListener('change',()=>{settings.leftShoulder=leftShoulder.checked;apply();});
  touchLayout.addEventListener('change',()=>{settings.touchLayout=touchLayout.value==='arrows'?'arrows':'joystick';apply();});
  language.addEventListener('change',()=>{settings.language=language.value;apply();});
  apply();
}
