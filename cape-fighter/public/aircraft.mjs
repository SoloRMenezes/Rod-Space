export const SOUND_SPEED=340;
export const canopyShape={x:0,y:.8,z:-1.4,rx:.63,ry:.63,rz:1.65};
export const wrapAngle=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));

export function horizontalHeading({yaw,pitch}){
  return Math.cos(pitch)<0 ? yaw+Math.PI : yaw;
}

// These arcade profiles are shared by room simulation and local prediction.
function profile(speed,topSpeed,armor,rollRate,pitchRate,yawRate,accel,handling){
  return {speed,topSpeed,armor,rollRate,pitchRate,yawRate,accel,handling};
}
function aircraft(name,role,flight,color,span,sweep,details={}){
  return {name,role,...flight,color,span,sweep,...details};
}

// Playable tiers run from 1 through 18.
export const models = [
  , // Keep the playable tier number as the array index.
  aircraft('T-1 海燕', '单发螺旋桨', profile(78,108,96,2.12,.86,.50,18,'轻巧低速盘旋'), 0xc5cfca, 5.9, .6),
  aircraft('F-2 风眼', '早期喷气机', profile(100,142,119,2.61,1.02,.60,23,'灵活滚转'), 0x809488, 5.55, 1.2),
  aircraft('J-3 金翎', '侧进气喷气机', profile(126,179,146,2.72,1.06,.62,31,'稳定直翼喷气'), 0xc4ced0, 5.35, .55),
  aircraft('J-4 银针', '三角翼截击机', profile(149,219,171,2.84,1.10,.65,38,'高速持续转弯'), 0xabbcc0, 5.1, 3.4),
  aircraft('D-5 苍锤', '双垂尾战斗机', profile(176,265,201,2.90,1.12,.665,54,'快速直线截击'), 0x9daeb3, 5.25, 5.4, { wingRoot: 3.8 }),
  aircraft('F-6 银刃', '双发战斗机', profile(208,310,237,2.98,1.16,.69,62,'双发重装'), 0x899ba4, 6, 3.6, { twinEngine: true, finOffset: .78 }),
  aircraft('F-7 玄鳐', '低可探测战斗机', profile(227,355,260,3.35,1.30,.73,68,'近距敏捷转向'), 0x8996a5, 5.1, 4.5, { twinEngine: true, canard: true }),
  aircraft('F-8 霜翎', '长机鼻截击机', profile(250,378,294,3.45,1.34,.745,77,'高速均衡'), 0x7a8996, 6.1, 4.8, { twinEngine: true, finOffset: .78 }),
  aircraft('F-9 夜枭', '双发动机舱战斗机', profile(271,413,317,3.76,1.48,.80,84,'轻型快速滚转'), 0x83969d, 4.85, 3.1, { wing: 'cranked', spine: true }),
  aircraft('N-10 回环', '闭环翼截击机', profile(289,448,365,3.84,1.51,.82,90,'宽翼重载'), 0x8396ab, 6.65, 2.55, { wing: 'naval', twinEngine: true, finOffset: 1.04 }),
  aircraft('D-11 雪矛', '箭形截击机', profile(311,493,393,3.94,1.54,.835,101,'高速截击'), 0x9eaaa8, 5.95, 5.6, { wing: 'delta', twinEngine: true, canard: true, tailless: true }),
  aircraft('F-12 紫钩', '双叉机鼻战斗机', profile(337,549,441,4.21,1.63,.85,112,'综合优势'), 0x677885, 6.3, 4.1, { wing: 'diamond', twinEngine: true, finOffset: 1.28, finCant: .46 }),
  aircraft('F-13 绯蝠', '水空两用攻击机', profile(349,578,465,4.40,1.72,.875,120,'轻机身，滚转和近距转向快'), 0x789491, 5.45, 3.2, { amphibious:true,wing: 'arrow', spine: true }),
  aircraft('A-14 蓝十字', '四翼交叉战斗机', profile(356,608,510,4.48,1.74,.89,126,'耐久高，擅长持续交战'), 0x778680, 7.12, 3.5, { wing: 'wideArrow', twinEngine: true, finOffset: 1.22 }),
  aircraft('D-15 铸矛', '双矛截击机', profile(372,639,536,4.55,1.77,.905,139,'加速快，适合高速截击'), 0xa4aaa1, 5.8, 5.7, { wing: 'longDelta', twinEngine: true, tailless: true }),
  aircraft('F-16 环冠', '背环聚束战斗机', profile(385,671,568,4.69,1.81,.925,146,'擅长俯仰和快速变向'), 0x596873, 6.12, 3.65, { wing: 'trapezoid', twinEngine: true, finOffset: 1.37, finCant: .53 }),
  aircraft('N-17 赤镰', '镰翼近战机', profile(450,1165,621,4.77,1.84,.948,224,'高速突进，擅长拉开距离'), 0x7e949e, 7.35, 3.2, { wing: 'carrier', twinEngine: true, canard: true, finOffset: 1.08 }),
  aircraft('F-18 白蚀', '双舱指挥机', profile(415,742,655,4.94,1.87,.97,164,'动力和操控最均衡'), 0x67798c, 6.7, 4.0, { wing: 'broadDiamond', twinEngine: true, finOffset: 1.46, finCant: .44, spine: true, recessedIntake:true }),
];

export const MAX_LEVEL=models.length-1;
export const TIER_SCHEMA=2;
export const legacyLevel=level=>Number.isInteger(level)&&level>=0?Math.min(MAX_LEVEL,level+1):1;
export const hasPropeller=level=>level<=1;

export function wingStations({wing,span,sweep,wingRoot=1.8}){
 switch(wing){
  case 'cranked': return [[.42,-3.05,2.5],[1.7,-1.66,2.0],[span,.65,1.56]];
  case 'naval': return [[.42,-2.85,2.95],[2.2,-1.45,2.38],[4.6,.05,2.06],[span,.48,1.73]];
  case 'delta': return [[.42,-3.32,4.1],[2.2,-1.35,3.95],[span,2.9,3.61]];
  case 'diamond': return [[.42,-3.88,4.25],[2.38,-2.1,3.65],[span,.9,1.27]];
  case 'arrow': return [[.42,-3.28,2.65],[2.12,-1.52,2.12],[span,.65,1.56]];
  case 'wideArrow': return [[.42,-3.46,3.48],[2.5,-2.36,3],[4.7,-.3,2.75],[span,1.5,2.15]];
  case 'longDelta': return [[.42,-4.02,4.4],[2.62,-1.42,4.02],[span,2.55,3.22]];
  case 'trapezoid': return [[.42,-3.22,2.8],[2.94,-1.55,2.42],[span,.42,1.69]];
  case 'carrier': return [[.42,-3.0,3.7],[2.34,-1.45,3.09],[4.92,-.28,2.48],[span,1.38,2.27]];
  case 'broadDiamond': return [[.42,-4.2,4.21],[2.18,-2.63,3.64],[4.28,-.93,2.9],[span,.98,1.67]];
  default: return [[.4,-2.2,wingRoot],[span,-2.2+sweep,-.95+sweep]];
 }
}

// Cockpit stays at the same reference point. The nose, wing pods and aft structure vary.
const distinctiveFrames={
 0:{nose:5.45,width:1.07,height:1.04,fin:.83},
 1:{nose:6.32,width:.88,height:.93,fin:1.16},
 2:{nose:5.31,width:1.15,height:1.04,fin:.88},
 3:{nose:6.18,width:.87,height:.93,fin:1.05},
 5:{width:1.16,height:1.03,fin:1.13},
 8:{width:.87,height:.93,fin:.86},
 9:{width:1.19,height:1.05,fin:1.08},
 13:{nose:6.05,width:1.25,height:1.06,fin:.92},
 17:{nose:6.32,width:1.12,height:.83,fin:.87},
};
const standardFrame={};
export const frameDesign=level=>distinctiveFrames[Math.max(0,level-1)]??standardFrame;
export function fuselageStations(level){
 const design=frameDesign(level),nose=design.nose??5.8,jet=level>=2;
 return [[-nose,.08,.12],[-nose*.845,jet?.30:.57,.53],[-nose*.733,jet?.51:.76,.7],[-2.3,.82,.9],[.65,.85,.86],[2.1,.73,.68],[3.4,.54,.54],[5.25,.25,.34]]
  .map(([z,width,height])=>[z,width*(design.width??1),height*(design.height??1)]);
}

export const XP_PER_LEVEL=100;
export function killExperience(pilotLevel,enemyLevel){
 const difference=enemyLevel-pilotLevel;
 if(difference>=0)return XP_PER_LEVEL+50*difference;
 const deficit=-difference;
 if(deficit<=2)return XP_PER_LEVEL-20*(deficit+1);
 return deficit<=6?36-2*deficit:Math.max(1,30-deficit)
}
