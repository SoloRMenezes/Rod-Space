import {ground,HALF,fields,fieldById,sites,roads} from './geography.mjs';
import {horizontalHeading} from './aircraft.mjs';
import {t} from './language.mjs?v=20261207-stall';
const $=id=>document.getElementById(id),extent=2*HALF;
const ratio=v=>(v+HALF)/extent;
const courses=['北','东北','东','东南','南','西南','西','西北'];
const coursesEn=['N','NE','E','SE','S','SW','W','NW'];
function bearing(dx,dz){return (Math.atan2(dx,-dz)*180/Math.PI+360)%360}
export function setupChart(release){
 const dialog=$('chart'),pins=$('mapPins'),canvas=$('mapTerrain');
 let departure=fieldById(localStorage.getItem('cape-base')),target=null,inFlight=false,painted=false,lastPlane;
 const options=[];
 function draw(){
  const c=canvas.getContext('2d'),n=canvas.width,img=c.createImageData(n,n),heights=new Float32Array(n*n);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++)heights[j*n+i]=ground(i/n*extent-HALF,j/n*extent-HALF);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const k=j*n+i,h=heights[k],neighbor=heights[j*n+Math.max(0,i-1)],north=heights[Math.max(0,j-1)*n+i];
   let color=h<-15?[40,83,101]:h<1?[67,116,125]:h<14?[163,164,119]:h<115?[123,147,107]:h<390?[94,121,95]:h<820?[126,133,112]:[179,180,158];
   let light=h<1?1:1+Math.max(-.23,Math.min(.22,(h-neighbor+h-north)*.005));
   if(h>150&&Math.floor(h/100)!==Math.floor(neighbor/100))light*=.81;
   for(let k2=0;k2<3;k2++)img.data[k*4+k2]=color[k2]*light;img.data[k*4+3]=255
  }c.putImageData(img,0,0);
  function path(points,color,width){c.beginPath();points.forEach(([x,z],i)=>i?c.lineTo(ratio(x)*n,ratio(z)*n):c.moveTo(ratio(x)*n,ratio(z)*n));c.strokeStyle=color;c.lineWidth=width;c.stroke()}
  roads.forEach(p=>path(p,'#e2d5a4',1.6));for(let v=-6000;v<=6000;v+=3000){path([[v,-HALF],[v,HALF]],'#ebf1d723',1);path([[-HALF,v],[HALF,v]],'#ebf1d723',1)}
  sites.forEach(p=>{const x=ratio(p.x)*n,y=ratio(p.z)*n,name=t(p.name);c.fillStyle='#dce0c5';c.fillRect(x-1.5,y-1.5,3,3);c.font='9px system-ui';c.strokeStyle='#344a43';c.lineWidth=2.5;c.strokeText(name,x+5,y-4);c.fillStyle='#f3ead4';c.fillText(name,x+5,y-4)});painted=true
 }
 function choose(f){
  if(inFlight){target=f}else{departure=f;localStorage.setItem('cape-base',f.id);$('departure').textContent=t(f.name)}
  refresh()
 }
 function refresh(){
  const active=inFlight?target:departure;
  options.forEach(([f,a,b])=>{for(const el of [a,b])el.setAttribute('aria-pressed',String(f.id===active?.id))});
  $('chartTip').textContent=inFlight?(target?t('导航目的地','Destination')+' · '+t(target.name):t('选择机场以设置导航目的地')):t('选择起飞空域');
  $('chartConfirm').textContent=t(inFlight?'返回飞行':'确认起飞机场');
  $('mapPlane').hidden=!inFlight||!lastPlane
 }
 for(const f of fields){const pin=document.createElement('button'),item=document.createElement('button');
  pin.textContent=f.code;pin.style.left=ratio(f.x)*100+'%';pin.style.top=ratio(f.z)*100+'%';
  item.onclick=pin.onclick=()=>choose(f);pins.append(pin);$('destinations').append(item);options.push([f,pin,item])
 }
 function refreshLanguage(){
  for(const [f,pin,item] of options){const name=t(f.name);pin.title=name;pin.setAttribute('aria-label',name);item.textContent=f.code+'　'+name}
  $('departure').textContent=t(departure.name);
  painted=false;
  if(dialog.open){draw();refresh()}
  if(lastPlane)update(lastPlane)
 }
 refreshLanguage();
 function toggle(flying){
  if(dialog.open){dialog.close();return}release();inFlight=flying;if(!painted)draw();refresh();dialog.showModal()
 }
 $('departure').onclick=()=>toggle(false);$('showMap').onclick=()=>toggle(true);$('chartConfirm').onclick=()=>dialog.close();dialog.addEventListener('keydown',e=>{if(e.code==='KeyM'){e.preventDefault();e.stopPropagation();dialog.close()}});
 function update(p){
  lastPlane=p;const marker=$('mapPlane'),heading=-horizontalHeading(p);
  if(dialog.open){marker.hidden=false;marker.style.left=ratio(p.x)*100+'%';marker.style.top=ratio(p.z)*100+'%';marker.style.transform='translate(-50%,-50%) rotate('+heading+'rad)'}
  let nearest=fields[0],min=Infinity;for(const f of fields){let d=Math.hypot(p.x-f.x,p.z-f.z);if(d<min){min=d;nearest=f}}
  const out=$('nav');let text=t(nearest.name+'空域',t(nearest.name));
  if(target){const dx=target.x-p.x,dz=target.z-p.z,dist=Math.hypot(dx,dz),deg=bearing(dx,dz),course=Math.round(deg/45)%8;text=t(target.name)+'　'+(dist<280?t('已抵达'):(dist/1000).toFixed(1)+' km　'+t(courses[course],coursesEn[course])+' '+Math.round(deg)+'°')}
  out.textContent=text;
 }
 return {toggle,update,refreshLanguage,start:()=>{target=null;lastPlane=null;return departure.id}}
}
