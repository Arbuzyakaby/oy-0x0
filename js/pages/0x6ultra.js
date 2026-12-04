/* =========================================================================
   OY 0X6 Ultra — «Разворот». Страница — раскрытая книга: корешок по центру,
   колонтитулы с названием главы, номера страниц, ляссе-закладка (прогресс и
   оглавление). Телефон на общем холсте: на обложке — сложенный на корешке,
   в главе «Разворот» раскрывается по прокрутке и держит любой угол, дальше —
   на свободной странице разворота. Демо: «Посвящение» (что досталось от
   Moth 2, 0X5 Pro и 0X5 Butterfly), «Стол» (телефон и монитор), план
   кристалла GP40 UltraD, «Мираж 4» (запуск .exe), «Вихрь», гравюра «Тубуса»
   с зумом 1–20×, перо, которое пишет на экран и на E Ink спинки,
   «Затмение» и два «Рубильника», «Маяк», пять красок и «Выходные данные».
   ========================================================================= */

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createStage } from '../core/stage.js';
import { createKeys } from '../core/keys.js';
import { createOY0X6Ultra, U_COLORS, drawView } from '../models/oy0x6ultra.js';
import { $, $$, clamp01, createToast, syncRadio, initRadioGroup, store } from '../core/ui.js';
import { createSmoothScroll } from '../core/scroll.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

const root = document.documentElement;
const params = new URLSearchParams(location.search);
const toast = createToast($('#toast'), gsap);
const span = (p, a, b) => clamp01((p - a) / (b - a));
const PI = Math.PI;
const num = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const comma = (n, d = 1) => (Math.round(n * 10 ** d) / 10 ** d).toString().replace('.', ',');
const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
const COLOR_KEY = 'oy-x6u-color';
const DEF_COLOR = 'ultramarine';

/* ---------- 3D ---------- */

const canvas = $('#stage');
let stage = null;
try {
  stage = createStage(canvas, createOY0X6Ultra, { forceFallback: params.has('fallback') });
} catch (err) {
  console.warn('[OY] WebGL недоступен, 3D отключено.', err);
  canvas.style.display = 'none';
}

/* ---------- Состояние ---------- */

const demo = {
  color: DEF_COLOR, turns: 0, temp: null,
  from: null,                 // «Посвящение»: moth2 | pro | butterfly
  angle: 180, angleSet: false, open: 0,
  docked: false,
  exe: null, t3: 0, t4: 0,
  zoom: 1,
  noteSent: false, penBack: false,
  tint: 0, rub: 0, rub2: 0, eyeOk: false,
  torch: 'off',
};
let reducedMode = false;
let isMobile = false;

/* ---------- Главы, колонтитул, номера страниц, ляссе ---------- */

const CHAPTERS = ['hero', 'dedication', 'spread', 'desk', 'chip', 'mirage', 'whirl', 'tube', 'pen', 'privacy', 'power', 'colors', 'buy', 'specs'];
const PINNED = { spread: '+=170%' };
const sections = Object.fromEntries(CHAPTERS.map((id) => [id, document.getElementById(id)]));
const runhead = $('[data-runhead]');
const folioL = $('[data-folio-l]');
const folioR = $('[data-folio-r]');
const ribbon = $('[data-ribbon]');
const tocLinks = $$('[data-toc-list] a');
// первая страница главы — из оглавления; «Коротко» и сноски идут за «Выходными данными»
const PAGE = Object.fromEntries($$('[data-page-of]').map((b) => [b.dataset.pageOf, Number(b.textContent)]));
PAGE.specs = 29;
let current = '';

function detectChapter() {
  const line = window.innerHeight * 0.5;
  let id = CHAPTERS[0];
  for (const c of CHAPTERS) if (sections[c].getBoundingClientRect().top <= line) id = c;
  // номера страниц листаются внутри главы: по развороту на экран
  const i = CHAPTERS.indexOf(id);
  const start = PAGE[id] ?? 1;
  const next = PAGE[CHAPTERS[i + 1]] ?? start + 2;
  const r = sections[id].getBoundingClientRect();
  const p = clamp01((line - r.top) / Math.max(1, r.height));
  const spreads = Math.max(1, (next - start) / 2);
  const k = Math.min(spreads - 1, Math.floor(p * spreads));
  const right = start + 2 * k;
  folioL.textContent = id === 'hero' ? '' : String(right - 1);
  folioR.textContent = id === 'hero' ? '' : String(right);
  if (id === current) return;
  const prev = current;
  current = id;
  runhead.textContent = sections[id].dataset.title;
  // корешок — только там, где страница свёрстана разворотом
  root.classList.toggle('u-flat', id === 'chip' || id === 'specs');
  tocLinks.forEach((a) => { const on = a.dataset.to === (id === 'specs' ? 'buy' : id); a.classList.toggle('is-on', on); if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  onChapter(id, prev);
}

function onChapter(id, prev) {
  // временная окраска «Посвящения» живёт только в своей главе
  if (prev === 'dedication' && demo.temp) setTempColor(null);
  if (id !== 'power' && demo.torch !== 'off') setTorch('off');
  if (id !== 'pen') demo.penBack = false;
  if (id === 'privacy') {
    demo.eyeOk = false;
    clearTimeout(eyeTimer);
    eyeTimer = setTimeout(() => { demo.eyeOk = true; updateScreen(); }, reducedMode ? 0 : 1600);
  }
  updateScreen();
}
let eyeTimer = 0;

/* ---------- Оглавление ---------- */

const toc = $('[data-toc]');
const tocOpen = $('[data-toc-open]');
let tocReturn = null;
function openToc() {
  tocReturn = document.activeElement;
  toc.hidden = false;
  tocOpen.setAttribute('aria-expanded', 'true');
  smooth.lenis?.stop();
  ($('.is-on', toc) || $('a', toc)).focus();
}
function closeToc(focus = true) {
  if (toc.hidden) return;
  toc.hidden = true;
  tocOpen.setAttribute('aria-expanded', 'false');
  smooth.lenis?.start();
  if (focus) (tocReturn || tocOpen).focus?.();
}
tocOpen.addEventListener('click', openToc);
$('[data-toc-close]').addEventListener('click', () => closeToc());
toc.addEventListener('click', (e) => { if (e.target === toc) closeToc(); });
toc.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.preventDefault(); closeToc(); return; }
  if (e.key !== 'Tab') return;
  const f = $$('a, button', toc);
  if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
  else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
});
tocLinks.forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault();
  closeToc(false);
  const target = sections[a.dataset.to];
  if (smooth.lenis && !reducedMode) smooth.lenis.scrollTo(target, { duration: 1.4 });
  else target.scrollIntoView();
  history.replaceState(null, '', `#${a.dataset.to}`);
  target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
}));

/* ---------- Экраны телефона ---------- */

const EXE = {
  smeta: { name: 'Смета_2009.exe', title: 'Смета 2009', note: 'Таблица на 14 000 строк открылась как на настольном', t3: 3.4, t4: 0.4 },
  cad: { name: 'Чертёжник 7.exe', title: 'Чертёжник 7', note: 'Чертёж дома, 40 слоёв, вращается без рывков', t3: 7.8, t4: 0.9 },
  photo: { name: 'Фотолаб 12.exe', title: 'Фотолаб 12', note: 'RAW с «Тубуса» на 200 Мп: проявка за полсекунды', t3: 5.6, t4: 0.7 },
  type: { name: 'Типограф 3.exe', title: 'Типограф 3', note: 'Вёрстка на 300 страниц, шрифты — как на столе', t3: 4.2, t4: 0.5 },
};
const TORCH_MODE = { off: 'выключен', white: 'белый', red: 'красный', sos: 'SOS' };
let lastScreenKey = '';
let lastInkKey = '';
let lastInkMode = '';
function updateScreen(force = false) {
  if (!stage) return;
  let mode = 'lock';
  const extra = { rub: demo.rub, rub2: demo.rub2 };
  const c = current;
  if (c === 'hero') { mode = 'title'; extra.cover = 'title'; }
  else if (c === 'dedication') {
    if (demo.from === 'moth2') { mode = 'lock'; extra.cover = 'lock'; }
    else mode = 'title';
  } else if (c === 'spread') {
    if (demo.angleSet) { mode = 'lock'; extra.angle = demo.angle; } else mode = 'title';
  } else if (c === 'desk' || c === 'whirl' || c === 'chip') { mode = 'desk'; extra.docked = demo.docked; }
  else if (c === 'mirage') {
    if (demo.exe) { const x = EXE[demo.exe]; mode = 'exe'; Object.assign(extra, { exe: x.name, exeTitle: x.title, exeNote: x.note, t3: x.t3, t4: x.t4 }); }
    else { mode = 'desk'; extra.docked = false; }
  } else if (c === 'tube') { mode = 'camera'; Object.assign(extra, { zoom: demo.zoom, tint: 0 }); }
  else if (c === 'pen') { mode = 'pen'; extra.penImage = noteDirty ? noteCv : null; extra.rev = noteRev; }
  else if (c === 'privacy') { mode = 'switch'; Object.assign(extra, { cover: 'retina', ok: demo.eyeOk, tint: effTint() }); }
  const key = mode + JSON.stringify(extra, (k, v) => (v instanceof HTMLCanvasElement ? 'cv' : v));
  if (key !== lastScreenKey || force) {
    lastScreenKey = key;
    stage.setScreen(mode, extra);
  }
  updateInk();
}

function updateInk() {
  if (!stage) return;
  const c = current;
  let mode = 'clock';
  const extra = {};
  if (c === 'hero' || c === 'dedication') mode = demo.from === 'pro' ? 'rec' : 'title';
  else if (c === 'desk' || c === 'chip' || c === 'mirage' || c === 'whirl') mode = 'desk';
  else if (c === 'tube') { mode = 'rec'; extra.recText = `«Тубус 2» · ${comma(demo.zoom)}×`; }
  else if (c === 'privacy') mode = 'love';
  else if (demo.noteSent && (c === 'pen' || c === 'power' || c === 'colors' || c === 'buy' || c === 'specs')) { mode = 'note'; extra.image = noteCv; }
  const key = mode + JSON.stringify(extra, (k, v) => (v instanceof HTMLCanvasElement ? `cv${noteRev}` : v));
  if (key === lastInkKey) return;
  lastInkKey = key;
  // смена картинки — полная перерисовка E Ink; новые цифры зума — без мигания
  stage.setInk(mode, extra, mode !== lastInkMode);
  lastInkMode = mode;
}

/* ---------- Позы ---------- */

// x/y — доля половины видимой ширины/высоты; fold 1 — сложен; ry = 0 — к нам экраном (внешним у сложенного)
const BASE = { x: 0, y: 0, fx: 0, fy: 0, fz: 0, rx: 0, ry: 0, rz: 0, s: 1, dist: 6, float: 1, vis: 1, spin: 0, fold: 1, ext: 0, pen: 0 };
function makePoses(mobile) {
  const P = {
    far: { x: 0, y: 0.12, rx: 0.5, ry: PI + 0.6, rz: -0.3, dist: 30, float: 0 },
    hero: { x: 0, y: 0.08, rx: 0.1, ry: -0.3, rz: 0.04, dist: 5.6 },
    dedication: { x: 0.42, rx: 0.1, ry: PI - 0.38, rz: 0.03, dist: 5.4 },
    spreadClosed: { x: 0, y: 0, rx: 0.12, ry: -0.2, dist: 6.4 },
    spread: { x: 0, y: -0.02, rx: 0.1, ry: 0, dist: 7.0, fold: 0 },
    desk: { x: 0.5, y: -0.4, rx: 0.32, ry: -0.42, rz: 0.02, dist: 8.2, fold: 0.04, float: 0.3 },
    hidden: { x: 0, rx: 0.3, ry: PI - 0.8, dist: 16, float: 0, vis: 0 },
    mirage: { x: 0.44, rx: 0.08, ry: -0.24, rz: 0.01, dist: 7.0, fold: 0 },
    whirl: { x: -0.42, fy: 0.42, rx: 0.78, ry: 0.42, rz: -0.04, dist: 4.4, fold: 0, float: 0.3 },
    tube: { x: 0.42, rx: 0.16, ry: PI - 0.78, rz: 0.03, dist: 5.2 },
    pen: { x: 0.44, y: 0.04, rx: 0.12, ry: -0.22, dist: 7.0, fold: 0, pen: 0.85 },
    privacy: { x: 0.42, rx: 0.1, ry: PI - 0.46, rz: 0.03, dist: 5.0 },
    power: { x: -0.42, rx: 0.12, ry: 0.55, rz: -0.03, dist: 5.4 },
    colors: { x: 0.42, rx: 0.1, ry: PI - 0.42, rz: 0.04, dist: 5.4 },
  };
  for (const k in P) P[k] = { ...BASE, ...P[k] };
  // перегрузки поверх ключей: выбор в «Посвящении», стол, перо на спинку, «Маяк»
  P.over = {
    moth2: { ry: -0.32, rx: 0.08, fold: 1 },
    pro: { ry: PI - 0.95, rx: 0.3, ext: 1, fold: 1, dist: 4.8 },
    butterfly: { ry: -0.14, rx: 0.1, fold: 0, dist: 7.4 },
    docked: { fold: 0.34, rx: 0.46 },
    penBack: { ry: PI - 0.3, fold: 1, pen: 0, dist: 5.2 },
    torch: { fy: 0.5, rx: 0.86, ry: 0.72, dist: 3.8, float: 0.15 },
  };
  if (!mobile) return P;
  for (const k in P) {
    if (k === 'over') continue;
    const p = P[k];
    P[k] = { ...p, x: 0, y: 0.5, dist: p.dist * (p.dist < 4.6 ? 2.4 : p.fold < 0.5 ? 1.8 : 1.9) };
  }
  P.hero = { ...P.hero, y: 0.48, dist: 10.5 };
  P.desk = { ...P.desk, y: 0.48, dist: 13 };
  P.over.butterfly.dist = 16;
  P.over.pro.dist = 9.5;
  P.over.penBack.dist = 10;
  P.over.torch.dist = 8;
  P.mobile = true;
  return P;
}

const Keys = createKeys();
const sts = {};
const smooth = createSmoothScroll({ gsap, ScrollTrigger, Lenis, reduceMQ });

/* ---------- Заголовки по словам ---------- */

function splitWords(el) {
  const words = [];
  const walk = (node) => {
    for (const n of [...node.childNodes]) {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        for (const part of n.textContent.split(/([ \t\n\r]+)/)) {
          if (!part) continue;
          if (/^[ \t\n\r]+$/.test(part)) { frag.append(part); continue; }
          const w = document.createElement('span');
          w.className = 'x-w';
          const inner = document.createElement('span');
          inner.textContent = part;
          w.append(inner);
          frag.append(w);
          words.push(inner);
        }
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    }
  };
  walk(el);
  return words;
}
const splitHeads = $$('[data-split]').map((el) => ({ el, words: splitWords(el) }));

/* ---------- 2. Посвящение ---------- */

const dedic = $('[data-dedic]');
const dedicNote = $('[data-dedic-note]');
const DEDIC = {
  moth2: 'От Moth 2 — внешний экран на всю крышку и «Мандариновый». Телефон перекрасился ненадолго: дальше по книге вернётся ваша краска.',
  pro: 'От 0X5 Pro — шайба. Теперь «Тубус 2» выдвигается на 18 мм и даёт 20×, а под ним — E Ink, который сейчас пишет видео.',
  butterfly: 'От 0X5 Butterfly — переплёт: петля-бочонок без единой риски и 8,1″ внутри. Раскрыт — и это уже планшет.',
};
const DEDIC_DEFAULT = dedicNote.textContent;
function setTempColor(name) {
  demo.temp = name;
  stage?.setBodyColor(name || demo.color);
}
dedic.addEventListener('click', (e) => {
  const b = e.target.closest('[data-from]');
  if (!b) return;
  const v = demo.from === b.dataset.from ? null : b.dataset.from;
  demo.from = v;
  $$('[data-from]', dedic).forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.from === v)));
  dedicNote.textContent = v ? DEDIC[v] : DEDIC_DEFAULT;
  setTempColor(v === 'moth2' ? 'orange' : null);
  updateScreen();
});

/* ---------- 3. Разворот: угол «Имаго 2» ---------- */

const angleIn = $('[data-angle]');
const angleOut = $('[data-angle-out]');
const angleNote = $('[data-angle-note]');
const unfoldEl = $('[data-unfold]');
function angleText(a) {
  if (a >= 172) return 'Раскрыт полностью: 8,1″ и две страницы рядом.';
  if (a >= 120) return 'Как книга в руках: слева читаете, справа пишете пером.';
  if (a >= 75) return '«Ноутбук»: внизу клавиатура, сверху окно. Стоит на столе сам.';
  return '«Палатка»: стоит на ребре, шайба смотрит на вас — для звонков и таймлапсов.';
}
function fillRange(el) { el.style.setProperty('--v', `${((el.value - el.min) / (el.max - el.min)) * 100}%`); }
angleIn.addEventListener('input', () => {
  demo.angle = Number(angleIn.value);
  demo.angleSet = demo.angle < 180;
  angleOut.textContent = `${demo.angle}°`;
  angleNote.textContent = angleText(demo.angle);
  fillRange(angleIn);
  updateScreen();
});

/* ---------- 4. Стол и 7. «Вихрь» ---------- */

const dockGrps = $$('[data-dock]');
const LEDGER = {
  hand: { cores: '8 экономичных', ghz: 'до 3,2 ГГц', w: 'до 9 Вт', fan: 'стоит, 0 дБ', screens: '8,1″ и 6,4″' },
  desk: { cores: '24: 8 + 16', ghz: 'до 5,6 ГГц', w: 'до 45 Вт от сети', fan: 'крутится, 31 дБ', screens: 'два монитора до 8K' },
};
const fanDb = $('[data-fan-db]');
const fanNote = $('[data-fan-note]');
function setDock(v, say = true) {
  demo.docked = v === 'desk';
  dockGrps.forEach((g) => syncRadio(g, v));
  root.classList.toggle('u-docked', demo.docked);
  for (const [k, t] of Object.entries(LEDGER[v])) {
    const td = $(`[data-l="${k}"]`);
    td.textContent = t;
    td.classList.toggle('is-new', demo.docked);
  }
  fanDb.textContent = demo.docked ? '31' : '0';
  fanNote.textContent = demo.docked ? 'На столе и на зарядке: тише холодильника, слышно, только если прислушаться.' : 'В руке. Тише комнаты.';
  if (say && demo.docked) toast('«Стол» открыт на мониторе. Телефон — тачпад и второй экран.');
  updateScreen();
}
dockGrps.forEach((g) => initRadioGroup(g, (v) => setDock(v)));

/* ---------- 5. План кристалла ---------- */

const ROOMS = {
  p: ['8 П-ядер', 'Восемь производительных ядер до 5,6 ГГц. В руке почти всегда спят и просыпаются на столе: сборка, рендер, таблицы на сто тысяч строк.'],
  e: ['16 Э-ядер', 'Шестнадцать экономичных ядер до 3,2 ГГц. Они ведут телефон весь день: почта, карты, музыка и лёгкие программы в «Мираже 4».'],
  cache: ['Кэш 64 МБ', 'Общий кэш на 64 МБ — коридор между комнатами. Старые .exe писали под настольные процессоры, и большой кэш им по душе.'],
  gpu: ['FIG SixNV', 'Графика, которую Fyr сделали вместе с NVIDIA. Ведёт два монитора до 8K и ускоряет «Фотолаб» и «Чертёжник».'],
  npu: ['Нейроядро', 'Nomad, распознавание почерка 0Pen 3 и текста на фото. Всё считается на телефоне, без облака.'],
  io: ['USB4 v2', '80 Гбит/с — дверь на улицу: два монитора, диск, клавиатура и зарядка одним кабелем.'],
  mem: ['Память LPDDR6', 'Четыре канала, до 32 ГБ. Хватает, чтобы держать открытыми смету, чертёж и сорок вкладок.'],
};
const roomK = $('[data-room-k]');
const roomNote = $('[data-room-note]');
const rooms = $$('[data-room]');
function pickRoom(g) {
  rooms.forEach((r) => { r.classList.toggle('is-on', r === g); r.setAttribute('aria-pressed', String(r === g)); });
  const [k, t] = ROOMS[g.dataset.room];
  roomK.textContent = k;
  roomNote.textContent = t;
}
rooms.forEach((g) => {
  g.setAttribute('aria-pressed', 'false');
  g.addEventListener('click', () => pickRoom(g));
  g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickRoom(g); } });
});

/* ---------- 6. «Мираж 4» ---------- */

const files = $('[data-files]');
const raceK = $('[data-race-k]');
const race3 = $('[data-race3]');
const race4 = $('[data-race4]');
const race3t = $('[data-race3-t]');
const race4t = $('[data-race4-t]');
let raceTl = null;
files.addEventListener('click', (e) => {
  const b = e.target.closest('[data-exe]');
  if (!b) return;
  const x = EXE[b.dataset.exe];
  $$('[data-exe]', files).forEach((f) => f.setAttribute('aria-pressed', String(f === b)));
  raceK.textContent = `Запуск: ${x.name}`;
  race3t.textContent = '…';
  race4t.textContent = '…';
  raceTl?.kill();
  // время на странице идёт вдвое быстрее, чтобы не ждать «Мираж 3»
  const k = reducedMode ? 0 : 0.5;
  raceTl = gsap.timeline()
    .fromTo(race3, { width: '0%' }, { width: '100%', duration: x.t3 * k, ease: 'none', onComplete: () => { race3t.textContent = `${comma(x.t3)} с`; } }, 0)
    .fromTo(race4, { width: '0%' }, { width: '100%', duration: x.t4 * k, ease: 'power1.out', onComplete: () => {
      race4t.textContent = `${comma(x.t4)} с`;
      demo.exe = b.dataset.exe;
      updateScreen();
    } }, 0);
});

/* ---------- 8. «Тубус 2»: гравюра с маяком ---------- */

const viewCv = $('[data-view]');
const viewG = viewCv.getContext('2d');
const zoomIn = $('[data-zoom]');
const zoomOut = $('[data-zoom-out]');
const zoomNote = $('[data-zoom-note]');
const zoomHint = $('[data-zoom-hint]');
let viewZoom = 1;
let viewRaf = 0;
let viewVisible = false;
function sizeView() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = viewCv.clientWidth || 480;
  viewCv.width = Math.round(w * dpr);
  viewCv.height = Math.round(w * 5 / 8 * dpr);
}
function drawViewNow() {
  drawView(viewG, viewCv.width, viewCv.height, { zoom: viewZoom, accent: U_COLORS[demo.color].ui });
}
function viewLoop() {
  viewRaf = 0;
  const a = Math.log(viewZoom), b = Math.log(demo.zoom);
  viewZoom = reducedMode ? demo.zoom : Math.exp(a + (b - a) * 0.16);
  if (Math.abs(b - Math.log(viewZoom)) < 0.002) viewZoom = demo.zoom;
  drawViewNow();
  if (viewZoom !== demo.zoom && viewVisible) viewRaf = requestAnimationFrame(viewLoop);
}
function kickView() { if (!viewRaf) viewRaf = requestAnimationFrame(viewLoop); }
zoomIn.addEventListener('input', () => {
  // бегунок по логарифму: от 1× до 20× каждая доля — одинаковый «шаг» приближения
  demo.zoom = Math.exp(Math.log(20) * Number(zoomIn.value) / 100);
  fillRange(zoomIn);
  zoomOut.textContent = `${comma(demo.zoom)}×`;
  zoomNote.textContent = demo.zoom < 3 ? 'основная · 200 Мп · 1″' : `«Тубус 2» · 50 Мп · выдвинут на ${comma(tubeExt() * 18, 0)} мм`;
  zoomHint.textContent = demo.zoom >= 16 ? 'Читается: «FYR · 1838». Маяк старше телефона на двести лет.' : demo.zoom >= 3 ? 'Шайба выдвигается — дальше, ещё дальше.' : 'Видите маяк на горизонте? Над его дверью есть табличка.';
  kickView();
  updateScreen();
});
const tubeExt = () => (demo.zoom < 3 ? 0 : 0.12 + 0.88 * clamp01((demo.zoom - 3) / 17));

/* ---------- 9. Перо ---------- */

const noteCv = $('[data-note]');
const noteG = noteCv.getContext('2d');
const noteWrap = noteCv.parentElement;
let noteDirty = false;
let noteRev = 0;
let drawing = null;
let lastPenScreen = 0;
noteG.lineCap = 'round';
noteG.lineJoin = 'round';
function notePoint(e) {
  const r = noteCv.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (noteCv.width / r.width), y: (e.clientY - r.top) * (noteCv.height / r.height), p: e.pointerType === 'pen' ? e.pressure || 0.5 : 0.5 };
}
noteCv.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  noteCv.setPointerCapture(e.pointerId);
  drawing = notePoint(e);
  noteG.fillStyle = '#1B1D24';
  noteG.beginPath();
  noteG.arc(drawing.x, drawing.y, 2.5, 0, PI * 2);
  noteG.fill();
  if (!noteDirty) { noteDirty = true; noteWrap.classList.add('is-dirty'); }
});
noteCv.addEventListener('pointermove', (e) => {
  if (!drawing) return;
  const p = notePoint(e);
  noteG.strokeStyle = '#1B1D24';
  noteG.lineWidth = 2.5 + p.p * 5;
  noteG.beginPath();
  noteG.moveTo(drawing.x, drawing.y);
  noteG.lineTo(p.x, p.y);
  noteG.stroke();
  drawing = p;
  // экран телефона повторяет страницу — но не чаще десяти раз в секунду
  const now = performance.now();
  if (now - lastPenScreen > 100 && current === 'pen') { lastPenScreen = now; noteRev++; noteCv.dataset.rev = String(noteRev); updateScreen(); stage?.redrawScreen(); }
});
const endStroke = () => {
  if (!drawing) return;
  drawing = null;
  noteRev++;
  noteCv.dataset.rev = String(noteRev);
  updateScreen();
  stage?.redrawScreen();
};
noteCv.addEventListener('pointerup', endStroke);
noteCv.addEventListener('pointercancel', endStroke);
$('[data-note-clear]').addEventListener('click', () => {
  noteG.clearRect(0, 0, noteCv.width, noteCv.height);
  noteDirty = false;
  noteWrap.classList.remove('is-dirty');
  noteRev++;
  noteCv.dataset.rev = String(noteRev);
  if (demo.noteSent) { demo.noteSent = false; demo.penBack = false; }
  updateScreen(true);
});
$('[data-note-send]').addEventListener('click', () => {
  if (!noteDirty) { toast('Сначала напишите что-нибудь — хоть подпись.'); return; }
  demo.noteSent = true;
  demo.penBack = true;
  noteRev++;
  noteCv.dataset.rev = String(noteRev);
  updateScreen();
  toast('Записка на спинке. E Ink держит её без энергии — хоть неделю.');
});
$('[data-note-front]').addEventListener('click', () => { demo.penBack = false; updateScreen(); });

/* ---------- 10. Тайна переписки ---------- */

const tintIn = $('[data-tint]');
const tintOut = $('[data-tint-out]');
const rubNote = $('[data-rub-note]');
const rubGrp = $('[data-rub]');
const rub2Grp = $('[data-rub2]');
const effTint = () => Math.max(demo.tint, demo.rub === 1 ? 0.5 : demo.rub === 2 ? 1 : 0);
function tintText(t) {
  if (t < 0.02) return 'прозрачно';
  if (t > 0.98) return 'непроглядно';
  return `ND ${num(Math.round(2 ** (1 + t * 10)))}`;
}
tintIn.addEventListener('input', () => {
  demo.tint = Number(tintIn.value) / 100;
  fillRange(tintIn);
  tintOut.textContent = tintText(demo.tint);
  updateScreen();
});
const RUB2 = ['всё включено', '«Эфир»: модем, Wi-Fi, Bluetooth и GPS обесточены', '«Тишина»: без связи, камер и микрофонов; «Маяк» и SOS работают'];
const RUB = ['камеры открыты', '«Затмение» на 50 %: снимает, но в темноватых тонах', 'шторка: камеры закрыты, даже если программа попросит'];
function rubText() {
  rubNote.textContent = `Левый — ${RUB2[demo.rub2]}. Правый — ${RUB[demo.rub]}.`;
}
initRadioGroup(rubGrp, (v) => { syncRadio(rubGrp, v); demo.rub = Number(v); rubText(); updateScreen(); });
initRadioGroup(rub2Grp, (v) => { syncRadio(rub2Grp, v); demo.rub2 = Number(v); rubText(); updateScreen(); });

/* ---------- 11. «Маяк» ---------- */

const torchGrp = $('[data-torch]');
const duskEl = $('[data-dusk]');
function setTorch(v) {
  syncRadio(torchGrp, v);
  demo.torch = v;
  stage?.setTorchColor(v === 'red' ? 'red' : 'white');
}
initRadioGroup(torchGrp, setTorch);
const SOS = [1, 0, 1, 0, 1, 0, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0];
const torchLevel = (now) => (demo.torch === 'off' ? 0 : demo.torch === 'sos' ? SOS[Math.floor(now / 220) % SOS.length] : 1);

/* ---------- 12. Краски ---------- */

const COLOR_NOTES = {
  ultramarine: '«Ультрамарин» значит «из-за моря»: эту синюю краску когда-то тёрли из лазурита и везли в Европу морем. Новый цвет и лицо модели.',
  orange: '«Мандариновый» — от Moth 2: раскладушку этого цвета в Европе узнавали через улицу. Рамка — тёплое серебро.',
  iris: '«Радужка» — от 0X5 Pro: глубокий сине-зелёный, как радужка глаза под лампой. Рамка — тёмная сталь.',
  peacock: '«Павлиний глаз» — от 0X5 Butterfly: тёмная вишня, по имени бабочки. Рамка в тон.',
  graphite: '«Графит» — новый: цвет карандаша, которым пишут на полях.',
};
const colorGrps = [$('[data-colors]'), $('[data-colors-buy]')];
const colorNote = $('[data-color-note]');
const buyColor = $('[data-buy-color]');
function applyColor(v, { instant = false } = {}) {
  if (!U_COLORS[v]) return;
  const changed = v !== demo.color;
  demo.color = v;
  colorGrps.forEach((g) => syncRadio(g, v));
  root.dataset.color = v;
  store.set(COLOR_KEY, v);
  colorNote.textContent = COLOR_NOTES[v];
  buyColor.textContent = U_COLORS[v].label;
  if (!demo.temp) stage?.setBodyColor(v, instant);
  if (viewVisible) drawViewNow();
  if (changed && !instant && !reducedMode && (current === 'colors' || current === 'buy')) gsap.to(demo, { turns: Math.floor(demo.turns) + 1, duration: 1.1, ease: 'power3.inOut', overwrite: true });
}
colorGrps.forEach((g) => initRadioGroup(g, (v) => applyColor(v)));
const saved = root.dataset.color;
if (saved && saved !== DEF_COLOR && U_COLORS[saved]) applyColor(saved, { instant: true });

/* ---------- 13. Купить ---------- */

const curGrp = $('[data-cur]');
const memGrp = $('[data-mem]');
const totalOut = $('[data-total]');
const totalK = $('[data-total-k]');
const totalHex = $('[data-total-hex]');
const CUR = {
  usd: { k: 'США', sym: '$', f: (n) => `$${num(n)}` },
  cad: { k: 'Канада', sym: 'C$', f: (n) => `C$${num(n)}` },
  eur: { k: 'Евросоюз', sym: '€', f: (n) => `€${num(n)}` },
  sek: { k: 'Швеция', sym: 'kr', f: (n) => `${num(n)} kr` },
};
let cur = 'usd';
function paintTotal(animate = true) {
  const mem = memGrp.querySelector('[aria-checked="true"]');
  const total = Number(mem.dataset[cur]);
  totalK.textContent = `Итого · ${CUR[cur].k}`;
  totalHex.textContent = `Fyr пишет: 0x${total.toString(16).toUpperCase()} ${CUR[cur].sym}`;
  if (!animate || reducedMode) { totalOut.textContent = CUR[cur].f(total); return; }
  const from = Number(totalOut.textContent.replace(/[^0-9]/g, '')) || total;
  const o = { v: from };
  gsap.to(o, { v: total, duration: 0.6, ease: 'power2.out', onUpdate: () => { totalOut.textContent = CUR[cur].f(Math.round(o.v)); } });
}
initRadioGroup(curGrp, (v) => { syncRadio(curGrp, v); cur = v; paintTotal(); });
initRadioGroup(memGrp, (v) => { syncRadio(memGrp, v); paintTotal(); });
paintTotal(false);
$('[data-buy]').addEventListener('click', () => toast('Купить здесь нельзя: это концепт. Но книжку вы дочитали.'));

/* ---------- Хореография ---------- */

let posesNow = null;
function addKeys(P) {
  // Телефон не гаснет и не исчезает: старая поза целиком уезжает за верхний
  // край экрана, новая выезжает из-под нижнего уже развёрнутой. Пока его не
  // видно, он ждёт за краем — между главами нет пустых «провалов».
  // «Разворот» закреплён: телефон раскрывается в первой половине пина.
  const K = (id, f, props) => Keys.add(sts[id], f, props);
  const OFF = 2.4;              // половин высоты экрана: этого хватает, чтобы уйти целиком
  const leave = (pose) => ({ ...pose, y: pose.y + OFF, float: 0 });
  const enter = (pose) => ({ ...pose, y: pose.y - OFF, float: 0 });
  const show = (id, pose, prev, end = 0.2) => {
    K(id, -0.44, leave(prev));
    K(id, -0.4, enter(pose));
    K(id, -0.06, pose);
    if (P.mobile) { K(id, 0.06, pose); K(id, 0.38, leave(pose)); } else K(id, end, pose);
  };
  K('hero', -1, P.hero);
  K('hero', 0, P.hero);
  if (P.mobile) K('hero', 0.4, leave(P.hero));
  show('dedication', P.dedication, P.hero);
  K('spread', -0.44, leave(P.dedication));
  K('spread', -0.4, enter(P.spreadClosed));
  K('spread', -0.06, P.spreadClosed);
  K('spread', 0.08, P.spreadClosed);
  K('spread', 0.6, P.spread);
  K('spread', 0.96, P.spread);
  show('desk', P.desk, P.spread);
  // на плане кристалла телефона нет: он ждёт над экраном
  K('chip', -0.44, leave(P.desk));
  let prev = P.desk;
  for (const id of ['mirage', 'whirl', 'tube', 'pen', 'privacy', 'power']) {
    show(id, P[id], prev);
    prev = P[id];
  }
  K('colors', -0.44, leave(P.power));
  K('colors', -0.4, enter(P.colors));
  K('colors', -0.06, P.colors);
  K('colors', 0.4, P.colors);
  K('buy', -0.4, leave(P.colors));
  K('buy', 0.3, leave(P.colors));
}

function buildChoreography({ isMobile: mob, reduce }) {
  reducedMode = reduce;
  isMobile = mob;
  stage?.setReduced(reduce);
  if (reduce) smooth.disable(); else smooth.enable();

  for (const id of CHAPTERS) {
    if (PINNED[id]) {
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: sections[id], start: 'top top', end: reduce ? 'bottom top' : PINNED[id], pin: !reduce, scrub: reduce ? false : true, anticipatePin: 1 },
      });
      tl.set({}, {}, 1);
      sts[id] = tl.scrollTrigger;
    } else {
      sts[id] = ScrollTrigger.create({ trigger: sections[id], start: 'top top', end: 'bottom top' });
    }
  }

  const poses = makePoses(mob);
  Keys.reset();
  addKeys(poses);
  posesNow = poses;

  if (!reduce) {
    for (const { el, words } of splitHeads) {
      if (el.closest('#hero')) continue;
      gsap.fromTo(words, { yPercent: 110, opacity: 0 }, {
        yPercent: 0, opacity: 1, duration: 0.9, ease: 'power4.out', stagger: 0.05,
        scrollTrigger: { trigger: el, start: 'top 86%', toggleActions: 'play none none reverse' },
      });
    }
    $$('.u-lead, .u-dedic__names li, .u-nums, .u-ledger, .u-monitor, .u-plan, .u-files, .u-race, .u-whirl, .u-view, .u-note, .u-switches, .u-pigments, .u-imprint > *, .u-buy__panel, .u-specs div').forEach((el) => {
      if (el.closest('#hero') || el.closest('#spread')) return;
      gsap.fromTo(el, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.85, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 92%', toggleActions: 'play none none none' } });
    });
  }
  bindOnEnter();
  ScrollTrigger.refresh();
  return () => Keys.reset();
}
ScrollTrigger.addEventListener('refresh', () => { Keys.compile(window.innerHeight); detectChapter(); });

let enterBound = false;
function bindOnEnter() {
  if (enterBound) return;
  enterBound = true;
  ScrollTrigger.create({ trigger: viewCv, start: 'top bottom', end: 'bottom top', onToggle: (st) => { viewVisible = st.isActive; if (viewVisible) { sizeView(); drawViewNow(); } } });
}

/* ---------- Каждый тик: прокрутка → модель ---------- */

let lastY = -1;
let lastDetect = 0;
let dark = 0;
let shown = 1;
let lastT = performance.now();
let lastOpen = -1;
function tick() {
  const now = performance.now();
  const dt = Math.min((now - lastT) / 1000, 0.05);
  lastT = now;
  const y = window.scrollY;
  if (y !== lastY || now - lastDetect > 500) {
    lastY = y;
    lastDetect = now;
    detectChapter();
    const max = document.documentElement.scrollHeight - window.innerHeight;
    ribbon.style.setProperty('--read', clamp01(y / Math.max(1, max)).toFixed(3));
  }

  const wantDark = current === 'power' && demo.torch !== 'off' ? 0.86 : 0;
  dark += (wantDark - dark) * (reducedMode ? 1 : 1 - Math.exp(-dt * 4));
  duskEl.style.opacity = dark.toFixed(3);
  root.classList.toggle('u-dark', dark > 0.4);
  if (Keys.empty || !stage) return;
  const v = Keys.sample(y, reducedMode);
  const O = posesNow.over;

  if (current === 'dedication' && demo.from) Object.assign(v, O[demo.from]);
  if (current === 'spread' && demo.angleSet) {
    // «Имаго 2» держит угол: прокрутка раскрывает не дальше выбранного
    const f = 1 - demo.angle / 180;
    if (v.fold < f) { v.fold = f; v.ry += -0.7 * f; v.rx += 0.3 * f; }
  }
  if (current === 'desk' && demo.docked) Object.assign(v, O.docked);
  if (current === 'tube') v.ext = tubeExt();
  if (current === 'pen' && demo.penBack) Object.assign(v, O.penBack);
  if (current === 'privacy') { v.tint = effTint(); v.rub = demo.rub; v.rub2 = demo.rub2; } else { v.tint = 0; v.rub = 0; v.rub2 = 0; }
  if (current === 'power' && demo.torch !== 'off') Object.assign(v, O.torch);
  v.torch = current === 'power' ? torchLevel(now) : 0;
  v.spin = demo.turns * 2 * PI;

  // раскрытие телефона сдвигает колонки главы «Разворот»
  const open = clamp01(1 - v.fold);
  if (current === 'spread' && Math.abs(open - lastOpen) > 0.002) { lastOpen = open; unfoldEl.style.setProperty('--open', open.toFixed(3)); }
  const want = 1 - (1 - clamp01(v.vis ?? 1)) ** 2;
  const jumped = Math.abs(v.y - stage.debug.cur.y) > 2.6;
  // прыжок за краем экрана никто не видит; прятать — только если телефон
  // иначе возник бы посреди страницы
  if (jumped && Math.abs(v.y) < 1.6) shown = 0;
  shown += (want - shown) * (reducedMode ? 1 : 1 - Math.exp(-dt * 5.5));
  canvas.style.opacity = shown.toFixed(3);
  stage.setTarget(v);
  if (jumped) stage.snap();
  stage.setActive((shown > 0.02 || want > 0.02) && !document.hidden);
}
gsap.ticker.add(tick);
if (params.has('debug')) window.__x6u = { stage, Keys, ScrollTrigger, sts, demo };

window.addEventListener('pointermove', (e) => {
  if (!stage || reducedMode || e.pointerType === 'touch') return;
  stage.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
}, { passive: true });
window.addEventListener('resize', () => { stage?.resize(); sizeView(); drawViewNow(); lastY = -1; });

/* ---------- Запуск ---------- */

async function boot() {
  const timeout = (ms) => new Promise((r) => setTimeout(r, ms));
  const fonts = document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve();
  await Promise.race([Promise.all([fonts, stage ? stage.ready : null, timeout(300)]), timeout(12000)]);
  stage?.redrawScreen();
  [angleIn, zoomIn, tintIn].forEach(fillRange);
  sizeView();
  drawViewNow();
  rubText();

  const mm = gsap.matchMedia();
  mm.add({
    isMobile: '(max-width: 760px)', isDesktop: '(min-width: 761px)',
    reduce: '(prefers-reduced-motion: reduce)', motion: '(prefers-reduced-motion: no-preference)',
  }, (ctx) => buildChoreography(ctx.conditions));

  const loader = $('#loader');
  const hideLoader = () => { loader.classList.add('is-done'); loader.setAttribute('aria-hidden', 'true'); };
  setTimeout(hideLoader, reducedMode ? 0 : 700);
  setTimeout(hideLoader, 1600);
  updateScreen(true);

  // ?og — кадр для превью ссылки (og-0x6ultra.jpg): без заставки и ляссе, книжка на месте сразу
  if (params.has('og') && stage) {
    root.classList.add('u-og');
    hideLoader();
    const og = { ...makePoses(false).hero, float: 0 };
    Keys.sample = () => og;
    stage.setTarget(og);
    stage.snap();
    return;
  }

  // обложка: книжка прилетает издалека, переворачиваясь
  if (!reducedMode && stage && window.scrollY < 10) {
    const P = makePoses(window.matchMedia('(max-width: 760px)').matches);
    stage.setTarget(P.far);
    stage.snap();
    const k = { t: 0 };
    let introDone = false;
    const sample = Keys.sample.bind(Keys);
    let intro = null;
    const finish = () => { introDone = true; intro?.kill(); Keys.sample = sample; };
    Keys.sample = (yy, r) => {
      if (!introDone && window.scrollY > 40) finish();
      if (introDone) return sample(yy, r);
      const pose = {};
      for (const key in P.hero) pose[key] = P.far[key] + (P.hero[key] - P.far[key]) * k.t;
      return pose;
    };
    intro = gsap.to(k, { t: 1, duration: 2.1, ease: 'expo.out', delay: 0.6, onComplete: finish });
    const hero = splitHeads.find(({ el }) => el.closest('#hero'));
    if (hero) gsap.from(hero.words, { yPercent: 115, opacity: 0, duration: 1.1, ease: 'power4.out', stagger: 0.12, delay: 0.9 });
    gsap.from('.u-hero .u-page--r > *, .u-hero .u-eyebrow', { opacity: 0, y: 18, duration: 0.9, ease: 'power3.out', stagger: 0.08, delay: 1.2 });
    gsap.from('.u-ribbon__silk', { height: 0, duration: 1, ease: 'power3.out', delay: 1.4, clearProps: 'height' });
  }
  window.addEventListener('load', () => ScrollTrigger.refresh());

  let hashTarget = null;
  try { hashTarget = location.hash.length > 1 ? document.querySelector(location.hash) : null; } catch { /* неверный якорь */ }
  if (hashTarget) {
    requestAnimationFrame(() => {
      if (smooth.lenis) { smooth.lenis.resize(); smooth.lenis.scrollTo(hashTarget, { immediate: true, force: true }); }
      else hashTarget.scrollIntoView();
    });
  }
}
boot();
