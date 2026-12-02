import {smoothstep} from './environment.mjs';

const lowlight = gain => ({type:'lowlight', gain:gain*1.25});
const infrared = (range, angle, tolerance) => ({type:'infrared',range:Math.round(range*1.18),angle:angle+4,tolerance});
const thermal = (range, angle, tolerance, palette) => ({type:'thermal',range:Math.round(range*1.6),angle:angle+9,tolerance,palette});
const setup = (zh, en, ...modes) => ({feature:[zh,en], modes});

// Model order matches the progression table. Field of view and reach vary
// independently, so choosing an optic still depends on the task.
export const avionics = [
  setup('基础瞄准与飞行仪表', 'Basic sights and flight instruments'),
  setup('低速盘旋 · 翼枪与重炮切换', 'Low-speed turns · Wing guns and snap cannon'),
  setup('高速航炮 · 持续咬尾扫射', 'Rapid cannon · Sustained tail chase'),
  setup('双炮短点射 · 集中正面火力', 'Twin burst cannon · Concentrated forward fire'),
  setup('三角翼截击 · 高速重炮', 'Delta interceptor · High-velocity cannon'),
  setup('首款锁定导弹 · 高速正面截击', 'First guided missile · High-speed intercepts'),
  setup('双发诊断和来袭警报 · 首款辅助航炮', 'Twin-engine diagnostics and threat warning · First assisted cannon'),
  setup('低可探测机体 · 敌方导弹锁定距离缩短', 'Low-observable airframe · Reduced enemy missile acquisition range', infrared(1700,16,.22)),
  setup('微光广视野 · 适合夜间低飞', 'Wide low-light view · Night navigation', lowlight(.68)),
  setup('双发动机舱 · 宽角近距红外', 'Twin engine pods · Wide-angle close IR', infrared(2100,29,.30)),
  setup('闭环翼截击 · 减速盘旋配合侧弧弹', 'Closed-wing intercept · Brake turns and banking missiles', lowlight(.78),infrared(2450,24,.40)),
  setup('高空截击 · 窄视场长程红外', 'High-altitude intercept · Long narrow IR', infrared(3350,13,.48)),
  setup('首款白热成像 · 兼顾微光夜航', 'First white-hot imager · Low light for navigation', lowlight(.84),thermal(2480,26,.51,'white')),
  setup('两栖机体 · 可持续潜航', 'Amphibious airframe · Sustained underwater flight', infrared(3040,24,.52),thermal(2790,21,.58,'white')),
  setup('低空重型 · 宽视野黑热区分近距目标', 'Heavy low-level aircraft · Broad black-hot view', thermal(2680,34,.57,'black')),
  setup('长程截击 · 窄区搜索与远程白热识别', 'Long intercepts · Narrow search and long-range white-hot', infrared(4110,15,.61),thermal(3650,18,.63,'white')),
  setup('夜间格斗 · 高增益微光与黑热', 'Night dogfighter · High-gain low light and black-hot', lowlight(1.08),thermal(3240,28,.66,'black')),
  setup('海上恶劣天气 · 宽角白热和高增益微光', 'Heavy-weather carrier fighter · Wide white-hot and high-gain low light', lowlight(1.16),thermal(3690,35,.76,'white')),
  setup('蜂巢无人机群 · 三种光电设备', 'Hive swarm · Three optical modes', lowlight(1.25),infrared(5020,27,.76),thermal(4390,32,.81,'white')),
];

export const opticNames = {
  lowlight:['微光','Low light'],
  infrared:['红外搜索','IR search'],
  thermal:['热成像','Thermal'],
};
export function opticRange(optic, weather, altitude) {
  const lowFog = weather.fog * (1 - smoothstep(320,1480,altitude));
  const extinction = Math.min(.84,lowFog*.56 + weather.rain*.17 + weather.storm*.14);
  return optic.range * (1 - extinction*(1-optic.tolerance*.67)*(optic.type==='thermal'?.66:1));
}
