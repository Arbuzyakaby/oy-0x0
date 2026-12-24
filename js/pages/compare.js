/* =========================================================================
   OY — сравнение моделей в духе apple.com/iphone/compare:
   на компьютере — три колонки, на телефоне — две (и расчёт отличий/«лучше»
   идёт строго по видимым колонкам). Живые 3D-модели, быстрые наборы,
   поиск и фильтр «Только в продаже», липкая шапка с переключением моделей
   и компактные читаемые строки без простыней текста.
   ========================================================================= */

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { PRODUCTS, COMPARE, COMPARE_MODELS, SHORT_NAMES, ON_SALE } from '../data/products.js';
import { createStage } from '../core/stage.js';
import { createOY0X0 } from '../models/oy0x0.js';
import { createOY0X1 } from '../models/oy0x1.js';
import { createOY0X1E } from '../models/oy0x1e.js';
import { createOY0X2E } from '../models/oy0x2e.js';
import { createOY0X3E } from '../models/oy0x3e.js';
import { createOY0X1Pro } from '../models/oy0x1pro.js';
import { createOY0X1Q } from '../models/oy0x1q.js';
import { createOY0X2 } from '../models/oy0x2.js';
import { createOY0X2Q } from '../models/oy0x2q.js';
import { createOY0X2Pro } from '../models/oy0x2pro.js';
import { createOYMoth, createOYMoth2 } from '../models/oymoth.js';
import { createOYNova } from '../models/oynova.js';
import { createOYButterfly } from '../models/oybutterfly.js';
import { createOY0X5Butterfly } from '../models/oy0x5butterfly.js';
import { createOY0X5Halo } from '../models/oy0x5halo.js';
import { createOY0X4Q, createOY0X6Q } from '../models/oy0x4q.js';
import { createOY0X4 } from '../models/oy0x4.js';
import { createOY0X5 } from '../models/oy0x5.js';
import { createOY0X6, createOY0X6Plus } from '../models/oy0x6.js';
import { createOY0X5E } from '../models/oy0x5e.js';
import { createOY0X6E } from '../models/oy0x6e.js';
import { createOY0X7E } from '../models/oy0x7e.js';
import { createOY0X7Plus } from '../models/oy0x7plus.js';
import { createOY0X7 } from '../models/oy0x7.js';
import { createOY0X7L1 } from '../models/oy0x7l1.js';
import { createOY0X5Pro } from '../models/oy0x5pro.js';
import { createOY0X6Ultra } from '../models/oy0x6ultra.js';
import { createOY0X010 } from '../models/oy0x010.js';
import { createPro } from '../models/pro.js';
import { $, $$, initRadioGroup, syncRadio, createToast } from '../core/ui.js';
import { createSmoothScroll } from '../core/scroll.js';

gsap.registerPlugin(ScrollTrigger);
const root = document.documentElement;
root.classList.add('anim');
const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
const sheetMQ = window.matchMedia('(max-width: 760px)');
const smooth = createSmoothScroll({ gsap, ScrollTrigger, Lenis, reduceMQ });
const params = new URLSearchParams(location.search);
const PI = Math.PI;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/* ---------- 3D: модель в колонке ---------- */

const FACTORY = { '0x7e': createOY0X7E, '0x7': createOY0X7, '0x7plus': createOY0X7Plus, '0x7l1': createOY0X7L1, '0x1e': createOY0X1E, '0x2e': createOY0X2E, '0x3e': createOY0X3E, '0x0': createOY0X0, '0x010': createOY0X010, '0x2': createOY0X2, '0x2q': createOY0X2Q, '0x4q': createOY0X4Q, '0x6q': createOY0X6Q, '0x4': createOY0X4, '0x5': createOY0X5, '0x6': createOY0X6, '0x6plus': createOY0X6Plus, '0x6ultra': createOY0X6Ultra, '0x5e': createOY0X5E, '0x6e': createOY0X6E, '0x5pro': createOY0X5Pro, '0x1': createOY0X1, '0x1q': createOY0X1Q, '0x2pro': createOY0X2Pro, moth: createOYMoth, moth2: createOYMoth2, nova: createOYNova, butterfly: createOYButterfly, '0x5butterfly': createOY0X5Butterfly, '0x5halo': createOY0X5Halo, '0x1pro': createOY0X1Pro, pro: createPro };
// Высота корпуса, мм: телефоны стоят на одной линии в одном масштабе, как на витрине
const HEIGHT = { '0x7e': 155.8, '0x7': 150.8, '0x7plus': 172.5, '0x7l1': 156.0, '0x1e': 152, '0x2e': 150, '0x3e': 150, '0x0': 146, '0x010': 146, '0x2': 161, '0x2q': 142.4, '0x4q': 150.4, '0x6q': 150.4, '0x4': 151.2, '0x5': 150.8, '0x6': 150.6, '0x6plus': 163.8, '0x6ultra': 130, '0x5e': 156.4, '0x6e': 156.4, '0x5pro': 164.2, '0x1': 161, '0x1q': 142.4, '0x2pro': 166, moth: 166.7, moth2: 166.7, nova: 164.8, butterfly: 120, '0x5butterfly': 128, '0x5halo': 152, '0x1pro': 163.5, pro: 150 };
const TURN = { '0x7e': PI - 0.44, '0x7': PI - 0.44, '0x7plus': PI - 0.44, '0x7l1': 0.42, '0x1e': -PI + 0.5, '0x2e': -PI + 0.5, '0x3e': -PI + 0.5, '0x0': -PI + 0.5, '0x010': -PI + 0.5, '0x2': -PI + 0.32, '0x2q': -PI + 0.5, '0x4q': -PI + 0.45, '0x6q': -PI + 0.45, '0x4': -PI + 0.45, '0x5': -PI + 0.45, '0x6': -PI + 0.45, '0x6plus': -PI + 0.45, '0x6ultra': -PI + 0.45, '0x5e': -PI + 0.45, '0x6e': -PI + 0.45, '0x5pro': -PI + 0.5, '0x1': -PI + 0.32, '0x1q': -PI + 0.5, '0x2pro': -PI - 0.4, moth: -PI + 0.45, moth2: -PI + 0.45, nova: -PI + 0.42, butterfly: -PI + 0.45, '0x5butterfly': -PI + 0.45, '0x5halo': -0.5, '0x1pro': -PI - 0.45, pro: -PI - 0.5 };
const pose = (id) => ({ x: 0, y: -0.9, fx: 0, fy: -HEIGHT[id] / 200, fz: 0, rx: 0.04, ry: TURN[id], rz: 0, dist: 4.3, float: 0.25, screen: 1, ...(id === 'butterfly' || id === '0x5butterfly' || id === '0x5halo' || id === '0x6ultra' ? { fold: 1 } : {}) });

/* ---------- Иконки строк, как у Apple: у каждой модели своя ---------- */

const num = (s) => Number(String(s).replace(',', '.').match(/[\d.]+/)?.[0] || 0);
const svg = (inner, { cls = '', w = 56 } = {}) =>
  `<svg class="cx-ico${cls}" viewBox="0 0 ${w} 56" style="--w:${(w / 56).toFixed(3)}" aria-hidden="true">${inner}</svg>`;
const text = (x, y, t, size, cls = '') => `<text class="cx-ico__t${cls}" x="${x}" y="${y}" font-size="${size}">${esc(t)}</text>`;
const textW = (t, size, k = 0.6) => t.length * size * k;
const tag = (w, t) => text(w - 1, 53, t, 11, ' cx-ico__t--tag');

function badge(top, bottom, { accent = false } = {}) {
  const bot = bottom ? bottom.toUpperCase() : '';
  const inner = Math.max(textW(top, 13), textW(bot, 6.5, 0.7));
  const bw = Math.max(44, Math.ceil(inner + 16));
  const w = bw + 8;
  return svg(`<rect class="cx-ico__chip" x="4" y="6" width="${bw}" height="44" rx="10"/>
    ${text(w / 2, bot ? 30 : 32.5, top, 13, ' cx-ico__t--big')}${bot ? text(w / 2, 41, bot, 6.5, ' cx-ico__t--small') : ''}`, { cls: accent ? ' is-accent' : '', w });
}
const WORDS = { одна: 1, две: 2, три: 3, четыре: 4, пять: 5 };
const LENS = { 1: [[28, 28]], 2: [[28, 19], [28, 37]], 3: [[19, 19], [19, 37], [37, 28]], 4: [[19, 19], [37, 19], [19, 37], [37, 37]], 5: [[18, 15], [18, 28], [18, 41], [37, 17], [37, 32]] };

const ROW_ICON = {
  'Чип безопасности': (v) => {
    if (v.startsWith('MSC')) return badge('MSC', /Argon 2/.test(v) ? 'в Argon 2' : 'в Argon 1');
    const m = v.match(/^(Null Chip|Tesseract|Citadel|Palladium|Love Gen)(?:\s+([\d.]+X?(?:\s(?:Slim|Plus))?))?/);
    if (!m) return badge(v.split(/[\s:—,]/)[0], '');
    return badge(m[2] ? `${m[1]} ${m[2]}` : m[1], '', { accent: /Plus|7|Gen 6/.test(m[2] || m[1] || '') });
  },
  'Аппаратное отключение': (v) => {
    const n = num(v.match(/^\d+ kill/)?.[0] || 0);
    if (v.startsWith('Нет')) return svg('<rect class="cx-ico__line is-dash" x="10" y="19" width="36" height="18" rx="9"/>');
    if (n) {
      const w = Math.max(56, n * 13 + 10);
      return svg(Array.from({ length: n }, (_, i) => {
        const x = w / 2 - (n * 13) / 2 + i * 13 + 2;
        return `<rect class="cx-ico__line" x="${x}" y="11" width="9" height="34" rx="4.5"/><circle class="cx-ico__dot" cx="${x + 4.5}" cy="${i % 2 ? 37 : 19}" r="3"/>`;
      }).join(''), { w });
    }
    if (/Кнопк/.test(v)) return svg(`<rect class="cx-ico__line" x="6" y="13" width="20" height="30" rx="6"/><rect class="cx-ico__line" x="30" y="13" width="20" height="30" rx="6"/>${text(16, 32.5, '0', 13, ' cx-ico__t--big')}${text(40, 32.5, v.includes('«1»') ? '1' : '·', 13, ' cx-ico__t--big cx-ico__t--red')}`);
    return svg('<rect class="cx-ico__line" x="17" y="7" width="22" height="42" rx="6"/><path class="cx-ico__line" d="M22 15h12M22 41h12"/>');
  },
  Claw: (v) => {
    if (v === '—') return null;
    const n = num(v.match(/(\d+) антенн/)?.[1] || 0);
    return svg(`<path class="cx-ico__line" d="M28 23v24M21 47h14"/><circle class="cx-ico__dot" cx="28" cy="19" r="3.4"/>
      <path class="cx-ico__line" d="M19.5 11a12 12 0 0 0 0 16M36.5 11a12 12 0 0 1 0 16M13 5a21 21 0 0 0 0 28M43 5a21 21 0 0 1 0 28"/>
      ${n ? tag(68, String(n)) : ''}`, { w: 68 });
  },
  'Wi-Fi': (v) => svg(`<path class="cx-ico__line" d="M8 22a28 28 0 0 1 40 0M15 29a18 18 0 0 1 26 0M22 36a9 9 0 0 1 12 0"/><circle class="cx-ico__dot" cx="28" cy="43" r="3"/>${tag(70, v.replace('Wi-Fi ', ''))}`, { w: 70 }),
  'Диагональ': (v) => {
    const d = num(v);
    const h = Math.round(36 + (d - 5.9) * 10);
    const w = Math.round(h * 0.56);
    const x = 28 - w / 2, y = 28 - h / 2;
    const label = String(d).replace('.', ',');
    if (/складной|раскрыт/.test(v)) {
      return svg(`<rect class="cx-ico__line" x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/><path class="cx-ico__crease" d="M${x - 3} 28h${w + 6}"/>${text(28, y + h / 4 + 4, label, 10.5)}`);
    }
    return svg(`<rect class="cx-ico__line" x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/>${text(28, 32, label, 11)}`);
  },
  'Внешний экран': (v) => (v === '—' ? null : svg('<rect class="cx-ico__line" x="12" y="9" width="32" height="38" rx="7"/><rect class="cx-ico__fill is-accent" x="16.5" y="13.5" width="23" height="29" rx="4"/><circle class="cx-ico__hole" cx="22" cy="19" r="3"/><circle class="cx-ico__hole" cx="30" cy="19" r="3"/>')),
  'Всего': (v) => {
    const rear = WORDS[v.match(/(одна|две|три|четыре|пять) сзади/)?.[1]] || Math.min(5, Math.max(1, num(v)));
    const r = rear > 4 ? 5.2 : rear > 2 ? 6.4 : 7.4;
    const lenses = LENS[rear].map(([cx, cy], i) => `<circle class="cx-ico__line" cx="${cx}" cy="${cy}" r="${r}"/>${i === 0 ? `<circle class="cx-ico__dot" cx="${cx}" cy="${cy}" r="2.4"/>` : ''}`).join('');
    return svg(`<rect class="cx-ico__line" x="6" y="6" width="44" height="44" rx="12"/>${lenses}`);
  },
  'Процессор': (v) => {
    if (v.startsWith('Argon 1 Nova')) return badge('Argon 1 Nova', 'OY · под камеру', { accent: true });
    if (/^(Argon|Beryllium|Cesium)/.test(v)) return badge(v.split(' — ')[0].trim(), 'OY · свой', { accent: true });
    if (v.includes('GP20 Slim')) return badge('GP20 Slim', 'Fyr · или Snapdragon', { accent: true });
    if (v.includes('GP30 Duo')) return badge('GP30 Duo', 'Fyr · два сердца', { accent: true });
    if (v.includes('GP30 Pro')) return badge('GP30 Pro', 'Fyr · гибкий', { accent: true });
    if (v.startsWith('Fyr ')) return badge(v.split(' — ')[0].replace('Fyr ', '').trim(), 'Fyr · свой', { accent: true });
    if (v.includes('Extreme')) return badge('8 Elite Extreme', 'Snapdragon · Gen 6', { accent: true });
    if (v.startsWith('Snapdragon')) return badge(v.replace('Snapdragon ', ''), 'Snapdragon');
    if (v.startsWith('Dimensity')) return badge(v.replace('Dimensity ', ''), 'Dimensity');
    return badge(v.split(/[:—]/)[0].trim(), '');
  },
  'Аккумулятор': (v) => {
    const k = Math.min(1, num(v) / 9000);
    return svg(`<rect class="cx-ico__line" x="5" y="15" width="50" height="26" rx="7"/><path class="cx-ico__line" d="M60 23v10"/><rect class="cx-ico__fill is-accent" x="9.5" y="19.5" width="${(41 * k).toFixed(1)}" height="17" rx="3.5"/>${/две ячейки/.test(v) ? '<path class="cx-ico__gap" d="M30 16v24"/>' : ''}`, { w: 64 });
  },
  'Зарядка': (v) => svg(`<path class="cx-ico__line" d="M32 4L14 30h12l-3 22 20-29H31z"/>${tag(72, `${num(v)} Вт`)}`, { w: 72 }),
  'Вентиляторы': (v) => (v === '—' ? null : svg(`${[17, 39].map((cx) => `<circle class="cx-ico__line" cx="${cx}" cy="28" r="10"/><circle class="cx-ico__dot" cx="${cx}" cy="28" r="2.6"/>`).join('')}${tag(64, '2')}`, { w: 64 })),
  'Стилус': (v) => (v === '—' ? null : svg('<path class="cx-ico__line" d="M14 46l4-11 22-22a4.2 4.2 0 0 1 6 6L24 41z"/><path class="cx-ico__line" d="M18 35l6 6"/><rect class="cx-ico__fill is-accent" x="30" y="22" width="7" height="3.4" rx="1.4" transform="rotate(-45 33.5 23.7)"/>')),
  'Курки': (v) => (v === '—' ? null : svg('<rect class="cx-ico__line" x="6" y="18" width="44" height="22" rx="4"/><rect class="cx-ico__fill is-accent" x="9" y="12" width="12" height="5" rx="1.5"/><rect class="cx-ico__fill is-accent" x="35" y="12" width="12" height="5" rx="1.5"/>')),
  'Защита': (v) => {
    const code = v.match(/IP\d+(?:\s*и\s*IP\d+)?/)?.[0] || v.split(/\s—\s/)[0];
    return svg(`<path class="cx-ico__line" d="M28 3s18 17 18 29a18 18 0 0 1-36 0C10 20 28 3 28 3z"/>${text(28, 38, code.replace(' и ', '/'), code.length > 5 ? 8.5 : 11, ' cx-ico__t--big')}`);
  },
  'Толщина · вес': (v) => {
    const mm = num(v);
    const w = Math.min(24, Math.max(8, mm * 2.5));
    const folded = /сложен/.test(v);
    return svg(folded
      ? `<rect class="cx-ico__line" x="${28 - w - 1.5}" y="6" width="${w}" height="44" rx="${Math.min(w / 2, 6)}"/><rect class="cx-ico__line" x="29.5" y="6" width="${w}" height="44" rx="${Math.min(w / 2, 6)}"/><path class="cx-ico__crease" d="M28 4v48"/>`
      : `<rect class="cx-ico__line" x="${28 - w / 2}" y="6" width="${w}" height="44" rx="${Math.min(w / 2, 6)}"/>`);
  },
  'Обновления · гарантия': (v) => svg(`<path class="cx-ico__line" d="M9 28a19 19 0 0 1 33-12.8M47 28a19 19 0 0 1-33 12.8M43 6v9.5h-9.5M13 50v-9.5h9.5"/>${text(28, 33, String(num(v)), 15, ' cx-ico__t--big cx-ico__t--red')}`),
};

// Делим длинную характеристику на короткий жирный факт и пояснение (свёртка при > 72 символов на любых экранах)
function valueHtml(v) {
  if (v === '—') return '<span class="cx-none" aria-label="нет">—</span>';
  const m = v.match(/^(.{2,56}?)(?::\s|\s—\s(?=\D)|;\s)(.+)$/);
  if (m) {
    const long = m[2].length > 72;
    return `<b>${esc(m[1])}</b><span${long ? ' class="is-long"' : ''}>${esc(m[2])}</span>${long ? '<button type="button" class="cx-unfold" aria-expanded="false">Подробнее</button>' : ''}`;
  }
  if (v.length > 72) {
    const cut = v.indexOf(', ', 20);
    if (cut > 0 && cut < 52) {
      const rest = v.slice(cut + 2);
      const long = rest.length > 72;
      return `<b>${esc(v.slice(0, cut))}</b><span${long ? ' class="is-long"' : ''}>${esc(rest)}</span>${long ? '<button type="button" class="cx-unfold" aria-expanded="false">Подробнее</button>' : ''}`;
    }
    return `<span class="is-long">${esc(v)}</span><button type="button" class="cx-unfold" aria-expanded="false">Подробнее</button>`;
  }
  return `<b>${esc(v)}</b>`;
}

const SECTIONS = [...new Set(COMPARE.map((r) => r[0]))].filter((s) => s !== 'Цена');

/* ---------- «Лучше»: где у чисел есть понятное «больше — лучше» ---------- */

const pick = (re) => (v) => { const m = String(v).match(re); return m ? num(m[1]) : null; };
const BEST = {
  'Аккумулятор': { get: pick(/(\d+)\s*мАч/), more: true },
  'Зарядка': { get: pick(/(\d+)\s*Вт/), more: true },
  'Яркость': { get: pick(/([\d,]+)\s*нит/), more: true },
  'Частота': { get: pick(/(\d+)\s*Гц/), more: true },
  'Толщина · вес': { get: pick(/(\d+)\s*г(?![а-я])/), more: false, label: 'Легче' },
  'Обновления · гарантия': { get: pick(/(\d+)\s*лет/), more: true },
};
function bestOf(label, vs) {
  const rule = BEST[label];
  if (!rule) return [];
  const ns = vs.map((v) => (v === '—' ? null : rule.get(v)));
  const ok = ns.filter((n) => n !== null && n > 0);
  if (ok.length < 2) return [];
  const top = rule.more ? Math.max(...ok) : Math.min(...ok);
  if (ok.every((n) => n === top)) return [];
  return ns.map((n) => n === top);
}
const plural = (n, one, few, many) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many);

/* ---------- Готовые наборы (лаконичная подборка самых нужных) ---------- */

const PRESETS = [
  ['0X7 Plus и предшественники', ['0x7plus', '0x7', '0x6plus']],
  ['Новый 0X7E и 0X6E', ['0x7e', '0x6e', '0x010']],
  ['Актуальные 0X6', ['0x6ultra', '0x6', '0x6q']],
  ['0X6 или Plus', ['0x6', '0x6plus', '0x7e']],
  ['Десять лет: 0X0 и 0X010', ['0x010', '0x0', '0x6']],
  ['Флагманы', ['0x6ultra', '0x5halo', '0x6plus']],
  ['Складные', ['0x6ultra', '0x5halo', 'moth2']],
  ['Недорогие', ['0x7e', '0x010', '0x6q']],
  ['Модульные Q', ['0x6q', '0x4q', '0x2q']],
].filter(([, ids]) => ids.every((id) => PRODUCTS[id]));

/* ---------- Колонки ---------- */

const START = (params.get('models') || '').split(',').filter((id) => PRODUCTS[id]);
const picks = [0, 1, 2].map((i) => START[i] || ['0x6ultra', '0x6', '0x6q'][i]);
const colorOf = {};
const cols = $$('.cx-col');
const stages = [];

/* ---------- Выбор модели: кнопка и панель с поиском, модели по линейкам ---------- */

const LINES = [
  ['Базовые', ['0x7plus', '0x7', '0x010', '0x6plus', '0x6', '0x5', '0x4', '0x2', '0x1', '0x0'], 'базовый обычный plus плюс большой десять юбилей 2037 2038 спектр cpix'],
  ['Essential', ['0x7e', '0x6e', '0x5e', '0x3e', '0x2e', '0x1e'], 'e эссеншл ессеншл недорогой 2038'],
  ['Q · модульные', ['0x6q', '0x4q', '0x2q', '0x1q'], 'q кью модуль модульный'],
  ['Складные', ['0x6ultra', '0x5halo', '0x5butterfly', 'moth2', 'butterfly', 'moth'], 'складной складные книжка раскладушка fold'],
  ['Pro', ['0x5pro', '0x2pro', 'nova', '0x1pro', 'pro'], 'про флагман'],
].map(([name, ids, alias]) => [name, ids.filter((id) => COMPARE_MODELS.includes(id)), alias]);
{
  const listed = new Set(LINES.flatMap(([, ids]) => ids));
  const rest = COMPARE_MODELS.filter((id) => !listed.has(id));
  if (rest.length) LINES.push(['Другие', rest, '']);
}
const LINE_OF = Object.fromEntries(LINES.flatMap(([name, ids]) => ids.map((id) => [id, name])));
const FOLD = new Set(['moth', 'moth2', 'butterfly', '0x5butterfly', '0x5halo', '0x6ultra']);
const norm = (s) => String(s).toLowerCase().replace(/х/g, 'x').replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
const priceLine = (p) => (p.discontinued ? `снят · был от $${p.configs[0].usd}` : `от $${p.configs[0].usd.toLocaleString('en-US')}`);
const swatchOf = (id) => PRODUCTS[id].swatches[colorOf[id] || PRODUCTS[id].defaultColor];
const forms = (n) => `${n} ${plural(n, 'модель', 'модели', 'моделей')}`;

const ICON_SEARCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg>';
const ICON_CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const ICON_CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6"/></svg>';

function optHtml(i, id) {
  const p = PRODUCTS[id];
  const key = norm(`${id} ${SHORT_NAMES[id]} ${p.name} ${LINE_OF[id]} ${LINES.find(([n]) => n === LINE_OF[id])?.[2] || ''} ${p.discontinued ? 'снят' : p.soon ? 'скоро в продаже' : 'в продаже'}`);
  return `<div class="cx-opt${p.discontinued ? ' is-off' : ''}" role="option" id="cx-o-${i}-${id}" data-id="${id}" data-q="${esc(key)}" aria-selected="false">
    <i class="cx-mini${FOLD.has(id) ? ' cx-mini--fold' : ''}" aria-hidden="true"></i>
    <span class="cx-opt__name">${esc(SHORT_NAMES[id])}${p.tag === 'Новинка' ? ' <em class="cx-opt__new">новинка</em>' : ''}</span>
    <span class="cx-opt__meta">${esc(priceLine(p))}</span>
    <span class="cx-opt__where" data-where></span>
  </div>`;
}

function menuHtml(i) {
  return `<div class="cx-menu__head">
      <p class="cx-menu__title">Колонка ${i + 1}<span>${forms(COMPARE_MODELS.length)} · ${ON_SALE.length} в продаже</span></p>
      <button type="button" class="cx-menu__close" data-menu-close aria-label="Закрыть">${ICON_CLOSE}</button>
    </div>
    <div class="cx-menu__search">${ICON_SEARCH}<input type="text" inputmode="search" enterkeyhint="done" autocomplete="off" spellcheck="false" placeholder="Найти: 0X6, Pro, складные…" aria-label="Найти модель" role="combobox" aria-expanded="true" aria-autocomplete="list" aria-controls="cx-list-${i}" data-menu-q></div>
    <div class="cx-menu__opts">
      <button type="button" class="cx-menu__chip" aria-pressed="false" data-menu-sale>Только в продаже</button>
      <span class="cx-menu__count" aria-live="polite" data-menu-count></span>
    </div>
    <div class="cx-menu__list" role="listbox" id="cx-list-${i}" aria-label="Модели OY" data-lenis-prevent data-menu-list>
      ${LINES.map(([name, ids], g) => `<div class="cx-menu__group" role="group" aria-labelledby="cx-g-${i}-${g}" data-group>
        <p class="cx-menu__g" id="cx-g-${i}-${g}">${esc(name)}</p>
        ${ids.map((id) => optHtml(i, id)).join('')}
      </div>`).join('')}
      <p class="cx-menu__empty" data-menu-empty hidden>Такой модели нет. Попробуйте «0X6», «Pro» или&nbsp;«складные».</p>
    </div>`;
}

function mountStage(i) {
  const col = cols[i];
  const id = picks[i];
  stages[i]?.dispose();
  const old = $('.cx-canvas', col);
  const canvas = document.createElement('canvas');
  canvas.className = 'cx-canvas';
  old.replaceWith(canvas);
  let stage = null;
  try {
    stage = createStage(canvas, FACTORY[id], { forceFallback: params.has('fallback'), fitCanvas: true });
  } catch (err) {
    console.warn('[OY] WebGL недоступен, 3D отключено.', err);
    canvas.style.visibility = 'hidden';
    stages[i] = null;
    return;
  }
  stage.setTarget(pose(id));
  stage.setBodyColor(colorOf[id] || PRODUCTS[id].defaultColor, true);
  stage.setReduced(reduceMQ.matches);
  stage.setActive(colsVisible && !document.hidden);
  stage.ready.then(() => stage.snap());
  stages[i] = stage;
}

function centerSwatch(sw) {
  const on = $('[aria-checked="true"]', sw);
  if (!on || sw.scrollWidth <= sw.clientWidth) return;
  sw.scrollLeft = on.offsetLeft - sw.offsetLeft - (sw.clientWidth - on.offsetWidth) / 2;
}

function renderCol(i) {
  const col = cols[i];
  const id = picks[i];
  const p = PRODUCTS[id];
  const color = colorOf[id] || p.defaultColor;
  $('[data-pick-name]', col).textContent = SHORT_NAMES[id];
  $('[data-pick-sub]', col).innerHTML = `<span class="cx-pick__line">${esc(LINE_OF[id])} · </span>${p.discontinued ? 'снят<span class="cx-pick__line"> с продажи</span>' : p.tag === 'Новинка' ? 'новинка' : p.soon ? 'скоро' : 'в продаже'}`;
  const m = $('[data-pick-mini]', col);
  m.classList.toggle('cx-mini--fold', FOLD.has(id));
  m.style.setProperty('--c', p.swatches[color]);
  $('[data-stage-link]', col).href = p.href;
  const sw = $('[data-swatches]', col);
  sw.innerHTML = Object.entries(p.swatches).map(([c, hex]) =>
    `<button type="button" role="radio" class="cx-swatch" data-value="${c}" aria-checked="${c === color}" style="--c:${hex}"><span class="sr-only">${esc(p.colors[c])}</span></button>`).join('');
  $('[data-cname]', col).textContent = p.colors[color];
  centerSwatch(sw);
  const tagEl = $('[data-tag]', col);
  tagEl.textContent = p.tag || '';
  tagEl.classList.toggle('is-off', !!p.discontinued);
  const c0 = p.configs[0];
  $('[data-price]', col).textContent = p.discontinued ? `Был от $${c0.usd.toLocaleString('en-US')}` : `От $${c0.usd.toLocaleString('en-US')}`;
  const next = p.successor && PRODUCTS[p.successor];
  $('[data-eur]', col).textContent = next ? `Преемник — ${SHORT_NAMES[next.id]}` : `€${c0.eur.toLocaleString('en-US')}`;
  const buy = $('[data-buy]', col);
  buy.textContent = next ? `Смотреть ${SHORT_NAMES[next.id]}` : p.soon ? 'Цены' : 'Купить';
  buy.href = next ? next.href : `${p.href}#buy`;
  buy.setAttribute('aria-label', next ? `Смотреть преемника ${SHORT_NAMES[next.id]}` : `${buy.textContent} ${p.name}`);
  const more = $('[data-more]', col);
  more.href = p.href;
  more.setAttribute('aria-label', `Подробнее об ${p.name}`);
}

/* ---------- Таблица: разделы и строки ---------- */

const body = $('[data-body]');
const names = $('[data-sticky-names]');
const sticky = $('[data-sticky]');

function renderBody() {
  const shown = sheetMQ.matches ? 2 : 3;
  const idx = picks.map((id) => 2 + COMPARE_MODELS.indexOf(id));
  let html = '';
  for (const sec of SECTIONS) {
    const rows = COMPARE.filter((r) => r[0] === sec);
    let rowsHtml = '';
    let diffs = 0;
    for (const r of rows) {
      const vs = idx.map((k) => r[k]);
      const activeVs = vs.slice(0, shown);
      const same = activeVs.every((v) => v === activeVs[0]);
      if (!same) diffs++;
      const icon = ROW_ICON[r[1]];
      const best = bestOf(r[1], activeVs);
      const bestLabel = BEST[r[1]]?.label || 'Лучше';
      const cellsHtml = vs.map((v, k) => {
        const ico = icon ? (icon(v) || svg('<circle class="cx-ico__line is-dash" cx="28" cy="28" r="16"/>', { cls: ' is-none' })) : '';
        const isBest = k < shown && best[k];
        const b = isBest ? `<span class="cx-best">${bestLabel}</span>` : '';
        return `<div class="cx-cell${isBest ? ' is-best' : ''}">${ico}<span class="cx-cell__v">${valueHtml(v)}</span>${b}</div>`;
      }).join('');
      rowsHtml += `<div class="cx-row${icon ? ' cx-row--icon' : ''}${same ? ' is-same' : ''}">
        <p class="cx-row__k">${esc(r[1])}</p>
        <div class="cx-row__cells">${cellsHtml}</div>
      </div>`;
    }
    const count = diffs ? `${diffs} ${plural(diffs, 'отличие', 'отличия', 'отличий')}` : 'Всё одинаково';
    html += `<section class="cx-sec${diffs ? '' : ' is-same'}" id="cx-sec-${SECTIONS.indexOf(sec)}" aria-label="${esc(sec)}">
      <div class="cx-sec__head">
        <h2 class="cx-sec__title">${esc(sec)}</h2>
        <span class="cx-sec__count">${count}</span>
      </div>
      ${rowsHtml}
    </section>`;
  }
  body.innerHTML = html;
  names.innerHTML = picks.map((id, i) => {
    const p = PRODUCTS[id];
    const dot = p.swatches[colorOf[id] || p.defaultColor];
    return `<button type="button" class="cx-sticky__name" data-sticky-pick="${i}" aria-label="Сменить модель ${i + 1}: ${esc(SHORT_NAMES[id])}"><i style="--c:${dot}" aria-hidden="true"></i><b>${esc(SHORT_NAMES[id])}</b><em>${p.discontinued ? 'снят' : `от $${p.configs[0].usd.toLocaleString('en-US')}`}</em>${ICON_CHEV}</button>`;
  }).join('');
  renderNav();
  syncPresets();
  history.replaceState(null, '', `?models=${picks.join(',')}${location.hash}`);
  ScrollTrigger.refresh();
}

/* ---------- Меню разделов: в панели под колонками и в липкой полосе ---------- */

const navs = [$('[data-secnav]'), $('[data-sticky-nav]')].filter(Boolean);
const spy = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    navs.forEach((nav) => $$('a', nav).forEach((a) => a.classList.toggle('is-on', a.getAttribute('href') === `#${e.target.id}`)));
  });
}, { rootMargin: '-32% 0px -60% 0px' });

function renderNav() {
  const secs = $$('.cx-sec', body);
  navs.forEach((nav, n) => {
    nav.innerHTML = secs.map((el) => `<a href="#${el.id}"${n ? ' tabindex="-1"' : ''}${el.classList.contains('is-same') ? ' class="is-same"' : ''}>${esc(el.getAttribute('aria-label'))}</a>`).join('');
  });
  spy.disconnect();
  secs.forEach((el) => spy.observe(el));
}

navs.forEach((nav) => nav.addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (!a) return;
  e.preventDefault();
  e.stopPropagation();
  const el = document.getElementById(a.getAttribute('href').slice(1));
  if (!el) return;
  const headerH = $('.site-header')?.offsetHeight || 52;
  const stickyH = sticky?.offsetHeight || 96;
  const top = el.getBoundingClientRect().top + window.scrollY - (headerH + stickyH + 16);
  if (smooth.lenis) smooth.lenis.scrollTo(top);
  else window.scrollTo({ top, behavior: reduceMQ.matches ? 'auto' : 'smooth' });
}));

// Клик по модели в липкой полосе — на телефоне сразу открывает лист выбора, на десктопе прокручивает к пикеру и открывает его
names.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-sticky-pick]');
  if (!btn) return;
  const i = Number(btn.dataset.stickyPick);
  if (sheetMQ.matches) {
    openMenu(i);
    return;
  }
  const top = Math.max(0, cols[i].getBoundingClientRect().top + window.scrollY - 76);
  if (smooth.lenis) smooth.lenis.scrollTo(top, { onComplete: () => openMenu(i) });
  else {
    window.scrollTo({ top, behavior: reduceMQ.matches ? 'auto' : 'smooth' });
    setTimeout(() => openMenu(i), reduceMQ.matches ? 0 : 280);
  }
});

/* ---------- Наборы ---------- */

const presetsEl = $('[data-presets]');
presetsEl.innerHTML = PRESETS.map(([name, ids], k) => `<button type="button" class="cx-preset" data-preset="${k}" aria-pressed="false"><b>${esc(name)}</b> <span>${ids.map((id) => esc(SHORT_NAMES[id])).join(' · ')}</span></button>`).join('');
function syncPresets() {
  const shown = sheetMQ.matches ? 2 : 3;
  $$('[data-preset]', presetsEl).forEach((b) => {
    const presetIds = PRESETS[b.dataset.preset][1].slice(0, shown).join();
    b.setAttribute('aria-pressed', String(presetIds === picks.slice(0, shown).join()));
  });
}
presetsEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-preset]');
  if (!b) return;
  PRESETS[b.dataset.preset][1].forEach((id, i) => {
    if (picks[i] === id) return;
    picks[i] = id;
    renderCol(i);
    mountStage(i);
  });
  renderBody();
});

/* ---------- Ссылка на это сравнение ---------- */

const toast = createToast($('#toast'), gsap);
$('[data-share]').addEventListener('click', async () => {
  const msg = sheetMQ.matches ? 'Ссылка скопирована: откроются эти же модели.' : 'Ссылка скопирована: откроются те же три модели.';
  try {
    await navigator.clipboard.writeText(location.href);
    toast(msg);
  } catch {
    toast(`Скопируйте адрес: ${location.href}`);
  }
});

/* ---------- Панель выбора: открыть, найти, выбрать ---------- */

const scrim = $('[data-scrim]');
let openIdx = -1;

function choose(i, next) {
  if (picks[i] === next) return;
  const j = picks.indexOf(next);
  if (j !== -1 && j !== i) {
    picks[j] = picks[i];
    renderCol(j);
    mountStage(j);
  }
  picks[i] = next;
  renderCol(i);
  mountStage(i);
  renderBody();
}

const visibleOpts = (menu) => $$('.cx-opt', menu).filter((o) => !o.hidden);
function setActiveOpt(menu, opt) {
  $$('.cx-opt.is-active', menu).forEach((o) => o.classList.toggle('is-active', false));
  const q = $('[data-menu-q]', menu);
  if (!opt) { q.setAttribute('aria-activedescendant', ''); return; }
  opt.classList.add('is-active');
  q.setAttribute('aria-activedescendant', opt.id);
  const list = $('[data-menu-list]', menu);
  const top = opt.offsetTop;
  if (top < list.scrollTop + 34) list.scrollTop = Math.max(0, top - 34);
  else if (top + opt.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top + opt.offsetHeight - list.clientHeight + 8;
}

function filterMenu(menu) {
  const words = norm($('[data-menu-q]', menu).value).split(' ').filter(Boolean);
  const saleOnly = $('[data-menu-sale]', menu).getAttribute('aria-pressed') === 'true';
  let shown = 0;
  $$('.cx-opt', menu).forEach((o) => {
    const ok = words.every((w) => o.dataset.q.includes(w)) && !(saleOnly && o.classList.contains('is-off'));
    o.hidden = !ok;
    if (ok) shown++;
  });
  $$('[data-group]', menu).forEach((g) => { g.hidden = !$$('.cx-opt', g).some((o) => !o.hidden); });
  $('[data-menu-empty]', menu).hidden = shown > 0;
  $('[data-menu-count]', menu).textContent = words.length || saleOnly ? `Найдено: ${shown}` : forms(shown);
  const active = $('.cx-opt.is-active', menu);
  if (!active || active.hidden) setActiveOpt(menu, visibleOpts(menu)[0] || null);
}

function openMenu(i) {
  if (openIdx === i) return;
  closeMenu(false);
  openIdx = i;
  const col = cols[i];
  const menu = $('[data-menu]', col);
  const shown = sheetMQ.matches ? 2 : 3;
  $$('.cx-opt', menu).forEach((o) => {
    const k = picks.indexOf(o.dataset.id);
    const at = k < shown ? k : -1;
    o.setAttribute('aria-selected', String(at === i));
    o.classList.toggle('is-other', at !== -1 && at !== i);
    $('[data-where]', o).textContent = at === i ? 'Выбрана' : at !== -1 ? `В колонке ${at + 1} · поменяются` : '';
    $('.cx-mini', o).style.setProperty('--c', swatchOf(o.dataset.id));
  });
  $('[data-menu-q]', menu).value = '';
  filterMenu(menu);
  $('[data-picker]', col).classList.add('is-open');
  col.classList.add('is-menu');
  $('[data-pick-btn]', col).setAttribute('aria-expanded', 'true');
  scrim.classList.add('is-on');
  if (sheetMQ.matches) smooth.lenis?.stop();
  setActiveOpt(menu, document.getElementById(`cx-o-${i}-${picks[i]}`));
  requestAnimationFrame(() => (sheetMQ.matches ? menu : $('[data-menu-q]', menu)).focus({ preventScroll: true }));
}

function closeMenu(returnFocus = true) {
  if (openIdx < 0) return;
  const col = cols[openIdx];
  openIdx = -1;
  $('[data-picker]', col).classList.toggle('is-open', false);
  col.classList.toggle('is-menu', false);
  const btn = $('[data-pick-btn]', col);
  btn.setAttribute('aria-expanded', 'false');
  scrim.classList.toggle('is-on', false);
  smooth.lenis?.start();
  if (returnFocus) btn.focus({ preventScroll: true });
}

scrim.addEventListener('click', () => closeMenu());
document.addEventListener('pointerdown', (e) => {
  if (openIdx >= 0 && !$('[data-picker]', cols[openIdx]).contains(e.target) && !e.target.closest('[data-sticky-pick]')) closeMenu(false);
});
sheetMQ.addEventListener('change', () => {
  closeMenu(false);
  renderBody();
});

cols.forEach((col, i) => {
  const btn = $('[data-pick-btn]', col);
  const menu = $('[data-menu]', col);
  menu.innerHTML = menuHtml(i);
  menu.tabIndex = -1;
  const q = $('[data-menu-q]', menu);
  btn.addEventListener('click', () => (openIdx === i ? closeMenu() : openMenu(i)));
  btn.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openMenu(i); }
  });
  $('[data-menu-close]', menu).addEventListener('click', () => closeMenu());
  q.addEventListener('input', () => filterMenu(menu));
  const sale = $('[data-menu-sale]', menu);
  sale.addEventListener('click', () => {
    sale.setAttribute('aria-pressed', String(sale.getAttribute('aria-pressed') !== 'true'));
    filterMenu(menu);
  });
  const list = $('[data-menu-list]', menu);
  list.addEventListener('click', (e) => {
    const o = e.target.closest('.cx-opt');
    if (!o) return;
    closeMenu();
    choose(i, o.dataset.id);
  });
  list.addEventListener('pointermove', (e) => {
    const o = e.target.closest('.cx-opt');
    if (o && e.pointerType === 'mouse' && !o.classList.contains('is-active')) setActiveOpt(menu, o);
  });
  menu.addEventListener('keydown', (e) => {
    const opts = visibleOpts(menu);
    const k = opts.indexOf($('.cx-opt.is-active', menu));
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!opts.length) return;
      const n = e.key === 'ArrowDown' ? Math.min(opts.length - 1, k + 1) : Math.max(0, k - 1);
      setActiveOpt(menu, opts[n]);
      if (document.activeElement === menu) q.focus({ preventScroll: true });
    } else if ((e.key === 'PageDown' || e.key === 'PageUp') && opts.length) {
      e.preventDefault();
      setActiveOpt(menu, opts[e.key === 'PageDown' ? Math.min(opts.length - 1, k + 6) : Math.max(0, k - 6)]);
    } else if (e.key === 'Enter' && k !== -1 && !e.target.closest('button')) {
      e.preventDefault();
      const id = opts[k].dataset.id;
      closeMenu();
      choose(i, id);
    }
  });
  $('[data-picker]', col).addEventListener('focusout', (e) => {
    if (openIdx === i && e.relatedTarget && !$('[data-picker]', col).contains(e.relatedTarget)) closeMenu(false);
  });
  const sw = $('[data-swatches]', col);
  initRadioGroup(sw, (c) => {
    const id = picks[i];
    colorOf[id] = c;
    syncRadio(sw, c);
    $('[data-cname]', col).textContent = PRODUCTS[id].colors[c];
    centerSwatch(sw);
    stages[i]?.setBodyColor(c);
    const dot = $$('.cx-sticky__name i', names)[i];
    if (dot) dot.style.setProperty('--c', PRODUCTS[id].swatches[c]);
    $('[data-pick-mini]', col).style.setProperty('--c', PRODUCTS[id].swatches[c]);
  });
  renderCol(i);
});

// Рендер 3D только пока колонки видны
let colsVisible = true;
const colsEl = $('[data-cols]');
const setActive = () => stages.forEach((s) => s?.setActive(colsVisible && !document.hidden));
new IntersectionObserver(([e]) => { colsVisible = e.isIntersecting; setActive(); }, { rootMargin: '10% 0px' }).observe(colsEl);
document.addEventListener('visibilitychange', setActive);
cols.forEach((_, i) => mountStage(i));
renderBody();

// Липкая полоса появляется, когда колонки выбора уходят за верхний край
const syncSticky = () => {
  const rect = colsEl.getBoundingClientRect();
  const on = rect.bottom < (parseInt(getComputedStyle(root).getPropertyValue('--header-h'), 10) || 52) + 8;
  sticky.classList.toggle('is-on', on);
  sticky.setAttribute('aria-hidden', String(!on));
};
window.addEventListener('scroll', syncSticky, { passive: true });
window.addEventListener('resize', syncSticky, { passive: true });
syncSticky();

// «Подробнее» раскрывает свёрнутое описание в ячейке
body.addEventListener('click', (e) => {
  const btn = e.target.closest('.cx-unfold');
  if (!btn) return;
  const cell = btn.closest('.cx-cell');
  const open = cell.classList.toggle('is-open');
  btn.setAttribute('aria-expanded', String(open));
  btn.textContent = open ? 'Свернуть' : 'Подробнее';
  ScrollTrigger.refresh();
});

/* ---------- Только различия ---------- */

const page = $('.cx-page');
$('[data-diff]').addEventListener('change', (e) => {
  page.classList.toggle('only-diff', e.target.checked);
  navs.forEach((nav) => nav.classList.toggle('only-diff', e.target.checked));
  ScrollTrigger.refresh();
});

/* ---------- Спокойный скролл и уважение reduced-motion ---------- */

gsap.matchMedia().add({ reduce: '(prefers-reduced-motion: reduce)', motion: '(prefers-reduced-motion: no-preference)' }, ({ conditions: { reduce } }) => {
  if (reduce) smooth.disable(); else smooth.enable();
  root.classList.toggle('reduced', reduce);
  stages.forEach((s) => s?.setReduced(reduce));
});
window.addEventListener('load', () => ScrollTrigger.refresh());
