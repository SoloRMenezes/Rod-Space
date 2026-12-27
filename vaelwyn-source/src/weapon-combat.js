// Attack times are seconds. Angles are half-widths in radians.
const cut=(clip,wind,active,recovery,reach,arc,push,stun,stop,shake)=>({
 clip,wind,active,recovery,reach,arc,push,stun,stop,shake
});
const one='Melee_1H_Attack_',two='Melee_2H_Attack_';
const profiles={
 unarmed:{kind:'unarmed',size:0,combo:[cut('Melee_Unarmed_Attack_Punch_A',.12,.09,.22,1.35,.65,.3,.16,.025,.025)]},
 fistweapon:{kind:'fistweapon',size:.48,combo:[cut('Melee_Unarmed_Attack_Punch_A',.1,.09,.17,1.5,.7,.5,.2,.035,.04),cut('Melee_Unarmed_Attack_Kick',.16,.1,.25,1.7,.8,.8,.3,.045,.06)]},
 dagger:{kind:'dagger',size:.68,combo:[cut(one+'Stab',.11,.08,.17,1.65,.42,.2,.12,.02,.025),cut(one+'Slice_Diagonal',.14,.09,.2,1.8,.85,.25,.16,.025,.03)]},
 sword:{kind:'sword',size:1.35,combo:[cut(one+'Slice_Diagonal',.24,.12,.29,2.25,1.05,.55,.25,.045,.05),cut(one+'Slice_Horizontal',.22,.13,.31,2.35,1.25,.65,.28,.05,.06),cut(one+'Stab',.27,.1,.37,2.6,.38,.8,.32,.055,.07)]},
 katana:{kind:'katana',size:1.55,twoHand:true,combo:[cut(two+'Slice',.16,.1,.22,2.5,1.05,.45,.2,.035,.045),cut(two+'Spin',.2,.12,.25,2.6,1.6,.6,.25,.04,.055),cut(two+'Stab',.18,.09,.3,2.9,.35,.75,.3,.045,.065)]},
 axe:{kind:'axe',size:1.35,combo:[cut(one+'Chop',.32,.14,.4,2.25,.8,1,.4,.075,.09),cut(one+'Slice_Horizontal',.3,.14,.4,2.4,1.2,.9,.35,.065,.08)]},
 hammer:{kind:'hammer',size:1.45,twoHand:true,combo:[cut(two+'Chop',.52,.16,.65,2.45,.65,1.65,.7,.11,.14),cut(two+'Slice',.43,.16,.56,2.5,1.2,1.35,.55,.09,.12)]},
 spear:{kind:'spear',size:2.05,twoHand:true,combo:[cut(two+'Stab',.25,.1,.34,3.35,.3,.65,.3,.045,.05),cut(two+'Stab',.22,.1,.42,3.45,.35,.8,.35,.05,.06)]},
 halberd:{kind:'halberd',size:2.1,twoHand:true,combo:[cut(two+'Slice',.38,.16,.5,3.1,1.25,1.05,.45,.075,.09),cut(two+'Stab',.3,.12,.43,3.4,.4,.9,.4,.065,.08)]},
 bow:{kind:'bow',size:1.7,twoHand:true},staff:{kind:'staff',size:1.9,twoHand:true},
 wand:{kind:'wand',size:.7},shield:{kind:'shield',size:1}
};
function baseWeaponProfile(weapon){
 let kind=weapon?.kind||weapon?.model?.split('_')[0]||'unarmed';
 if(kind==='fist')kind='fistweapon';
 if(weapon?.model==='sword_C')kind='katana';
 const base=profiles[kind]||profiles.unarmed;
 if(weapon?.model==='sword_E')return {...profiles.katana,kind:'greatsword',size:2.05,
  combo:[cut(two+'Chop',.38,.15,.48,2.9,.85,1.15,.5,.08,.1),cut(two+'Slice',.33,.16,.43,3,1.35,1,.45,.075,.09)]};
 if(weapon?.model==='axe_B')return {...base,twoHand:true,size:1.85,
  combo:[cut(two+'Chop',.42,.15,.52,2.8,.85,1.3,.55,.09,.11),cut(two+'Slice',.36,.16,.46,2.9,1.3,1.1,.45,.08,.1)]};
 return base;
}
const profileCache=new WeakMap();
export function weaponProfile(weapon){
 if(!weapon)return profiles.unarmed;
 if(profileCache.has(weapon))return profileCache.get(weapon);
 const base=baseWeaponProfile(weapon);
 const result=base.combo?{...base,combo:base.combo.map(a=>({...a,
  recovery:Math.max(.1,a.recovery+((weapon.damage??27)-27)*.025)
 }))}:base;
 profileCache.set(weapon,result);return result;
}
export const rangedCooldown=damage=>.55+Math.max(0,damage-20)*.025;
export const attackDuration=a=>a.wind+a.active+a.recovery;
export const bowCharge=seconds=>Math.max(0,Math.min(1,seconds/1.15));
export function arrowStats(charge,damage){
 const c=bowCharge(charge*1.15);
 return {speed:15+23*c,range:13+32*c,gravity:5.8-2.8*c,damage:Math.round(damage*(.45+.85*c))};
}
export function weaponHits(attack,dx,dz,yaw,radius=0){
 const f=dx*Math.sin(yaw)+dz*Math.cos(yaw),s=dx*Math.cos(yaw)-dz*Math.sin(yaw);
 const d=Math.hypot(dx,dz);
 return d<=attack.reach+radius && f>=-radius*.35 &&
  Math.abs(Math.atan2(s,Math.max(0,f)))<=attack.arc+Math.asin(Math.min(.7,radius/Math.max(.01,d)));
}
// One impact per swing, even when a frame crosses the active window.
export function createWeaponAction(){
 let action=null,chain=0,lastEnd=-Infinity,queued=false,elapsed=0;
 function start(profile,now,yaw){
  if(!profile.combo)return false;
  if(action){
   if(action.time>=action.attack.wind)queued=true;
   return false;
  }
  chain=now-lastEnd<.65?chain%profile.combo.length:0;
  action={profile,attack:profile.combo[chain],index:chain,time:0,yaw,hit:false,freeze:0};
  chain++;return true;
 }
 function update(dt,now,onImpact){
  if(!action)return;
  if(action.freeze>0){action.freeze=Math.max(0,action.freeze-dt);return;}
  const a=action,old=a.time;a.time+=dt;
  if(!a.hit&&old<a.attack.wind&&a.time>=a.attack.wind){
   a.hit=true;const landed=onImpact(a);
   if(landed)a.freeze=a.attack.stop;
  }
  if(a.time>=attackDuration(a.attack)){
   action=null;lastEnd=now;
   if(queued){queued=false;start(a.profile,now,a.yaw);}
  }
 }
 function clear(){action=null;queued=false;chain=0;lastEnd=-Infinity;}
 return {start,update,clear,get current(){return action;}};
}
