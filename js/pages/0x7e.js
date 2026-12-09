/* =========================================================================
   OY 0X7 Essential — «Просто телефон.» (весна 2038).
   Минималистичная галерея одного предмета: 8 сцен, акцент на 3D-телефоне,
   хореография первого входа, плоский экран CamelOS 4, живой «Рубильник»,
   фонарь с мягким затемнением, макро-зум камер с анимированными выносками,
   свободное вращение 360° в студии и компактный выбор версии от $319.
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
const bootTime = performance.now();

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
  screenView: 'lock', // lock | setup
  edge: 'switch',     // switch | torch | jack
  sw: 0,
  torch: 'off',       // off | white | red | sos
  orbitY: 0,
  orbitX: 0,
  dragging: false,
};

const introState = {
  p: 0,      // 0 = стартовая поза intro, 1 = штатная поза hero
  alpha: 0,  // плавное проявление 3D-телефона при первом входе
  active: true,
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

const CHAPTERS = ['hero', 'form', 'screen', 'edges', 'eyes', 'power', 'studio', 'buy'];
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
  if (current === 'screen') {
    mode = demo.screenView;
  } else if (current === 'edges' && demo.edge === 'switch') {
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
// Центр пилюли камер в координатах модели (мм * 0.01):
const PILL_FX = 0.246;
const PILL_FY = 0.579;
const PILL_FZ = -0.046;

function makePoses(mobile, shortH) {
  const P = {
    // 0. Входная стартовая поза (до разворота в hero)
    intro: { x: 0.42, y: -0.18, rx: 0.22, ry: PI + 0.78, rz: -0.09, dist: 6.8, float: 0 },
    // 1. Вход: крупный скульптурный ракурс спинкой 3/4, видна чистая спинка, пилюля и красный рубильник
    hero: { x: 0.28, y: 0.02, rx: 0.05, ry: PI - 0.44, rz: 0.04, dist: 5.1, float: 1 },
    // 2. Силуэт: строгое ребро 7,4 мм крупным планом
    form: { x: 0.30, y: 0.0, rx: 0.04, ry: PI / 2 - 0.16, rz: -0.02, dist: 3.9, float: 0.55 },
    // 3. Экран: спокойный анфас с лёгким разворотом, плоское стекло и живой CamelOS 4
    screen: { x: 0.28, y: 0.01, rx: 0.03, ry: -0.22, rz: -0.015, dist: shortH ? 4.9 : 4.55, float: 0.55 },
    // 4. Грани: 3 точных крупных плана
    edgeSwitch: { x: 0.26, y: 0.0, fy: SW_Y - 0.08, rx: 0.05, ry: PI / 2 - 0.38, rz: 0.0, dist: 3.1, float: 0.25 },
    edgeTorch: { x: 0.30, y: -0.04, fy: 0.58, rx: 0.86, ry: -0.36, rz: 0.04, dist: 4.1, float: 0.15 },
    edgeJack: { x: 0.28, y: 0.06, fy: -0.58, rx: -0.96, ry: 0.24, rz: -0.03, dist: 3.4, float: 0.2 },
    // 5. Камеры: МАКРО-ЗУМ прямо на пилюлю и два объектива (справа, выноски слева)
    eyes: { x: 0.24, y: 0.02, fx: PILL_FX, fy: PILL_FY, fz: PILL_FZ, rx: 0.03, ry: PI - 0.07, rz: 0.0, dist: shortH ? 2.25 : 2.08, float: 0.12 },
    // 6. Питание и Qi2.2: парящий наклонный ракурс спинкой — ни шва, ни привязки к плите
    power: { x: 0.28, y: 0.01, rx: -0.44, ry: PI + 0.42, rz: -0.18, dist: 4.95, float: 0.9 },
    // 7. Студия 360°: телефон строго по центру, в чистом воздухе между заголовком и цветами
    studio: { x: 0.0, y: 0.08, rx: 0.05, ry: PI - 0.38, rz: 0.0, dist: shortH ? 7.8 : 6.9, float: 0.35 },
    // 8. Покупка: спокойный ракурс спереди-3/4 (красный «Рубильник» слева; на «Макете» — жёлтая кнопка справа)
    buy: { x: 0.30, y: 0.02, rx: 0.05, ry: 0.36, rz: 0.02, dist: shortH ? 5.6 : 5.2, float: 0.65 },
  };

  if (mobile) {
    Object.assign(P.intro, { x: 0, y: 0.32, dist: 8.4 });
    Object.assign(P.hero, { x: 0, y: 0.45, dist: 7.4 });
    Object.assign(P.form, { x: 0, y: 0.44, dist: 6.4 });
    Object.assign(P.screen, { x: 0, y: 0.36, dist: 7.8 });
    Object.assign(P.edgeSwitch, { x: 0, y: 0.44, fy: SW_Y - 0.06, dist: 5.8 });
    Object.assign(P.edgeTorch, { x: 0, y: 0.38, fy: 0.56, dist: 6.2 });
    Object.assign(P.edgeJack, { x: 0, y: 0.45, fy: -0.56, dist: 5.6 });
    Object.assign(P.eyes, { x: 0.02, y: 0.56, fx: 0.16, fy: PILL_FY - 0.01, fz: PILL_FZ, rx: 0.03, ry: PI - 0.08, dist: 3.35 });
    Object.assign(P.power, { x: 0, y: 0.44, dist: 7.4 });
    Object.assign(P.studio, { x: 0, y: 0.15, dist: 8.8 });
    Object.assign(P.buy, { x: 0, y: 0.56, dist: 8.6 });
  }
  return Object.fromEntries(Object.entries(P).map(([k, v]) => [k, { ...BASE, ...v }]));
}

let poses = makePoses(window.innerWidth <= 900, window.innerHeight <= 780);
let centers = [];
let studioTop = 0;
let studioH = 1;
let eyesTop = 0;
let eyesH = 1;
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
  eyesTop = sections.eyes.offsetTop;
  eyesH = sections.eyes.offsetHeight || h;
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
  const poseList = [poses.hero, poses.form, poses.screen, ePose, poses.eyes, poses.power, poses.studio, buyPose];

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

  // Плавное вхождение 3D-модели при первой загрузке (уступает скроллу, если пользователь сразу крутит)
  if (introState.active && introState.p < 0.999) {
    const scrollYield = clamp01(1 - y / (h * 0.32));
    const mix = (1 - introState.p) * scrollYield;
    if (mix > 0.001) pose = blend(pose, poses.intro, mix);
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
  const footerFade = footerEl ? clamp01(((footerTop - y) - h * 0.35) / (h * 0.55)) : 1;
  const finalAlpha = footerFade * introState.alpha;
  canvas.style.opacity = String(finalAlpha);
  const vis = footerFade > 0.01;
  if (vis !== stageVisible) {
    stageVisible = vis;
    stage?.setActive(vis && !document.hidden);
  }
  return pose;
}

/* ---------- Анимированные выноски к 3D-объективам (#eyes) ---------- */

const camSvg = $('#cam-lines');
const camAnchors = {
  main: $('[data-cam-anchor="main"]'),
  tele: $('[data-cam-anchor="tele"]'),
};
const camGroups = {
  main: $('[data-cam-line="main"]'),
  tele: $('[data-cam-line="tele"]'),
};

function makeLeaderPath(x0, y0, x1, y1, elbowX) {
  const dy = y1 - y0;
  if (Math.abs(dy) < 6) {
    return `M ${x0.toFixed(1)} ${y0.toFixed(1)} L ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  const r = Math.min(12, Math.abs(dy) * 0.45, Math.max(2, Math.abs(elbowX - x0) * 0.4), Math.max(2, Math.abs(x1 - elbowX) * 0.4));
  const s = dy > 0 ? 1 : -1;
  const ex = Math.min(x1 - r - 4, Math.max(x0 + r + 4, elbowX));
  return [
    `M ${x0.toFixed(1)} ${y0.toFixed(1)}`,
    `L ${(ex - r).toFixed(1)} ${y0.toFixed(1)}`,
    `Q ${ex.toFixed(1)} ${y0.toFixed(1)} ${ex.toFixed(1)} ${(y0 + s * r).toFixed(1)}`,
    `L ${ex.toFixed(1)} ${(y1 - s * r).toFixed(1)}`,
    `Q ${ex.toFixed(1)} ${y1.toFixed(1)} ${(ex + r).toFixed(1)} ${y1.toFixed(1)}`,
    `L ${x1.toFixed(1)} ${y1.toFixed(1)}`,
  ].join(' ');
}

let camDrawCur = 0;
function updateCameraCallouts() {
  const eyesEl = sections.eyes;
  if (!eyesEl) return;

  const h = window.innerHeight || 1;
  const y = window.scrollY;
  // Насколько близко центр #eyes к центру экрана: 0 — далеко, 1 — в фокусе
  const eyesCenter = eyesTop + eyesH * 0.5 - h * 0.5;
  const distNorm = Math.abs(y - eyesCenter) / (h * 0.58);
  const focus = clamp01(1 - distNorm);

  const active = focus > 0.32;
  eyesEl.classList.toggle('is-active', active);

  if (!camSvg || !stage) return;
  const mobile = window.innerWidth <= 900;
  if (mobile || focus < 0.04) {
    camSvg.style.opacity = '0';
    camDrawCur = reducedMode ? 0 : camDrawCur * 0.82;
    return;
  }

  // Плавная прорисовка линий по мере приближения к объективам
  const drawTarget = clamp01((focus - 0.22) / 0.48);
  camDrawCur = reducedMode ? drawTarget : camDrawCur + (drawTarget - camDrawCur) * 0.14;
  const opacity = ease(clamp01(focus / 0.38));
  camSvg.style.opacity = String(opacity);

  const parts = stage.debug?.parts;
  const pairs = [
    { key: 'main', obj: parts?.lensMain, elbowOffset: 54 },
    { key: 'tele', obj: parts?.lensTele, elbowOffset: 76 },
  ];

  const lensMainP = parts?.lensMain ? stage.project(parts.lensMain) : null;
  const lensTeleP = parts?.lensTele ? stage.project(parts.lensTele) : null;
  // Оцениваем экранный радиус объектива по расстоянию между центрами двух линз (база 13,5 мм, R = 4,95 мм)
  const lensGapPx = (lensMainP && lensTeleP) ? Math.hypot(lensMainP.x - lensTeleP.x, lensMainP.y - lensTeleP.y) : 140;
  const rimOffsetPx = Math.max(18, Math.min(72, lensGapPx * (4.95 / 13.5)));

  for (const { key, obj, elbowOffset } of pairs) {
    const grp = camGroups[key];
    const anchor = camAnchors[key];
    if (!grp || !anchor || !obj) continue;

    const pt = key === 'main' ? lensMainP : lensTeleP;
    if (!pt || pt.z > 1) {
      grp.style.opacity = '0';
      continue;
    }

    const rect = anchor.getBoundingClientRect();
    const x0 = rect.right + 14;
    const y0 = rect.bottom - 1;
    // Целимся точно в левый край точёной оправы объектива
    const x1 = pt.x - rimOffsetPx;
    const y1 = pt.y;

    if (x1 - x0 < 36) {
      grp.style.opacity = '0';
      continue;
    }
    grp.style.opacity = '1';

    const d = makeLeaderPath(x0, y0, x1, y1, x1 - elbowOffset);
    const halo = grp.querySelector('.m-cam-line__halo');
    const path = grp.querySelector('.m-cam-line__path');
    const ring = grp.querySelector('.m-cam-line__ring');
    const dot = grp.querySelector('.m-cam-line__dot');

    halo.setAttribute('d', d);
    path.setAttribute('d', d);
    const len = path.getTotalLength() || 1;
    const p = key === 'tele' ? clamp01((camDrawCur - 0.12) / 0.88) : camDrawCur;
    const dashOff = len * (1 - ease(p));
    halo.style.strokeDasharray = `${len}`;
    halo.style.strokeDashoffset = `${dashOff}`;
    path.style.strokeDasharray = `${len}`;
    path.style.strokeDashoffset = `${dashOff}`;

    ring.setAttribute('cx', x1.toFixed(1));
    ring.setAttribute('cy', y1.toFixed(1));
    dot.setAttribute('cx', x1.toFixed(1));
    dot.setAttribute('cy', y1.toFixed(1));
    grp.classList.toggle('is-locked', p > 0.84);
  }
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

/* ---------- Секция «Экран»: переключение блокировки и первого запуска ---------- */

const screenDemoGrp = $('[data-screen-demo]');
if (screenDemoGrp) {
  initRadioGroup(screenDemoGrp, (val) => {
    demo.screenView = val === 'setup' ? 'setup' : 'lock';
    syncRadio(screenDemoGrp, demo.screenView);
    updateScreen(true);
  });
}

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

/* ---------- Цикл обновления и хореография первого запуска ---------- */

const smooth = createSmoothScroll({ gsap, ScrollTrigger, Lenis, reduceMQ });

function applyReduced() {
  reducedMode = reduceMQ.matches;
  stage?.setReduced(reducedMode);
  if (reducedMode) {
    smooth.disable();
    introState.p = 1;
    introState.alpha = 1;
    introState.active = false;
    root.classList.add('is-entered');
  } else {
    smooth.enable();
  }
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
  updateCameraCallouts();
}

const loader = $('#loader');
function hideLoader() {
  if (!loader) return;
  loader.classList.add('is-done');
  setTimeout(() => { loader.hidden = true; }, 620);
}

function runEntrance() {
  measureLayout();
  const atTop = window.scrollY < 80;
  const playIntro = !reducedMode && atTop;

  if (!playIntro) {
    introState.p = 1;
    introState.alpha = 1;
    introState.active = false;
    if (stage) {
      stage.setTarget(computePose(performance.now()));
      stage.snap();
    }
    hideLoader();
    root.classList.add('is-entered');
    if (!tickId) tickId = requestAnimationFrame(tick);
    return;
  }

  // Ставим 3D-телефон на стартовую точку входа под занавесом лоадера
  introState.p = 0;
  introState.alpha = 0;
  introState.active = true;
  if (stage) {
    stage.setTarget(computePose(performance.now()));
    stage.snap();
  }

  // Минимальная выдержка, чтобы знак ○×○ успел аккуратно дорисоваться и не мелькнул за 1 кадр
  const minHold = Math.max(0, 320 - (performance.now() - bootTime));
  setTimeout(() => {
    hideLoader();
    requestAnimationFrame(() => {
      root.classList.add('is-entered');
      if (!tickId) tickId = requestAnimationFrame(tick);
      gsap.to(introState, {
        alpha: 1,
        duration: 0.75,
        ease: 'power2.out',
      });
      gsap.to(introState, {
        p: 1,
        duration: 1.65,
        ease: 'power3.out',
        onComplete: () => { introState.active = false; },
      });
    });
  }, minHold);
}

if (stage) {
  stage.ready.then(runEntrance);
} else {
  runEntrance();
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
