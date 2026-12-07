import {fieldGuide} from './field-guide.mjs';
import {hasPropeller,models} from './aircraft.mjs';
import {avionics,opticNames} from './avionics.mjs';
import {maxHP,moveAircraft} from './sim.mjs?v=20261207-stall';
import {loadouts,patternText,roles,weaponNotes,DECOY_LEVEL,DECOY_COUNT} from './weapons.mjs?v=20261207-shield';
import {combatSystem,shieldCapacity} from './combat.mjs';
import {t,englishText} from './language.mjs?v=20261207-stall';
import {DAMAGE_CAUTION,severeDamage} from './damage.mjs?v=20261207-shield';

const parts=[
 ['engine','发动机','动力异常','推力下降'],
 ['leftWing','左翼','滚转异常','滚转响应减弱'],
 ['rightWing','右翼','滚转异常','滚转响应减弱'],
 ['tail','尾翼','俯仰异常','俯仰响应减弱'],
 ['hull','机身','机体受损','结构耐久下降']
];
export function condition(p){
 if(!p||p.dead)return null;
 const damage=p.damage??{},digital=p.level>=6,integrity=p.hp/maxHP(p);
 const faults=parts.map(([id,label,symptom,consequence])=>({id,label,symptom,consequence,value:damage[id]??0}))
  .filter(f=>f.value>=DAMAGE_CAUTION).map(f=>({...f,severe:severeDamage(f.id,f.value)}))
  .sort((a,b)=>Number(b.severe)-Number(a.severe)||b.value-a.value);
 if(!faults.length&&integrity>=.7)return null;
 const fault=faults[0],critical=integrity<=.32||Boolean(fault?.severe);
 let title=t(critical?'结构危险':'机体受损'),detail=t('检查机体耐久');
 if(fault){
  const severe=fault.severe;
  title=digital?t(fault.label+(severe?'严重受损':'受损'),englishText(fault.label)+(severe?' severely damaged':' damaged')):t(fault.symptom);
  if(fault.id==='engine'&&severe){title=t(digital?'发动机故障':'发动机转速不稳');detail=t('动力输出不稳')}
  else detail=t(digital?fault.consequence:'检查操纵与动力响应')
 }
 return {digital,critical,title,detail,faults,key:(fault?.id??'hull')+(critical?'!':'')}
}
const neutral='#8bada7',caution='#f3bc70',warning='#fc775f';
export function sketch(canvas,p){
 const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);
 c.save();c.scale(canvas.width/90,canvas.height/88);c.lineWidth=1.05;c.lineJoin='round';
 function region(id,points){
  const d=p.damage?.[id]??0,severe=severeDamage(id,d);
  c.strokeStyle=severe?warning:d>=DAMAGE_CAUTION?caution:neutral;
  c.fillStyle=severe?'#a94f43':d>=DAMAGE_CAUTION?'#a37a44':'#284346';
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();c.stroke()
 }
 region('leftWing',[[41,25],[5,56],[6,61],[41,52]]);
 region('rightWing',[[49,25],[85,56],[84,61],[49,52]]);
 region('tail',[[42,62],[26,76],[27,80],[45,73],[63,80],[64,76],[48,62]]);
 region('hull',[[45,3],[50,19],[51,49],[48,72],[42,72],[39,49],[40,19]]);
 region('engine',hasPropeller(p.level)?[[42,9],[48,9],[50,20],[40,20]]:[[40,52],[50,52],[49,67],[41,67]]);
 c.restore()
}
export function faultDisplay(){
 const panel=document.getElementById('fault'),map=document.getElementById('faultMap'),title=document.getElementById('faultTitle'),note=document.getElementById('faultDetail');
 let previous='';
 return function update(p){
  const report=condition(p);
  if(!report){panel.hidden=true;previous='';return null}
  const key=p.level+'/'+report.title+'/'+report.critical+'/'+report.faults.map(f=>f.id+(f.severe?'!':'')).join(',');
  if(key!==previous){
   panel.hidden=false;panel.classList.toggle('critical',report.critical);map.hidden=!report.digital;
   if(report.digital)sketch(map,p);
   document.getElementById('faultSystem').textContent=t(report.digital?'机载诊断':'座舱警告');
   title.textContent=report.title;
   const others=report.faults.slice(1,3).map(f=>f.label);
   note.textContent=report.digital&&others.length?report.detail+' · '+t(others.join('、')+'受损',others.map(englishText).join(', ')+' damaged'):report.detail;
   previous=key
  }
  return report
 }
}
const trials=new Map();
function measuredPerformance(level){
 if(trials.has(level))return trials.get(level);
 const model=models[level],step=1/120;
 const initial=()=>({level,x:0,y:1500,z:0,pitch:0,yaw:0,bank:0,power:1,speed:model.topSpeed*.70,mods:[0,0,0]});
 const p=initial(),input={turn:0,bank:0,pitchTarget:0,throttle:0};
 let acceleration=0;
 while(p.speed<model.topSpeed*.90&&acceleration<60){
  moveAircraft(p,input,step);acceleration+=step;
 }
 const turning=initial();turning.speed=model.speed;turning.power=0;
 let turnTime=0,angle=0;
 while(angle<Math.PI&&turnTime<60){
  const before=turning.yaw;
  moveAircraft(turning,{...input,turn:1,bank:Math.PI/3},step);
  angle+=Math.atan2(Math.sin(turning.yaw-before),Math.cos(turning.yaw-before));turnTime+=step;
 }
 const values=[Math.round(model.topSpeed*3.6),model.armor,acceleration,turnTime];
 trials.set(level,values);return values;
}
export function showPerformance(element,level,baseline){
 const values=measuredPerformance(level),compare=Number.isInteger(baseline)&&level!==baseline?measuredPerformance(baseline):null;
 const names=[['平飞极速','Top speed'],['基础耐久','Hull'],['加速 70% → 90%','70% → 90% speed'],['巡航掉头 180°','Cruise 180° turn']];
 element.replaceChildren(...values.map((value,i)=>{
  const box=document.createElement('div'),label=document.createElement('span'),number=document.createElement('b');
  label.textContent=t(...names[i]);const digits=i<2?0:2,unit=[' km/h','',' s',' s'][i];
  number.textContent=value.toFixed(digits)+unit;box.append(label,number);
  if(compare){
   const diff=value-compare[i],delta=document.createElement('small');
   delta.textContent=(diff>0?'+':'')+diff.toFixed(digits)+unit;
   box.append(delta);
  }
  return box;
 }));
}
export function showLoadout(level,baseline){
 const m=models[level],kit=loadouts[level];
 const {feature,modes}=avionics[level];
 document.getElementById('inspectRole').textContent=t(m.role)+' · '+t(m.handling);
 const [bio,enBio,play,enPlay]=fieldGuide[level];
 document.getElementById('inspectGuide').textContent=t(bio,enBio)+' '+t(play,enPlay);
 const system=combatSystem(level);
 const features=[t(...feature)];
 if(system)features.push((system.passive?t('被动 · ','Passive · '):'Shift · ')+t(...system.label)+'　'+t(...system.detail));
 if(system?.shield)features.push(t('护盾','Shield')+' '+shieldCapacity(level,m.armor));
 document.getElementById('inspectFeature').textContent=features.join(' · ');
 document.getElementById('inspectAvionics').replaceChildren(...modes.map(optic=>{
  const row=document.createElement('li');
  const name=t(...opticNames[optic.type]);
  const data=optic.range?' · '+(optic.range/1000).toFixed(1)+' km · '+(2*optic.angle)+'°':'';
  row.textContent=name+(optic.palette?' · '+t(optic.palette==='black'?'黑热':'白热'):'')+data;
  return row;
 }));
 showPerformance(document.getElementById('inspectSpecs'),level,baseline);
 showWeapons(document.getElementById('inspectKit'),kit);
}
export function showCatalogData(level){
 const model=models[level],system=combatSystem(level);
 showPerformance(document.getElementById('catalogSpecs'),level);
 const rates=[
  [t('巡航速度','Cruise speed'),Math.round(model.speed*3.6)+' km/h'],
  [t('标称滚转率','Nominal roll rate'),Math.round(model.rollRate*180/Math.PI)+'°/s'],
  [t('标称俯仰率','Nominal pitch rate'),Math.round(model.pitchRate*180/Math.PI)+'°/s'],
  [t('基础加速度','Base acceleration'),model.accel+' m/s²'],
 ];
 document.getElementById('catalogHandling').replaceChildren(...rates.map(([title,value])=>{
  const box=document.createElement('div'),label=document.createElement('span'),number=document.createElement('b');
  label.textContent=title;number.textContent=value;box.append(label,number);return box;
 }));
 showWeapons(document.getElementById('catalogKit'),loadouts[level]);
 const systems=[t(...avionics[level].feature)];
 if(level>=DECOY_LEVEL)systems.push(t('诱饵弹组','Flare salvos')+' ×'+DECOY_COUNT);
 if(system)systems.push((system.passive?t('被动 · ','Passive · '):'Shift · ')+t(...system.label)+' · '+t(...system.detail)+(system.passive?'':' · '+t('冷却','cooldown')+' '+system.cooldown+' s'));
 if(system?.shield)systems.push(t('盾量','Shield capacity')+' '+shieldCapacity(level,model.armor));
 document.getElementById('catalogSystems').textContent=systems.join('　·　');
}
function showWeapons(element,kit){
 element.replaceChildren(...kit.map(w=>{
  const tr=document.createElement('tr');
  const tracking=w.assist?t('辅助瞄准'):w.kind==='gun'?t('准星微调','Near-sight lead assist'):t(roles[w.kind],w.kind==='signature'?'Airframe special':w.kind==='surface'?'Autonomous surface search':w.kind==='emitter'?'Lock-on energy weapon':undefined);
  const lock=w.lockTime?' · '+w.lockTime.toFixed(2)+' s':'';
  const damage=w.pattern==='lance'?w.minDamage+'–'+w.damage:w.pattern==='hive'?w.damage+t(' / 架',' / drone'):w.pattern==='ram'?Number((w.damage*.56).toFixed(1))+' + '+w.damage:w.pattern==='tide'?w.damage+' + '+w.damage*.6:w.damage;
  for(const text of [t(w.label,w.en),damage,w.delay.toFixed(2)+' s',tracking+lock]){const td=document.createElement('td');td.textContent=text;tr.append(td)}
  const note=weaponNotes[w.detail??w.flight]??patternText[w.pattern];
  if(note){const noteLine=document.createElement('small');noteLine.textContent=t(...note);tr.firstChild.append(noteLine)}
  if(w.speed){const velocity=document.createElement('small');velocity.textContent=t(w.kind==='gun'?'炮口初速':'弹体巡航',w.kind==='gun'?'Muzzle velocity':'Missile cruise')+' '+w.speed+' m/s';tr.firstChild.append(velocity)}
  if(w.burst||w.salvo||w.fan){const unit=document.createElement('small');unit.textContent=t('每轮合计','per salvo');tr.children[1].append(unit)}
  if(w.pattern==='tide'||w.pattern==='ram'){const label=document.createElement('small');label.textContent=w.pattern==='ram'?t('突进 + 末段','entry + finish'):t('主目标 + 跳链','primary + chained');tr.children[1].append(label)}

  if(w.range){const range=document.createElement('small');range.textContent=(w.kind==='signature'?t('作用距离','Reach'):t('索敌','Acquisition range'))+' '+(w.range/1000).toFixed(2)+' km';tr.lastChild.append(range)}
  if(w.hold){
   const waiting=document.createElement('small');
   waiting.textContent=t('待机','Afloat for')+' '+w.hold+' s · '+t('目标高度 ≤','Target altitude ≤')+' '+w.maxAltitude+' m';
   tr.lastChild.append(waiting)
  }
  return tr
 }))
}
