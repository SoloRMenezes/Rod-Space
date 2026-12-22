import {height,lakeRadius,roadRoutes} from './world.js';
import {hollowmereLake} from './hollowmere-terrain.js';
import {worldLimit,regions} from './encounters.js';
import {goblinCamp} from './goblin-camp.js';

import {headingPoint} from './map-projection.js';
import {preventSafariPinch} from './pinch-zoom.js';
const extent=worldLimit+35;
const landmarks=[
  {x:0,z:-5,name:'Hollowmere',kind:'village'},
  {x:hollowmereLake.x,z:hollowmereLake.z,name:'Lake',kind:'water'},
  {x:goblinCamp.x,z:goblinCamp.z,name:'Goblin Camp',kind:'camp'},
  ...[[0,-85,'North Pass'],[0,80,'South Pass'],[85,-5,'East Pass'],[-84,-5,'West Pass']].map(([x,z,name])=>({x,z,name,kind:'pass'}))
];
const territories=[
  [0,-360,'skeletons'],[360,-5,'humanoids'],[-360,-5,'goblins'],[0,355,'wildlife']
];
export function createWorldMap() {
  const mini=document.querySelector('#map'),ctx=mini.getContext('2d');
  const dialog=document.createElement('dialog');
  dialog.id='world-map';dialog.setAttribute('aria-labelledby','world-map-title');
  dialog.innerHTML=`<header><h2 id="world-map-title">World map</h2><button class="map-close" aria-label="Close world map">×</button></header>
    <div class="world-map-view"><canvas aria-label="World map. Drag to pan, scroll or pinch to zoom."></canvas></div>
    <footer><span class="map-location"></span><div><button data-map-action="out" aria-label="Zoom out">−</button>
    <button data-map-action="player">Center on player</button><button data-map-action="in" aria-label="Zoom in">+</button></div></footer>`;
  document.body.append(dialog);
  const canvas=dialog.querySelector('canvas'),gc=canvas.getContext('2d');
  let base=null,centerX=0,centerZ=0,zoom=1,latest=null;
  const pointers=new Map();
  preventSafariPinch(canvas);
  function build() {
    if(base)return;
    const size=768;
    base=document.createElement('canvas');base.width=base.height=size;
    const c=base.getContext('2d'),scale=size/(extent*2),px=x=>(x+extent)*scale;
    for(let y=0;y<size;y+=2)for(let x=0;x<size;x+=2) {
      const wx=(x+1)/scale-extent,wz=(y+1)/scale-extent,h=height(wx,wz);
      c.fillStyle=lakeRadius(wx,wz)<1.02?'#4b91a4':h>23?'#dce4da':h>12?'#8b907e':h>5?'#718b59':'#829e61';
      c.fillRect(x,y,2,2);
    }
    c.strokeStyle='#c2ab7b';c.lineWidth=1.2;
    for(const route of roadRoutes) {
      c.beginPath();route.forEach(([x,z],i)=>i?c.lineTo(px(x),px(z)):c.moveTo(px(x),px(z)));c.stroke();
    }
    c.strokeStyle='#b9e8d0';c.lineWidth=1;c.beginPath();
    for(let i=0;i<=180;i++){
      const a=i/180*Math.PI*2,r=77+3*Math.sin(a*5)+2*Math.cos(a*9)+13;
      const x=px(Math.cos(a)*r*1.05),y=px(-5+Math.sin(a)*r);
      if(!i)c.moveTo(x,y);else c.lineTo(x,y);
    }
    c.stroke();
  }
  function arrow(c,x,y,angle,size) {
    c.save();c.translate(x,y);c.rotate(angle);
    c.fillStyle='#fff4c9';c.strokeStyle='#27372c';c.lineWidth=1.5;
    c.beginPath();c.moveTo(0,-size);c.lineTo(size*.7,size*.75);c.lineTo(0,size*.4);c.lineTo(-size*.7,size*.75);c.closePath();c.fill();c.stroke();c.restore();
  }
  function mark(c,x,y,kind,size) {
    c.save();c.translate(x,y);c.fillStyle=kind==='camp'?'#d78d4b':kind==='water'?'#88d7e7':'#ead194';
    c.strokeStyle='#344738';c.lineWidth=1.3;c.beginPath();
    if(kind==='camp'){c.moveTo(0,-size);c.lineTo(size,0);c.lineTo(0,size);c.lineTo(-size,0);c.closePath();}
    else if(kind==='village'){c.rect(-size,-size,size*2,size*2);}
    else c.arc(0,0,size*.75,0,Math.PI*2);
    c.fill();c.stroke();c.restore();
  }
  function drawMini(player,hostiles) {
    build();
    const r=90,scale=180/410;
    ctx.clearRect(0,0,180,180);ctx.save();ctx.translate(r,r);ctx.rotate(player.yaw);
    ctx.scale(scale,scale);ctx.translate(-player.x,-player.z);
    ctx.drawImage(base,-extent,-extent,extent*2,extent*2);ctx.restore();
    const project=(x,z)=>{const [a,b]=headingPoint(x-player.x,z-player.z,player.yaw);return [r+a*scale,r+b*scale];};
    ctx.save();ctx.beginPath();ctx.arc(r,r,r-2,0,Math.PI*2);ctx.clip();
    for(const l of landmarks){const [x,y]=project(l.x,l.z);mark(ctx,x,y,l.kind,4);}
    for(const h of hostiles){const [x,y]=project(h.root.position.x,h.root.position.z);
      ctx.fillStyle='#ae4738';ctx.beginPath();ctx.arc(x,y,2,0,Math.PI*2);ctx.fill();}
    ctx.restore();
    const nx=Math.sin(player.yaw),ny=-Math.cos(player.yaw);
    ctx.font='bold 14px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='#fff4ce';ctx.strokeStyle='#304334';ctx.lineWidth=3;
    ctx.strokeText('N',r+nx*75,r+ny*75);ctx.fillText('N',r+nx*75,r+ny*75);
    arrow(ctx,r,r,0,8);
  }
  function dimensions(){const b=canvas.getBoundingClientRect();return {w:b.width,h:b.height};}
  function scaleFor(w,h){return Math.min(w,h)/(extent*2)*zoom;}
  function drawLarge(){
    if(!dialog.open || !latest)return;
    build();
    const {w,h}=dimensions();if(!w||!h)return;
    const dpr=Math.min(devicePixelRatio||1,2);
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    }
    gc.setTransform(dpr,0,0,dpr,0,0);gc.fillStyle='#344638';gc.fillRect(0,0,w,h);
    const scale=scaleFor(w,h),X=x=>w/2+(x-centerX)*scale,Y=z=>h/2+(z-centerZ)*scale;
    gc.drawImage(base,X(-extent),Y(-extent),extent*2*scale,extent*2*scale);
    gc.textAlign='center';gc.textBaseline='middle';gc.font='600 12px system-ui';
    function label(x,y,name){gc.strokeStyle='#26382d';gc.lineWidth=3;gc.strokeText(name,x,y);gc.fillStyle='#fff1cf';gc.fillText(name,x,y);}
    for(const [x,z,id] of territories){if(zoom<3)label(X(x),Y(z),regions[id].label);}
    for(const l of landmarks){const x=X(l.x),y=Y(l.z);mark(gc,x,y,l.kind,5);
      if(l.kind==='village'||l.kind==='camp'||zoom>=3)label(x,y+15,l.name);}
    arrow(gc,X(latest.x),Y(latest.z),-latest.yaw,9);
    dialog.querySelector('.map-location').textContent='N ↑  ·  '+Math.round(latest.x)+', '+Math.round(latest.z);
  }
  function zoomAt(factor,x,y){
    const {w,h}=dimensions(),old=scaleFor(w,h);if(!old)return;
    const wx=centerX+(x-w/2)/old,wz=centerZ+(y-h/2)/old;
    zoom=Math.max(1,Math.min(16,zoom*factor));const next=scaleFor(w,h);
    centerX=wx-(x-w/2)/next;centerZ=wz-(y-h/2)/next;clamp();drawLarge();
  }
  function clamp(){centerX=Math.max(-extent,Math.min(extent,centerX));centerZ=Math.max(-extent,Math.min(extent,centerZ));}
  function local(e){const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];}
  canvas.addEventListener('pointerdown',e=>{e.preventDefault();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,local(e));});
  canvas.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId))return;
    e.preventDefault();
    const before=[...pointers.values()],old=pointers.get(e.pointerId),now=local(e);
    pointers.set(e.pointerId,now);const after=[...pointers.values()],{w,h}=dimensions(),scale=scaleFor(w,h);
    const mid=a=>[a.reduce((s,p)=>s+p[0],0)/a.length,a.reduce((s,p)=>s+p[1],0)/a.length];
    const a=mid(before),b=mid(after);
    centerX-=(b[0]-a[0])/scale;centerZ-=(b[1]-a[1])/scale;
    if(after.length===2){
      const dist=p=>Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]);
      if(dist(before)>2)zoomAt(dist(after)/dist(before),...b);
    }
    clamp();drawLarge();
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>pointers.delete(e.pointerId));
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoomAt(Math.exp(-e.deltaY*.002),...local(e));},{passive:false});
  dialog.querySelector('.map-close').onclick=()=>dialog.close();
  dialog.querySelectorAll('[data-map-action]').forEach(b=>b.onclick=()=>{
    if(b.dataset.mapAction==='player'){centerX=latest.x;centerZ=latest.z;zoom=4;drawLarge();}
    else {const {w,h}=dimensions();zoomAt(b.dataset.mapAction==='in'?1.5:1/1.5,w/2,h/2);}
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();dialog.close();});
  dialog.addEventListener('close',()=>pointers.clear());
  new ResizeObserver(drawLarge).observe(canvas);
  return {draw(player,hostiles){latest=player;drawMini(player,hostiles);},
    get open(){return dialog.open;},
    show(){if(dialog.open||!latest)return;centerX=0;centerZ=-5;zoom=1;dialog.showModal();drawLarge();},
    close(){if(dialog.open)dialog.close();},dialog};
}
