import {models} from './sim.mjs?v=20261207-stall';
import {legacyLevel,TIER_SCHEMA} from './aircraft.mjs';
import {language,t} from './language.mjs?v=20261207-stall';
const $=id=>document.getElementById(id),prefix='cape-sortie-';
const sortieKeys={'公共空域':'cape-public-sortie'};
export function flightRecords(release){
 let active=null,roomPlanes=[],mine='',last='';
 function store(){if(active)try{localStorage.setItem(prefix+active.id,JSON.stringify(active))}catch{}}
 function history(){const rows=[];for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key?.startsWith(prefix))try{const r=JSON.parse(localStorage.getItem(key));if(r&&Number.isFinite(r.date))rows.push({...r,level:r.tierSchema===TIER_SCHEMA?Math.max(1,r.level):legacyLevel(r.level),tierSchema:TIER_SCHEMA})}catch{}}
  return rows.sort((a,b)=>b.date-a.date)}
 function start(name,room,pilot,resumed){
  const logs=history(),now=Date.now();
  const key=sortieKeys[room];
  let prior;
  if(resumed&&key)try{prior=JSON.parse(sessionStorage.getItem(key))}catch{}
  active=prior?.id&&prior.pilot===pilot?logs.find(r=>r.id===prior.id):null;
  active??={id:now+'-'+Math.random().toString(36).slice(2,8),date:now,name,room,kills:0,deaths:0,best:0,hits:0,fired:0,level:1,tierSchema:TIER_SCHEMA};
  if(key)try{sessionStorage.setItem(key,JSON.stringify({pilot,id:active.id}))}catch{}
  roomPlanes=[];last='';
  for(const r of logs.filter(r=>r.id!==active.id).slice(19))localStorage.removeItem(prefix+r.id);store()
 }
 function tableRow(cells,selected=false){const tr=document.createElement('tr');if(selected)tr.className='ownRow';for(const value of cells){const td=document.createElement('td');td.textContent=value;tr.append(td)}return tr}
 function render(){
  const logs=history().filter(r=>r.id!==active?.id);if(active)logs.unshift(active);
  const current=active||logs[0];$('recordMetrics').replaceChildren(...[['击落',current?.kills||0],['坠毁',current?.deaths||0],['最高连击',current?.best||0],['命中率',current?.fired?Math.round(current.hits/current.fired*100)+'%':'—']].map(([label,value])=>{const div=document.createElement('div'),b=document.createElement('b'),span=document.createElement('span');b.textContent=value;span.textContent=t(label);div.append(b,span);return div}));
  $('metricTitle').textContent=t(active?'本次出击':'上次出击');$('liveScores').hidden=!active;
  $('scoreRows').replaceChildren(...[...roomPlanes].sort((a,b)=>b.kills-a.kills||a.deaths-b.deaths).map((p,i)=>tableRow([i+1,p.id===mine?t('你','You'):p.bot?'AI':t('玩家','Player'),t(models[p.level].name),p.kills,p.deaths],p.id===mine)));
  $('historyRows').replaceChildren(...logs.slice(0,8).map(r=>tableRow([new Date(r.date).toLocaleTimeString(language(),{hour:'2-digit',minute:'2-digit'}),t(r.room),r.kills+' / '+r.deaths,t((models[r.level]??models[1]).name)])));
  $('emptyHistory').hidden=!!logs.length
 }
 function update(p,all){if(!active)return;mine=p.id;roomPlanes=all;
  const highest=Math.max(active.level,p.peakLevel??p.level);
  const key=[p.kills,p.deaths,p.best,p.hits,p.fired,highest].join('/');if(last!==key){last=key;for(const k of ['kills','deaths','best','hits','fired'])active[k]=p[k]||0;active.level=highest}
  if($('records').open)render()
 }
 setInterval(store,5000);addEventListener('pagehide',store);
 function toggle(){const dialog=$('records');if(dialog.open){dialog.close();return}release();store();render();dialog.showModal()}
 $('openRecord').onclick=$('scoreBtn').onclick=toggle;$('closeRecord').onclick=()=>$('records').close();
 $('records').addEventListener('keydown',e=>{if(e.code==='KeyB'){e.stopPropagation();e.preventDefault();$('records').close()}});
 return {start,update,toggle,refreshLanguage(){if($('records').open)render()},end(){store();active=null;roomPlanes=[]}}
}
