/* =========================================================================
   OY 0X7L1 — «3,333 мм. Предел формы.» (лето 2038, 31-й смартфон OY).
   10 глав, уникальная 3D-хореография:
   - Вход «лезвием» с разворотом из ребра в парящий ракурс
   - Строгое ребро 90° (3,333 мм) с живым сравнением толщин
   - Полный разворот на идеально ровную спинку (0 задних камер, 0,000 мм)
   - Интерактивный 3D-разрез на 6 слоёв (explode 0..1) в изометрии
   - CPix Paper + плоская металинза 1,85 мм с журналом «Веко»
   - Осмотр верхней грани (единственный динамик + Маяк-L) и глухой нижней
   - Примагничивание 3D-шайбы AirPuck 45W (60 ГГц AirBus 40 Гбит/с)
   - Fyr GP50 Blade (18 мкм), микро-рубильник и Маяк-L с притушением студии
   - Студия 360° с 5 цветами (включая ярко-красный «Лазер») и конфигуратор
   ========================================================================= */

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createStage } from '../core/stage.js';
import { createOY0X7L1, X7L1_COLORS } from '../models/oy0x7l1.js';
import { $, $$, clamp01, createToast, syncRadio, initRadioGroup, store } from '../core/ui.js';
import { createSmoothScroll } from '../core/scroll.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

const root = document.documentElement;
const toast = createToast($('#toast'), gsap);
const PI = Math.PI;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => { const c = clamp01(t); return c * c * (3 - 2 * c); };
const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
const bootTime = performance.now();

/* ---------- 3D-сцена (процедурная прецизионная модель) ---------- */

const canvas = $('#stage');
let stage = null;
try {
  stage = createStage(canvas, createOY0X7L1, { forceFallback: true });
} catch (err) {
  console.warn('[OY] WebGL недоступен, 3D отключено.', err);
  if (canvas) canvas.style.display = 'none';
}

/* ---------- Состояние ---------- */

const demo = {
  color: 'mercury',
  explode: 0.88,         // степень 3D-разреза в главе #layers
  studioExplode: false,  // 3D-разрез в студии
  cpixOpen: false,
  vekoCount: 701,
  edgeView: 'top',       // top (верхний динамик) | bottom (глухая нижняя грань)
  puckDocked: true,      // примагничена ли шайба AirPuck в #wireless
  swPos: 0,              // 1: без микр. | 0: всё вкл | -1: тишина
  torch: 'off',          // off | white | red | sos
  metric: 'silicon',     // silicon | density | antutu
  orbitY: 0,
  orbitX: 0,
  dragging: false,
};

const introState = { p: 0, alpha: 0, active: true };

const COLOR_NOTES = {
  mercury: '«Ртуть». Сатинированный аморфный титаново-углеродный сплав без краски — лицо модели.',
  laser: '«Лазер». Ярко-красное оптическое анодирование с контрастным светлым микро-рубильником.',
  graphene: '«Графен». Глубокий матово-чёрный монолит, на котором грань в 3,333 мм исчезает в тени.',
  quartz: '«Кварц». Холодный минерально-белый сатин, почти не собирающий отпечатки.',
  nitrogen: '«Азот». Бледный ледяной металлик с холодным серебристым отблеском.',
};

const SW_LABELS = {
  1: 'Без микрофонов и камеры',
  0: 'Всё включено',
  '-1': 'Полная тишина (радио + микр. + камера OFF)',
};

const TORCH_META = {
  off: { label: 'Выключен', note: '«Маяк-L» выключен. Включите красный — студия притушит свет.' },
  white: { label: 'Белый', note: 'Плоский лазерно-фосфорный луч до 3000 м.' },
  red: { label: 'Красный', note: 'Сигнальный красный, не сбивает ночное зрение.' },
  sos: { label: 'SOS', note: 'Автономный SOS азбукой Морзе, работает даже в «Тишине».' },
};

const METRIC_DATA = {
  silicon: {
    label: 'Толщина кристалла SoC (меньше — тоньше корпус)',
    rows: [
      { name: '0X7L1 · GP50 Blade', val: '18 мкм', pct: 24, me: true },
      { name: '0X5 Pro · GP30 Pro', val: '25 мкм', pct: 36 },
      { name: 'Обычный флагман 2038', val: '75 мкм', pct: 100 },
    ],
  },
  density: {
    label: 'Плотность энергии аккумулятора (Вт·ч/л)',
    rows: [
      { name: '0X7L1 · Solid-State Si-C', val: '1150 Вт·ч/л', pct: 100, me: true },
      { name: '0X7 · Si-C 5800 мАч', val: '860 Вт·ч/л', pct: 75 },
      { name: 'Литий-ион 2030-х', val: '690 Вт·ч/л', pct: 60 },
    ],
  },
  antutu: {
    label: 'Производительность AnTuTu 11 в 3,333 мм',
    rows: [
      { name: '0X7L1 · GP50 Blade', val: '4,95M', pct: 91, me: true },
      { name: '0X7 · GP50 (7,1 мм)', val: '5,42M', pct: 100 },
      { name: '0X4 · GP20 (5,75 мм)', val: '3,51M', pct: 65 },
    ],
  },
};

const CHAPTERS = ['hero', 'blade', 'monolith', 'layers', 'cpix', 'top-sound', 'wireless', 'silicon', 'studio', 'buy'];
const CHAPTER_TAGS = {
  hero: '01 · 3,333 мм',
  blade: '02 · РЕБРО 90°',
  monolith: '03 · 0 КАМЕР',
  layers: '04 · 6 СЛОЁВ',
  cpix: '05 · METALENS',
  'top-sound': '06 · ВЕРХНИЙ ЗВУК',
  wireless: '07 · 60 ГГЦ AIRBUS',
  silicon: '08 · 18 МКМ КРЕМНИЙ',
  studio: '09 · СТУДИЯ 360°',
  buy: '10 · ВЫБОР',
};

const sections = Object.fromEntries(CHAPTERS.map((id) => [id, document.getElementById(id)]));
const railLinks = $$('.l-rail a');
const hudChapter = $('[data-hud-chapter]');
const hudThick = $('[data-hud-thick]');
let current = 'hero';
let reducedMode = false;

/* ---------- Экран телефона ---------- */

let lastScreenKey = '';
function updateScreen(force = false) {
  if (!stage) return;
  let mode = 'lock';
  const extra = {
    swPos: demo.swPos,
    cpixOpen: demo.cpixOpen,
    vekoCount: demo.vekoCount,
    torchMode: TORCH_META[demo.torch].label,
  };
  if (current === 'blade' || current === 'layers') mode = 'blade';
  else if (current === 'cpix') mode = 'cpix';
  else if (current === 'top-sound') mode = 'audio';
  else if (current === 'wireless') mode = 'wireless';
  else if (current === 'silicon') mode = demo.torch !== 'off' || demo.swPos !== 0 ? 'switch' : 'silicon';

  const key = `${mode}|${demo.color}|${JSON.stringify(extra)}`;
  if (key === lastScreenKey && !force) return;
  lastScreenKey = key;
  stage.setScreen(mode, extra);
}

/* ---------- Хореография поз 3D-смартфона ---------- */

const BASE = {
  x: 0, y: 0, fx: 0, fy: 0, fz: 0,
  rx: 0, ry: 0, rz: 0, s: 1, dist: 5.0,
  float: 1, spin: 0,
  swPos: 0, cpix: 0, explode: 0, puck: 0, torch: 0, screen: 1,
};

function makePoses(mobile, shortH) {
  const P = {
    // Вход: появляется строгим блестящим ребром (лезвием), затем эффектно разворачивается
    intro: { x: 0.48, y: -0.14, rx: 0.14, ry: PI / 2 + 0.08, rz: -0.12, dist: 6.4, float: 0 },
    // 01. Входной левитирующий 3/4-ракурс (видна и грань 3,333 мм, и живой экран)
    hero: { x: 0.28, y: 0.01, rx: 0.06, ry: 0.44, rz: -0.04, dist: shortH ? 5.15 : 4.85, float: 1 },
    // 02. Строгое ребро 90° — демонстрация толщины 3,333 мм
    blade: { x: 0.28, y: 0.0, rx: 0.02, ry: PI / 2, rz: 0.0, dist: shortH ? 4.05 : 3.75, float: 0.35 },
    // 03. Полный разворот на абсолютно плоскую спинку (0 камер, 0,000 мм выступ)
    monolith: { x: 0.28, y: 0.01, rx: -0.08, ry: PI - 0.32, rz: 0.03, dist: shortH ? 5.0 : 4.75, float: 0.7 },
    // 04. Изометрический 3D-разрез на 6 слоёв
    layers: { x: 0.26, y: 0.0, rx: 0.16, ry: PI / 2 - 0.58, rz: -0.05, dist: shortH ? 5.3 : 4.95, float: 0.28 },
    // 05. Фронталка CPix Paper + MetaLens
    cpix: { x: 0.28, y: -0.05, fy: 0.40, rx: 0.05, ry: -0.18, rz: -0.01, dist: shortH ? 4.2 : 3.85, float: 0.35 },
    // 06a. Верхняя грань: единственный верхний динамик и Маяк-L
    edgeTop: { x: 0.28, y: -0.03, fy: 0.58, rx: 0.96, ry: -0.22, rz: 0.02, dist: 3.9, float: 0.2 },
    // 06b. Нижняя грань: абсолютно глухая, ноль портов
    edgeBottom: { x: 0.28, y: 0.04, fy: -0.58, rx: -0.96, ry: 0.24, rz: -0.02, dist: 3.9, float: 0.2 },
    // 07. Беспроводная зарядка AirPuck 45W и мост 60 ГГц AirBus
    wireless: { x: 0.27, y: 0.0, rx: -0.14, ry: PI + 0.46, rz: -0.04, dist: shortH ? 5.25 : 4.9, float: 0.65 },
    // 08. Fyr GP50 Blade, микро-рубильник слева и Маяк-L
    silicon: { x: 0.27, y: 0.0, fy: 0.26, rx: 0.06, ry: PI / 2 - 0.42, rz: 0.02, dist: 4.15, float: 0.35 },
    // 08b. Если включили Маяк-L — наклоняем верхнюю грань
    siliconTorch: { x: 0.28, y: -0.04, fy: 0.54, rx: 0.84, ry: -0.32, rz: 0.04, dist: 4.1, float: 0.18 },
    // 09. Студия 360° по центру
    studio: { x: 0.0, y: 0.07, rx: 0.06, ry: 0.42, rz: 0.0, dist: shortH ? 6.4 : 5.75, float: 0.32 },
    // 10. Покупка: чистый 3/4 спереди
    buy: { x: 0.30, y: 0.02, rx: 0.05, ry: 0.36, rz: 0.02, dist: shortH ? 5.4 : 5.05, float: 0.6 },
  };

  if (mobile) {
    Object.assign(P.intro, { x: 0, y: 0.34, dist: 8.2 });
    Object.assign(P.hero, { x: 0, y: 0.46, dist: 7.4 });
    Object.assign(P.blade, { x: 0, y: 0.44, dist: 6.0 });
    Object.assign(P.monolith, { x: 0, y: 0.44, dist: 7.4 });
    Object.assign(P.layers, { x: 0, y: 0.42, dist: 7.8 });
    Object.assign(P.cpix, { x: 0, y: 0.36, fy: 0.32, dist: 6.5 });
    Object.assign(P.edgeTop, { x: 0, y: 0.40, fy: 0.54, dist: 6.2 });
    Object.assign(P.edgeBottom, { x: 0, y: 0.46, fy: -0.54, dist: 6.2 });
    Object.assign(P.wireless, { x: 0, y: 0.44, dist: 7.6 });
    Object.assign(P.silicon, { x: 0, y: 0.44, fy: 0.22, dist: 6.6 });
    Object.assign(P.siliconTorch, { x: 0, y: 0.38, fy: 0.50, dist: 6.4 });
    Object.assign(P.studio, { x: 0, y: 0.14, dist: 8.6 });
    Object.assign(P.buy, { x: 0, y: 0.54, dist: 8.2 });
  }
  return Object.fromEntries(Object.entries(P).map(([k, v]) => [k, { ...BASE, ...v }]));
}

let poses = makePoses(window.innerWidth <= 900, window.innerHeight <= 780);
let centers = [];
let studioTop = 0, studioH = 1;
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
  return demo.edgeView === 'bottom' ? poses.edgeBottom : poses.edgeTop;
}

function siliconPose() {
  return demo.torch !== 'off' ? poses.siliconTorch : poses.silicon;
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
  if (hudChapter) hudChapter.textContent = CHAPTER_TAGS[id] || '';
  if (hudThick) {
    hudThick.textContent = id === 'monolith'
      ? 'ВЫСТУП 0,000 мм'
      : id === 'layers'
        ? `РАЗРЕЗ ${Math.round(demo.explode * 100)} %`
        : '3,333 мм';
  }
  updateDim();
  updateScreen();
}

function updateDim() {
  const lit = current === 'silicon' && demo.torch !== 'off';
  root.classList.toggle('is-torch-lit', lit);
}

const SOS = [1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0];
function torchLevel(now) {
  if (current !== 'silicon' || demo.torch === 'off') return 0;
  if (demo.torch === 'sos') return reducedMode ? 0.85 : SOS[Math.floor((now / 280) % SOS.length)];
  return 1;
}

const wrapAngle = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
let stageVisible = true;

function computePose(now) {
  const y = window.scrollY;
  const h = window.innerHeight || 1;
  const poseList = [
    poses.hero, poses.blade, poses.monolith, poses.layers, poses.cpix,
    edgePose(), poses.wireless, siliconPose(), poses.studio, poses.buy,
  ];

  let pose;
  if (y <= centers[0]) {
    pose = { ...poseList[0] };
  } else if (y >= centers[centers.length - 1]) {
    pose = { ...poseList[poseList.length - 1] };
  } else {
    let idx = 0;
    for (let i = 0; i < centers.length - 1; i++) {
      if (y >= centers[i] && y <= centers[i + 1]) { idx = i; break; }
    }
    const span = Math.max(1, centers[idx + 1] - centers[idx]);
    pose = blend(poseList[idx], poseList[idx + 1], (y - centers[idx]) / span);
  }

  // Плавный взлёт-вход из ребра при открытии страницы
  if (introState.active && introState.p < 1) {
    pose = blend(poses.intro, pose, introState.p);
  }

  // 3D-разрез (explode) активен в #layers и опционально в #studio
  const layerSpan = Math.max(1, h * 0.72);
  const layerDist = Math.abs(y - centers[3]);
  const layerWeight = clamp01(1 - layerDist / layerSpan);
  const studioDist = Math.abs(y - centers[8]);
  const studioWeight = clamp01(1 - studioDist / layerSpan);
  pose.explode = Math.max(layerWeight * demo.explode, demo.studioExplode ? studioWeight * 0.85 : 0);

  // Магнитная шайба AirPuck 45W подплывает в #wireless
  const wirelessDist = Math.abs(y - centers[6]);
  const wirelessWeight = clamp01(1 - wirelessDist / layerSpan);
  pose.puck = demo.puckDocked ? ease(wirelessWeight) : 0;

  // Металинза CPix Paper
  pose.cpix = demo.cpixOpen && demo.swPos !== -1 && current === 'cpix' ? 1 : 0;
  pose.swPos = demo.swPos;
  pose.torch = torchLevel(now);

  // Свободное вращение 360° в студии
  const inStudio = y > studioTop - h * 0.55 && y < studioTop + studioH - h * 0.15;
  if (inStudio) {
    pose.ry += demo.orbitY;
    pose.rx += demo.orbitX;
    pose.float = demo.dragging ? 0 : 0.25;
  } else if (demo.orbitY || demo.orbitX) {
    demo.orbitY *= 0.92;
    demo.orbitX *= 0.92;
    if (Math.abs(demo.orbitY) < 0.002) demo.orbitY = 0;
    if (Math.abs(demo.orbitX) < 0.002) demo.orbitX = 0;
    pose.ry += demo.orbitY;
    pose.rx += demo.orbitX;
  }

  // Мягкий уход со сцены перед футером
  const fadeStart = footerTop - h * 0.92;
  const fadeEnd = footerTop - h * 0.38;
  const footFade = footerTop < Infinity ? 1 - clamp01((y - fadeStart) / Math.max(1, fadeEnd - fadeStart)) : 1;
  const alpha = (introState.active ? introState.alpha : 1) * footFade;

  if (canvas) {
    canvas.style.opacity = alpha.toFixed(3);
    const shouldVis = alpha > 0.01;
    if (shouldVis !== stageVisible) {
      stageVisible = shouldVis;
      stage?.setActive(shouldVis);
    }
  }

  return pose;
}

/* ---------- Цикл синхронизации со stage ---------- */

function tick(now) {
  detectChapter();
  if (stage) {
    const pose = computePose(now);
    stage.setTarget(pose);
  }
  requestAnimationFrame(tick);
}

/* ---------- Цвет корпуса ---------- */

function applyColor(name, silent = false) {
  if (!X7L1_COLORS[name]) return;
  demo.color = name;
  root.dataset.color = name;
  store.set('oy-x7l1-color', name);
  stage?.setBodyColor(name, silent);
  updateScreen(true);

  $$('[data-color-group]').forEach((grp) => {
    syncRadio(grp, name);
  });
  const note = $('[data-color-note]');
  if (note) note.textContent = COLOR_NOTES[name];
  const buyColor = $('[data-buy-color]');
  if (buyColor) buyColor.textContent = X7L1_COLORS[name].label;
}

/* ---------- Интерактив глав ---------- */

// 3D-разрез (ползунок и кнопки)
const explodeRange = $('[data-explode-range]');
const explodeVal = $('[data-explode-val]');
const explodeBtn = $('[data-explode-toggle]');

function syncExplodeUI() {
  const pct = Math.round(demo.explode * 100);
  if (explodeRange) explodeRange.value = String(pct);
  if (explodeVal) explodeVal.textContent = pct === 0 ? 'Собран · 3,333 мм' : `Разрез · ${pct} %`;
  if (explodeBtn) explodeBtn.textContent = demo.explode > 0.1 ? 'Собрать в 3,333 мм' : 'Разобрать 6 слоёв';
  if (current === 'layers' && hudThick) {
    hudThick.textContent = pct === 0 ? '3,333 мм' : `РАЗРЕЗ ${pct} %`;
  }
}

explodeRange?.addEventListener('input', () => {
  demo.explode = Number(explodeRange.value) / 100;
  syncExplodeUI();
});
explodeBtn?.addEventListener('click', () => {
  const target = demo.explode > 0.1 ? 0 : 0.92;
  gsap.to(demo, { explode: target, duration: 0.7, ease: 'power3.inOut', onUpdate: syncExplodeUI });
});
syncExplodeUI();

// CPix Paper + MetaLens
const cpixGrp = $('[data-cpix-toggle]');
const vekoText = $('[data-veko-text]');
const vekoBox = $('[data-veko]');

function syncCpixUI() {
  const cut = demo.swPos === -1;
  const open = demo.cpixOpen && !cut;
  if (cpixGrp) syncRadio(cpixGrp, open ? 'open' : 'closed');
  if (vekoBox) vekoBox.classList.toggle('is-open', open);
  if (vekoText) {
    vekoText.innerHTML = cut
      ? 'Журнал «Веко»: <b>заблокировано рубильником («Тишина»)</b>'
      : open
        ? `Журнал «Веко»: <b>MetaLens 1,85 мм открыта</b> · запись #${demo.vekoCount}`
        : 'Журнал «Веко»: <b>камера обесточена</b> · Tesseract 7 Nano';
  }
  updateScreen(true);
}

if (cpixGrp) {
  initRadioGroup(cpixGrp, (val) => {
    if (val === 'open' && demo.swPos === -1) {
      toast('Микро-рубильник в режиме «Тишина» — камера обесточена аппаратно.');
      syncCpixUI();
      return;
    }
    const next = val === 'open';
    if (next && !demo.cpixOpen) demo.vekoCount++;
    demo.cpixOpen = next;
    syncCpixUI();
  });
}

// Верхняя / нижняя грань (динамик vs 0 портов)
const edgeGrp = $('[data-edge-toggle]');
const edgeNote = $('[data-edge-note]');
if (edgeGrp) {
  initRadioGroup(edgeGrp, (val) => {
    demo.edgeView = val;
    if (edgeNote) {
      edgeNote.textContent = val === 'bottom'
        ? 'Нижняя грань абсолютно глухая: нет USB-C, нет 3,5 мм, нет решётки динамика и лотка SIM. Защита IP69K до 10 м.'
        : 'Верхняя грань: единственный MEMS-динамик в щели 0,35 мм и плоский лазерно-фосфорный маяк «Маяк-L».';
    }
  });
}

// Шайба AirPuck 45W
const puckGrp = $('[data-puck-toggle]');
if (puckGrp) {
  initRadioGroup(puckGrp, (val) => {
    demo.puckDocked = val === 'on';
  });
}

// Микро-рубильник
const swGrp = $('[data-sw-toggle]');
const swNote = $('[data-sw-note]');
if (swGrp) {
  initRadioGroup(swGrp, (val) => {
    demo.swPos = Number(val);
    if (demo.swPos === -1) demo.cpixOpen = false;
    if (swNote) swNote.textContent = SW_LABELS[demo.swPos];
    syncCpixUI();
    updateScreen(true);
  });
}

// Фонарь «Маяк-L»
const torchGrp = $('[data-torch-toggle]');
const torchNote = $('[data-torch-note]');
if (torchGrp) {
  initRadioGroup(torchGrp, (val) => {
    demo.torch = val;
    stage?.setTorchColor(val === 'red' || val === 'sos' ? 'red' : 'white');
    if (torchNote) torchNote.textContent = TORCH_META[val].note;
    updateDim();
    updateScreen(true);
  });
}

// Метрики прорыва (#silicon)
const metricGrp = $('[data-metric-toggle]');
const metricBox = $('[data-metric-bars]');
function renderMetrics(key) {
  if (!metricBox || !METRIC_DATA[key]) return;
  const d = METRIC_DATA[key];
  metricBox.innerHTML = `<p class="l-bars__cap mono">${d.label}</p>` + d.rows.map((r) => `
    <div class="l-bar${r.me ? ' is-me' : ''}">
      <div class="l-bar__head"><span>${r.name}</span><b class="mono">${r.val}</b></div>
      <div class="l-bar__track"><i style="width:${r.pct}%"></i></div>
    </div>
  `).join('');
}
if (metricGrp) {
  initRadioGroup(metricGrp, (val) => {
    demo.metric = val;
    renderMetrics(val);
  });
  renderMetrics('silicon');
}

// Студия 360°: вращение мышью/пальцем + переключатель 3D-разреза
const studioZone = $('[data-studio-drag]');
if (studioZone) {
  let sx = 0, sy = 0, oy0 = 0, ox0 = 0;
  studioZone.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a')) return;
    demo.dragging = true;
    sx = e.clientX; sy = e.clientY;
    oy0 = demo.orbitY; ox0 = demo.orbitX;
    studioZone.setPointerCapture(e.pointerId);
    studioZone.classList.add('is-dragging');
  });
  studioZone.addEventListener('pointermove', (e) => {
    if (!demo.dragging) return;
    demo.orbitY = wrapAngle(oy0 + (e.clientX - sx) * 0.0085);
    demo.orbitX = Math.max(-0.9, Math.min(0.9, ox0 + (e.clientY - sy) * 0.006));
  });
  const endDrag = () => {
    if (!demo.dragging) return;
    demo.dragging = false;
    studioZone.classList.remove('is-dragging');
  };
  studioZone.addEventListener('pointerup', endDrag);
  studioZone.addEventListener('pointercancel', endDrag);
}

$('[data-studio-explode]')?.addEventListener('click', (e) => {
  demo.studioExplode = !demo.studioExplode;
  e.currentTarget.setAttribute('aria-pressed', String(demo.studioExplode));
  e.currentTarget.textContent = demo.studioExplode ? 'Собрать корпус' : 'Показать 6 слоёв в 3D';
});

$('[data-studio-reset]')?.addEventListener('click', () => {
  gsap.to(demo, { orbitY: 0, orbitX: 0, duration: 0.65, ease: 'power3.out' });
});

// Выбор цвета (в студии и в конфигураторе)
$$('[data-color-group]').forEach((grp) => {
  initRadioGroup(grp, (val) => applyColor(val));
});

// Конфигуратор памяти и цен
const memGrp = $('[data-mem-group]');
const priceUsd = $('[data-price-usd]');
const priceSub = $('[data-price-sub]');
const priceHex = $('[data-price-hex]');
const buyBtn = $('[data-buy-btn]');

let selectedMem = { id: '16/512', usd: 1299, eur: 1449, cad: 1749, sek: '14 490', hex: '0x513' };

function updateBuyUI() {
  if (priceUsd) priceUsd.textContent = `$${selectedMem.usd}`;
  if (priceSub) priceSub.textContent = `€${selectedMem.eur} · C$${selectedMem.cad} · ${selectedMem.sek} kr`;
  if (priceHex) priceHex.textContent = `${selectedMem.hex} $`;
}

if (memGrp) {
  initRadioGroup(memGrp, (val) => {
    const btn = memGrp.querySelector(`[data-value="${val}"]`);
    if (!btn) return;
    syncRadio(memGrp, val);
    selectedMem = {
      id: btn.dataset.value,
      usd: Number(btn.dataset.usd),
      eur: Number(btn.dataset.eur),
      cad: Number(btn.dataset.cad),
      sek: btn.dataset.sek,
      hex: btn.dataset.hex,
    };
    updateBuyUI();
  });
}

buyBtn?.addEventListener('click', () => {
  toast(`OY 0X7L1 · ${X7L1_COLORS[demo.color].label} · ${selectedMem.id} ГБ ($${selectedMem.usd}) — концепт, в продаже с лета 2038.`);
});

/* ---------- Инициализация и входная анимация ---------- */

const savedColor = store.get('oy-x7l1-color');
if (savedColor && X7L1_COLORS[savedColor]) applyColor(savedColor, true);
else applyColor('mercury', true);

const smooth = createSmoothScroll({ gsap, ScrollTrigger, Lenis, reduceMQ });
reducedMode = reduceMQ.matches;
stage?.setReduced(reducedMode);
reduceMQ.addEventListener?.('change', (e) => {
  reducedMode = e.matches;
  stage?.setReduced(reducedMode);
});

// Параллакс указателя
if (matchMedia('(pointer: fine)').matches && stage) {
  window.addEventListener('pointermove', (e) => {
    if (demo.dragging) return;
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = (e.clientY / window.innerHeight) * 2 - 1;
    stage.setPointer(nx, ny);
  }, { passive: true });
}

// Появление текстовых блоков
if ('IntersectionObserver' in window && !reducedMode) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      }
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  $$('[data-reveal]').forEach((el) => io.observe(el));
} else {
  $$('[data-reveal]').forEach((el) => el.classList.add('is-in'));
}

window.addEventListener('resize', () => {
  poses = makePoses(window.innerWidth <= 900, window.innerHeight <= 780);
  measureLayout();
});

// Запуск сцены и вступительная хореография
const loader = $('#loader');
function startExperience() {
  if (loader) {
    loader.classList.add('is-done');
    setTimeout(() => loader.remove(), 600);
  }
  if (reducedMode) {
    introState.p = 1;
    introState.alpha = 1;
    introState.active = false;
    $$('[data-intro]').forEach((el) => el.classList.add('is-in'));
  } else {
    gsap.to(introState, {
      p: 1,
      alpha: 1,
      duration: 1.55,
      ease: 'power3.out',
      onComplete: () => { introState.active = false; },
    });
    $$('[data-intro]').forEach((el, i) => {
      setTimeout(() => el.classList.add('is-in'), 140 + i * 95);
    });
  }
  measureLayout();
  requestAnimationFrame(tick);
}

if (stage) {
  stage.ready.then(() => {
    const elapsed = performance.now() - bootTime;
    const wait = Math.max(0, 260 - elapsed);
    setTimeout(startExperience, wait);
  });
} else {
  startExperience();
}
