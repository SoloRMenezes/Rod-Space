import {canopyShape} from './aircraft.mjs';

export function canopyOverlay(canvas){
 const ctx=canvas.getContext('2d');
 let animation;
 function reset(){
  animation?.cancel();animation=undefined;canvas.hidden=true;
 }
 function shatter(hit){
  reset();
  const ratio=Math.min(devicePixelRatio,1.5);
  const w=canvas.width=Math.round(innerWidth*ratio),h=canvas.height=Math.round(innerHeight*ratio);
  const x=w*(.50+hit.x/canopyShape.rx*.23),y=h*(.42-(hit.y-canopyShape.y)/canopyShape.ry*.13);
  const scale=Math.min(w,h),spokes=[];
  for(let i=0;i<15;i++){
   const angle=(i+Math.random()*.58)*2*Math.PI/15;
   const length=scale*(.22+Math.random()*.52),ux=Math.cos(angle),uy=Math.sin(angle);
   spokes.push([[x,y],[x+ux*length*.22+uy*6,y+uy*length*.22-ux*6],
    [x+ux*length*.56-uy*10,y+uy*length*.56+ux*10],[x+ux*length,y+uy*length]]);
  }
  const shape=points=>{
   ctx.beginPath();points.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));
  };
  for(const [i,spoke] of spokes.entries()){
   const next=spokes[(i+1)%spokes.length];
   shape([spoke[0],spoke[1],next[2],next[1]]);ctx.closePath();
   ctx.fillStyle=i%3===0?'#a2d9ed58':'#739ca827';ctx.fill();
   shape(spoke);ctx.lineWidth=3*ratio;ctx.strokeStyle='#101e27ad';ctx.stroke();
   ctx.lineWidth=1.05*ratio;ctx.strokeStyle='#dbf6f7db';ctx.stroke();
   shape([spoke[2],next[1],next[2]]);ctx.strokeStyle='#e8fbffa6';ctx.stroke();
  }
  const flash=ctx.createRadialGradient(x,y,0,x,y,.105*scale);
  flash.addColorStop(0,'#f3fffff5');flash.addColorStop(.24,'#d7f8ff7a');flash.addColorStop(1,'#d7f8ff00');
  ctx.fillStyle=flash;ctx.fillRect(0,0,w,h);
  canvas.hidden=false;
  animation=canvas.animate([{opacity:1},{opacity:.93,offset:.38},{opacity:0}],{duration:480,fill:'forwards'});
  animation.onfinish=reset;
 }
 return {shatter,reset};
}
