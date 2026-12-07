import {engineOutput} from './sim.mjs?v=20261207-shield';
import {SOUND_SPEED,hasPropeller,models} from './aircraft.mjs';
import {energyStyle,loadouts} from './weapons.mjs?v=20261207-shield';

// For a moving listener, detect the outward crossing of another aircraft's wake.
export class BoomObserver {
 constructor(){this.tracks=new Map()}
 reset(){this.tracks.clear()}
 update(planes,listener,time,onPass){
  const next=new Map();
  if(!listener.dead)for(const p of planes){
   if(p.id===listener.id||p.dead||p.speed<=SOUND_SPEED)continue;
   const x=listener.x-p.x,y=listener.y-p.y,z=listener.z-p.z;
   const range=Math.hypot(x,y,z);if(range>2300)continue;
   const cp=Math.cos(p.pitch);
   const aft=x*Math.sin(p.yaw)*cp-y*Math.sin(p.pitch)+z*Math.cos(p.yaw)*cp;
   const lateral=Math.sqrt(Math.max(0,range*range-aft*aft));
   const mach=p.speed/SOUND_SPEED;
   const margin=aft-lateral*Math.sqrt(mach*mach-1);
   const last=this.tracks.get(p.id);
   let cooldown=last?.cooldown??-Infinity;
   const dx=p.x-(last?.x??p.x),dy=p.y-(last?.y??p.y),dz=p.z-(last?.z??p.z);
   if(last&&last.deadCount===p.deaths&&time-last.t<.55&&time>last.t&&
      Math.hypot(dx,dy,dz)<p.speed*(time-last.t)+55&&last.margin<0&&margin>=0&&time>=cooldown){
    const pan=(-x*Math.cos(listener.yaw)+z*Math.sin(listener.yaw))/Math.max(1,range);
    onPass(Math.max(0,1-range/2300)**1.7,pan);cooldown=time+3.5
   }
   next.set(p.id,{margin,cooldown,t:time,x:p.x,y:p.y,z:p.z,deadCount:p.deaths})
  }
  this.tracks=next
 }
}

export class FlightAudio {
 constructor(){this.volume=.48;this.booms=new BoomObserver();this.waterID=-1;this.impactID=0;this.blasts=new Map();this.machArmed=false;this.passes=new Map();this.nextBreath=0}
 unlock(){
  this.speech=window.speechSynthesis;this.speech?.getVoices();
  if(!this.ctx){
   const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;
   try{this.ctx=new Context()}catch{return}
   const c=this.ctx;this.master=c.createGain();this.master.gain.value=this.volume;this.master.connect(c.destination);
   this.buffer=c.createBuffer(1,c.sampleRate,c.sampleRate);
   const samples=this.buffer.getChannelData(0);let prev=0;
   for(let i=0;i<samples.length;i++){prev=.35*prev+.65*(Math.random()*2-1);samples[i]=prev}
   this.rush=c.createBufferSource();this.rush.buffer=this.buffer;this.rush.loop=true;
   this.filter=c.createBiquadFilter();this.filter.type='lowpass';this.filter.Q.value=.5;
   this.wind=c.createGain();this.wind.gain.value=0;
   this.rush.connect(this.filter).connect(this.wind).connect(this.master);this.rush.start();
   const rainBand=c.createBiquadFilter();rainBand.type='bandpass';rainBand.frequency.value=2700;rainBand.Q.value=.48;
   this.rainGain=c.createGain();this.rainGain.gain.value=0;
   this.rush.connect(rainBand).connect(this.rainGain).connect(this.master);
   this.motor=c.createOscillator();this.motorGain=c.createGain();this.motorGain.gain.value=0;
   this.cabin=c.createBiquadFilter();this.cabin.type='lowpass';this.cabin.Q.value=.55;
   this.motor.connect(this.motorGain).connect(this.cabin).connect(this.master);this.motor.start();
   this.exhaust=c.createBiquadFilter();this.exhaust.type='bandpass';this.exhaust.Q.value=.65;
   this.exhaustGain=c.createGain();this.exhaustGain.gain.value=0;
   this.rush.connect(this.exhaust).connect(this.exhaustGain).connect(this.cabin)
  }
  if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{})
 }
 setVolume(volume){this.volume=volume;if(this.ctx)this.master.gain.setTargetAtTime(document.hidden?0:volume,this.ctx.currentTime,.025);if(!volume||document.hidden)this.quietVoice()}
 quietVoice(){if(this.spoken){this.speech.cancel();this.spoken=null}}
 announce(report){
  const prefix=document.documentElement.lang.split('-')[0].toLowerCase();
  const voice=this.speech?.getVoices().find(v=>v.localService&&v.lang.split(/[-_]/)[0].toLowerCase()===prefix);
  if(!voice||!report.digital||!window.SpeechSynthesisUtterance)return;
  this.quietVoice();const line=new SpeechSynthesisUtterance(report.title);
  line.lang=voice.lang;line.voice=voice;line.rate=1.12;line.volume=this.volume*.83;
  line.onend=line.onerror=()=>{if(this.spoken===line)this.spoken=null};this.spoken=line;this.speech.speak(line)
 }
 reset(){this.passes.clear();this.nextBreath=0;this.booms.reset();this.blasts.clear();this.last=null;this.waterID=-1;this.impactID=0;this.warning='';this.lastWarn=-20;
  this.lastThreat=0;this.lastThreatTone=-20;
  this.lastThunder=-1;
  this.machArmed=false;
  this.quietVoice();
  if(this.ctx){this.motorGain.gain.value=0;this.wind.gain.value=0;this.ctx.close().catch(()=>{});this.ctx=null}
 }
 tone(frequency,level,at,length,endFrequency=frequency,wave='sine'){
  const c=this.ctx,o=c.createOscillator(),g=c.createGain();o.type=wave;
  o.frequency.setValueAtTime(frequency,at);o.frequency.exponentialRampToValueAtTime(endFrequency,at+length);
  g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(Math.max(.0002,level),at+.009);g.gain.exponentialRampToValueAtTime(.0001,at+length);
  o.connect(g).connect(this.master);o.start(at);o.stop(at+length+.015);o.onended=()=>{o.disconnect();g.disconnect()}
 }
 burst(level,cutoff,at,length,pan=0){
  if(level<.007)return;const c=this.ctx,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
  f.type='lowpass';f.frequency.setValueAtTime(cutoff,at);f.frequency.exponentialRampToValueAtTime(Math.max(75,cutoff*.23),at+length);
  g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(level,at+.008);g.gain.exponentialRampToValueAtTime(.0001,at+length);
  s.buffer=this.buffer;s.loop=length>.68;s.connect(f).connect(g);const direction=c.createStereoPanner?.();if(direction){direction.pan.value=Math.max(-1,Math.min(1,pan));g.connect(direction).connect(this.master)}else g.connect(this.master);
  s.start(at,Math.random()*.32);s.stop(at+length+.02);s.onended=()=>{s.disconnect();f.disconnect();g.disconnect();direction?.disconnect()}
 }
 flybys(planes,me,seated,now){
  const c=this.ctx,cp=Math.cos(me.pitch),sp=Math.sin(me.pitch),cy=Math.cos(me.yaw),sy=Math.sin(me.yaw);
  const close=planes.filter(p=>p.id!==me.id&&!p.dead&&!p.cloaked&&!me.dead)
   .map(p=>({p,dx:p.x-me.x,dy:p.y-me.y,dz:p.z-me.z}))
   .map(v=>({...v,d:Math.hypot(v.dx,v.dy,v.dz)})).filter(v=>v.d<830).sort((a,b)=>a.d-b.d).slice(0,3);
  const keep=new Set();
  for(const {p,dx,dy,dz,d} of close){
   keep.add(p.id);let voice=this.passes.get(p.id);
   if(!voice){
    const src=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain(),pan=c.createPanner();
    src.buffer=this.buffer;src.loop=true;filter.type='bandpass';filter.Q.value=.82;gain.gain.value=0;
    pan.panningModel='HRTF';pan.rolloffFactor=0;
    src.connect(filter).connect(gain).connect(pan).connect(this.master);src.start();
    voice={src,filter,gain,pan,d,time:now};this.passes.set(p.id,voice);
   }
   const side=dx*cy-dz*sy,aft=dx*sy+dz*cy;
   const up=seated?dy*cp+aft*sp:dy,back=seated?aft*cp-dy*sp:aft;
   const bank=seated?me.bank:0,cb=Math.cos(bank),sb=Math.sin(bank);
   const length=Math.max(1,d);
   for(const [param,n] of [[voice.pan.positionX,side*cb+up*sb],[voice.pan.positionY,up*cb-side*sb],[voice.pan.positionZ,back]])param.setTargetAtTime(n/length,now,.032);
   const closing=(voice.d-d)/Math.max(.05,now-voice.time);
   voice.filter.frequency.setTargetAtTime(Math.max(160,Math.min(2800,(hasPropeller(p.level)?530:1100)+closing*1.1)),now,.08);
   voice.gain.gain.setTargetAtTime((1-d/830)**2*(seated?.33:.56),now,.05);
   voice.d=d;voice.time=now;
  }
  for(const [id,v] of this.passes)if(!keep.has(id)){
   v.gain.gain.setTargetAtTime(.0001,now,.04);v.src.stop(now+.18);
   v.src.onended=()=>{v.src.disconnect();v.filter.disconnect();v.gain.disconnect();v.pan.disconnect()};
   this.passes.delete(id);
  }
 }
 doubleBoom(gain,pan=0){
  const t=this.ctx.currentTime;
  this.burst(gain*.92,2100,t,.17,pan);
  this.burst(gain*.73,1150,t+.105,.29,pan);
  this.tone(102,gain*.29,t,.41,40)
 }
 update(state,me,warn,seated,weather,feel={}){
  const c=this.ctx,canPlay=c?.state==='running'&&this.volume>0&&!document.hidden;
  const continuing=this.last&&!this.last.dead&&this.last.deaths===me.deaths&&this.last.level===me.level;
  if(me.dead||!continuing)this.machArmed=false;
  if(!me.dead&&me.speed<SOUND_SPEED*.96)this.machArmed=true;
  const crossed=Boolean(continuing&&this.machArmed&&!me.dead&&me.speed>=SOUND_SPEED);
  if(crossed)this.machArmed=false;
  const nextBlasts=new Map();
  for(const p of state.planes){
   const burst=p.wreck?.burst;if(!burst)continue;
   nextBlasts.set(p.id,p.deaths);
   if(!canPlay||this.blasts.get(p.id)===p.deaths||p.wreck.age>.55)continue;
   const range=Math.hypot(me.x-burst.x,me.y-burst.y,me.z-burst.z);
   if(range<1500){const gain=(1-range/1500)**2;
    this.burst(gain*.78,1700,c.currentTime+range/SOUND_SPEED,.44)
   }
  }
  this.blasts=nextBlasts;
  this.booms.update(state.planes,me,state.t,(gain,pan)=>{
   if(canPlay)this.doubleBoom(Math.min(1,gain*1.45),pan)
  });
  if(canPlay){
   const now=c.currentTime,jet=!hasPropeller(me.level),power=(1+me.power)/2,engine=me.damage?.engine??0;
   for(const e of state.combatEvents??[]){
    if(e.id<=this.impactID||!this.last)continue;
    if(e.kind==='ray'&&e.power!=null){
     const [x,y,z]=e.points[0],distance=Math.hypot(me.x-x,me.y-y,me.z-z);
     if(distance<1500){
      const gain=(1-distance/1500)**2*(.22+.56*e.power);
      const at=now+Math.max(0,distance/SOUND_SPEED-(state.t-e.t));
      this.burst(gain,2450,at,.15+.21*e.power);this.tone(470,gain*.32,at,.20+.15*e.power,77);
     }
     continue;
    }
    if(!['missile-impact','hive-hit','hive-guard','hive-launch','wreck-impact'].includes(e.kind))continue;
    const [x,y,z]=e.points.at(-1),dx=x-me.x,dz=z-me.z,d=Math.hypot(dx,y-me.y,dz);
    if(d>1650||state.t-e.t>.35)continue;
    const small=e.style==='small'||e.kind==='hive-guard'||e.kind==='hive-launch',gain=(small?.23:.53)*(1-d/1650)**2;
    const travel=Math.max(0,d/SOUND_SPEED-(state.t-e.t));
    const pan=(dx*Math.cos(me.yaw)-dz*Math.sin(me.yaw))/Math.max(1,d);
    if(e.kind==='wreck-impact'){
     this.burst(gain*1.35,1250,now+travel,.52,pan);this.tone(88,gain*.45,now+travel,.62,32);
    }else this.burst(gain,small?2200:1550,now+travel,small?.19:.37,pan);
   }
   if(crossed){
    if(seated){this.burst(.72,740,now,.40);this.tone(92,.21,now,.31,46)}
    else this.doubleBoom(.92)
   }
   const threat=me.threat??0;
   if(!me.dead&&threat&&(this.lastThreat!==threat||threat===3&&state.t-(this.lastThreatTone??-20)>.52)){
    if(threat===3){this.tone(1120,.12,now,.09);this.tone(1430,.10,now+.12,.09)}
    else this.tone(threat===2?890:640,.075,now,.12);
    this.lastThreatTone=state.t;
   }
   this.lastThreat=threat;
   this.flybys(state.planes,me,seated,now);
   const running=me.dead?0:engineOutput(me),skim=feel.skim??0;
   if(continuing&&me.lastHit&&me.lastHit.t!==this.last.lastHit?.t){
    const pan=Math.max(-1,Math.min(1,me.lastHit.x/2.5));
    this.burst(.49,5200,now,.060,pan);this.burst(.19,1650,now+.017,.14,pan);
   }
   if(seated&&!me.dead&&feel.buffet>.30&&now>=this.nextBreath){
    const effort=feel.buffet;
    this.burst(.09+effort*.15,1650,now,.25);
    this.burst(.09+effort*.17,920,now+.28,.42);this.nextBreath=now+1.68-effort*.56;
   }
   this.cabin.frequency.setTargetAtTime(seated?620:5400,now,.16);
   this.exhaust.frequency.setTargetAtTime((jet?420:190)+640*power,now,.12);
   this.exhaustGain.gain.setTargetAtTime((jet?.18:.07)*running*(.28+power)*(seated?.31:1),now,.10);
   this.motor.type=jet?'sine':'triangle';
   this.motor.frequency.setTargetAtTime((jet?110+power*125:30+power*47)*Math.max(.45,running)*(1-.19*engine),now,.09);
   this.motorGain.gain.setTargetAtTime((jet?.038:.064)*running*(seated?.73:1),now,.08);
   const envelope=models[me.level],localPace=Math.min(1,Math.max(0,(me.speed-envelope.speed*.64)/(envelope.topSpeed-envelope.speed*.64)));
   const airflow=Math.min(1,Math.max(0,Math.log1p(me.speed/180)/2));
   this.filter.frequency.setTargetAtTime((470+2300*airflow+680*localPace+skim*1450)*(seated?.66:1),now,.14);
   this.wind.gain.setTargetAtTime((me.dead?0:.015+.18*airflow+.075*localPace+.17*skim)*(seated?.59:1),now,.14);
   const rain=(weather?.rain??0)*Math.max(0,Math.min(1,(2050-me.y)/560));
   this.rainGain.gain.setTargetAtTime(rain*(seated?.05:.09),now,.24);
   const strike=weather?.lightning;
   if(strike&&strike.t!==this.lastThunder){
    this.lastThunder=strike.t;
    const dx=strike.x-me.x,dz=strike.z-me.z;
    const distance=Math.hypot(dx,(strike.y*.56)-me.y,dz);
    const travel=distance/SOUND_SPEED-(state.t-strike.t);
    if(distance<14000&&travel>-.16){
     const start=now+Math.max(0,travel),pan=(dx*Math.cos(me.yaw)-dz*Math.sin(me.yaw))/Math.max(1,distance);
     const gain=(seated?.40:.53)/(1+(distance/2400)**1.42);
     this.burst(gain,distance<2850?930:420,start,.78,pan);
     this.burst(gain*.70,280,start+.27,1.48,pan*.75);
     this.burst(gain*.36,160,start+.83,1.86,pan*.55);
    }
   }
   if(me.lock>=1&&loadouts[me.level][me.activeSlot]?.kind==='guided'&&
      (this.last?.lock<1||this.last?.target!==me.target))this.tone(910,.08,now,.095);
   if(me.stall>.62&&!(this.last?.stall>.62))this.tone(415,.25,now,.12,280);
   if(this.last&&me.fired>this.last.fired){
    const weapon=loadouts[me.level][me.activeSlot],gun=weapon?.kind==='gun',energy=energyStyle[weapon?.energy];
    if(weapon?.kind==='surface')this.burst(.20,880,now,.13);
    else if(energy){
     this.tone(energy.tone,gun?.11:.16,now,gun?.12:.22,energy.tone*.53,'triangle');
     this.burst(gun?.10:.22,energy.tone*3,now,gun?.065:.18)
    }else if(gun&&weapon.detail==='heavy'){
     this.burst(.62,840,now,.16);this.tone(113,.12,now,.09,54,'triangle')
    }else if(gun&&weapon.detail==='rapid'){
     this.burst(.32,2100,now,.065);this.burst(.23,1900,now+.041,.055)
    }else this.burst(gun?.4:.48,gun?1850:1250,now,gun?.09:.28)
   }
   if(me.wreck?.canopy&&me.wreck.age<.38&&this.last?.deaths!==me.deaths){
    this.burst(.61,7400,now,.19);
    this.tone(2460,.064,now,.10,1370,'triangle');
    this.burst(.22,3800,now+.059,.11)
   }
   if(warn&&warn.key!==this.warning&&state.t-(this.lastWarn??-20)>1.25){
    this.tone(715,.095,now,.11);if(warn.digital)this.tone(990,.09,now+.16,.13);
    this.announce(warn);this.lastWarn=state.t;this.warning=warn.key
   }
   for(const e of state.waterEvents??[]){
    if(!this.last||e.id<=this.waterID||state.t-e.t>.42)continue;
    const d=Math.hypot(me.x-e.x,me.y,me.z-e.z);
    const heavy=e.kind==='aircraft',dive=e.kind==='dive',raised=e.kind==='surface-launch',radius=raised?1450:720;
    if(d>radius)continue;
    const scale=(1-d/radius)**2,at=now+Math.max(0,d/SOUND_SPEED-(state.t-e.t));
    this.burst((heavy?.85:dive?.47:raised?.68:.17)*scale,heavy||dive?1650:raised?2600:3300,at,heavy?.60:dive?.36:raised?.48:.12);
    if(raised)this.burst(.38*scale,810,at+.095,.51);
   }
  }
  for(const e of state.waterEvents??[])this.waterID=Math.max(this.waterID,e.id);
  for(const e of state.combatEvents??[])this.impactID=Math.max(this.impactID,e.id);
  if(!warn){this.warning='';this.quietVoice()}this.last=me;
  return crossed
 }
}
