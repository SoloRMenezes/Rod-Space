function system(kind,label,detail,duration,cooldown,options={}){
 return {kind,label,detail,duration,cooldown,...options};
}
const systems={
 12:system('overload',['电荷过载','Charge overload'],['储存电荷直到使用右键，随后自动连续释放双叉汇流 1.5–3 秒。','Store a charge until secondary fire, then discharge fork pulses for 1.5–3 s.'],0,12),
 13:system('breach',['破水天矛','Surface spear'],['水下发射三枚重型追踪弹，自动分配附近空中目标。雨天提速，水盾抵挡一次攻击后 0.5 秒重聚。','Launch three heavy homing shots underwater. Rain increases speed and grants a one-hit water shield that reforms in 0.5 s.'],0,12),
 14:system('sweep',['四翼断电','Four-wing blackout'],['脉冲打击 1500 米内最多四架可见敌机。失电飞机沿原航迹滑行 3 秒。','Pulse up to four visible contacts within 1500 m. Disabled craft coast for 3 s.'],0,13),
 15:system('dash',['破缚双冲','Breakaway dash'],['双段强加速脱离牵制，立即备好下一枚雷球。','Accelerate in two bursts and ready the next arc sphere.'],1.65,13),
 16:system('shield',['相位等离子盾','Phase plasma shield'],['护盾容量等于机体耐久。破盾的一击全额吸收，蓝色信标预告传送落点。','Shield capacity equals hull strength. Absorb the entire breaking hit and warp to the blue beacon.'],0,0,{shield:1,passive:true}),
 17:system('reverse',['赤镰半筋斗','Scythe half-loop'],['拉起做半后空翻，倒飞进入反航向，特技期间免伤。每条命可额外自动虚化抵挡五次攻击。','Pull through an invulnerable half-loop and exit inverted on the reverse heading. Automatically phase through five hits per life.'],.85,10),
 18:system('cloak',['静默增援','Silent reinforcement'],['母机进入隐身并立即追加 16 架护航机。母机开火会显形。','Cloak the carrier and launch 16 extra escorts. Firing from the carrier breaks stealth.'],3.8,19,{invisible:true}),
};
export const combatSystem = level => systems[level];
export const cloakRange = 410;
export const shieldCapacity = (level, hull) => Math.round((combatSystem(level)?.shield ?? 0) * hull);
export const fullyCloaked = plane => plane.cloaked && combatSystem(plane.level)?.invisible === true;
export const cloakVisible = (plane, range) => !plane.cloaked || (!fullyCloaked(plane) && range <= cloakRange);

export const PHASE_CHARGES=5;
