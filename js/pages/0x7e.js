/* =========================================================================
   OY 0X7 Essential — «Просто телефон.» (весна 2038).
   Минималистичная галерея одного предмета: 6 сцен, акцент на 3D-телефоне,
   живой «Рубильник», фонарь с мягким затемнением, свободное вращение 360°
   в студии и компактный выбор версии от $319.
   ========================================================================= */

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createStage } from '../core/stage.js';
import { createOY0X7E, E7_COLORS } from '../models/oy0x7e.js';
import { $, $$, clamp01, createToast, syncRadio, initRadioGroup, store } from '../core/ui.js';
import { createSmoothScroll } from '../core/scroll.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

const root = document.documentElement;
const params = new URLSearchParams(location.search);
const toast = createToast($('#toast'), gsap);
const PI = Math.PI;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => { const c = clamp01(t); return c * c * (3 - 2 * c); };
const num = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- 3D ---------- */

const canvas = $('#stage');
let stage = null;
try {
  stage = createStage(canvas, createOY0X7E, { forceFallback: params.has('fallback') });
} catch (err) {
  console.warn('[OY] WebGL недоступен, 3D отключено.', err);
  canvas.style.display = 'none';
}

/* ---------- Состояние ---------- */

const demo = {
  color: 'chalk',
  edge: 'switch',   // switch | torch | jack
  sw: 0,
  torch: 'off',     // off | white | red | sos
  orbitY: 0,
  orbitX: 0,
  dragging: false,
};

const COLOR_NOTES = {
  chalk: '«Мел». Тёплый матовый композит. Не\u00A0блестит и\u00A0не\u00A0спорит с\u00A0руками.',
  slate: '«Графит». Спокойный тёмный матовый корпус. Отпечатки на\u00A0нём почти не\u00A0живут.',
  pine: '«Хвоя». Приглушённый цвет канадской тайги. Без\u00A0глянца и\u00A0крика.',
  clay: '«Глина». Обожжённая терракота. Единственный цвет, где\u00A0«Рубильник»\u00A0— светлый.',
  proto: '«Макет»\u00A0— спецверсия. Некрашеный композит, чёрная рама, жёлтая кнопка питания. Стоит ровно столько\u00A0же: не\u00A0красить оказалось дешевле.',
};

const SW_NOTES = {
  1: 'Вверх · «Эфир»: модем, Wi-Fi, Bluetooth, NFC и\u00A0GPS обесточены на\u00A0плате.',
  0: 'Середина: всё работает. Нажмите «Эфир» или\u00A0«Тишина» и\u00A0посмотрите на\u00A0грань.',
  '-1': 'Вниз · «Тишина»: обесточены ещё и\u00A0камеры с\u00A0микрофонами. Без\u00A0«вежливого» программного выключения.',
};

const TORCH_META = {
  off: { label: 'Выключен', note: 'Фонарь выключен. Включите красный\u00A0— студия притушит свет.' },
  white: { label: 'Белый', note: 'Белый луч: видно примерно за\u00A03\u00A0км.' },
  red: { label: 'Красный', note: 'Красный: до\u00A05000\u00A0м и\u00A0не\u00A0слепит глаза в\u00A0темноте.' },
  sos: { label: 'SOS', note: 'SOS азбукой Морзе. Срабатывает и\u00A0сам по\u00A0«Мёртвой руке».' },
};

const CHAPTERS = ['hero', 'form', 'edges', 'eyes', 'studio', 'buy'];
const sections = Object.fromEntries(CHAPTERS.map((id) => [id, document.getElementById(id)]));
const railLinks = $$('.m-rail a');
let current = 'hero';
let reducedMode = false;

/* ---------- Экран телефона ---------- */

let lastScreenKey = '';
function updateScreen(force = false) {
  if (!stage) return;
  let mode = 'lock';
  const extra = { sw: demo.sw };
  if (current === 'edges' && demo.edge === 'switch') {
    mode = 'switch';
  } else if (current === 'edges' && demo.edge === 'torch') {
    mode = 'torch';
    extra.torch = demo.torch === 'off' ? 0 : 1;
    extra.torchColor = (demo.torch === 'red' || demo.torch === 'sos') ? 'red' : 'white';
    extra.torchMode = TORCH_META[demo.torch].label;
  }
  const key = `${mode}|${demo.color}|${JSON.stringify(extra)}`;
  if (key === lastScreenKey && !force) return;
  lastScreenKey = key;
  stage.setScreen(mode, extra);
}

/* ---------- Позы 3D-телефона ---------- */

const BASE = { x: 0, y: 0, fx: 0, fy: 0, fz: 0, rx: 0, ry: 0, rz: 0, s: 1, dist: 5.0, float: 1, vis: 1, spin: 0, sw: 0, torch: 0, screen: 1 };
const SW_Y = 0.489;

function makePoses(mobile, shortH) {
  const P = {
    // 1. Вход: крупный скульптурный ракурс спинкой 3/4, видна чистая спинка, пилюля и красный рубильник
    hero: { x: 0.28, y: 0.02, rx: 0.05, ry: PI - 0.44, rz: 0.04, dist: 5.1, float: 1 },
    // 2. Силуэт: строгое ребро 7,4 мм крупным планом
    form: { x: 0.30, y: 0.0, rx: 0.04, ry: PI / 2 - 0.16, rz: -0.02, dist: 3.9, float: 0.55 },
    // 3. Грани: 3 точных крупных плана
    edgeSwitch: { x: 0.26, y: 0.0, fy: SW_Y - 0.08, rx: 0.05, ry: PI / 2 - 0.38, rz: 0.0, dist: 3.1, float: 0.25 },
    edgeTorch: { x: 0.30, y: -0.04, fy: 0.58, rx: 0.86, ry: -0.36, rz: 0.04, dist: 4.1, float: 0.15 },
    edgeJack: { x: 0.28, y: 0.06, fy: -0.58, rx: -0.96, ry: 0.24, rz: -0.03, dist: 3.4, float: 0.2 },
    // 4. Спинка и два глаза: крупно и ровно, показываем чистоту композита и низкую пилюлю
    eyes: { x: 0.29, y: 0.02, fy: 0.14, rx: 0.06, ry: PI - 0.14, rz: 0.02, dist: 4.5, float: 0.55 },
    // 5. Студия 360°: телефон строго по центру, в чистом воздухе между заголовком и цветами
    studio: { x: 0.0, y: 0.08, rx: 0.05, ry: PI - 0.38, rz: 0.0, dist: shortH ? 7.8 : 6.9, float: 0.35 },
    // 6. Покупка: спокойный ракурс спереди-3/4 (красный «Рубильник» слева; на «Макете» — жёлтая кнопка справа)
    buy: { x: 0.30, y: 0.02, rx: 0.05, ry: 0.36, rz: 0.02, dist: shortH ? 5.6 : 5.2, float: 0.65 },
  };

  if (mobile) {
    Object.assign(P.hero, { x: 0, y: 0.45, dist: 7.4 });
    Object.assign(P.form, { x: 0, y: 0.44, dist: 6.4 });
    Object.assign(P.edgeSwitch, { x: 0, y: 0.44, fy: SW_Y - 0.06, dist: 5.8 });
    Object.assign(P.edgeTorch, { x: 0, y: 0.38, fy: 0.56, dist: 6.2 });
    Object.assign(P.edgeJack, { x: 0, y: 0.45, fy: -0.56, dist: 5.6 });
    Object.assign(P.eyes, { x: 0, y: 0.45, fy: 0.12, dist: 6.9 });
    Object.assign(P.studio, { x: 0, y: 0.15, dist: 8.8 });
    Object.assign(P.buy, { x: 0, y: 0.56, dist: 8.6 });
  }
  return Object.fromEntries(Object.entries(P).map(([k, v]) => [k, { ...BASE, ...v }]));
}

let poses = makePoses(window.innerWidth <= 900, window.innerHeight <= 780);
let centers = [];
let studioTop = 0;
let studioH = 1;
let footerTop = 0;
const footerEl = $('.site-footer');

function measureLayout() {
  const h = window.innerHeight || 1;
  centers = CHAPTERS.map((id) => {
    const el = sections[id];
    return el.offsetTop + el.offsetHeight * 0.5 - h * 0.5;
  });
  studioTop = sections.studio.offsetTop;
  studioH = sections.studio.offsetHeight || h;
  footerTop = footerEl ? footerEl.offsetTop : Infinity;
}
measureLayout();
function blend(a, b, t) {
  const k = ease(t);
  const out = {};
  for (const key in a) out[key] = lerp(a[key], b[key], k);
  return out;
}

function edgePose() {
  if (demo.edge === 'torch') return poses.edgeTorch;
  if (demo.edge === 'jack') return poses.edgeJack;
  return poses.edgeSwitch;
}

function detectChapter() {
  const mid = window.innerHeight * 0.48;
  let id = CHAPTERS[0];
  for (const c of CHAPTERS) {
    if (sections[c].getBoundingClientRect().top <= mid) id = c;
  }
  if (id === current) return;
  current = id;
  railLinks.forEach((a) => {
    if (a.getAttribute('href') === `#${id}`) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  });
  updateDim();
  updateScreen();
}

function updateDim() {
  const lit = current === 'edges' && demo.edge === 'torch' && demo.torch !== 'off';
  root.classList.toggle('is-torch-lit', lit);
}

// Азбука Морзе SOS (до 2 миганий в секунду — далеко ниже порога 3/с WCAG 2.3.1)
const SOS = [1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0];
function torchLevel(now) {
  if (current !== 'edges' || demo.edge !== 'torch') return 0;
  if (demo.torch === 'off') return 0;
  if (demo.torch === 'sos') return reducedMode ? 0.85 : SOS[Math.floor((now / 280) % SOS.length)];
  return 1;
}

const wrapAngle = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
let stageVisible = true;

function computePose(now) {
  const y = window.scrollY;
  const h = window.innerHeight || 1;
  const ePose = edgePose();
  const buyPose = demo.color === 'proto' ? { ...poses.buy, ry: -0.36, rz: -0.02 } : poses.buy;
  const poseList = [poses.hero, poses.form, ePose, poses.eyes, poses.studio, buyPose];

  let pose;
  if (y <= centers[0]) {
    pose = { ...poseList[0] };
  } else if (y >= centers[centers.length - 1]) {
    pose = { ...poseList[poseList.length - 1] };
  } else {
    pose = { ...poseList[0] };
    for (let i = 0; i < centers.length - 1; i++) {
      if (y >= centers[i] && y <= centers[i + 1]) {
        const t = (y - centers[i]) / Math.max(1, centers[i + 1] - centers[i]);
        pose = blend(poseList[i], poseList[i + 1], t);
        break;
      }
    }
  }

  // В студии применяем свободное 360° вращение (нормализуем угол, чтобы при уходе не раскручивалось назад)
  const stProgress = clamp01((y + h - studioTop) / (h + studioH));
  const stIn = 1 - Math.abs(stProgress - 0.5) * 2;
  const orbitWeight = ease(clamp01((stIn - 0.15) / 0.55));
  if (orbitWeight > 0) {
    pose.ry += wrapAngle(demo.orbitY) * orbitWeight;
    pose.rx += demo.orbitX * orbitWeight;
  }
  if (demo.dragging) pose.float = 0;

  pose.sw = demo.sw;
  pose.torch = torchLevel(now);

  // Мягко прячем 3D-сцену и ставим WebGL на паузу, когда дошли до подвала
  if (footerEl) {
    const fade = clamp01(((footerTop - y) - h * 0.35) / (h * 0.55));
    canvas.style.opacity = String(fade);
    const vis = fade > 0.01;
    if (vis !== stageVisible) {
      stageVisible = vis;
      stage?.setActive(vis && !document.hidden);
    }
  }
  return pose;
}

/* ---------- Цвета (4 спокойных + «Макет») ---------- */

const colorGroups = [$('[data-colors]'), $('[data-colors-buy]')].filter(Boolean);
const studioCap = $('[data-color-note]');
const buyColorLabel = $('[data-buy-color]');

function setColor(id, { save = true, instant = false } = {}) {
  if (!E7_COLORS[id]) return;
  demo.color = id;
  root.dataset.color = id;
  for (const g of colorGroups) syncRadio(g, id);
  if (studioCap) studioCap.textContent = COLOR_NOTES[id];
  if (buyColorLabel) buyColorLabel.textContent = id === 'proto' ? 'Макет · спецверсия' : E7_COLORS[id].label;
  stage?.setBodyColor(id, instant);
  updateScreen(true);
  if (save) store.set('oy-e7-color', id);
}

for (const g of colorGroups) initRadioGroup(g, (id) => setColor(id));

/* ---------- Секция «Грани»: переключение ракурсов, «Рубильник» и фонарь ---------- */

const edgeTabsGrp = $('[data-edge-tabs]');
const edgePanels = $$('[data-edge-panel]');

function setEdge(id) {
  demo.edge = id;
  if (edgeTabsGrp) syncRadio(edgeTabsGrp, id);
  edgePanels.forEach((p) => { p.hidden = p.dataset.edgePanel !== id; });
  updateDim();
  updateScreen(true);
}
if (edgeTabsGrp) initRadioGroup(edgeTabsGrp, setEdge);

const swGrp = $('[data-sw]');
const swNote = $('[data-sw-note]');
function setSwitch(val) {
  demo.sw = Number(val);
  if (swGrp) syncRadio(swGrp, String(val));
  if (swNote) swNote.textContent = SW_NOTES[String(val)];
  updateScreen(true);
}
if (swGrp) initRadioGroup(swGrp, setSwitch);

const torchGrp = $('[data-torch]');
const torchNote = $('[data-torch-note]');
function setTorch(val) {
  demo.torch = val;
  if (torchGrp) syncRadio(torchGrp, val);
  if (torchNote) torchNote.textContent = TORCH_META[val].note;
  stage?.setTorchColor(val === 'red' || val === 'sos' ? 'red' : 'white');
  updateDim();
  updateScreen(true);
}
if (torchGrp) initRadioGroup(torchGrp, setTorch);

/* ---------- Свободное 360° вращение в студии ---------- */

const orbitEl = $('[data-orbit]');
if (orbitEl) {
  let activeId = null;
  let startX = 0;
  let startY = 0;
  let baseY = 0;
  let baseX = 0;

  orbitEl.addEventListener('pointerdown', (e) => {
    activeId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    baseY = demo.orbitY;
    baseX = demo.orbitX;
    demo.dragging = true;
    orbitEl.setPointerCapture(e.pointerId);
    sections.studio.classList.add('is-spun');
  });

  orbitEl.addEventListener('pointermove', (e) => {
    if (e.pointerId !== activeId) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    demo.orbitY = baseY + dx * 0.011;
    demo.orbitX = Math.max(-0.42, Math.min(0.42, baseX + dy * 0.0045));
  });

  const endDrag = (e) => {
    if (e.pointerId !== activeId) return;
    activeId = null;
    demo.dragging = false;
  };
  orbitEl.addEventListener('pointerup', endDrag);
  orbitEl.addEventListener('pointercancel', endDrag);
}

$('[data-spin-left]')?.addEventListener('click', () => {
  demo.orbitY -= PI / 3;
  sections.studio.classList.add('is-spun');
});
$('[data-spin-right]')?.addEventListener('click', () => {
  demo.orbitY += PI / 3;
  sections.studio.classList.add('is-spun');
});
$('[data-spin-reset]')?.addEventListener('click', () => {
  demo.orbitY = 0;
  demo.orbitX = 0;
});

/* ---------- Калькулятор покупки ---------- */

const CUR = {
  usd: { label: 'США', sym: '$', fmt: (v) => `$${v}` },
  cad: { label: 'Канада', sym: 'C$', fmt: (v) => `C$${v}` },
  eur: { label: 'Евросоюз', sym: '€', fmt: (v) => `€${v}` },
  sek: { label: 'Швеция', sym: 'kr', fmt: (v) => `${num(v)} kr` },
};

const curGrp = $('[data-cur]');
const memGrp = $('[data-mem]');
const memBtns = $$('[data-mem] [role="radio"]');
const totalK = $('[data-total-k]');
const totalOut = $('[data-total]');
const hexOut = $('[data-total-hex]');
let curId = 'usd';
let memId = '8/128';

function updateBuy() {
  const m = memBtns.find((b) => b.dataset.value === memId) || memBtns[0];
  if (!m) return;
  const val = Number(m.dataset[curId]);
  if (totalK) totalK.textContent = `Итого · ${CUR[curId].label}`;
  if (totalOut) totalOut.textContent = CUR[curId].fmt(val);
  if (hexOut) hexOut.textContent = `Fyr пишет: 0x${val.toString(16).toUpperCase()} ${CUR[curId].sym}`;
}

if (curGrp) initRadioGroup(curGrp, (v) => { curId = v; syncRadio(curGrp, v); updateBuy(); });
if (memGrp) initRadioGroup(memGrp, (v) => { memId = v; syncRadio(memGrp, v); updateBuy(); });
$('[data-buy]')?.addEventListener('click', () => {
  const price = totalOut?.textContent || '$319';
  toast(`Купить нельзя — это концепт. Зато ${price} остались при вас.`);
});

/* ---------- Плавное появление блоков ---------- */

const reveals = $$('[data-reveal]');
if ('IntersectionObserver' in window && !reduceMQ.matches) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      }
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  reveals.forEach((el) => io.observe(el));
} else {
  reveals.forEach((el) => el.classList.add('is-in'));
}

/* ---------- Цикл обновления и запуск ---------- */

const smooth = createSmoothScroll({ gsap, ScrollTrigger, Lenis, reduceMQ });

function applyReduced() {
  reducedMode = reduceMQ.matches;
  stage?.setReduced(reducedMode);
  if (reducedMode) smooth.disable();
  else smooth.enable();
}
applyReduced();
reduceMQ.addEventListener?.('change', applyReduced);

const saved = store.get('oy-e7-color');
setColor(saved && E7_COLORS[saved] ? saved : (root.dataset.color || 'chalk'), { save: false, instant: true });
updateBuy();

window.addEventListener('resize', () => {
  poses = makePoses(window.innerWidth <= 900, window.innerHeight <= 780);
  measureLayout();
  stage?.resize();
});
window.addEventListener('load', measureLayout);
document.fonts?.ready.then(() => { measureLayout(); stage?.redrawScreen?.(); });

let tickId = 0;
function tick(now) {
  tickId = requestAnimationFrame(tick);
  detectChapter();
  if (stage) stage.setTarget(computePose(now));
}

const loader = $('#loader');
function hideLoader() {
  if (!loader) return;
  loader.classList.add('is-done');
  setTimeout(() => { loader.hidden = true; }, 500);
}

if (stage) {
  stage.ready.then(() => {
    measureLayout();
    stage.setTarget(computePose(performance.now()));
    stage.snap();
    hideLoader();
    if (!tickId) tickId = requestAnimationFrame(tick);
  });
} else {
  hideLoader();
  tickId = requestAnimationFrame(tick);
}

// Остановка цикла и WebGL при уходе со вкладки
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (tickId) { cancelAnimationFrame(tickId); tickId = 0; }
    stage?.setActive(false);
  } else {
    stage?.setActive(stageVisible);
    if (!tickId) tickId = requestAnimationFrame(tick);
  }
});
