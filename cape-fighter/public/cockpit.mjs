import {T} from './scene.mjs?v=20261207-shield';
import {condition} from './instruments.mjs?v=20261207-shield';
import {SOUND_SPEED,hasPropeller} from './aircraft.mjs';
import {models,maxHP} from './sim.mjs?v=20261207-shield';

const TAU=Math.PI*2;
export function makeCockpit(level){
 const jet=!hasPropeller(level), digital=level>=6,panoramic=level>=18;
 const group=new T.Group();
 const eye=new T.Vector3(0,panoramic?1.72:jet?1.61:1.48,panoramic?-1.05:jet?-.76:-.68);
 group.position.copy(eye);
 const metal=new T.MeshStandardMaterial({color:jet?0x39434a:0x555c50,roughness:.68,metalness:.25});
 const rubber=new T.MeshStandardMaterial({color:0x242b2b,roughness:.95});
 function rod(from,to,r,material=metal){
  const a=new T.Vector3(...from),b=new T.Vector3(...to),delta=b.clone().sub(a);
  const part=new T.Mesh(new T.CylinderGeometry(r,r,delta.length(),8),material);
  part.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
  part.position.copy(a).lerp(b,.5);group.add(part);
 }
 const half=panoramic?1.32:jet?.93:.8, archDepth=panoramic?-1.19:jet?-1.38:-1.12;
 const arch=[[-half,-.43,archDepth+.22],[-half*.75,.37,archDepth],[-half*.4,.62,archDepth-.08],[0,.68,archDepth-.1],[half*.4,.62,archDepth-.08],[half*.75,.37,archDepth],[half,-.43,archDepth+.22]];
 if(!panoramic)for(let i=1;i<arch.length;i++)rod(arch[i-1],arch[i],jet?.021:.031);
 for(const side of [-1,1]){
  rod([side*half,-.43,archDepth+.22],[side*(panoramic?1.19:.78),-.40,1.0],.055,rubber);
  if(panoramic)rod([side*1.20,-.43,-1.31],[side*1.17,.78,.23],.013);
  else rod([side*half*.75,.37,archDepth],[side*.65,.56,.9],jet?.018:.026);
 }
 if(!panoramic){
  const glass=new T.Mesh(new T.PlaneGeometry(.28,.22),new T.MeshBasicMaterial({color:jet?0x83c7ae:0xb6d4c9,transparent:true,opacity:.105,depthWrite:false,side:T.DoubleSide}));
  glass.position.set(0,-.075,-1.16);glass.rotation.x=-.13;group.add(glass);
  rod([-.13,-.18,-1.16],[.13,-.18,-1.16],.009);
  rod([0,-.19,-1.16],[0,-.34,-.99],.025,rubber);
 }
 // Glare shield and cockpit tub close the gap between the instrument board and fuselage.
 function box(x,y,z,w,h,d,mat){
  const part=new T.Mesh(new T.BoxGeometry(w,h,d),mat);part.position.set(x,y,z);group.add(part)
 }
 const drop=panoramic?.19:0;
 box(0,-.81-drop,-.91,1.62,.97,.11,rubber);
 box(0,-.34-drop,-1.11,1.60,.05,.37,rubber);
 for(const side of [-1,1])box(side*.79,-.80,-.08,.1,.83,1.85,metal);
 const hood=new T.Mesh(new T.SphereGeometry(1,24,14),new T.MeshStandardMaterial({color:jet?0x55626a:0x626c58,roughness:.81}));
 hood.position.set(0,-.75,-2.65);hood.scale.set(jet?.47:.61,.34,jet?2.0:1.68);group.add(hood);
 if(!jet){
  const blur=document.createElement('canvas');blur.width=blur.height=128;
  const paint=blur.getContext('2d'),ring=paint.createRadialGradient(64,64,0,64,64,64);
  ring.addColorStop(0,'rgba(41,47,45,0)');ring.addColorStop(.62,'rgba(42,46,44,.035)');ring.addColorStop(.96,'rgba(45,49,46,.11)');ring.addColorStop(1,'rgba(255,248,200,0)');paint.fillStyle=ring;paint.fillRect(0,0,128,128);
  const disc=new T.Mesh(new T.PlaneGeometry(3.7,3.7),new T.MeshBasicMaterial({map:new T.CanvasTexture(blur),transparent:true,depthWrite:false}));
  disc.position.set(0,-eye.y,-4.85-eye.z);group.add(disc)
 }
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=320;
 const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 const panel=new T.Mesh(new T.PlaneGeometry(1.62,.50),new T.MeshBasicMaterial({map:texture,toneMapped:false}));
 panel.position.set(0,-.568-drop,-.84);group.add(panel);
 rod([-.80,-.32-drop,-.845],[.80,-.32-drop,-.845],.024,rubber);
 function text(s,x,y,size,color='#ebebd9'){ctx.fillStyle=color;ctx.font='600 '+size+'px monospace';ctx.textAlign='center';ctx.fillText(s,x,y)}
 function disk(x,y,r,color){ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fillStyle=color;ctx.fill()}
 function meter(x,label,value){
  ctx.fillStyle='#182325';ctx.fillRect(x-65,218,130,58);
  ctx.fillStyle='#7b8980';ctx.fillRect(x-52,254,104,1);
  for(let i=0;i<=8;i++)ctx.fillRect(x-52+i*13,254,1,i%2?4:8);
  const needle=x-52+Math.max(0,Math.min(1,value))*104;
  ctx.fillStyle='#ebc17e';ctx.beginPath();ctx.moveTo(needle,253);ctx.lineTo(needle-4,244);ctx.lineTo(needle+4,244);ctx.fill();
  text(label,x,237,12,'#c4d0bc')
 }
 function rim(x,y,r){disk(x,y,r+5,'#101718');disk(x,y,r+2,'#84908a');disk(x,y,r,'#172121')}
 function dial(x,label,unit,value,max){
  const y=110,r=76;rim(x,y,r);
  ctx.save();ctx.translate(x,y);for(let i=0;i<=40;i++){const a=Math.PI*.73+i/40*Math.PI*1.54;ctx.save();ctx.rotate(a);ctx.fillStyle='#e1e1ca';ctx.fillRect(r-(i%5?8:14),-1.1,i%5?5:11,2.2);ctx.restore();
   if(i%10===0)text(String(Math.round(max*i/40)),Math.cos(a)*(r-27),Math.sin(a)*(r-27)+4,13)}
  text(label,0,-20,10);text(unit,0,30,11,'#a6baa9');
  ctx.rotate(Math.PI*.73+Math.min(1,Math.max(0,value/max))*Math.PI*1.54);ctx.beginPath();ctx.moveTo(-10,-3.5);ctx.lineTo(r-11,0);ctx.lineTo(-10,3.5);ctx.fillStyle='#ffda83';ctx.fill();ctx.restore();disk(x,y,5,'#afaea0')
 }
 function horizon(x,p){
  const y=110,r=76;rim(x,y,r);ctx.save();ctx.beginPath();ctx.arc(x,y,r-4,0,TAU);ctx.clip();ctx.translate(x,y);
  ctx.rotate(p.bank+(Math.cos(p.pitch)<0?Math.PI:0));
  const h=Math.asin(Math.sin(p.pitch))*68;
  ctx.fillStyle='#7096a1';ctx.fillRect(-120,-140,240,280);ctx.fillStyle='#996f48';ctx.fillRect(-120,h,240,240);ctx.fillStyle='#eee6ce';ctx.fillRect(-100,h-1,200,3);for(let i=-2;i<=2;i++)if(i)ctx.fillRect(-12,h+i*16,24,2);ctx.restore();
  ctx.fillStyle='#ffc25b';ctx.fillRect(x-47,y,30,4);ctx.fillRect(x+17,y,30,4);disk(x,y,4,'#ffc25b')
 }
 function display(p){
  ctx.fillStyle=jet?'#354047':'#4a5045';ctx.fillRect(0,0,1024,320);
  const shade=ctx.createLinearGradient(0,0,0,320);shade.addColorStop(0,'#07111580');shade.addColorStop(.28,'#cad3bf11');shade.addColorStop(1,'#09111466');ctx.fillStyle=shade;ctx.fillRect(0,0,1024,320);
  for(const x of [200,350,437,587,674,824])for(const y of [34,185]){disk(x,y,4,'#89918a');ctx.fillStyle='#303830';ctx.fillRect(x-2,y-1,4,1.5)}

  for(let x of [15,1009])for(let y of [18,290]){disk(x,y,5,'#9a9f91');ctx.fillStyle='#39433e';ctx.fillRect(x-3,y-1,6,2)}
  if(digital){
   ctx.fillStyle='#101e22';ctx.fillRect(82,22,250,168);ctx.fillRect(692,22,250,168);
   for(let [x,label,value] of [[207,'AIRSPEED   KM/H',Math.round(p.speed*3.6)],[817,'ALTITUDE   M',Math.round(p.y)]]){text(label,x,66,18,'#89cbb4');text(String(value),x,137,52,'#b8edc9')}
  }else{dial(275,'AIRSPEED','km/h',p.speed*3.6,jet?1000:600);dial(749,'ALTITUDE','m',p.y,4000)}
  horizon(512,p);text(models[level].name.split(' ')[0]+'   /   '+(jet?'FLIGHT SYSTEM':'FLIGHT INSTRUMENTS'),512,236,15,'#c6cfbb');
  const alert=condition(p);
  if(alert){
   const color=alert.critical?'#ff8b64':'#f9c370';
   ctx.fillStyle='#2d2d25';ctx.fillRect(354,247,316,38);text(digital?alert.title:'CAUTION',512,274,22,color)
  }else if(digital){text('MACH   '+(p.speed/SOUND_SPEED).toFixed(2),512,271,19,'#91c4b4')}
  meter(180,'THROTTLE',(p.power+1)/2);meter(844,'AIRFRAME',p.hp/maxHP(p));
  texture.needsUpdate=true
 }
 return {group,eye,display};
}
