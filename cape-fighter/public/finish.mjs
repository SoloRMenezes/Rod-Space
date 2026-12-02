import {models} from './aircraft.mjs';
import * as T from './vendor/three.js';

const sheets=new Map();
function paint(key,draw){
 if(sheets.has(key))return sheets.get(key);
 const c=document.createElement('canvas');c.width=512;c.height=256;
 const ctx=c.getContext('2d');
 const metal=ctx.createLinearGradient(0,0,0,256);
 metal.addColorStop(0,'#e2e6e3');metal.addColorStop(.22,'#fafaf5');metal.addColorStop(.69,'#e9edeb');metal.addColorStop(1,'#bcc4c2');
 ctx.fillStyle=metal;ctx.fillRect(0,0,512,256);
 let seed=631;
 for(let i=0;i<1500;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  ctx.fillStyle=i%3?'rgba(58,69,68,.08)':'rgba(255,255,246,.3)';
  ctx.fillRect(seed&511,(seed>>>12)&255,1+((seed>>>21)&3),1)
 }
 draw(ctx);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;sheets.set(key,tex);return tex
}
function seam(ctx,ax,ay,bx,by){
 ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.lineWidth=1.45;ctx.strokeStyle='rgba(48,61,62,.54)';ctx.stroke();
 const len=Math.hypot(bx-ax,by-ay),dx=(bx-ax)/len,dy=(by-ay)/len;
 ctx.fillStyle='rgba(63,73,71,.56)';
 for(let s=4;s<len-1;s+=9)ctx.fillRect(ax+dx*s-dy*2.8,ay+dy*s+dx*2.8,1.7,1.5)
}
export function wingPaint(level,side){
 return paint('wing'+level+':'+side,ctx=>{
  for(const [x,shade] of [[65,.045],[191,.075],[333,.035]]){ctx.fillStyle='rgba(68,83,90,'+shade+')';ctx.fillRect(x,0,35,256)}
  for(const x of [61,166,281,403])seam(ctx,x,0,x,256);
  seam(ctx,0,52,512,52);seam(ctx,34,195,496,195);
  ctx.fillStyle='rgba(70,83,82,.19)';ctx.fillRect(166,198,237,45);
  for(const x of [132,205]){ctx.strokeStyle='#89928e';ctx.lineWidth=2;ctx.strokeRect(x,82,38,58);ctx.fillStyle='#707976';ctx.fillRect(x+4,98,8,3)}
  if(side<0){
   ctx.save();ctx.translate(345,126);ctx.scale(1,1.27);
   for(const [r,c] of [[23,'#52636a'],[18,'#dcded2'],[11,'#6d7877'],[6,'#b47b63']]){ctx.fillStyle=c;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill()}ctx.restore()
  }else{
   ctx.fillStyle='#566467';ctx.font='bold 28px monospace';ctx.fillText('CF '+String(level).padStart(2,'0'),302,143);
   ctx.fillStyle='#7a8685';ctx.fillRect(303,151,77,2)
  }
  ctx.fillStyle='rgba(51,63,59,.45)';for(let i=0;i<6;i++)ctx.fillRect(75+i*6,78,2,25)
 })
}
export function fuselagePaint(){
 return paint('fuselage',ctx=>{
  for(const x of [60,103,172,244,322,397,469])seam(ctx,x,0,x,256);
  for(const y of [29,99,170,230])seam(ctx,0,y,512,y);
  ctx.strokeStyle='#858e89';ctx.lineWidth=2;
  for(const x of [197,337])for(const y of [16,138])ctx.strokeRect(x,y,26,23);
  for(const y of [41,168])for(let i=0;i<6;i++){ctx.fillStyle='rgba(50,59,58,.55)';ctx.fillRect(98+i*4,y,2,17)}
  const soot=ctx.createLinearGradient(420,0,512,0);soot.addColorStop(0,'rgba(64,62,58,0)');soot.addColorStop(1,'rgba(55,55,52,.55)');ctx.fillStyle=soot;ctx.fillRect(420,0,92,256)
 })
}

// Near-nozzle colour, plume tip, full-power length in metres and expansion ratio.
const jets=[
 null,null,
 [0xffc478,0xc38963,1.8,.85], [0xffdc98,0xcd8862,2.1,.88],
 [0xffc082,0x939cd2,3.2,.89], [0xffc78d,0xc78d89,2.8,.94],
 [0xffd49f,0x899bd1,3.3,.96], [0xffdaa4,0x868abe,2.7,.86],
 [0xffd6a0,0x739cdb,4.2,.90], [0xffcd8d,0x92a6de,3.4,1.02],
 [0xffe6bb,0x8097cb,3.2,1.06], [0xffd5a5,0x799ee9,4.8,.88],
 [0xe5d6ff,0xa38beb,3.7,.96], [0xc6f4f3,0x62aebe,3.3,.97],
 [0xd6e8ff,0x729de6,3.9,.95], [0xffe6b6,0xe29b66,4.9,.97],
 [0xdbe2ff,0xa18be5,4.6,.93], [0xffd0a6,0xf55043,7.3,.97],
 [0xd4f7ff,0x74bdd4,4.0,.91],
];
const plumeShape=new T.LatheGeometry([[.97,0],[.92,.1],[.70,.31],[.56,.51],[.35,.72],[.17,.89],[.018,1]]
 .map(([r,y])=>new T.Vector2(r,y)),20).rotateX(Math.PI/2);
const exhaustMaterials=new Map();
let haloTexture;
function engineMaterials(level){
 if(exhaustMaterials.has(level))return exhaustMaterials.get(level);
 const [base,tip]=jets[level];
 const glow=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
  uniforms:{base:{value:new T.Color(base)},tip:{value:new T.Color(tip)}},
  vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 at;uniform vec3 base,tip;void main(){
   float y=at.y,fall=pow(1.-y,1.24);
   float bands=.78+.22*cos(y*32.+2.*sin(y*11.));
   gl_FragColor=vec4(mix(base,tip,smoothstep(.03,.56,y)),fall*bands*.72);
   #include <colorspace_fragment>
  }`});
 if(!haloTexture){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(32,32,1,32,32,32);
  for(const [t,a] of [[0,1],[.15,.88],[.38,.55],[.64,.15],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);haloTexture=new T.CanvasTexture(canvas);
 }
 const glare=new T.SpriteMaterial({map:haloTexture,color:base,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
 const pair={glow,glare};exhaustMaterials.set(level,pair);return pair;
}
export function exhaust(root,level,nozzles){
 const {glow,glare}=engineMaterials(level);
 root.userData.plumes=nozzles.map(([x,y,z,rx,ry=rx])=>{
  const mesh=new T.Mesh(plumeShape,glow),glint=new T.Sprite(glare);
  // Transparent sea draws at 7. Preserve depth testing against the airframe.
  mesh.renderOrder=8.32;glint.renderOrder=8.33;
  mesh.position.set(x,y,z);glint.position.set(x,y,z+.04);mesh.userData.transient=true;
  mesh.visible=glint.visible=false;root.add(mesh,glint);return {mesh,glint,rx,ry,level};
 });
}
export function setThrust(root,power,alive,time,moonless=0,mode,speed=0){
 const plumes=root.userData.plumes;if(!plumes)return;
 const burner=Math.max(0,Math.min(1,(power-.22)/.78));
 const strength=Math.max(burner,moonless*Math.max(0,(power+.75)*.18),mode==='dash'?1.22:mode==='reverse'?.76:0);
 for(const [i,{mesh,glint,rx,ry,level}] of plumes.entries()){
  mesh.visible=alive&&strength>.025;glint.visible=mesh.visible&&strength>.065;
  if(!mesh.visible)continue;
  const fraction=Math.min(1.2,speed/models[level].topSpeed),pulse=1+.035*Math.sin(time*32+i*2.7);
  const [, ,length,spread]=jets[level],width=(.57+.43*strength)*spread;
  mesh.scale.set(rx*width,ry*width,length*strength*(.59+.45*fraction)*pulse);
  glint.scale.setScalar(Math.sqrt(rx*ry)*(.66+strength*2.7)*pulse);
 }
}
