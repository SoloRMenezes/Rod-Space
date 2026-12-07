// Fictional arcade loadouts. Each entry is the actual room damage per hit.
import {sameTeam} from './modes.mjs?v=20261207-shield';
import {obstacleHit} from './map-solids.mjs?v=20261207-cover';
function gun(label,damage,delay,speed,life,assistRange=0,lockTime=0){
 return {label,kind:'gun',damage,delay,speed,life,assist:assistRange>0,range:assistRange,lockTime};
}
function seeker(label,damage,delay,speed,life,range,lockTime,steer){
 return {label,kind:'guided',damage,delay,speed,life:life+.65,range,lockTime,steer:steer*1.55};
}
function rifle(label,en,stats,options={}){
 const w={...gun(label,...stats),en,...options};
 const barrels=w.salvo?w.ports.length:1;
 w.roundsPerTrigger=barrels*(w.burst??1)*(w.fan?3:1);
 const sustained=w.energy?3.4:w.delay>=.24?3.8:4.8;
 w.capacity=Math.ceil(sustained/w.delay)*w.roundsPerTrigger;
 w.reload=w.energy?1.65:w.delay>=.24?2.45:2.1;
 return w;
}
const missile=(label,en,stats,flight,options={})=>({...seeker(label,...stats),en,flight,...options});
function signature(label,en,pattern,damage,delay,range,energy,options={}){
 return {kind:'signature',label,en,pattern,damage,delay,range,energy,...options};
}
export const locksOn=weapon=>weapon.kind==='guided'||weapon.kind==='emitter';
export const energyStyle={
 pulse:{color:0x59caff,core:0xe3f9ff,width:.26,length:10,padding:.34,tone:620},
 bluePlasma:{color:0x507dff,core:0xc9edff,width:.48,length:5.6,padding:.48,tone:410},
 plasma:{color:0xff813f,core:0xffe6a5,width:.58,length:4.6,padding:.58,tone:275},
 ion:{color:0x59f7c2,core:0xd8fff1,width:.34,length:13,padding:.40,tone:485},
 beam:{color:0xb7d7ff,core:0xffffff,width:.16,length:25,padding:.19,tone:1040},
 phase:{color:0xbb83ff,core:0xf1dcff,width:.34,length:29,padding:.36,tone:840},
};
export const DECOY_LEVEL=6,DECOY_COUNT=4,DECOY_COOLDOWN=4;
export const loadouts=[
 ,
 [rifle('交错翼枪','Crossing wing guns',[13,.115,485,1.15],{ports:[[-2.8,.02,1],[2.8,.02,1]],converge:108,detail:'crossing'}),rifle('重炮点射','Heavy snap cannon',[46,.43,580,1.25],{detail:'heavy'})],
 [rifle('高速航炮','Rapid autocannon',[12,.071,630,1.28],{detail:'rapid'})],
 [rifle('双炮短点射','Twin burst cannon',[58,.27,690,1.36],{ports:[[-.85,.06,3],[.85,.06,3]],salvo:true,burst:2,detail:'paired'})],
 [rifle('高速截击重炮','High-velocity cannon',[69,.265,910,1.55],{detail:'heavy'})],
 [rifle('截击航炮','Interceptor cannon',[35,.125,825,1.53]),missile('热追踪弹','Heat seeker',[114,2.8,390,3.10,710,.85,1.85],'tail')],
 [rifle('持续压制转管炮','Rotary cannon',[23,.065,850,1.60,520,.40],{detail:'rapid'}),missile('滑翔截击弹','Glide interceptor',[137,2.64,465,3.27,900,.86,2.0],'glide')],
 [rifle('内置精瞄航炮','Internal cannon',[40,.105,885,1.68,650,.36]),missile('近距格斗弹','Dogfight missile',[152,2.32,520,3.45,1020,.60,2.60],'quick')],
 [rifle('高速双点炮','Interceptor burst cannon',[85,.194,915,1.72,760,.34],{burst:2}),missile('远程截击弹','Long-range interceptor',[166,2.34,655,4.35,1620,.67,2.75],'lead')],
 [rifle('双联压制炮','Twin suppression guns',[50,.103,940,1.8,850,.31],{ports:[[-1.28,.06,2.8],[1.28,.06,2.8]],salvo:true}),missile('速燃格斗弹','Snap dogfight missile',[179,2.18,645,3.72,1360,.42,3.05],'sprint')],
 [rifle('双翼压制炮','Twin-wing cannon',[52,.100,955,1.84,930,.29],{ports:[[-3.4,.02,1],[3.4,.02,1]],converge:170}),
  missile('侧弧截击弹','Banking interceptor',[201,1.9,735,4.1,1530,.32,3.65],'flank')],
 [rifle('高速截击炮','High-speed interceptor cannon',[60,.105,1035,1.90,1040,.27]),missile('双架重型截击弹','Twin-rack heavy interceptor',[209,2.15,775,4.35,1840,.48,3.25],'lead',{ripple:true,detail:'ripple'})],
 [rifle('叉尖脉冲炮','Fork pulse cannon',[64,.098,1100,1.96,1160,.25],{ports:[[-1.38,.04,4.1],[1.38,.04,4.1]],salvo:true,converge:180,energy:'pulse',detail:'fork'}),signature('双叉汇流','Fork convergence','fork',232,.88,1050,'pulse',{aimAngle:26,beamTargets:1})],
 [rifle('扇形翼炮','Fan cannon',[68,.096,1120,2.02,1230,.23],{fan:true,detail:'fan'}),signature('潮汐脉冲','Tidal pulse','tide',330,1.8,980,'pulse',{aimAngle:28})],
 [rifle('中央联控炮','Centerline cannon',[73,.093,1160,2.08,1290,.215]),signature('四翼交叉火线','Four-wing crossfire','cross',274,1.35,1250,'bluePlasma',{aimAngle:37,beamTargets:4})],
 [rifle('双矛炮','Twin lance cannon',[78,.092,1180,2.14,1340,.20],{ports:[[-1.28,.01,4.2],[1.28,.01,4.2]],salvo:true,detail:'parallel'}),signature('跳弧雷球','Arc sphere','orb',330,2.4,1450,'ion',{aimAngle:45,beamTargets:1,jumpRange:620,arcRadius:58})],
 [rifle('环波炮','Ring-wave cannon',[84,.092,1215,2.20,1380,.185],{ring:true,detail:'ring'}),signature('环冠贯穿炮','Crown rail lance','lance',1440,.95,2800,'beam',{aimAngle:32,followAngle:56,charge:1.2,minDamage:340,beamTargets:1})],
 [rifle('双联速射炮','Close-range twin cannon',[90,.092,1240,2.25,1420,.17],{ports:[[-.79,.02,3.3],[.79,.02,3.3]],salvo:true,close:true,detail:'close'}),signature('破阵冲环','Breach ram','ram',940,3.2,650,'phase',{window:.78,ringRadius:405,thrust:390})],
 [rifle('月舱点炮','Moon pod cannon',[97,.092,1280,2.29,1460,.154],{ports:[[-4.4,.08,1.1],[4.4,.08,1.1]],converge:350}),signature('双翼攻击机','Strike wings','wingpair',180,10,1400,'bluePlasma')],
];
loadouts[15][0].supply='capacitor';
loadouts[18][0].supply='continuous';
export const hiveSystem=signature('蜂巢无人机群','Hive swarm','hive',240,5,1750,'ion',{flights:4,flightSize:4,focusAngle:26});
const firingKits=new Map();
function fit(level,slot,patch){
 const kit=loadouts[level].slice();kit[slot]={...kit[slot],...patch};firingKits.set(level,kit);
}
fit(8,1,{range:loadouts[8][1].range*1.5,speed:loadouts[8][1].speed*1.45});
fit(11,1,{delay:loadouts[11][1].delay*.5});
fit(12,1,{delay:.20});
export const activeLoadout=(p,time)=>p.skillUntil>time&&firingKits.has(p.level)?firingKits.get(p.level):loadouts[p.level];

export const weaponNotes={
 rapid:['按住持续扫射，适合咬尾','Hold for a sustained tail chase'],
 paired:['每次点射两轮，每轮双炮同时开火','Two short bursts from both barrels'],
 ripple:['双挂架可快速连续发射两枚，随后一起装填','Launch two in quick succession before both racks reload'],
 fork:['准星附近有目标时，两道光束在目标位置交汇','The two beams converge on a target near the sight'],
 crossing:['左右翼交替射击，近距离炮线交会','Alternating guns converge up close'],
 triple:['一次三发紧跟的点射','Three closely spaced rounds per burst'],
 heavy:['单发威力高，射击间隔较长','Heavy single rounds with a slower cadence'],
 focus:['持续开火时散布逐步收紧','Spread tightens during sustained fire'],
 dive:['先爬升，再从目标上方俯冲','Climbs and then dives on the target'],
 glide:['离架滑翔一段后点火冲刺','Glides after release, then ignites and accelerates'],
 flank:['按发射时的侧倾方向绕行','Curves to the side of your bank at launch'],
 turnback:['冲过头后回转补追一次','Turns back for one more pass after overshooting'],
 tail:['从目标尾后锁定更快，末段贴尾修正','Acquires faster from behind and closes on the tail'],
 surface:['任意飞行高度投放，最多 5 枚在水面待机，遇低空敌机出水点火','Drop from any flight altitude. Up to five wait on water and launch at low-flying enemies'],
 lead:['瞄准目标预计经过的位置','Aims for the target’s predicted flight path'],
 relock:['受一次诱饵干扰后尝试重锁','Attempts one reacquisition after a flare'],
 medium:['近乎笔直的中程追踪，可作为常规副武器','Direct mid-range pursuit'],
 sprint:['离架立即强推，加速最快','High-thrust ignition accelerates much faster off the rail'],
 steady:['远段平滑追踪，末段再快速修正','Smooth long-range tracking with a sharper terminal correction'],
 quick:['近距离锁得更宽、点火更快，适合狗斗','Wider close-range lock and quick ignition for dogfights'],
 fan:['中央火力最强，两侧扫过近距离','Strong center shot with a close-range fan'],
 quad:['四翼端齐射，合计为一轮伤害','Four wingtip missiles share one salvo’s damage'],
 parallel:['并列双炮同时发射','Fires two heavy rounds in parallel'],
 ring:['弹心直飞，近距离擦过也会造成少量伤害','A small shock ring can graze near misses'],
 close:['近距双炮齐射，距离拉开后伤害下降','Twin cannons hit hardest at close range'],
 moon:['两侧月牙舱一上一下追踪同一目标','One high and one low missile converge from the pods'],
};
export const roles={signature:'机型专属',gun:'直射',guided:'锁定追踪',emitter:'锁定能量武器',surface:'投放后自主索敌'};
export const patternText={
 fork:['前方出现瞄准标记即可开火，双束自动汇聚到同一目标','Fire when a contact is marked. Both beams converge on it'],
 tide:['水空通用，立即打击前方目标，并跳向附近一架敌机','Fires immediately above or below water and arcs to one nearby contact'],
 cross:['四翼分别指向前方最多四架标记敌机，只有一个目标时集中齐射','Four wings engage up to four marked contacts or converge on one'],
 orb:['雷球出手后短暂搜索前方敌机，擦近 58 米即可放电。命中后在 620 米内连续弹射，每架只命中一次。','Briefly searches ahead after launch and arcs to aircraft within 58 m. Chains to new contacts within 620 m, once per aircraft, with unlimited jumps.'],
 ram:['向前突进，先用扇形冲击扫开前方，再以环形冲击重击近身敌机。','Rush forward with an opening fan strike and finish with a close shock ring.'],
 wingpair:['右键展开双翼，两架攻击机从两侧前出并独立射击，母机重新伸出双翼，攻击机离队巡航，直至被击落或母机阵亡。','Deploy both wings as strike craft. The carrier regrows its wings while the strike craft fire, then patrol independently until destroyed or the carrier is lost.'],
 hive:['自动建立 48 架护航队，每 6 秒持续增援 12 架。待机节点以蓝色能量网连接，离阵或损失会留下缺口。蜂群先向前弹射，再环绕机身护航。遇袭时拦截来弹，数量充足时分派单机追击。','Automatically form a 48-drone escort and add twelve escorts every 6 s. Blue links open locally when an escort leaves or is lost. Drones fan out ahead and orbit the airframe. They intercept incoming fire and send spare units to strike.'],

 intercept:['锁定后瞬发命中，也可拦截近处追踪弹','Instant lock-on strike or nearby missile interception'],
 burst:['接近目标即引爆，等离子云同时伤害附近战机','Proximity burst damages nearby aircraft'],
 chain:['电弧在目标间跳跃，短暂中断武器锁定','Chains between aircraft and briefly jams targeting'],
 well:['引爆后短时间形成减速区','Creates a temporary slow zone after detonation'],
 lance:['按住右键蓄力，松开发射贯穿束。1.2 秒蓄满，光束变宽，满蓄可保留。','Hold RMB to charge. Release to fire a piercing beam. Width and damage peak at 1.2 s and hold until release.'],
 shear:['宽切面扫击编队，部分伤害穿过护盾','Wide sweep against formations, with partial shield bypass'],
 cascade:['电弧最多跳到五架战机，部分伤害穿盾','Chains across up to five aircraft and partially bypasses shields'],
 vortex:['重力场维持更久，并扩大减速范围','Extended gravity field slows targets across a wider area'],
 ghost:['细束贯穿成列战机，大部分伤害穿过护盾','Pierces aligned aircraft and bypasses most shield protection'],
 curtain:['相位切面横扫编队，并切断范围内敌方导弹制导','Sweeps formations and cuts hostile missile guidance across its path'],
};
// Only attacks downward by twelve or more tiers are restricted.
export const levelProtected=(attackerLevel,targetLevel)=>attackerLevel-targetLevel>=12;

export function sights(p,all,f,w,dt,time=0,track=p){
 let transfer=false;
 if(track.sightWeapon!==w.label){
  const previous=loadouts[p.level]?.find(item=>item.label===track.sightWeapon);
  transfer=track.lock>=1&&Boolean(track.target)&&((previous?.assist&&w.kind==='guided')||(previous?.kind==='guided'&&w.assist));
  if(!transfer){track.target=null;track.lock=0}
  track.sightWeapon=w.label;
 }
 if((!w.assist&&!locksOn(w))||p.jammedUntil>time){track.target=null;track.lock=0;return}
 let best=null,score=-Infinity,rate=1;
 for(const v of all){
  if(levelProtected(p.level,v.level)||sameTeam(p,v)||v.id===p.id||v.dead||v.safe>0||v.cloaked||v.level===7&&v.skillUntil>time||v.y<.8)continue;
  const dx=v.x-p.x,dy=v.y-p.y,dz=v.z-p.z,d=Math.hypot(dx,dy,dz);if(d<8||d>w.range)continue;
  if(v.level===7&&w.kind==='guided'&&d>w.range*.68)continue;
  const dot=(dx*f[0]+dy*f[1]+dz*f[2])/d;
  const tail=w.flight==='tail'&&(-Math.sin(v.yaw)*dx-Math.cos(v.yaw)*dz)/d>.56;
  const cone=w.assist?(p.bot?.982:.969):w.kind==='emitter'?.913:tail?.900:w.flight==='quick'&&d<620?.885:.933;
  const quality=w.assist?1:trackQuality(p,v);
  if(dot<1-(1-cone)*(.13+.87*quality)||obstacleHit(p,v))continue;
  if(transfer&&v.id===track.target&&v.deaths===track.sightLife){best=v;rate=(tail?1.55:1)*(.35+.65*quality);break}
  const weight=dot-d*.000012+(v.id===track.target ? .022 : 0);
  if(weight>score){score=weight;best=v;rate=(tail?1.55:1)*(.35+.65*quality)}
 }
 if(best?.id!==track.target||best?.deaths!==track.sightLife)track.lock=0;
 track.sightLife=best?.deaths;
 track.target=best?.id??null;track.lock=best?Math.min(1,track.lock+rate*dt/w.lockTime):0
}

export function gunAim(origin, nose, speed, life, candidates, locked) {
 const maxAngle = locked ? .28 : .075;
 const minimumDot = Math.cos(maxAngle);
 const deadline = locked ? life : Math.min(life, .9);
 let aim = nose, best = minimumDot;
 for (const pose of candidates) {
  const x = pose.x - origin.x, y = pose.y - origin.y, z = pose.z - origin.z;
  const rangeSquared = x*x + y*y + z*z;
  const rangeRate = x*pose.vx + y*pose.vy + z*pose.vz;
  const speedSquaredGap = speed*speed - pose.vx**2 - pose.vy**2 - pose.vz**2;
  // Solve for the time where distance to the moving aim point equals the round's travel distance.
  const denominator = Math.sqrt(rangeRate*rangeRate + speedSquaredGap*rangeSquared) - rangeRate;
  if (!(denominator > 0)) continue;
  const time = rangeSquared / denominator;
  if (time <= 0 || time > deadline) continue;
  const distance = speed*time;
  const lead = [(x+pose.vx*time)/distance, (y+pose.vy*time)/distance, (z+pose.vz*time)/distance];
  const alignment = lead[0]*nose[0] + lead[1]*nose[1] + lead[2]*nose[2];
  if (locked && alignment < minimumDot) {
   const lateral = Math.sqrt(Math.max(0, 1 - alignment*alignment));
   if (lateral > 1e-6) return lead.map((v,i) => nose[i]*minimumDot + (v - nose[i]*alignment)*Math.sin(maxAngle)/lateral);
  } else if (alignment >= best) {
   best = alignment;
   aim = lead;
  }
 }
 return aim;
}

// Arcade sight response depends on how quickly the contact crosses the display.
export function trackQuality(p,target){
 const axis=towards(p,target),velocity=q=>[-Math.sin(q.yaw)*Math.cos(q.pitch),Math.sin(q.pitch),-Math.cos(q.yaw)*Math.cos(q.pitch)].map(n=>n*(q.speed||0));
 const own=velocity(p),relative=velocity(target).map((v,i)=>v-own[i]);
 const along=relative.reduce((sum,v,i)=>sum+v*axis[i],0);
 const crossing=Math.hypot(...relative.map((v,i)=>v-along*axis[i]));
 const range=Math.max(65,Math.hypot(target.x-p.x,target.y-p.y,target.z-p.z));
 return 1/(1+(crossing/range/(.65+.09*p.level))**2);
}
export function sightPoint(p,target){
 const range=Math.hypot(target.x-p.x,target.y-p.y,target.z-p.z),q=trackQuality(p,target);
 const cp=Math.cos(p.pitch),nose=[-Math.sin(p.yaw)*cp,Math.sin(p.pitch),-Math.cos(p.yaw)*cp];
 return Object.fromEntries(['x','y','z'].map((key,i)=>[key,target[key]*q+(p[key]+nose[i]*range)*(1-q)]));
}
export function towards(s,p){let dx=p.x-s.x,dy=p.y-s.y,dz=p.z-s.z,n=Math.hypot(dx,dy,dz)||1;return [dx/n,dy/n,dz/n]}
export function home(s,target,dt){
 if(!s.track||!target||target.dead||target.cloaked||s.targetLife!==target.deaths){s.track=null;return}
 curveToward(s,target,dt)
}
export function curveToward(s,target,dt,scale=1){
 const wanted=towards(s,target),speed=Math.hypot(...s.v);
 if(speed<.01)return;
 const direction=s.v.map(v=>v/speed);
 const dot=Math.max(-1,Math.min(1,direction.reduce((sum,v,i)=>sum+v*wanted[i],0)));
 const angle=Math.acos(dot);
 if(angle<.0002){s.v=wanted.map(v=>v*speed);return}
 const turn=Math.min((s.steer??2.5)*dt*scale,angle*(-Math.expm1(-dt*(5.65+2.6*(scale-1)))));
 let cross=wanted.map((v,i)=>v-dot*direction[i]),side=Math.hypot(...cross);
 if(side<1e-5){
  cross=Math.abs(direction[1])<.9?[-direction[0]*direction[1],1-direction[1]**2,-direction[2]*direction[1]]:[1-direction[0]**2,-direction[1]*direction[0],-direction[2]*direction[0]];
  side=Math.hypot(...cross);
 }
 const cos=Math.cos(turn),sin=Math.sin(turn)/side;
 s.v=direction.map((v,i)=>(v*cos+cross[i]*sin)*speed);
}
