import {frontierSpurs} from './frontier-world.js';
import {MAP_EXTENT,inWorld} from './world-bounds.js';
import {createMiniMapCache,MINI_RADIUS,MINI_SCALE} from './mini-map-cache.js';
import {frontierVillage,frontierCamps} from './frontier-world.js';
import {layoutMapLabels} from './map-labels.js';
import {createMapExploration} from './map-exploration.js';
import {WORLD_ENTRANCES,isPublicEntrance} from './world-entrances.js';
import {height,lakeRadius,roadRoutes} from './world.js';
import {hollowmereLake} from './hollowmere-terrain.js';
import {regions} from './encounters.js';
import {goblinCamp} from './goblin-camp.js';

import {preventSafariPinch} from './pinch-zoom.js';
const extent=MAP_EXTENT;
const landmarks=[
  {id:'hollowmere',x:0,z:-5,name:'Hollowmere',kind:'village'},
  {...frontierVillage,kind:'village'},...frontierCamps.map(c=>({...c,kind:'camp'})),
  {x:hollowmereLake.x,z:hollowmereLake.z,name:'Lake',kind:'water'},
  {x:goblinCamp.x,z:goblinCamp.z,name:'Goblin Camp',kind:'camp'},
  ...WORLD_ENTRANCES.filter(e=>e.kind==='dungeon'&&isPublicEntrance(e)).map(e=>({...e.entry,id:e.id,name:e.name,kind:'dungeon'})),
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
    <footer><span class="map-location"></span><div><button data-map-action="clear" hidden>Clear waypoint</button><button data-map-action="out" aria-label="Zoom out">−</button>
    <button data-map-action="player">Center on player</button><button data-map-action="in" aria-label="Zoom in">+</button></div></footer>`;
  document.body.append(dialog);
  const canvas=dialog.querySelector('canvas'),gc=canvas.getContext('2d');
  let base=null,centerX=0,centerZ=0,zoom=2.6,latest=null,selected=null;
  const miniCache=createMiniMapCache(),miniMarkers=miniCache.markers;
  const exploration=createMapExploration({extent,grid:256,storage:localStorage,key:'vaelwyn-mini-map-explored-v3',previousExtent:1300,previousGrid:160,previousKey:'vaelwyn-mini-map-explored-v2'});
  const fog=document.createElement('canvas');fog.width=fog.height=exploration.grid;
  const fogCtx=fog.getContext('2d');
  function paintFog(){
    const n=exploration.grid,img=fogCtx.createImageData(n,n);
    for(let i=0;i<n*n;i++){
      img.data[i*4]=12;img.data[i*4+1]=20;img.data[i*4+2]=20;
      img.data[i*4+3]=exploration.cells.has(i)?0:195;
    }
    fogCtx.putImageData(img,0,0);
  }
  paintFog();
  const visible=l=>l.kind==='village'||exploration.known(l.x,l.z);
  const markerId=l=>l.id||l.name;
  let pointerStart=null;
  const pointers=new Map();
  preventSafariPinch(canvas);
  function build() {
    if(base)return;
    const size=768;
    base=document.createElement('canvas');base.width=base.height=size;
    const c=base.getContext('2d'),scale=size/(extent*2),px=x=>(x+extent)*scale;
    for(let y=0;y<size;y+=2)for(let x=0;x<size;x+=2) {
      const wx=(x+1)/scale-extent,wz=(y+1)/scale-extent;
      if(!inWorld(wx,wz)){c.fillStyle='#29382d';c.fillRect(x,y,2,2);continue;}
      const h=height(wx,wz);
      const shade=Math.max(.65,Math.min(1.12,.91+(h-height(wx+2,wz))*.07+h*.006));
      const rgb=lakeRadius(wx,wz)<1.02?[63,119,140]:h>23?[205,218,211]:h>12?[139,144,126]:h>5?[113,139,89]:[130,158,97];
      c.fillStyle='rgb('+rgb.map(v=>Math.round(v*shade)).join(',')+')';
      c.fillRect(x,y,2,2);
    }
    c.strokeStyle='#c2ab7b';c.lineWidth=1.2;
    for(const route of [...roadRoutes,...frontierSpurs]) {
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
    c.save();c.translate(x,y);c.fillStyle=kind==='dungeon'?'#b9a2ee':kind==='camp'?'#d78d4b':kind==='water'?'#88d7e7':'#ead194';
    c.strokeStyle='#344738';c.lineWidth=1.3;c.beginPath();
    if(kind==='camp'||kind==='dungeon'){c.moveTo(0,-size);c.lineTo(size,0);c.lineTo(0,size);c.lineTo(-size,0);c.closePath();}
    else if(kind==='village'){c.rect(-size,-size,size*2,size*2);}
    else c.arc(0,0,size*.75,0,Math.PI*2);
    c.fill();c.stroke();c.restore();
  }
  function drawMini(player,hostiles) {
    if(!miniCache.update(player,hostiles,selected))return;
    const r=MINI_RADIUS,scale=MINI_SCALE;
    build();
    ctx.clearRect(0,0,180,180);ctx.save();ctx.translate(r,r);ctx.rotate(player.yaw);
    ctx.scale(scale,scale);ctx.translate(-player.x,-player.z);
    ctx.drawImage(base,-extent,-extent,extent*2,extent*2);ctx.restore();
    const cos=Math.cos(player.yaw),sin=Math.sin(player.yaw);
    const project=(x,z)=>{const dx=x-player.x,dz=z-player.z;return [
      r+(cos*dx-sin*dz)*scale,r+(sin*dx+cos*dz)*scale];};
    ctx.save();ctx.beginPath();ctx.arc(r,r,r-2,0,Math.PI*2);ctx.clip();
    for(const l of landmarks){if(!visible(l))continue;const [x,y]=project(l.x,l.z);mark(ctx,x,y,l.kind,3);}
    if(selected){
      const [x,y]=project(selected.x,selected.z),dx=x-r,dy=y-r,d=Math.hypot(dx,dy);
      ctx.strokeStyle='#ffcb87';ctx.lineWidth=2;ctx.beginPath();
      if(d<r-9)ctx.arc(x,y,7,0,Math.PI*2);
      else {const k=(r-9)/d;ctx.arc(r+dx*k,r+dy*k,4,0,Math.PI*2);}
      ctx.stroke();
    }
    ctx.fillStyle='#ae4738';
    for(let i=0;i<miniMarkers.length;i+=2){
      const dx=miniMarkers[i]-player.x,dz=miniMarkers[i+1]-player.z;
      const x=r+(cos*dx-sin*dz)*scale,y=r+(sin*dx+cos*dz)*scale;
      ctx.beginPath();ctx.arc(x,y,2,0,Math.PI*2);ctx.fill();
    }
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
    gc.save();gc.imageSmoothingEnabled=false;
    gc.drawImage(fog,X(-extent),Y(-extent),extent*2*scale,extent*2*scale);gc.restore();
    gc.textBaseline='middle';
    const blocked=[],labels=[];
    const px=X(latest.x),py=Y(latest.z);
    blocked.push({x:px-10,y:py-10,w:20,h:20});
    for(const l of landmarks){
      if(!visible(l))continue;
      const x=X(l.x),y=Y(l.z);
      if(x< -8||y< -8||x>w+8||y>h+8)continue;
      mark(gc,x,y,l.kind,l.kind==='village'?5:4);
      blocked.push({x:x-6,y:y-6,w:12,h:12});
      const isSelected=selected&&markerId(selected)===markerId(l);
      if(l.kind==='village'||zoom>=2.6||isSelected){
        const font='600 12px Georgia, serif';gc.font=font;
        labels.push({id:markerId(l),x,y,w:gc.measureText(l.name).width+4,h:16,
          priority:isSelected?100:l.kind==='village'?80:l.kind==='dungeon'?55:35,gap:l.kind==='village'?15:8,text:l.name,font});
      }
    }
    if(zoom<3){
      for(const [x,z,id] of territories){
        if(!exploration.known(x,z))continue;
        gc.font='italic 14px Georgia, serif';const text=regions[id].label;
        labels.push({id:'region:'+id,x:X(x),y:Y(z),w:gc.measureText(text).width+4,h:18,priority:15,text,font:gc.font});
      }
    }
    const byId=new Map(labels.map(l=>[l.id,l]));
    for(const box of layoutMapLabels(labels,w,h,blocked)){
      const l=byId.get(box.id);gc.font=l.font;gc.textAlign=box.align;
      gc.lineWidth=3;gc.strokeStyle='#26382d';gc.fillStyle='#fff1cf';
      gc.strokeText(l.text,box.tx,box.ty);gc.fillText(l.text,box.tx,box.ty);
    }
    dialog.querySelector('[data-map-action="clear"]').hidden=!selected;
    arrow(gc,X(latest.x),Y(latest.z),-latest.yaw,9);
    dialog.querySelector('.map-location').textContent=selected?
      selected.name+' · '+Math.round(Math.hypot(selected.x-latest.x,selected.z-latest.z))+' m':
      'N ↑  ·  '+Math.round(latest.x)+', '+Math.round(latest.z);
  }
  function zoomAt(factor,x,y){
    const {w,h}=dimensions(),old=scaleFor(w,h);if(!old)return;
    const wx=centerX+(x-w/2)/old,wz=centerZ+(y-h/2)/old;
    zoom=Math.max(1,Math.min(16,zoom*factor));const next=scaleFor(w,h);
    centerX=wx-(x-w/2)/next;centerZ=wz-(y-h/2)/next;clamp();drawLarge();
  }
  function clamp(){
    const {w,h}=dimensions(),scale=scaleFor(w,h);
    const limit=(v,half)=>half>=extent?0:Math.max(-extent+half,Math.min(extent-half,v));
    if(scale>0){centerX=limit(centerX,w/(2*scale));centerZ=limit(centerZ,h/(2*scale));}
  }
  function local(e){const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];}
  canvas.addEventListener('pointerdown',e=>{e.preventDefault();canvas.setPointerCapture(e.pointerId);pointerStart=local(e);pointers.set(e.pointerId,local(e));});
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
  canvas.addEventListener('pointerup',e=>{
    const [x,y]=local(e),{w,h}=dimensions(),scale=scaleFor(w,h);
    if(pointerStart&&Math.hypot(x-pointerStart[0],y-pointerStart[1])<5&&pointers.size===1){
      let best=null,dist=14;
      for(const l of landmarks){if(!visible(l))continue;
        const d=Math.hypot(w/2+(l.x-centerX)*scale-x,h/2+(l.z-centerZ)*scale-y);
        if(d<dist){best=l;dist=d;}
      }
      if(best){selected=best;drawLarge();}
    }
    pointers.delete(e.pointerId);pointerStart=null;
  });
  for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{pointers.delete(e.pointerId);pointerStart=null;});
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoomAt(Math.exp(-e.deltaY*.002),...local(e));},{passive:false});
  dialog.querySelector('.map-close').onclick=()=>dialog.close();
  dialog.querySelectorAll('[data-map-action]').forEach(b=>b.onclick=()=>{
    if(b.dataset.mapAction==='clear'){selected=null;drawLarge();}
    else if(b.dataset.mapAction==='player'){centerX=latest.x;centerZ=latest.z;zoom=2.6;drawLarge();}
    else {const {w,h}=dimensions();zoomAt(b.dataset.mapAction==='in'?1.5:1/1.5,w/2,h/2);}
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();dialog.close();});
  dialog.addEventListener('close',()=>pointers.clear());
  new ResizeObserver(drawLarge).observe(canvas);
  return {draw(player,hostiles){latest=player;if(exploration.touch(player.x,player.z)){miniCache.invalidate();paintFog();drawLarge();}drawMini(player,hostiles);},
    invalidate(){miniCache.invalidate();},
    get open(){return dialog.open;},
    show(){if(dialog.open||!latest)return;centerX=latest.x;centerZ=latest.z;zoom=2.6;dialog.showModal();drawLarge();},
    close(){if(dialog.open)dialog.close();},dialog};
}
