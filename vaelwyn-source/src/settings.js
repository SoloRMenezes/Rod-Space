import { languages, setLocale, translatePage } from './locale.js';
import {mobileDevice} from './device-quality.js';

export const defaults={brightness:115,music:100,sfx:0,sensitivity:100,fov:60,shadows:!mobileDevice,invert:false,leftShoulder:false,touchLayout:'joystick',language:'en'};
const storageKey='vaelwyn-mini-settings-v1';
function load() {
  try {
    const saved=JSON.parse(localStorage.getItem(storageKey))||{};
    return {
      brightness:Number.isFinite(saved.brightness)?Math.max(70,Math.min(200,saved.brightness)):defaults.brightness,
      music:Number.isFinite(saved.music)?Math.max(0,Math.min(100,saved.music)):defaults.music,
      sfx:Number.isFinite(saved.sfx)?Math.max(0,Math.min(100,saved.sfx)):defaults.sfx,
      sensitivity:Number.isFinite(saved.sensitivity)?Math.max(25,Math.min(250,saved.sensitivity)):defaults.sensitivity,
      fov:Number.isFinite(saved.fov)?Math.max(50,Math.min(100,saved.fov)):defaults.fov,
      shadows:typeof saved.shadows==='boolean'?saved.shadows:mobileDevice?false:defaults.shadows,
      invert:typeof saved.invert==='boolean'?saved.invert:defaults.invert,
      leftShoulder:typeof saved.leftShoulder==='boolean'?saved.leftShoulder:defaults.leftShoulder,
      touchLayout:saved.touchLayout==='arrows'?'arrows':'joystick',
      language:languages.includes(saved.language)?saved.language:defaults.language
    };
  } catch {return {...defaults,shadows:mobileDevice?false:defaults.shadows};}
}
export const settings=load();
setLocale(settings.language);

const pages={video:'Video Settings',sound:'Music & Sounds',controls:'Controls',language:'Language'};
const groups={video:['brightness','fov','shadows'],sound:['music','sfx'],controls:['sensitivity','invert','leftShoulder','touchLayout'],language:['language']};
let page=null;
export function showSettingsPage(next=null){
  page=Object.hasOwn(pages,next)?next:null;
  document.querySelector('.settings-categories').hidden=!!page;
  document.querySelectorAll('[data-settings-section]').forEach(section=>{section.hidden=section.dataset.settingsSection!==page;});
  document.getElementById('settings-reset').hidden=!page;
  const title=document.getElementById('settings-title');title.dataset.i18n=page?pages[page]:'Settings';
  translatePage();
  const focus=page?document.querySelector('[data-settings-section="'+page+'"] input,[data-settings-section="'+page+'"] select'):
    document.querySelector('[data-settings-page]');
  focus?.focus({preventScroll:true});
}
export function settingsBack(){
  if(!page)return false;
  showSettingsPage();return true;
}
export function brightnessExposure(value){return 1.15*Math.max(.7,Math.min(2,value/100));}
export function bindSettings(onChange) {
  const el=id=>document.getElementById(id);
  const brightness=el('setting-brightness');brightness.value=settings.brightness;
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
    el('brightness-value').value=settings.brightness+'%';
    el('music-value').value=settings.music+'%';el('sfx-value').value=settings.sfx+'%';
    el('sensitivity-value').value=settings.sensitivity+'%';
    el('fov-value').value=settings.fov+'°';
    setLocale(settings.language);translatePage();onChange();
    try {localStorage.setItem(storageKey,JSON.stringify(settings));} catch {}
  }
  document.querySelectorAll('[data-settings-page]').forEach(button=>button.addEventListener('click',()=>showSettingsPage(button.dataset.settingsPage)));
  el('settings-reset').addEventListener('click',()=>{
    for(const key of groups[page]||[])settings[key]=defaults[key];
    brightness.value=settings.brightness;music.value=settings.music;sfx.value=settings.sfx;
    sensitivity.value=settings.sensitivity;fov.value=settings.fov;shadows.checked=settings.shadows;
    invert.checked=settings.invert;leftShoulder.checked=settings.leftShoulder;
    touchLayout.value=settings.touchLayout;language.value=settings.language;
    if(page==='controls')touchLayout.dispatchEvent(new Event('change'));
    else apply();
  });
  brightness.addEventListener('input',()=>{settings.brightness=Number(brightness.value);apply();});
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
