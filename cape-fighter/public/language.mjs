import {portuguese} from './language-pt.mjs';

const english = {
  '进入空域':'Join', '选择游戏模式':'Choose a game mode',
  '所有模式共用同一片空域，选择计分方式。':'All modes fly the same airspace. Pick how you want to be scored.',
  '混战淘汰':'Eliminations', '1v1 单挑':'1v1 duel', '2v2 双人':'2v2 duo',
  '10v10 团队':'10v10 teams', '20v20 大战':'20v20 battle', 'FFA 自由混战':'FFA',
  '所有人自由交战，击落最多的飞行员领先。机型会随击落升级。':'Everyone for themselves. Most eliminations leads. Your aircraft tiers up as you score.',
  '两名飞行员，各一架飞机。谁先被击落谁就等下一轮。':'Two pilots, one aircraft each. The first one down waits for the next round.',
  '两人一队。队友不会误伤，击落计入队伍总分。':'Two to a side. No friendly fire, and every kill counts for your team.',
  '每队十架飞机，空位由 AI 补满。击落最多的队伍获胜。':'Ten aircraft a side, with AI filling the empty seats. The higher score wins.',
  '每队二十架飞机的大规模空战，空位由 AI 补满。':'Twenty a side in a full-scale air battle, with AI filling the empty seats.',
  '全员同一机型，没有等级差距。只算击落，纯拼操作。':'Everyone flies the same aircraft with no tier spread. Eliminations only, pure skill.',
  '24 架 · 无等级':'24 aircraft · no tiers', '24 架 · 有等级':'24 aircraft · tiers',
  '这个模式已经满员，换一个模式或稍后再来':'This mode is full. Pick another mode or try again later.',
  '本轮已关闭':'Round closed', '本轮已关闭，下一轮开放时才能加入':'This round is closed. Join when the next window opens.',
  '加入窗口已开放 · 本轮可以加入':'Join window open · you can join this round',
  '新的一轮开始 · 所有机型回到 1 级':'New round · everyone back to tier 1',
  '第 {round} 轮 · 加入开放 {time}':'Round {round} · join {time}',
  '第 {round} 轮 · 剩余 {time}':'Round {round} · {time} left',
  '本轮已关闭 · 下一轮 {time} 后开放':'This round is closed · next join in {time}',
  '加入窗口已开放 · 和朋友的比赛还有 {time} 开始':'Join your friends now · match starts in {time}',
  '和朋友的下一场比赛开放加入还有 {time}':'Next match with your friends opens for joining in {time}',
  '正在读取比赛时间…':'Checking match schedule…', '比赛时间暂不可用':'Match schedule unavailable',
  '第 {round} 轮结束 · 所有机型回到 1 级':'Round {round} over · everyone back to tier 1',
  '单挑空域':'Duel arena', '正在进入单挑房间…':'Joining duel room…',
  '侧进气喷气机': 'Side-intake jet',
  '低可探测战斗机': 'Low-observable fighter',
  '长机鼻截击机': 'Long-nose interceptor',
  '双发动机舱战斗机': 'Twin-pod fighter',
  '闭环翼截击机': 'Closed-wing interceptor',
  '箭形截击机': 'Arrowhead interceptor',
  '双叉机鼻战斗机': 'Fork-nose fighter',
  '水空两用攻击机': 'Amphibious strike fighter',
  '四翼交叉战斗机': 'X-wing fighter',
  '双矛截击机': 'Twin-boom interceptor',
  '背环聚束战斗机': 'Arched-ring beam fighter',
  '镰翼近战机': 'Scythe-wing dogfighter',
  '双舱指挥机': 'Twin-pod command fighter',
  'T-0 初航': 'T-0 First Flight',
  '高速突进，擅长拉开距离': 'Fast dash and high-speed disengagement',
  'T-1 海燕': 'T-1 Storm Petrel',
  'F-2 风眼': 'F-2 Wind Eye',
  'J-3 金翎': 'J-3 Goldfeather',
  'J-4 银针': 'J-4 Silver Needle',
  'D-5 苍锤': 'D-5 Blue Hammer',
  'F-6 银刃': 'F-6 Silver Blade',
  'F-7 玄鳐': 'F-7 Dark Ray',
  'F-8 霜翎': 'F-8 Frostwing',
  'F-9 夜枭': 'F-9 Night Owl',
  'N-10 回环': 'N-10 Blue Loop',
  'D-11 雪矛': 'D-11 Snow Spear',
  'F-12 紫钩': 'F-12 Violet Hook',
  'F-13 绯蝠': 'F-13 Crimson Bat',
  'A-14 蓝十字': 'A-14 Blue Cross',
  'D-15 铸矛': 'D-15 Bronze Spear',
  'F-16 环冠': 'F-16 Ring Crown',
  'N-17 赤镰': 'N-17 Red Scythe',
  'F-18 白蚀': 'F-18 White Eclipse',
  '训练机枪': 'Training Machine Gun',
  '单发螺旋桨': 'Single-prop fighter', '早期喷气机': 'Early jet fighter',
  '直翼喷气机': 'Straight-wing jet', '后掠翼喷气机': 'Swept-wing jet', '三角翼截击机': 'Delta-wing interceptor',
  '双发战斗机': 'Twin-engine fighter', '鸭翼战斗机': 'Canard fighter', '双垂尾战斗机': 'Twin-tail fighter',
  '单发轻型战斗机': 'Single-engine light fighter', '宽翼舰载战斗机': 'Wide-wing carrier fighter',
  '无平尾鸭翼截击机': 'Tailless canard interceptor', '双发菱形翼战斗机': 'Twin-engine diamond-wing fighter',
  '单发折线翼轻型战斗机': 'Single-engine cranked-wing light fighter', '双发宽箭翼重型战斗机': 'Twin-engine heavy fighter',
  '长三角翼截击机': 'Long-delta interceptor', '梯形翼双垂尾战斗机': 'Trapezoidal-wing twin-tail fighter',
  '宽翼鸭式舰载战斗机': 'Wide-wing canard carrier fighter', '双发宽弦折线翼战斗机': 'Twin-engine wide-chord fighter',
  '内置弹舱隐身战斗机': 'Stealth fighter with internal bays', '电磁航炮试验机': 'Electromagnetic cannon test aircraft',
  '混合动力截击机': 'Hybrid interceptor', '近战等离子战斗机': 'Close-range plasma fighter', '离子制导截击机': 'Ion-guided interceptor',
  '重型等离子战斗机': 'Heavy plasma fighter', '远程光束截击机': 'Long-range beam interceptor', '相位驱动空优战斗机': 'Phase-drive air superiority fighter',
  '折流拦截机': 'Cascade interceptor', '重力场载机': 'Gravity-field carrier', '全隐身狙击机': 'Full-stealth marksman', '相位制空战机': 'Phase air superiority fighter',
  '轻巧低速盘旋': 'Tight turns at low speed', '灵活滚转': 'Agile roll response',
  '稳定直翼喷气': 'Stable jet handling', '高速持续转弯': 'Sustained turns at high speed',
  '快速直线截击': 'Fast straight-line intercepts', '双发重装': 'Heavy twin-engine airframe',
  '近距敏捷转向': 'Agile close-range turns', '高速均衡': 'Balanced at high speed',
  '轻型快速滚转': 'Lightweight with fast rolls', '宽翼重载': 'Wide wings and heavy payload',
  '高速截击': 'High-speed intercepts', '综合优势': 'All-round performance',
  '轻机身，滚转和近距转向快': 'Light airframe with quick rolls and tight turns',
  '耐久高，擅长持续交战': 'Durable in sustained fights', '加速快，适合高速截击': 'Fast acceleration for high-speed intercepts',
  '擅长俯仰和快速变向': 'Quick pitch and heading changes', '重型宽翼，耐久和挂载突出': 'Durable wide-wing airframe with heavy payload',
  '动力和操控最均衡': 'Balanced power and handling',
  '低可见机身，保留常规机炮': 'Low-observable airframe and conventional cannon', '电磁加速实体弹，弹道更平直': 'Electromagnetically accelerated solid rounds and flatter trajectories',
  '首款脉冲主炮，保留传统追踪弹': 'First pulse cannon with conventional guided missiles', '宽弹径等离子炮，适合近距扫射': 'Wide plasma bolts for close-range passes',
  '离子追踪弹，弧光炮可连续点射': 'Guided ion bolts and rapid arc fire', '加强等离子弹，宽翼承载重型火力': 'Heavy plasma bolts on a wide-wing airframe',
  '高速细束光矛，适合远程瞄准': 'Fast narrow lances for long-range fire', '相位光矛与能量制导，兼顾远近交战': 'Phase lances and guided energy for close and long-range combat',
  '折流电弧可连打更多目标': 'Cascade arc hits more targets in sequence', '长效重力场限制密集机群': 'Long-lived gravity field restricts formations',
  '全隐身接近，精准光束穿透护盾': 'Approach in full stealth and pierce shields with a focused beam', '全隐身切入，天幕将导弹与编队一并截断': 'Approach in full stealth and cut missiles and formations with the phase sweep',
  '翼载机枪': 'Wing Guns', '双联机枪': 'Twin Guns',
  '机鼻重航炮': 'Heavy Nose Cannon', '速射航炮': 'Rapid Cannon',
  '截击重航炮': 'Heavy Interceptor Cannon', '海隼追踪弹': 'Sea Falcon Missile', '辅助瞄准航炮': 'Aim-Assisted Cannon',
  '海雕追踪弹': 'Sea Eagle Missile', '索敌速射炮': 'Tracking Rapid Cannon', '灰鹞近程追踪弹': 'Harrier Short-Range Missile',
  '苍鹰联控航炮': 'Goshawk Cannon', '苍鹰追踪弹': 'Goshawk Missile', '疾隼速射炮': 'Kestrel Rapid Cannon',
  '轻型追踪弹': 'Light Guided Missile', '海鹗联控航炮': 'Osprey Cannon',
  '海鹗追踪弹': 'Osprey Missile', '风鸢截击炮': 'Kite Interceptor Cannon', '截击追踪弹': 'Interceptor Missile',
  '玄鹰联控航炮': 'Black Eagle Cannon', '玄鹰追踪弹': 'Black Eagle Missile', '矛隼轻型速射炮': 'Gyrfalcon Light Cannon',
  '矛隼近程追踪弹': 'Gyrfalcon Short-Range Missile', '翼鲸重型航炮': 'Wingwhale Heavy Cannon',
  '翼鲸重型追踪弹': 'Wingwhale Heavy Missile', '赤霄截击航炮': 'Red Sky Interceptor Cannon',
  '赤霄截击弹': 'Red Sky Interceptor Missile', '夜枭联控航炮': 'Night Owl Cannon',
  '夜枭追踪弹': 'Night Owl Missile', '海魁重型航炮': 'Sea Guard Heavy Cannon',
  '海魁追踪弹': 'Sea Guard Missile', '凌云联控航炮': 'Stratus Cannon',
  '凌云追踪弹': 'Stratus Missile', '直射': 'Direct fire', '锁定追踪': 'Lock-on guidance',
  '云隼隐身航炮': 'Cloud Falcon Cannon', '云隼内置追踪弹': 'Cloud Falcon Internal Missile',
  '磁轨实体弹航炮': 'Kinetic Rail Cannon', '远星截击弹': 'Farstar Interceptor Missile',
  '晨弧脉冲炮': 'Dawn Arc Pulse Cannon', '晨弧混合制导弹': 'Dawn Arc Hybrid-Guided Missile',
  '蓝焰等离子炮': 'Bluefire Plasma Cannon', '蓝焰高机动追踪弹': 'Bluefire High-Agility Missile',
  '雷汐弧光炮': 'Thunder Tide Arc Cannon', '雷汐离子追踪弹': 'Thunder Tide Guided Ion Bolt',
  '炽环重等离子炮': 'Ember Ring Heavy Plasma Cannon', '炽环聚能追踪弹': 'Ember Ring Guided Plasma Bolt',
  '白矛光束炮': 'White Lance Beam Cannon', '白矛光导弹': 'White Lance Light-Guided Bolt',
  '曙光相位光矛': 'First Light Phase Lance', '曙光相位制导弹': 'First Light Guided Phase Bolt',
  '晨弧截获脉冲': 'Dawn Arc Intercept Pulse', '蓝焰等离子云': 'Bluefire Plasma Cloud', '雷汐连锁电弧': 'Thunder Tide Chain Arc',
  '炽环引力井': 'Ember Ring Gravity Well', '白矛贯穿光矛': 'White Lance Piercing Beam', '曙光相位切面': 'First Light Phase Sweep',
  '星梭折流炮': 'Starshuttle Cascade Cannon', '星梭折流连环弧': 'Starshuttle Cascading Arc',
  '深穹重粒子炮': 'Deep Vault Heavy Particle Cannon', '深穹重力旋涡': 'Deep Vault Gravity Vortex',
  '无相聚焦光矛': 'No-Form Focus Lance', '无相透盾光束': 'No-Form Shield-Piercing Beam',
  '天幕相位主炮': 'Sky Curtain Phase Cannon', '天幕断链切面': 'Sky Curtain Guidance Breaker',
  '岬角海航站': 'Cape Naval Air Station', '白港国际机场': 'White Harbor International', '雪脊山口机场': 'Snowridge Pass',
  '金穗草地机场': 'Golden Field Airstrip', '东屿机场': 'East Isle Airfield', '青湖水库机场': 'Blue Lake Airfield',
  '白港码头': 'White Harbor Docks', '潮门大桥': 'Tidegate Bridge', '潮汐灯塔': 'Tide Light',
  '风车海崖': 'Windmill Cliffs', '青湖水库': 'Blue Lake Reservoir', '北岭主峰': 'North Ridge Peak',
  '白鸥 · AI': 'White Gull · AI', '海风 · AI': 'Sea Breeze · AI', '赤狐 · AI': 'Red Fox · AI',
  '雨燕 · AI': 'Swift · AI', '灰鲸 · AI': 'Gray Whale · AI', '灯芯 · AI': 'Wick · AI', '信天翁 · AI': 'Albatross · AI',
  '岩燕 · AI': 'Crag Martin · AI', '黑潮 · AI': 'Black Current · AI', '流云 · AI': 'Drifting Cloud · AI', '夜鸥 · AI': 'Night Gull · AI',
  '远岬 · AI': 'Far Cape · AI', '白鲨 · AI': 'White Shark · AI', '长风 · AI': 'Long Wind · AI',
  '银鸥 · AI': 'Silver Gull · AI', '海雀 · AI': 'Auk · AI', '山鹰 · AI': 'Mountain Eagle · AI',
  '北辰 · AI': 'Polaris · AI', '星隼 · AI': 'Star Falcon · AI', '夜航 · AI': 'Night Flight · AI',
  '游隼 · AI': 'Peregrine · AI', '青鹭 · AI': 'Blue Heron · AI', '白帆 · AI': 'White Sail · AI',
  '猎隼 · AI': 'Saker · AI', '碎浪 · AI': 'Breaker · AI', '蓝鲸 · AI': 'Blue Whale · AI',
  '礁石 · AI': 'Reef · AI', '逆风 · AI': 'Headwind · AI', '霜翼 · AI': 'Frostwing · AI',
  '红隼 · AI': 'Kestrel · AI', '松鸦 · AI': 'Jay · AI', '极光 · AI': 'Aurora · AI',
  '鹗鹰 · AI': 'Osprey · AI', '雪豹 · AI': 'Snow Leopard · AI', '灰雁 · AI': 'Greylag · AI',
  '风笛 · AI': 'Piper · AI', '白鹳 · AI': 'White Stork · AI', '晚潮 · AI': 'Evening Tide · AI',
  '苍鹭 · AI': 'Grey Heron · AI', '铁杉 · AI': 'Hemlock · AI', '海燕 · AI': 'Petrel · AI',
  '雪鸮 · AI': 'Snowy Owl · AI', '云雀 · AI': 'Skylark · AI', '海岬 · AI': 'Headland · AI',
  '隼影 · AI': 'Falcon Shadow · AI', '回声 · AI': 'Echo · AI', '银狐 · AI': 'Silver Fox · AI',
  '暮星 · AI': 'Evening Star · AI',
  '装甲补强': 'Reinforced Armor', '炮管调校': 'Cannon Tuning', '发动机微调': 'Engine Tuning',
  '公共空域': 'Public Airspace', '开放空域': 'Open Airspace', '训练场': 'Practice', '飞行员': 'Pilot',
  '暂时连不上公共空域，可先进入训练场': 'Public airspace unavailable. Practice is available.',
  '暂时连不上公共空域': 'Public airspace unavailable',
  '连接公共空域超时': 'Connection to public airspace timed out', '与公共空域断开连接': 'Disconnected from public airspace',
  '飞行已在另一个页面继续': 'Your flight has resumed in another tab',
  '无法连接公共空域服务器': 'Could not connect to the airspace server', '空域已满，稍后可重连': 'Airspace is full. Try again later.',
  '加入公共空域失败': 'Could not join public airspace', '与空域服务器的连接已断开': 'Disconnected from the airspace server',
  '空域协议已更新，请刷新游戏': 'The game has been updated. Refresh to join.',
  '浏览器未能启用 WebGL，请开启硬件加速后刷新': 'WebGL could not start. Enable hardware acceleration and refresh.',
  '窗口内鼠标操纵 · Esc 释放 · 方向键辅助': 'Mouse controls active · Esc to release · Arrow keys also work',
  '正在进入训练场…': 'Entering practice…', '正在连接公共空域…': 'Connecting to public airspace…',
  '正在启动单机开放模式…': 'Starting solo open mode…',
  '已返回机库': 'Back in the hangar', '正在重连公共空域…': 'Reconnecting to public airspace…',
  '已锁定': 'Locked', '锁定': 'LOCK', '搜索前方目标': 'Searching ahead', '炮瞄辅助': 'Gun assist', '追踪制导': 'Missile guidance',
  '油箱爆炸': 'Fuel tank explosion', '驾驶舱遭致命命中': 'Critical cockpit hit', '座舱击穿 · 驾驶员阵亡': 'Canopy breached · Pilot down', '空中相撞': 'Midair collision',
  '已落水': 'Water impact', '已坠毁': 'Aircraft down', '机体失控': 'Aircraft out of control',
  '重返空域': 'Back in the air', '换装完成': 'Aircraft upgraded', '突破音速': 'Supersonic',
  '已抵达': 'Arrived', '选择机场以设置导航目的地': 'Select an airfield to set a destination',
  '选择起飞空域': 'Choose your departure airfield', '确认起飞机场': 'Confirm departure airfield', '返回飞行': 'Return to flight',
  '击落': 'Kills', '坠毁': 'Crashes', '最高连击': 'Best streak', '命中率': 'Accuracy', '本次出击': 'Current sortie', '上次出击': 'Last sortie',
  '发动机': 'Engine', '左翼': 'Left wing', '右翼': 'Right wing', '尾翼': 'Tail', '机身': 'Fuselage',
  '动力异常': 'Power loss', '推力下降': 'Reduced thrust', '滚转异常': 'Roll fault', '滚转响应减弱': 'Reduced roll response',
  '俯仰异常': 'Pitch fault', '俯仰响应减弱': 'Reduced pitch response', '机体受损': 'Airframe damage', '结构耐久下降': 'Reduced structural integrity',
  '结构危险': 'Structural warning', '检查机体耐久': 'Check airframe integrity',
  '发动机故障': 'Engine failure', '发动机转速不稳': 'Unstable engine RPM', '动力输出不稳': 'Unstable power output',
  '检查操纵与动力响应': 'Check controls and power response', '机载诊断': 'Damage diagnostics', '座舱警告': 'Cockpit warning',
  '平飞极速': 'Top speed', '最大加速度': 'Max acceleration', '基础耐久': 'Base hull', '最大滚转': 'Max roll rate', '辅助瞄准': 'Aim assist',
  '正在被导弹锁定': 'MISSILE LOCK IN PROGRESS', '敌方导弹已锁定': 'ENEMY MISSILE LOCK', '来袭导弹': 'INCOMING MISSILE',
  '诱饵弹耗尽': 'No flares',
  '晴朗': 'Clear', '多云': 'Cloudy', '降雨': 'Rain', '海上雷暴': 'Sea Thunderstorm', '沿岸浓雾': 'Coastal Fog',
  '白热': 'White-hot', '黑热': 'Black-hot',
};

const LANGUAGE_KEY = 'cape-language';
const languageCookie = () => {
  try { return document.cookie.split('; ').find(item => item.startsWith(LANGUAGE_KEY + '='))?.slice(LANGUAGE_KEY.length + 1) || ''; }
  catch { return ''; }
};
const savedLanguage = () => {
  let saved = '';
  try { saved = localStorage.getItem(LANGUAGE_KEY) || ''; } catch {}
  if (!isLocale(saved)) saved = languageCookie();
  return isLocale(saved) ? saved : '';
};
function saveLanguage(value) {
  try { localStorage.setItem(LANGUAGE_KEY, value); } catch {}
  try { document.cookie = `${LANGUAGE_KEY}=${value}; max-age=31536000; path=/; SameSite=Lax`; } catch {}
}
// Order matters only for the selector; the prompt lists them in this order too.
export const LOCALES = ['zh-CN', 'en', 'pt-BR'];
const isLocale = value => LOCALES.includes(value);
let locale = 'zh-CN';
export const language = () => locale;

// True when the player has never chosen a language in this browser.
export const needsLanguageChoice = () => !savedLanguage();
export const storedLocale = () => {
  return savedLanguage() || 'zh-CN';
};

// Ask once, on the very first visit, and remember the answer.
export function promptLanguage() {
  const dialog = document.getElementById('languagePrompt');
  if (!dialog || typeof dialog.showModal !== 'function') return false;
  dialog.showModal();
  for (const button of dialog.querySelectorAll('[data-locale]')) {
    button.addEventListener('click', () => {
      saveLanguage(button.dataset.locale);
      const select = document.getElementById('language');
      if (select) select.value = button.dataset.locale;
      dialog.close();
      document.dispatchEvent(new Event('cape-languagechange'));
      document.documentElement.dataset.languageReady = 'true';
    });
  }
  return true;
}
export const englishText = chinese => Object.hasOwn(english, chinese) ? english[chinese] : chinese;
export const portugueseText = chinese => Object.hasOwn(portuguese, chinese) ? portuguese[chinese] : null;

// `translation` is the English wording. Where an element carries its own English
// string (data-english), the Portuguese table is still keyed by the Chinese
// source, so we look that up first and only fall back to the English value.
export function t(chinese, translation = englishText(chinese)) {
  if (locale === 'zh-CN') return chinese;
  if (locale === 'pt-BR') return portugueseText(chinese) ?? translation;
  return translation;
}
export const pilotName = ({name, bot}) => bot ? t(name) : name;

export const rankedPilot = pilot => pilotName(pilot) + (pilot.level ? ' [Lv.' + pilot.level + ']' : '');

export function bindLanguage() {
  const select = document.getElementById('language');
  const labels = [...document.querySelectorAll('[data-english]')].map(el => [el, el.textContent]);
  const attributes = [['placeholder', 'data-en-placeholder'], ['aria-label', 'data-en-label']].flatMap(([name, data]) =>
    [...document.querySelectorAll('[' + data + ']')].map(el => [el, name, el.getAttribute(name), el.getAttribute(data)]));
  const title = document.title;

  function apply() {
    locale = select.value;
    document.documentElement.lang = locale;
    document.title = t(title, 'Cape Fighter');
    // Labels are captured once, in Chinese, so switching language always
    // translates from the original text rather than from the previous result.
    for (const [el, chinese] of labels) el.textContent = t(chinese, el.dataset.english);
    for (const [el, name, chinese, translation] of attributes) el.setAttribute(name, t(chinese, translation));
  }
  select.value = storedLocale();
  apply();
  select.addEventListener('change', () => {
    saveLanguage(select.value);
    apply();
    document.dispatchEvent(new Event('cape-languagechange'));
    document.documentElement.dataset.languageReady = 'true';
  });
  // The prompt can resolve after this point, so re-read the stored choice.
  document.addEventListener('cape-languagechange', () => {
    select.value = storedLocale();
    apply();
  });
}

export function feedText(entry) {
  const [, original, type, args] = entry;
  if (type === 'wing-kill') return rankedPilot(args[0])+t(' 击落双翼攻击机',' downed a strike wing')+(args[1]?' · '+rankedPilot(args[1]):'');
  if (type === 'collision') return t('两机相撞','Midair collision');
  if (type === 'crash') {
    const cause = args?.[1];
    if (cause === 'water') return t('战机坠海','Aircraft hit the water');
    if (cause === 'fuel') return t('战机油箱爆炸','Aircraft fuel tank exploded');
    if (cause === 'pilot') return t('驾驶舱遭致命命中','Critical cockpit hit');
    return t('战机坠毁','Aircraft crashed');
  }
  if (type === 'kill') {
    if (locale === 'zh-CN' || !args) return original;
    const [attacker, victim, cause, xp, weapon] = args;
    const pt = locale === 'pt-BR';
    const verb = pt ? ' abateu ' : ' downed ';
    // A crash or a departure credited to an earlier hit reads differently from
    // a clean gun kill, so each cause gets its own phrasing.
    const reasons = pt
      ? {fuel: ' · Explosão do tanque de combustível', pilot: ' · Acerto crítico na cabine',
         collision: ' · Colisão em pleno ar', obstacle: ' · Bateu no terreno', water: ' · Caiu na água',
         departure: ' · Saiu do espaço aéreo'}
      : {fuel: ' · Fuel tank explosion', pilot: ' · Critical cockpit hit',
         collision: ' · Midair collision', obstacle: ' · Hit the terrain', water: ' · Went into the water',
         departure: ' · Left the airspace'};
    const reason = reasons[cause] ?? '';
    return rankedPilot(attacker) + verb + rankedPilot(victim) + (weapon ? ' · ' + weapon : '') + reason + (xp ? ' · +' + xp + ' XP' : '');
  }
  return '';
}
