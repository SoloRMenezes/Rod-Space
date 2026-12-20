// Original ink diagrams for the Hollowmere grimoire, drawn in page coordinates.
const circle=(x,y,r,extra='')=>`<circle cx="${x}" cy="${y}" r="${r}" ${extra}/>`;
const path=d=>`<path d="${d}"/>`;
function ring(x,y,r,count,length) {
  return circle(x,y,r)+Array.from({length:count},(_,i)=>{
    const a=i*Math.PI*2/count,dx=Math.cos(a),dy=Math.sin(a);
    return path(`M${x+dx*r} ${y+dy*r}l${dx*length} ${dy*length}`);
  }).join('');
}
function star(x,y,r) {
  return path(`M${x} ${y-r} Q${x+2} ${y-2} ${x+r*.7} ${y} Q${x+2} ${y+2} ${x} ${y+r} Q${x-2} ${y+2} ${x-r*.7} ${y} Q${x-2} ${y-2} ${x} ${y-r}Z`);
}
const diagrams={
  fireball:()=>ring(164,110,33,12,8)+circle(164,110,27)+path('M130 84 81 67l15 24-35 5 39 15-24 19 55-5 M117 98l-24 1m28 17-29 11')+star(165,110,13),
  frost:()=>ring(145,110,52,6,17)+circle(145,110,18)+path('M145 42v136M86 76l118 68M86 144l118-68 M130 54l15 14 15-14m-30 112 15-14 15 14')+star(145,110,12),
  wind:()=>path('M35 83h133q45 0 45-25t-30-14 M28 108h189q42 0 42 27t-35 19 M52 138h101q28 0 28 20t-26 14')+star(75,55,9)+star(235,90,8),
  grove:()=>ring(145,144,63,18,5)+path('M145 142V65m0 58q-44 0-50-34 40-2 50 34zm0-18q4-39 47-42-3 37-47 42z M103 145l-12-19m98 19 13-21')+star(145,49,10),
  ward:()=>ring(145,112,65,6,8)+path('M145 46l57 33v65l-57 33-57-33V79z M145 62l43 25v49l-43 26-43-26V87z M145 62v100m-43-75 43 25 43-25')+star(145,112,14),
  pulse:()=>ring(145,110,28,12,7)+circle(145,110,47)+circle(145,110,70,'stroke-dasharray="3 5"')+
    path('M76 90L38 75l9 15m-9-15 18-3 M214 90l38-15-9 15m9-15-18-3 M81 145l-28 22 17-2m-17 2 3-16 M209 145l28 22-17-2m17 2-3-16')+star(145,110,15),
  heal:()=>ring(145,115,49,16,5)+circle(145,115,35)+
    path('M145 145Q100 117 117 101q13-12 28 5 15-17 28-5 17 16-28 44Z M145 91V53m0 14-17-10m17 19 18-13 M98 148q-22-11-25-37 23 5 32 27 M191 148q22-11 25-37-23 5-32 27')+
    star(91,70,10)+star(198,72,8),
  blink:()=>circle(85,116,32)+circle(205,91,32)+circle(85,116,23,'stroke-dasharray="3 4"')+
    circle(205,91,23,'stroke-dasharray="3 4"')+
    path('M112 98q33-34 65-10l-13-1m13 1-9-11 M112 131q38 8 68-22 M120 109l9-10m4 6 9-10m4 4 9-9')+star(85,116,12)+star(205,91,12),
  barrier:()=>ring(145,112,65,20,5)+circle(145,112,53)+
    path('M145 68l33 12v28q0 24-33 42-33-18-33-42V80Z M145 75v66m-26-52 26-10 26 10 M104 82l-9-12m91 12 9-12 M92 140l-14 8m120-8 14 8')+star(145,105,14),
  lantern:()=>ring(145,113,61,24,5)+
    path('M129 83q-2-26 16-26t16 26 M119 91l9-9h34l9 9Z M123 94l-5 48h54l-5-48 M115 146h60m-54 6h48 M145 101q-2 12-10 20-8 15 10 18 18-3 10-18-7-8-10-20Z')+
    star(72,91,9)+star(219,133,10)
};
export function spellIllustration(id) {
  const drawing=diagrams[id]?.()||'';
  return `<svg class="spell-illustration" viewBox="0 0 290 215" aria-hidden="true">
    <g class="diagram-guide" fill="none" stroke-dasharray="2 5">
      <path d="M24 112h242M145 19v181"/><circle cx="145" cy="112" r="85"/>
    </g><g class="diagram-ink" fill="none" stroke-linecap="round" stroke-linejoin="round">${drawing}</g>
    <g class="diagram-ink" fill="none" opacity=".45">
      ${Array.from({length:7},(_,i)=>path(`M${35+i*4} 170l5-8 M${229+i*4} 58l5-8`)).join('')}
    </g>
    <g class="diagram-ink" fill="none" opacity=".55"><path d="M29 185h30m-25 4h19 M231 30h25m-18 4h13"/></g>
  </svg>`;
}
