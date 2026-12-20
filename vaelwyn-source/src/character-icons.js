const portraits={
  male:`
    <path class="portrait-fill" d="M5 29v-2c0-4 4-6 8-7h6c4 1 8 3 8 7v2z"/>
    <path class="portrait-fill" d="M8 11c0-6 3-9 8-9 6 0 9 4 9 10l-1 5c-1 4-4 7-8 7s-7-3-8-7z"/>
    <path class="portrait-hair" d="M8 13 7 9c0-5 4-7 9-7 5-1 9 2 9 7l-1 4-2-5c-4 2-8 3-12 2z"/>
    <path d="M11 14h2m6 0h2m-7 5c1 1 3 1 4 0M11 23l5 4 5-4"/>`,
  female:`
    <path class="portrait-hair" d="M6 22c2-3 1-7 1-11 0-6 3-9 9-9s10 4 10 10c0 5 0 8 2 11l-5 2H9z"/>
    <path class="portrait-fill" d="M4 29v-2c0-4 5-6 10-7h4c5 1 10 3 10 7v2z"/>
    <path class="portrait-fill" d="M9 11c4 0 8-2 10-5 1 3 3 5 5 6l-1 5c-1 4-4 7-7 7s-6-3-7-7z"/>
    <path d="M11 14h2m6 0h2m-7 5c1 1 3 1 4 0m-8 4 6 4 6-4"/>`,
  skelly:`
    <path class="portrait-fill" d="M5 12C5 5 9 2 16 2s11 4 11 10c0 5-3 8-6 10v5l-3 2h-4l-3-2v-5c-4-2-6-6-6-10z"/>
    <path class="portrait-hair" d="M8 13c0-3 3-4 6-2l1 3c-1 3-5 4-7 1zm16 0c0-3-3-4-6-2l-1 3c1 3 5 4 7 1z"/>
    <path d="m16 15-2 4h4zM11 22c3 2 7 2 10 0m-7 1v5m4-5v5"/>`
};

export function characterIcon(type) {
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
  icon.setAttribute('viewBox','0 0 32 32');
  icon.setAttribute('aria-hidden','true');
  icon.innerHTML=portraits[type]||'';
  return icon;
}
