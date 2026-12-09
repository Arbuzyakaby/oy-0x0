/* =========================================================================
   OY 0X7 — «Тридцатый. Без лишнего.» (весна 2038, 30-й смартфон OY).
   10 сцен, единая 3D-сцена WebGL: строгий корпус без «Хамелеона»,
   интерактивный CPix Lite с журналом «Веко», ДВА трёхпозиционных «Рубильника»,
   фонарь 5000 м с притушением студии, макро-зум капсулы ○X○ с тремя
   выносками (200 Мп + «Спектр» + 50 Мп), живой тепловизор/дальномер на экране,
   бенчмарки Fyr GP50 & FIG Seven, студия 360° и конфигуратор от $639.
   ========================================================================= */

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createStage } from '../core/stage.js';
import { createOY0X7, X7_COLORS } from '../models/oy0x7.js';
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
  stage = createStage(canvas, createOY0X7, { forceFallback: params.has('fallback') });
} catch (err) {
  console.warn('[OY] WebGL недоступен, 3D отключено.', err);
  canvas.style.display = 'none';
}

/* ---------- Состояние ---------- */

const demo = {
  color: 'graphite',
  cpixOpen: false,
  cpixVal: 0,
  vekoCount: 1041,
  edge: 'switches',       // switches | torch
  swNet: 0,               // 1: без радио | 0: всё вкл | -1: только сеть
  swSense: 0,             // 1: без микр. | 0: всё вкл | -1: тишина
  torch: 'off',           // off | white | red | sos
  spectrumScene: 'thermal', // thermal | wall | laser
  bench: 'antutu',        // antutu | gpu | npu
  orbitY: 0,
  orbitX: 0,
  dragging: false,
};

const introState = { p: 0, alpha: 0, active: true };

const COLOR_NOTES = {
  graphite: '«Графит». Глубокий матовый тёмно-серый: строгий силуэт, на\u00A0котором сразу читаются оба рубильника.',
  limestone: '«Известняк». Тёплый матовый камень с\u00A0мягкой сатиновой рамой. Спокойный и\u00A0собранный.',
  indigo: '«Индиго». Сдержанный глубокий синий без\u00A0переливов и\u00A0глянца.',
  moss: '«Мох». Глубокий оливково-зелёный. Отсылка к\u00A0северному лесу, без\u00A0крика.',
  bordeaux: '«Бордо». Тёмный винно-красный со\u00A0светлым верхним рубильником\u00A0— сдержанный поклон 30-му OY.',
};

const SW_NET_LABELS = { 1: 'Без радио', 0: 'Всё включено', '-1': 'Только сеть' };
const SW_SENSE_LABELS = { 1: 'Без микрофонов', 0: 'Всё включено', '-1': 'Тишина' };

const TORCH_META = {
  off: { label: 'Выключен', note: 'Фонарь выключен. Включите красный\u00A0— студия притушит свет.' },
  white: { label: 'Белый', note: 'Белый луч: видно примерно за\u00A03\u00A0км.' },
  red: { label: 'Красный', note: 'Красный: до\u00A05000\u00A0м и\u00A0не\u00A0слепит глаза в\u00A0темноте.' },
  sos: { label: 'SOS', note: 'SOS азбукой Морзе. Срабатывает даже в\u00A0полной «Тишине».' },
};

const SPECTRUM_META = {
  thermal: { val: '+36,7\u00A0°C', desc: 'Тепловизор LWIR 8–14\u00A0мкм · 60\u00A0Гц · видит без\u00A0единого луча света' },
  wall: { val: '+54,2\u00A0°C', desc: 'Скрытая труба отопления и\u00A0проводка в\u00A0стене · −20…+400\u00A0°C' },
  laser: { val: '4,18\u00A0м', desc: 'Лазерный дальномер ToF/LiDAR · точность ±1\u00A0мм · дальность до\u00A020\u00A0м' },
};

const BENCH_DATA = {
  antutu: { x7: ['5,42M', 100], x6: ['4,21M', 78], x5: ['3,87M', 71] },
  gpu: { x7: ['5400 GF', 100], x6: ['3900 GF', 72], x5: ['3150 GF', 58] },
  npu: { x7: ['180 TOPS', 100], x6: ['120 TOPS', 67], x5: ['85 TOPS', 47] },
};

const CHAPTERS = ['hero', 'form', 'cpix', 'edges', 'eyes', 'spectrum', 'chip', 'power', 'studio', 'buy'];
const sections = Object.fromEntries(CHAPTERS.map((id) => [id, document.getElementById(id)]));
const railLinks = $$('.m-rail a');
let current = 'hero';
let reducedMode = false;

/* ---------- Экран телефона ---------- */

let lastScreenKey = '';
function updateScreen(force = false) {
  if (!stage) return;
  let mode = 'lock';
  const extra = {
    swNet: demo.swNet,
    swSense: demo.swSense,
    cpixOpen: demo.cpixOpen,
    vekoCount: demo.vekoCount,
    spectrumScene: demo.spectrumScene,
  };
  if (current === 'cpix') {
    mode = 'cpix';
  } else if (current === 'spectrum') {
    mode = 'spectrum';
  } else if (current === 'edges' && demo.edge === 'switches') {
    mode = 'switches';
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

const BASE = { x: 0, y: 0, fx: 0, fy: 0, fz: 0, rx: 0, ry: 0, rz: 0, s: 1, dist: 5.0, float: 1, vis: 1, spin: 0, swNet: 0, swSense: 0, cpix: 0, torch: 0, screen: 1 };
// Центр между двумя рубильниками (SW1 = 50.9 мм, SW2 = 30.9 мм → 40.9 мм)
const SW_MID_Y = 0.409;
// Центр горизонтальной капсулы ○X○ (CAP_BX = 0, CAP_Z = 60.6 мм, CAP_TOP = 4.65 мм)
const CAP_FX = 0.0;
const CAP_FY = 0.606;
const CAP_FZ = -0.047;

function makePoses(mobile, shortH) {
  const P = {
    intro: { x: 0.42, y: -0.18, rx: 0.22, ry: PI + 0.78, rz: -0.09, dist: 6.7, float: 0 },
    hero: { x: 0.28, y: 0.02, rx: 0.05, ry: PI - 0.42, rz: 0.04, dist: 5.0, float: 1 },
    form: { x: 0.30, y: 0.0, rx: 0.04, ry: PI / 2 - 0.16, rz: -0.02, dist: 3.85, float: 0.55 },
    cpix: { x: 0.28, y: -0.04, fy: 0.36, rx: 0.04, ry: -0.16, rz: -0.01, dist: shortH ? 4.2 : 3.85, float: 0.35 },
    edgeSwitches: { x: 0.26, y: 0.0, fy: SW_MID_Y, rx: 0.04, ry: PI / 2 - 0.50, rz: 0.0, dist: 3.35, float: 0.2 },
    edgeTorch: { x: 0.30, y: -0.04, fy: 0.56, rx: 0.86, ry: -0.34, rz: 0.04, dist: 4.05, float: 0.15 },
    // Макро-зум прямо на горизонтальную капсулу ○X○ (две камеры + «Спектр» по центру)
    eyes: { x: 0.24, y: 0.02, fx: CAP_FX, fy: CAP_FY, fz: CAP_FZ, rx: 0.03, ry: PI - 0.06, rz: 0.0, dist: shortH ? 2.45 : 2.28, float: 0.10 },
    // «Спектр» в действии: анфас экраном к пользователю
    spectrum: { x: 0.28, y: 0.01, rx: 0.03, ry: -0.22, rz: -0.015, dist: shortH ? 4.75 : 4.45, float: 0.45 },
    // Fyr GP50 & Tesseract 7: динамичный скульптурный ракурс спинкой
    chip: { x: 0.29, y: 0.02, rx: -0.18, ry: PI + 0.52, rz: 0.06, dist: 4.75, float: 0.7 },
    // Питание: парящий наклонный ракурс спинкой
    power: { x: 0.28, y: 0.01, rx: -0.44, ry: PI + 0.38, rz: -0.16, dist: 4.9, float: 0.9 },
    // Студия 360°: по центру
    studio: { x: 0.0, y: 0.08, rx: 0.05, ry: PI - 0.38, rz: 0.0, dist: shortH ? 6.6 : 5.85, float: 0.35 },
    // Покупка: 3/4 спереди слева — видны оба рубильника и чистый экран
    buy: { x: 0.30, y: 0.02, rx: 0.05, ry: 0.38, rz: 0.02, dist: shortH ? 5.5 : 5.1, float: 0.65 },
  };

  if (mobile) {
    Object.assign(P.intro, { x: 0, y: 0.32, dist: 8.2 });
    Object.assign(P.hero, { x: 0, y: 0.45, dist: 7.2 });
    Object.assign(P.form, { x: 0, y: 0.44, dist: 6.2 });
    Object.assign(P.cpix, { x: 0, y: 0.34, fy: 0.28, dist: 6.6 });
    Object.assign(P.edgeSwitches, { x: 0, y: 0.44, fy: SW_MID_Y, dist: 5.8 });
    Object.assign(P.edgeTorch, { x: 0, y: 0.38, fy: 0.54, dist: 6.2 });
    Object.assign(P.eyes, { x: 0.0, y: 0.56, fx: 0.0, fy: CAP_FY - 0.01, fz: CAP_FZ, rx: 0.03, ry: PI - 0.05, dist: 3.6 });
    Object.assign(P.spectrum, { x: 0, y: 0.38, dist: 7.6 });
    Object.assign(P.chip, { x: 0, y: 0.44, dist: 7.4 });
    Object.assign(P.power, { x: 0, y: 0.44, dist: 7.4 });
    Object.assign(P.studio, { x: 0, y: 0.15, dist: 8.6 });
    Object.assign(P.buy, { x: 0, y: 0.56, dist: 8.4 });
  }
  return Object.fromEntries(Object.entries(P).map(([k, v]) => [k, { ...BASE, ...v }]));
}

let poses = makePoses(window.innerWidth <= 900, window.innerHeight <= 780);
let centers = [];
let studioTop = 0, studioH = 1;
let eyesTop = 0, eyesH = 1;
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
  return demo.edge === 'torch' ? poses.edgeTorch : poses.edgeSwitches;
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
  const poseList = [
    poses.hero, poses.form, poses.cpix, edgePose(), poses.eyes,
    poses.spectrum, poses.chip, poses.power, poses.studio, poses.buy,
  ];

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

  if (introState.active && introState.p < 0.999) {
    const scrollYield = clamp01(1 - y / (h * 0.32));
    const mix = (1 - introState.p) * scrollYield;
    if (mix > 0.001) pose = blend(pose, poses.intro, mix);
  }

  const stProgress = clamp01((y + h - studioTop) / (h + studioH));
  const stIn = 1 - Math.abs(stProgress - 0.5) * 2;
  const orbitWeight = ease(clamp01((stIn - 0.15) / 0.55));
  if (orbitWeight > 0) {
    pose.ry += wrapAngle(demo.orbitY) * orbitWeight;
    pose.rx += demo.orbitX * orbitWeight;
  }
  if (demo.dragging) pose.float = 0;

  pose.swNet = demo.swNet;
  pose.swSense = demo.swSense;
  pose.cpix = current === 'cpix' && demo.swSense !== -1 ? demo.cpixVal : 0;
  pose.torch = torchLevel(now);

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

/* ---------- Три анимированные выноски к 3D-модулям (#eyes) ---------- */

const camSvg = $('#cam-lines');
const camAnchors = {
  main: $('[data-cam-anchor="main"]'),
  spectrum: $('[data-cam-anchor="spectrum"]'),
  wide: $('[data-cam-anchor="wide"]'),
};
const camGroups = {
  main: $('[data-cam-line="main"]'),
  spectrum: $('[data-cam-line="spectrum"]'),
  wide: $('[data-cam-line="wide"]'),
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
  const eyesCenter = eyesTop + eyesH * 0.5 - h * 0.5;
  const distNorm = Math.abs(y - eyesCenter) / (h * 0.58);
  const focus = clamp01(1 - distNorm);

  eyesEl.classList.toggle('is-active', focus > 0.32);

  if (!camSvg || !stage) return;
  if (window.innerWidth <= 900 || focus < 0.04) {
    camSvg.style.opacity = '0';
    camDrawCur = reducedMode ? 0 : camDrawCur * 0.82;
    return;
  }

  const drawTarget = clamp01((focus - 0.22) / 0.48);
  camDrawCur = reducedMode ? drawTarget : camDrawCur + (drawTarget - camDrawCur) * 0.14;
  camSvg.style.opacity = String(ease(clamp01(focus / 0.38)));

  const parts = stage.debug?.parts;
  const pts = {
    main: parts?.lensMain ? stage.project(parts.lensMain) : null,
    spectrum: parts?.lensSpectrum ? stage.project(parts.lensSpectrum) : null,
    wide: parts?.lensWide ? stage.project(parts.lensWide) : null,
  };

  const pairs = [
    { key: 'main', mode: 'side', elbowOffset: 44, delay: 0.0 },
    { key: 'spectrum', mode: 'under', delay: 0.10 },
    { key: 'wide', mode: 'under', delay: 0.20 },
  ];

  for (const { key, mode, elbowOffset, delay } of pairs) {
    const grp = camGroups[key];
    const anchor = camAnchors[key];
    const pt = pts[key];
    if (!grp || !anchor || !pt || pt.z > 1) {
      if (grp) grp.style.opacity = '0';
      continue;
    }

    const rect = anchor.getBoundingClientRect();
    const x0 = rect.right + 14;
    const y0 = rect.bottom - 1;
    const x1 = pt.x;
    const y1 = pt.y;

    if (x1 - x0 < 28) {
      grp.style.opacity = '0';
      continue;
    }
    grp.style.opacity = '1';

    let d;
    if (mode === 'under') {
      // Идём горизонтально под капсулой и заходим строго вертикально снизу в цель — без пересечения соседних модулей!
      const r = Math.min(14, Math.abs(y0 - y1) * 0.4, Math.abs(x1 - x0) * 0.4);
      const s = y1 < y0 ? -1 : 1;
      d = `M ${x0.toFixed(1)} ${y0.toFixed(1)} L ${(x1 - r).toFixed(1)} ${y0.toFixed(1)} Q ${x1.toFixed(1)} ${y0.toFixed(1)} ${x1.toFixed(1)} ${(y0 + s * r).toFixed(1)} L ${x1.toFixed(1)} ${y1.toFixed(1)}`;
    } else {
      d = makeLeaderPath(x0, y0, x1, y1, x1 - elbowOffset);
    }
    const halo = grp.querySelector('.m-cam-line__halo');
    const path = grp.querySelector('.m-cam-line__path');
    const ring = grp.querySelector('.m-cam-line__ring');
    const dot = grp.querySelector('.m-cam-line__dot');

    halo.setAttribute('d', d);
    path.setAttribute('d', d);
    const len = path.getTotalLength() || 1;
    const p = clamp01((camDrawCur - delay) / (1 - delay));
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

/* ---------- Цвета (5 спокойных оттенков) ---------- */

const colorGroups = [$('[data-colors]'), $('[data-colors-buy]')].filter(Boolean);
const studioCap = $('[data-color-note]');
const buyColorLabel = $('[data-buy-color]');

function setColor(id, { save = true, instant = false } = {}) {
  if (!X7_COLORS[id]) return;
  demo.color = id;
  root.dataset.color = id;
  for (const g of colorGroups) syncRadio(g, id);
  if (studioCap) studioCap.textContent = COLOR_NOTES[id];
  if (buyColorLabel) buyColorLabel.textContent = X7_COLORS[id].label;
  stage?.setBodyColor(id, instant);
  updateScreen(true);
  if (save) store.set('oy-x7-color', id);
}
for (const g of colorGroups) initRadioGroup(g, (id) => setColor(id));

/* ---------- Секция CPix Lite ---------- */

const cpixGrp = $('[data-cpix-toggle]');
const vekoEl = $('[data-veko]');
const vekoText = $('[data-veko-text]');

function syncVekoUI() {
  const cut = demo.swSense === -1;
  const open = demo.cpixOpen && !cut;
  if (vekoEl) vekoEl.classList.toggle('is-open', open);
  if (vekoText) {
    vekoText.innerHTML = cut
      ? 'Журнал «Веко»: <b>обесточено («Тишина»)</b> · рубильник 02'
      : open
        ? `Журнал «Веко»: <b>открытие #${demo.vekoCount} подписано</b> · 45\u00A0мс`
        : `Журнал «Веко»: <b>камера обесточена</b> · записей: ${demo.vekoCount}`;
  }
}

function setCpix(val) {
  const open = val === 'open';
  demo.cpixOpen = open;
  if (cpixGrp) syncRadio(cpixGrp, val);
  if (open && demo.swSense !== -1) demo.vekoCount += 1;
  syncVekoUI();
  gsap.to(demo, { cpixVal: open && demo.swSense !== -1 ? 1 : 0, duration: reducedMode ? 0 : 0.22, ease: 'power2.out' });
  updateScreen(true);
}
if (cpixGrp) initRadioGroup(cpixGrp, setCpix);

/* ---------- Секция «Грани»: два рубильника + фонарь ---------- */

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

const swNetGrp = $('[data-sw-net]');
const swSenseGrp = $('[data-sw-sense]');
const swNetLbl = $('[data-sw-net-label]');
const swSenseLbl = $('[data-sw-sense-label]');
const swNote = $('[data-sw-note]');

function describeSwitches() {
  const n = demo.swNet;
  const s = demo.swSense;
  if (n === 0 && s === 0) return 'Обе цепи замкнуты. Щёлкните любой рубильник и\u00A0посмотрите на\u00A0левую грань модели.';
  const parts = [];
  if (n === 1) parts.push('«Эфир»: модем, Wi-Fi, Bluetooth, UWB и\u00A0GNSS обесточены');
  if (n === -1) parts.push('«Эфир»: только сотовая связь и\u00A0SOS (Wi-Fi/BT/GNSS выкл.)');
  if (s === 1) parts.push('«Органы»: все микрофоны обесточены на\u00A0плате');
  if (s === -1) parts.push('«Тишина»: камеры, CPix\u00A0Lite, микрофоны и\u00A0«Спектр» обесточены');
  return parts.join(' · ') + '.';
}

if (swNetGrp) {
  initRadioGroup(swNetGrp, (val) => {
    demo.swNet = Number(val);
    syncRadio(swNetGrp, String(demo.swNet));
    if (swNetLbl) swNetLbl.textContent = SW_NET_LABELS[demo.swNet];
    if (swNote) swNote.textContent = describeSwitches();
    updateScreen(true);
  });
}

if (swSenseGrp) {
  initRadioGroup(swSenseGrp, (val) => {
    demo.swSense = Number(val);
    syncRadio(swSenseGrp, String(demo.swSense));
    if (swSenseLbl) swSenseLbl.textContent = SW_SENSE_LABELS[demo.swSense];
    if (swNote) swNote.textContent = describeSwitches();
    syncVekoUI();
    syncSpectrumUI();
    updateScreen(true);
  });
}

const torchGrp = $('[data-torch]');
const torchNote = $('[data-torch-note]');
if (torchGrp) {
  initRadioGroup(torchGrp, (val) => {
    demo.torch = val;
    syncRadio(torchGrp, val);
    const meta = TORCH_META[val] || TORCH_META.off;
    if (torchNote) torchNote.textContent = meta.note;
    stage?.setTorchColor(val === 'red' || val === 'sos' ? 'red' : 'white');
    updateDim();
    updateScreen(true);
  });
}

/* ---------- Секция «Спектр» ---------- */

const specGrp = $('[data-spec-mode]');
const specCard = $('[data-spec-card]');
const specVal = $('[data-spec-val]');
const specDesc = $('[data-spec-desc]');

function syncSpectrumUI() {
  const val = demo.spectrumScene;
  const cut = demo.swSense === -1;
  if (specCard) specCard.dataset.mode = cut ? 'laser' : val;
  if (specVal) specVal.textContent = cut ? 'Обесточен' : SPECTRUM_META[val].val;
  if (specDesc) specDesc.textContent = cut ? 'Рубильник 02 «Органы» в\u00A0положении «Тишина»\u00A0— питание снято физически' : SPECTRUM_META[val].desc;
}

if (specGrp) {
  initRadioGroup(specGrp, (val) => {
    if (!SPECTRUM_META[val]) return;
    demo.spectrumScene = val;
    syncRadio(specGrp, val);
    syncSpectrumUI();
    updateScreen(true);
  });
}

/* ---------- Секция «Fyr GP50» (бенчмарки) ---------- */

const benchGrp = $('[data-bench-mode]');
if (benchGrp) {
  initRadioGroup(benchGrp, (val) => {
    const d = BENCH_DATA[val];
    if (!d) return;
    demo.bench = val;
    syncRadio(benchGrp, val);
    for (const key of ['x7', 'x6', 'x5']) {
      const bar = $(`[data-bar="${key}"]`);
      const out = $(`[data-val="${key}"]`);
      if (bar) bar.style.width = `${d[key][1]}%`;
      if (out) out.textContent = d[key][0];
    }
  });
}

/* ---------- Студия 360° ---------- */

const orbitZone = $('[data-orbit]');
const studioSection = $('#studio');
let dragStartX = 0, dragStartY = 0, startOrbitY = 0, startOrbitX = 0;

if (orbitZone) {
  orbitZone.addEventListener('pointerdown', (e) => {
    demo.dragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    startOrbitY = demo.orbitY;
    startOrbitX = demo.orbitX;
    orbitZone.setPointerCapture(e.pointerId);
    studioSection?.classList.add('is-spun');
  });
  orbitZone.addEventListener('pointermove', (e) => {
    if (!demo.dragging) return;
    demo.orbitY = startOrbitY + (e.clientX - dragStartX) * 0.011;
    demo.orbitX = Math.max(-0.55, Math.min(0.55, startOrbitX + (e.clientY - dragStartY) * 0.006));
  });
  const endDrag = () => { demo.dragging = false; };
  orbitZone.addEventListener('pointerup', endDrag);
  orbitZone.addEventListener('pointercancel', endDrag);
}

$('[data-spin-left]')?.addEventListener('click', () => {
  studioSection?.classList.add('is-spun');
  gsap.to(demo, { orbitY: demo.orbitY - PI / 3, duration: reducedMode ? 0 : 0.65, ease: 'power2.out' });
});
$('[data-spin-right]')?.addEventListener('click', () => {
  studioSection?.classList.add('is-spun');
  gsap.to(demo, { orbitY: demo.orbitY + PI / 3, duration: reducedMode ? 0 : 0.65, ease: 'power2.out' });
});
$('[data-spin-reset]')?.addEventListener('click', () => {
  gsap.to(demo, { orbitY: 0, orbitX: 0, duration: reducedMode ? 0 : 0.65, ease: 'power2.out' });
});

/* ---------- Конфигуратор покупки ---------- */

const CUR_META = {
  usd: { label: 'США', fmt: (v) => `$${num(v)}` },
  cad: { label: 'Канада', fmt: (v) => `C$${num(v)}` },
  eur: { label: 'Евросоюз', fmt: (v) => `€${num(v)}` },
  sek: { label: 'Швеция', fmt: (v) => `${num(v)}\u00A0kr` },
};

const buyState = { cur: 'usd', mem: '12/256' };
const curGrp = $('[data-cur]');
const memGrp = $('[data-mem]');
const totalK = $('[data-total-k]');
const totalEl = $('[data-total]');
const totalHex = $('[data-total-hex]');

function updatePrice() {
  const btn = memGrp?.querySelector(`[data-value="${buyState.mem}"]`);
  if (!btn) return;
  const val = Number(btn.dataset[buyState.cur] || btn.dataset.usd);
  const usd = Number(btn.dataset.usd);
  const meta = CUR_META[buyState.cur] || CUR_META.usd;
  if (totalK) totalK.textContent = `Итого · ${meta.label}`;
  if (totalEl) totalEl.textContent = meta.fmt(val);
  if (totalHex) totalHex.textContent = `Fyr пишет: 0x${usd.toString(16).toUpperCase()}\u00A0$`;
}

if (curGrp) initRadioGroup(curGrp, (v) => { buyState.cur = v; syncRadio(curGrp, v); updatePrice(); });
if (memGrp) initRadioGroup(memGrp, (v) => { buyState.mem = v; syncRadio(memGrp, v); updatePrice(); });
updatePrice();

$('[data-buy]')?.addEventListener('click', () => {
  const col = X7_COLORS[demo.color]?.label || 'Графит';
  toast(`OY 0X7 · ${buyState.mem}\u00A0ГБ · ${col} — это концепт, телефон не\u00A0продаётся.`);
});

/* ---------- Плавная прокрутка, ревил, загрузка ---------- */

const smooth = createSmoothScroll({ gsap, ScrollTrigger, Lenis, reduceMQ });
for (const a of $$('a[href^="#"]')) {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href').slice(1);
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    smooth.scrollTo(target);
  });
}

const reveals = $$('[data-reveal]');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }
  }, { threshold: 0.16, rootMargin: '0px 0px -6% 0px' });
  reveals.forEach((el) => io.observe(el));
} else {
  reveals.forEach((el) => el.classList.add('is-in'));
}

function applyReduced() {
  reducedMode = reduceMQ.matches;
  stage?.setReduced(reducedMode);
  if (reducedMode) smooth.disable();
  else smooth.enable();
}
applyReduced();
reduceMQ.addEventListener?.('change', applyReduced);

const savedColor = store.get('oy-x7-color');
setColor(X7_COLORS[savedColor] ? savedColor : 'graphite', { save: false, instant: true });

function tick(now) {
  detectChapter();
  if (stage) {
    stage.setTarget(computePose(now));
    updateCameraCallouts();
  }
}
gsap.ticker.add((t) => tick(t * 1000));

window.addEventListener('resize', () => {
  poses = makePoses(window.innerWidth <= 900, window.innerHeight <= 780);
  measureLayout();
});

document.addEventListener('visibilitychange', () => {
  stage?.setActive(stageVisible && !document.hidden);
});

const loader = $('#loader');
function finishBoot() {
  const elapsed = performance.now() - bootTime;
  const wait = reducedMode ? 0 : Math.max(0, 320 - elapsed);
  setTimeout(() => {
    loader?.classList.add('is-done');
    root.classList.add('is-entered');
    if (reducedMode) {
      introState.p = 1;
      introState.alpha = 1;
      introState.active = false;
      stage?.snap();
    } else {
      gsap.to(introState, {
        p: 1, alpha: 1, duration: 1.15, ease: 'power3.out',
        onComplete: () => { introState.active = false; },
      });
    }
    measureLayout();
  }, wait);
}

if (stage) stage.ready.then(finishBoot, finishBoot);
else finishBoot();
