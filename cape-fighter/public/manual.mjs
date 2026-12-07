// Turns the flight manual's reference list into collapsible sections so the
// dialog opens short. Content is untouched; only presentation changes.
import {t} from './language.mjs?v=20261207-stall';

const SECTIONS = [
  ['basics', '基础操作', 'Basics'],
  ['weapons', '武器与战斗', 'Weapons & Combat'],
  ['systems', '系统与环境', 'Systems & Environment'],
  ['aircraft', '机型与进阶', 'Aircraft & Progression'],
];

// Heading text as it appears in index.html (Chinese and English).
const GROUPS = {
  'basics': ['操纵杆', 'Throttle', '视角', 'View', '屏幕外飞机', 'Off-Screen Aircraft', '油门', 'Flight Controls'],
  'weapons': ['武器 / 开火', 'Weapons and Firing', '导弹预警与诱饵弹', 'Missile Warnings and Flares'],
  'systems': ['天气与夜视', 'Weather and Night Vision', '两栖飞行', 'Amphibious Flight', '机体状况', 'Aircraft Condition'],
  'aircraft': ['开放模式与高阶系统', 'Open Mode and Advanced Systems', '机型挂载', 'Aircraft Loadouts', '战绩', 'Stats', '换机', 'Aircraft Progression', '联机', 'Multiplayer'],
};

export function setupManual() {
  const dialog = document.getElementById('manual');
  const list = dialog?.querySelector('dl');
  if (!list) return;

  const pairs = [];
  for (const child of [...list.children]) {
    if (child.tagName === 'DT') {
      pairs.push({term: child, body: []});
    } else if (child.tagName === 'DD' && pairs.length) {
      pairs[pairs.length - 1].body.push(child);
    }
  }

  const wrap = document.createElement('div');
  wrap.className = 'manualSections';

  for (const [id, zh, en] of SECTIONS) {
    const headings = GROUPS[id];
    const members = pairs.filter(p =>
      headings.includes(p.term.textContent.trim()) || headings.includes(p.term.dataset.english));
    if (!members.length) continue;

    const details = document.createElement('details');
    details.className = 'manualSection';
    if (id === 'basics') details.open = true;

    const summary = document.createElement('summary');
    summary.dataset.english = en;
    summary.textContent = zh;
    details.append(summary);

    const inner = document.createElement('dl');
    for (const {term, body} of members) {
      inner.append(term, ...body);
    }
    details.append(inner);
    wrap.append(details);
  }

  // Anything unclassified stays visible at the bottom rather than vanishing.
  const placed = new Set(wrap.querySelectorAll('dt, dd'));
  const leftovers = pairs.filter(p => !placed.has(p.term));
  if (leftovers.length) {
    const details = document.createElement('details');
    details.className = 'manualSection';
    const summary = document.createElement('summary');
    summary.dataset.english = 'More';
    summary.textContent = '更多';
    details.append(summary);
    const inner = document.createElement('dl');
    for (const {term, body} of leftovers) inner.append(term, ...body);
    details.append(inner);
    wrap.append(details);
  }

  list.replaceWith(wrap);

  // The main dialog frame (not the nested <details>) must translate headings.
  for (const summary of wrap.querySelectorAll('summary[data-english]')) {
    summary.dataset.manualHeading = summary.textContent;
  }
  refreshManual();
}

export function refreshManual() {
  for (const summary of document.querySelectorAll('#manual summary[data-english]')) {
    summary.textContent = t(summary.dataset.manualHeading ?? summary.textContent, summary.dataset.english);
  }
}
