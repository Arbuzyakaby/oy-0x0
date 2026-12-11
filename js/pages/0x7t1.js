/* =========================================================================
   OY 0X7T1 & OY 0X7T1 Air — интерактивная страница дуэта планшетов (лето 2038).
   10 глав, единая 3D-сцена WebGL с двумя планшетами и 2 комплектными чехлами,
   переключение фокуса (Дуэт / 0X7T1 / Air), живое сравнение 0.5–120 Гц на canvas,
   тест 90 см ИК-сканера сетчатки и сапфирового отпечатка, плато камер Xiaomi 14
   против плоской спинки Air, бенчмарки GP50 Large (x86-64) vs GP45 Max (ARM),
   студия 360° со стилусом, OY KeyCover Pro, Love Gen 7 и конфигуратором.
   ========================================================================= */

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createStage } from '../core/stage.js';
import { createOY0X7T1, T1_PRO_COLORS, T1_AIR_COLORS } from '../models/oy0x7t1.js';
import { PRODUCTS } from '../data/products.js';
import { $, $$, clamp01, createToast, store } from '../core/ui.js';
import { createSmoothScroll } from '../core/scroll.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

const root = document.documentElement;
const params = new URLSearchParams(location.search);
const forceFallback = params.has('fallback');
const toast = createToast($('#toast'), gsap);
const PI = Math.PI;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => { const c = clamp01(t); return c * c * (3 - 2 * c); };
const num = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
const bootTime = performance.now();

const PRO_PRODUCT = PRODUCTS['0x7t1'];
const AIR_PRODUCT = PRODUCTS['0x7t1air'];

/* ---------- 3D ---------- */

const canvas = $('#stage');
let stage = null;
try {
  stage = createStage(
    canvas,
    (ctx) => createOY0X7T1({ ...ctx, forceFallback }),
    { forceFallback },
  );
} catch (err) {
  console.warn('[OY] WebGL недоступен, 3D отключено.', err);
  if (canvas) canvas.style.display = 'none';
}

/* ---------- Состояние ---------- */

const initialFocus = /^(duo|pro|air)$/.test(root.dataset.focus || '') ? root.dataset.focus : 'duo';
const savedPro = store.get('oy-x7t1-color-pro') || root.dataset.colorPro || PRO_PRODUCT.defaultColor;
const savedAir = store.get('oy-x7t1-color-air') || root.dataset.colorAir || AIR_PRODUCT.defaultColor;

const demo = {
  focus: initialFocus,
  colorPro: T1_PRO_COLORS[savedPro] ? savedPro : 'graphite',
  colorAir: T1_AIR_COLORS[savedAir] ? savedAir : 'mist',
  duoView: 'front',       // front | back | profile
  hz: 120,                // 0.5 | 60 | 120
  retinaCm: 55,           // 15..90
  fpVerified: false,
  backMode: 'pro',        // pro | air
  bench: 'cpu',           // cpu | gpu | npu | x86
  bundle: 'pro-kb',       // pro-kb | pro-folio | air
  studioModel: 'pro',     // pro | air
  studioKb: false,        // OY KeyCover Pro в 360° студии
  studioShowPrivacy: false,
  stylusLift: 0,          // 0 | 1
  swPos: 0,               // 1 | 0 | -1
  orbitY: 0,
  orbitX: 0,
  dragging: false,
};

const introState = { p: 0, alpha: 0, active: true };

const CHAPTERS = ['hero', 'duo', 'display', 'biometrics', 'cameras', 'silicon', 'bundle', 'studio', 'compare-mini', 'buy'];
const sections = Object.fromEntries(CHAPTERS.map((id) => [id, document.getElementById(id)]));
const railLinks = $$('.t-rail a');
let current = 'hero';
let reducedMode = false;

/* ---------- Утилиты UI ---------- */

function setBtnActive(btn, active) {
  btn.classList.toggle('is-active', active);
  if (btn.getAttribute('role') === 'tab') {
    btn.setAttribute('aria-selected', String(active));
    btn.tabIndex = active ? 0 : -1;
  } else if (btn.getAttribute('role') === 'radio') {
    btn.setAttribute('aria-checked', String(active));
    btn.tabIndex = active ? 0 : -1;
  } else {
    btn.setAttribute('aria-pressed', String(active));
  }
}

function bindButtonGroup(buttons, getVal, onSelect, { focusTabMode = false } = {}) {
  const list = Array.from(buttons);
  if (!list.length) return;
  list.forEach((btn) => {
    btn.addEventListener('click', () => onSelect(getVal(btn), btn));
    btn.addEventListener('keydown', (e) => {
      const i = list.indexOf(btn);
      if (i < 0) return;
      let n = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % list.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + list.length) % list.length;
      else if (e.key === 'Home') n = 0;
      else if (e.key === 'End') n = list.length - 1;
      if (n < 0) return;
      e.preventDefault();
      onSelect(getVal(list[n]), list[n]);
      if (focusTabMode || list[n].tabIndex === 0 || list[n].tabIndex >= 0) list[n].focus();
    });
  });
}

/* ---------- Фокус дуэта (Дуэт / 0X7T1 / Air) ---------- */

const focusBtns = $$('[data-focus-btn]');

function setFocus(focus) {
  if (!/^(duo|pro|air)$/.test(focus)) return;
  demo.focus = focus;
  root.dataset.focus = focus;
  focusBtns.forEach((btn) => setBtnActive(btn, btn.dataset.focusBtn === focus));
  syncEffectiveStageMode();
}

bindButtonGroup(focusBtns, (b) => b.dataset.focusBtn, (val) => setFocus(val), { focusTabMode: true });

/* ---------- Экран 3D-планшетов ---------- */

let lastScreenKey = '';
function updateScreen(force = false) {
  if (!stage) return;
  let mode = 'lock';
  if (current === 'hero' || current === 'duo') mode = 'desktop';
  else if (current === 'display') mode = 'hz';
  else if (current === 'biometrics') mode = 'retina';
  else if (current === 'silicon' || current === 'bundle') mode = 'desktop';
  else if (current === 'studio' && (demo.swPos !== 0 || demo.studioShowPrivacy)) mode = 'privacy';

  const extra = {
    hz: demo.hz,
    retinaCm: demo.retinaCm,
    swPos: demo.swPos,
  };
  const key = `${mode}|${demo.colorPro}|${demo.colorAir}|${JSON.stringify(extra)}`;
  if (key === lastScreenKey && !force) return;
  lastScreenKey = key;
  stage.setScreen(mode, extra);
}

/* ---------- Эффективное состояние 3D-сцены по главам ---------- */

function effectiveStageConfig() {
  if (current === 'cameras') {
    return { focus: demo.backMode, duoView: 'back', casesMode: 'none' };
  }
  if (current === 'bundle') {
    if (demo.bundle === 'pro-kb') return { focus: 'pro', duoView: 'front', casesMode: 'keyboard' };
    if (demo.bundle === 'pro-folio') return { focus: 'pro', duoView: 'front', casesMode: 'folio' };
    return { focus: 'air', duoView: 'front', casesMode: 'none' };
  }
  if (current === 'studio') {
    if (demo.studioModel === 'pro' && demo.studioKb) {
      return { focus: 'pro', duoView: 'front', casesMode: 'keyboard' };
    }
    return { focus: demo.focus, duoView: demo.duoView, casesMode: 'none' };
  }
  if (current === 'buy') {
    return { focus: buy.model, duoView: 'front', casesMode: 'none' };
  }
  return { focus: demo.focus, duoView: demo.duoView, casesMode: 'none' };
}

function syncEffectiveStageMode() {
  if (stage) {
    const cfg = effectiveStageConfig();
    stage.setFocus(cfg.focus);
    stage.setDuoView(cfg.duoView);
    stage.setCasesMode(cfg.casesMode);
  }
  refreshPoses();
}

/* ---------- Позы 3D-сцены (кешируются при resize / смене режима) ---------- */

const BASE = { x: 0, y: 0, fx: 0, fy: 0, fz: 0, rx: 0, ry: 0, rz: 0, s: 1, dist: 10.6, float: 1, spin: 0, stylusLift: 0, swPos: 0, screen: 1 };

function makePoses(vw, vh) {
  const mobile = vw <= 900;
  const shortH = vh <= 780;
  const isDuo = effectiveStageConfig().focus === 'duo';
  const aspect = vw / Math.max(1, vh);
  const aspectScale = !mobile ? Math.max(1, 1.56 / aspect) : 1;
  const duoDist = (solo, duo) => (isDuo ? duo : solo) * aspectScale;

  const P = {
    intro: { x: 0.36, y: -0.06, rx: 0.14, ry: -0.42, rz: -0.04, dist: duoDist(10.6, 17.0), float: 0 },
    hero: { x: 0.36, y: 0.0, rx: 0.05, ry: -0.22, rz: 0.01, dist: duoDist(shortH ? 10.2 : 9.2, shortH ? 16.4 : 15.2), float: 1 },
    duo: {
      x: 0.0, y: 0.18, rx: 0.04, ry: demo.duoView === 'profile' ? 0.06 : -0.10, rz: 0,
      dist: demo.duoView === 'profile' ? (isDuo ? 9.6 * aspectScale : 7.6 * aspectScale) : duoDist(shortH ? 8.8 : 8.0, shortH ? 14.8 : 13.6),
      float: 0.5,
    },
    display: { x: -0.36, y: 0.0, rx: 0.03, ry: 0.18, rz: 0, dist: duoDist(shortH ? 9.8 : 8.8, shortH ? 16.0 : 14.8), float: 0.4 },
    biometrics: {
      x: 0.36, y: -0.02,
      fx: isDuo ? -0.95 : 0, fy: 0.42, fz: 0,
      rx: 0.05, ry: -0.14, rz: 0,
      dist: duoDist(shortH ? 7.8 : 7.0, shortH ? 11.4 : 10.4),
      float: 0.25,
    },
    cameras: demo.backMode === 'pro'
      ? { x: -0.36, y: 0.02, fx: 0, fy: 0.04, fz: 0, rx: 0.06, ry: 0.22, rz: 0, dist: (shortH ? 8.2 : 7.4) * aspectScale, float: 0.2 }
      : { x: -0.36, y: 0.02, fx: 0, fy: 0.02, fz: 0, rx: -0.06, ry: 0.26, rz: 0, dist: (shortH ? 8.8 : 8.0) * aspectScale, float: 0.35 },
    silicon: { x: 0.36, y: 0.0, rx: -0.08, ry: -0.26, rz: 0.02, dist: duoDist(shortH ? 10.0 : 9.0, shortH ? 16.2 : 15.0), float: 0.6 },
    bundle: {
      x: -0.38, y: 0.0, fx: 0, fy: 0.04, fz: 0,
      rx: demo.bundle === 'air' ? 0.06 : 0.20,
      ry: demo.bundle === 'pro-folio' ? 0.32 : -0.30,
      rz: 0,
      dist: (demo.bundle === 'air' ? (shortH ? 9.2 : 8.4) : (shortH ? 10.4 : 9.6)) * aspectScale,
      float: 0.3,
    },
    studio: {
      x: 0.36, y: 0.02,
      rx: demo.studioKb && demo.studioModel === 'pro' ? 0.20 : 0.06,
      ry: -0.24,
      rz: 0,
      dist: demo.studioKb && demo.studioModel === 'pro' ? (shortH ? 10.2 : 9.4) * aspectScale : duoDist(shortH ? 10.0 : 9.0, shortH ? 16.4 : 15.2),
      float: 0.35,
    },
    'compare-mini': { x: 0.0, y: 0.0, rx: 0.04, ry: -0.12, rz: 0, dist: duoDist(9.6, 15.4), float: 0.2 },
    buy: { x: -0.38, y: 0.0, rx: 0.05, ry: 0.24, rz: 0.01, dist: (shortH ? 9.8 : 8.8) * aspectScale, float: 0.55 },
  };

  if (mobile) {
    Object.assign(P.intro, { x: 0, y: 0.36, dist: duoDist(10.6, 16.2) });
    Object.assign(P.hero, { x: 0, y: 0.42, dist: duoDist(9.4, 15.0) });
    Object.assign(P.duo, { x: 0, y: 0.42, dist: demo.duoView === 'profile' ? 9.6 : duoDist(9.2, 14.8) });
    Object.assign(P.display, { x: 0, y: 0.40, dist: duoDist(9.0, 14.6) });
    Object.assign(P.biometrics, { x: 0, y: 0.42, dist: duoDist(7.4, 11.0) });
    Object.assign(P.cameras, { x: 0, y: 0.44, dist: demo.backMode === 'pro' ? 7.6 : 8.8 });
    Object.assign(P.silicon, { x: 0, y: 0.42, dist: duoDist(9.2, 14.8) });
    Object.assign(P.bundle, { x: 0, y: 0.40, dist: demo.bundle === 'air' ? 8.8 : 9.8 });
    Object.assign(P.studio, { x: 0, y: 0.36, dist: demo.studioKb && demo.studioModel === 'pro' ? 9.8 : duoDist(9.8, 15.2) });
    Object.assign(P['compare-mini'], { x: 0, y: 0.42, dist: duoDist(9.6, 15.0) });
    Object.assign(P.buy, { x: 0, y: 0.46, dist: 9.4 });
  }
  return Object.fromEntries(Object.entries(P).map(([k, v]) => [k, { ...BASE, ...v }]));
}

let poses = {};
let poseList = [];
let centers = [];
let sectionBounds = {};
let studioTop = 0, studioH = 1;
let cmpTop = 0, cmpH = 1;
let footerTop = 0;
const footerEl = $('.site-footer');

function refreshPoses() {
  poses = makePoses(window.innerWidth, window.innerHeight);
  poseList = CHAPTERS.map((c) => poses[c]);
}

function measureLayout() {
  const h = window.innerHeight || 1;
  refreshPoses();
  sectionBounds = {};
  centers = CHAPTERS.map((id) => {
    const el = sections[id];
    if (!el) return 0;
    const top = el.offsetTop;
    const height = el.offsetHeight || h;
    sectionBounds[id] = { top, height };
    return top + height * 0.5 - h * 0.5;
  });
  if (sections.studio) {
    studioTop = sections.studio.offsetTop;
    studioH = sections.studio.offsetHeight || h;
  }
  if (sections['compare-mini']) {
    cmpTop = sections['compare-mini'].offsetTop;
    cmpH = sections['compare-mini'].offsetHeight || h;
  }
  footerTop = footerEl ? footerEl.offsetTop : Infinity;
}

function blend(a, b, t) {
  const k = ease(t);
  const out = {};
  for (const key in a) out[key] = lerp(a[key], b[key], k);
  return out;
}

function detectChapter() {
  const midY = window.scrollY + window.innerHeight * 0.48;
  let id = CHAPTERS[0];
  for (const c of CHAPTERS) {
    const b = sectionBounds[c];
    if (b && b.top <= midY) id = c;
  }
  if (id === current) return;
  current = id;
  if (id !== 'studio') demo.studioShowPrivacy = false;
  railLinks.forEach((a) => {
    if (a.getAttribute('href') === `#${id}`) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  });
  syncEffectiveStageMode();
  updateScreen();
}

const wrapAngle = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
let stageVisible = true;

function computePose() {
  const y = window.scrollY;
  const h = window.innerHeight || 1;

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

  pose.stylusLift = current === 'studio' ? demo.stylusLift : 0;
  pose.swPos = demo.swPos;

  // В секции сравнения мягко уводим 3D в 0, чтобы таблица была кристально чистой
  let cmpFade = 1;
  if (sections['compare-mini']) {
    const viewTop = y, viewBot = y + h;
    const overlap = Math.max(0, Math.min(cmpTop + cmpH, viewBot) - Math.max(cmpTop, viewTop)) / Math.max(1, Math.min(cmpH, h));
    cmpFade = 1 - clamp01((overlap - 0.12) / 0.32);
  }

  const footerFade = footerEl ? clamp01(((footerTop - y) - h * 0.35) / (h * 0.55)) : 1;
  const finalAlpha = footerFade * introState.alpha * cmpFade;
  if (canvas) canvas.style.opacity = String(finalAlpha);
  const vis = footerFade > 0.01;
  if (vis !== stageVisible) {
    stageVisible = vis;
    stage?.setActive(vis && !document.hidden);
  }
  return pose;
}

/* ---------- #duo: ракурсы пары ---------- */

const duoViewBtns = $$('[data-duo-view]');
function setDuoView(view) {
  if (!/^(front|back|profile)$/.test(view)) return;
  demo.duoView = view;
  duoViewBtns.forEach((b) => setBtnActive(b, b.dataset.duoView === view));
  syncEffectiveStageMode();
}
bindButtonGroup(duoViewBtns, (b) => b.dataset.duoView, setDuoView);

/* ---------- #display: живая 2D-демонстрация 0.5–120 Гц (#hz-canvas) ---------- */

const hzBtns = $$('[data-hz-btn]');
const hzCanvas = $('#hz-canvas');
const hzReadout = $('#hz-readout');

const HZ_META = {
  '0.5': '0.5\u00A0Гц · 2000\u00A0мс · режим Always-On (0,4\u00A0Вт) — экран обновляется раз в\u00A02\u00A0секунды',
  '60': '60\u00A0Гц · 16,7\u00A0мс · стандартный IPS 11,0″ на\u00A00X7T1\u00A0Air (1,9\u00A0Вт)',
  '120': '120\u00A0Гц · 8,3\u00A0мс · Tandem OLED 12,4″ (2880×1800, 1800\u00A0нит, рамки 4,4\u00A0мм, 2,6\u00A0Вт)',
};

function setHz(val) {
  const key = String(val);
  if (!HZ_META[key]) return;
  demo.hz = Number(val);
  hzBtns.forEach((b) => setBtnActive(b, b.dataset.hzBtn === key));
  if (hzReadout) hzReadout.textContent = HZ_META[key];
  updateScreen(true);
  drawHzDemo(performance.now());
}
bindButtonGroup(hzBtns, (b) => b.dataset.hzBtn, setHz);

let hzStep60 = 0;
let hzStep120 = 0;
let hzStepAod = 0;
let hzLast60 = 0;
let hzLast120 = 0;
let hzLastAod = 0;

function drawHzDemo(now) {
  if (!hzCanvas) return;
  const g = hzCanvas.getContext('2d');
  if (!g) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = hzCanvas.clientWidth || 560;
  const cssH = hzCanvas.clientHeight || 160;
  if (hzCanvas.width !== Math.round(cssW * dpr) || hzCanvas.height !== Math.round(cssH * dpr)) {
    hzCanvas.width = Math.round(cssW * dpr);
    hzCanvas.height = Math.round(cssH * dpr);
  }

  g.save();
  g.scale(dpr, dpr);
  g.clearRect(0, 0, cssW, cssH);

  g.fillStyle = '#0B0E14';
  g.fillRect(0, 0, cssW, cssH);

  if (!reducedMode) {
    if (now - hzLastAod >= 1500) { hzLastAod = now; hzStepAod = now * 0.00055; }
    if (now - hzLast60 >= 85) { hzLast60 = now; hzStep60 = now * 0.00055; }
    if (now - hzLast120 >= 16) { hzLast120 = now; hzStep120 = now * 0.00055; }
  } else {
    hzStepAod = 0.6;
    hzStep60 = 1.4;
    hzStep120 = 2.1;
  }

  const lanes = [
    { key: 0.5, label: '0.5 Гц · AOD', power: '0,4 Вт', phase: hzStepAod, col: '#6EA0FF', ms: '2000 мс' },
    { key: 60, label: '60 Гц · Air', power: '1,9 Вт', phase: hzStep60, col: '#8FB7DB', ms: '16,7 мс' },
    { key: 120, label: '120 Гц · 0X7T1', power: '2,6 Вт', phase: hzStep120, col: '#E8A24A', ms: '8,3 мс' },
  ];

  const padX = 12;
  const padY = 10;
  const gapY = 6;
  const laneH = (cssH - padY * 2 - gapY * 2) / 3;
  const trackX = Math.min(140, cssW * 0.28);
  const trackW = Math.max(60, cssW - trackX - 68);

  lanes.forEach((ln, idx) => {
    const y0 = padY + idx * (laneH + gapY);
    const active = Math.abs(demo.hz - ln.key) < 0.05;
    g.fillStyle = active ? 'rgba(255,255,255,.09)' : 'rgba(255,255,255,.03)';
    g.beginPath();
    if (g.roundRect) g.roundRect(padX, y0, cssW - padX * 2, laneH, 8);
    else g.rect(padX, y0, cssW - padX * 2, laneH);
    g.fill();

    if (active) {
      g.strokeStyle = ln.col;
      g.lineWidth = 1.4;
      g.stroke();
    }

    const cy = y0 + laneH / 2;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
    g.fillStyle = active ? '#F4F6FA' : 'rgba(244,246,250,.60)';
    g.fillText(ln.label, padX + 10, cy - 6);
    g.font = '500 9.5px "JetBrains Mono", ui-monospace, monospace';
    g.fillStyle = active ? ln.col : 'rgba(244,246,250,.40)';
    g.fillText(ln.ms, padX + 10, cy + 7);

    g.strokeStyle = 'rgba(255,255,255,.12)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(trackX, cy);
    g.lineTo(trackX + trackW, cy);
    g.stroke();

    const u = 0.5 + 0.5 * Math.sin(ln.phase);
    const px = trackX + u * trackW;
    g.fillStyle = ln.col;
    g.globalAlpha = active ? 1 : 0.45;
    g.beginPath();
    g.arc(px, cy, active ? 6 : 4.5, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;

    g.textAlign = 'right';
    g.font = '500 10.5px "JetBrains Mono", ui-monospace, monospace';
    g.fillStyle = active ? '#F4F6FA' : 'rgba(244,246,250,.48)';
    g.fillText(ln.power, cssW - padX - 10, cy);
  });

  g.restore();
}

/* ---------- #biometrics: ИК-сканер сетчатки 90 см + сапфировый отпечаток ---------- */

const retinaInput = $('#retina-dist');
const retinaCmEl = $('#retina-cm');
const retinaStatusEl = $('#retina-status');
const fpBtn = $('#fp-test');
const fpStatusEl = $('#fp-status');

function syncRetinaUI() {
  const cm = Math.round(Number(retinaInput?.value ?? demo.retinaCm));
  demo.retinaCm = cm;
  if (retinaCmEl) retinaCmEl.textContent = `${cm}\u00A0см`;
  if (retinaStatusEl) {
    if (demo.swPos === -1) {
      retinaStatusEl.textContent = 'ИК-сканер сетчатки обесточен переключателем («Тишина»)';
      retinaStatusEl.dataset.state = 'locked';
    } else if (cm <= 35) {
      retinaStatusEl.textContent = 'Ближняя дистанция · мгновенный захват (~80\u00A0мс) · Love Gen 7 Max';
      retinaStatusEl.dataset.state = 'ok';
    } else if (cm <= 70) {
      retinaStatusEl.textContent = 'Захват сетчатки уверенный · Love Gen 7 Max подтверждён';
      retinaStatusEl.dataset.state = 'ok';
    } else if (cm <= 90) {
      retinaStatusEl.textContent = 'Дальний предел 90\u00A0см · считывание со\u00A0стола без\u00A0наклона к\u00A0экрану';
      retinaStatusEl.dataset.state = 'ok';
    } else {
      retinaStatusEl.textContent = 'Слишком далеко (> 90\u00A0см) · приблизьте планшет';
      retinaStatusEl.dataset.state = 'warn';
    }
  }
  updateScreen(true);
}

if (retinaInput) {
  retinaInput.addEventListener('input', syncRetinaUI);
  retinaInput.addEventListener('change', syncRetinaUI);
}

let fpTimer = 0;
if (fpBtn) {
  fpBtn.addEventListener('click', () => {
    clearTimeout(fpTimer);
    if (fpStatusEl) {
      fpStatusEl.textContent = 'Сканирование сапфирового датчика в\u00A0кнопке питания…';
      fpStatusEl.dataset.state = 'scanning';
      fpStatusEl.classList.remove('is-verified');
    }
    const done = () => {
      demo.fpVerified = true;
      if (fpStatusEl) {
        fpStatusEl.textContent = 'Отпечаток подтверждён · сапфир в\u00A0кнопке питания · 0,18\u00A0с';
        fpStatusEl.dataset.state = 'ok';
        fpStatusEl.classList.add('is-verified');
      }
    };
    if (reducedMode) done();
    else fpTimer = setTimeout(done, 420);
  });
}

/* ---------- #cameras: плато камер Xiaomi 14 vs ровная спинка Air ---------- */

const backBtns = $$('[data-back-mode]');
const backCaption = $('#back-caption');

const BACK_CAPTIONS = {
  pro: 'OY 0X7T1: тройной массив 50+50+50\u00A0Мп и\u00A0датчик глубины dToF/LiDAR на\u00A0ступенчатом квадратном плато в\u00A0стиле Xiaomi\u00A014 + 5\u00A0золотых pogo-контактов.',
  air: 'OY 0X7T1 Air: сзади нет никакой камеры — идеально ровная монолитная спинка из\u00A0анодированного алюминия, которая не\u00A0качается на\u00A0столе.',
};

function setBackMode(mode) {
  if (mode !== 'pro' && mode !== 'air') return;
  demo.backMode = mode;
  backBtns.forEach((b) => setBtnActive(b, b.dataset.backMode === mode));
  if (backCaption) backCaption.textContent = BACK_CAPTIONS[mode];
  syncEffectiveStageMode();
}
bindButtonGroup(backBtns, (b) => b.dataset.backMode, setBackMode);

/* ---------- #silicon: бенчмарки GP50 Large (x86-64) vs GP45 Max (ARM) ---------- */

const benchBtns = $$('[data-bench]');
const benchBarPro = $('[data-bar="pro"]');
const benchBarAir = $('[data-bar="air"]');
const benchProVal = $('#bench-pro-val');
const benchAirVal = $('#bench-air-val');
const benchNote = $('#bench-note');

const BENCH_DATA = {
  cpu: {
    pro: ['16 ядер · до 4,7 ГГц', 100],
    air: ['10 ядер ARM', 64],
    note: 'Многопоточный CPU: GP50\u00A0Large (16\u00A0ядер x86-64 до\u00A04,7\u00A0ГГц) опережает GP45\u00A0Max (10\u00A0ядер ARM) без\u00A0трансляции.',
  },
  gpu: {
    pro: ['GP-X 24 CU', 100],
    air: ['12 ядер GPU', 50],
    note: 'Графика: 24\u00A0вычислительных блока GP-X и\u00A0вывод 120\u00A0Гц на\u00A00X7T1 против 12\u00A0ядер GPU на\u00A00X7T1\u00A0Air.',
  },
  npu: {
    pro: ['220 TOPS', 100],
    air: ['110 TOPS', 50],
    note: 'Локальный ИИ: 220\u00A0TOPS для\u00A0офлайн-моделей и\u00A03D-реконструкции на\u00A00X7T1 против 110\u00A0TOPS на\u00A0Air.',
  },
  x86: {
    pro: ['100% Native', 100],
    air: ['Эмуляция (38%)', 38],
    note: 'Нативный x86-64 и\u00A0LPDDR6X (136\u00A0ГБ/с): 0X7T1 исполняет десктопные среды напрямую; Air на\u00A0ARM (LPDDR5X) использует слой совместимости.',
  },
};

function setBench(key) {
  const d = BENCH_DATA[key];
  if (!d) return;
  demo.bench = key;
  benchBtns.forEach((b) => setBtnActive(b, b.dataset.bench === key));
  if (benchBarPro) {
    benchBarPro.style.setProperty('--w', `${d.pro[1]}%`);
    benchBarPro.style.width = `${d.pro[1]}%`;
  }
  if (benchBarAir) {
    benchBarAir.style.setProperty('--w', `${d.air[1]}%`);
    benchBarAir.style.width = `${d.air[1]}%`;
  }
  if (benchProVal) benchProVal.textContent = d.pro[0];
  if (benchAirVal) benchAirVal.textContent = d.air[0];
  if (benchNote) benchNote.textContent = d.note;
}
bindButtonGroup(benchBtns, (b) => b.dataset.bench, setBench);

/* ---------- #bundle: комплектация и чехлы ---------- */

const bundleBtns = $$('[data-bundle]');
const bundleList = $('#bundle-list');

const BUNDLE_DATA = {
  'pro-kb': [
    'Планшет OY 0X7T1 (12,4″ Tandem OLED 2880×1800, GP50 Large x86-64)',
    'Чехол-клавиатура OY KeyCover Pro со стеклянным трекпадом и 5 pogo-контактами (в комплекте)',
    'Стилус OY 0Pen (8192 уровней) с магнитной зарядкой на верхней грани (в комплекте)',
    'Лёгкий чехол-подставка OY Folio Lite тоже лежит в той же коробке',
  ],
  'pro-folio': [
    'Планшет OY 0X7T1 (12,4″ Tandem OLED 1800 нит, Love Gen 7 Max)',
    'Лёгкий чехол-подставка OY Folio Lite без клавиатуры (второй комплектный чехол)',
    'Чехол-клавиатура OY KeyCover Pro с трекпадом также в комплекте',
    'Стилус OY 0Pen (8192 уровней) + кабель USB4 и блок питания 65 Вт',
  ],
  air: [
    'Планшет OY 0X7T1 Air (11,0″ 60 Гц IPS, ровная спинка без камер)',
    'Стилус OY 0Pen Air (4096 уровней) с магнитным креплением (в комплекте)',
    'Кабель USB-C и адаптер питания 35 Вт',
    'Дополнительные чехлы для Air приобретаются отдельно',
  ],
};

function setBundle(key) {
  if (!BUNDLE_DATA[key]) return;
  demo.bundle = key;
  bundleBtns.forEach((b) => setBtnActive(b, b.dataset.bundle === key));
  if (bundleList) {
    bundleList.innerHTML = BUNDLE_DATA[key].map((txt) => `<li><span>${txt}</span></li>`).join('');
  }
  syncEffectiveStageMode();
}
bindButtonGroup(bundleBtns, (b) => b.dataset.bundle, setBundle);

/* ---------- #studio: цвета, стилус, чехол, рубильник и 360° осмотр ---------- */

const studioModelBtns = $$('[data-studio-model]');
const studioSwatches = $$('#studio [data-color-swatch]');
const stylusToggleBtn = $('#stylus-toggle');
const caseToggleBtn = $('#case-toggle');
const switchToggleBtn = $('#switch-toggle');
const studioPad = $('#studio-pad');
const studioNote = $('#studio-note');
const studioSection = $('#studio');

const PRO_NOTES = {
  graphite: 'OY 0X7T1 · Графит · тёмное матовое стекло с титановой кромкой плато камер.',
  titan: 'OY 0X7T1 · Титан · светлый тёплый металлик с контрастным островом.',
  indigo: 'OY 0X7T1 · Индиго · глубокий холодный синий без глянца.',
  moss: 'OY 0X7T1 · Мох · сдержанный хвойно-оливковый с медным акцентом.',
};

const AIR_NOTES = {
  mist: 'OY 0X7T1 Air · Туманный синий · цельный анодированный алюминий и OY 0Pen Air.',
  chalk: 'OY 0X7T1 Air · Мел · тёплый светло-каменный алюминий с красным переключателем.',
  sage: 'OY 0X7T1 Air · Шалфей · спокойный приглушённый зелёный алюминий.',
  graphite: 'OY 0X7T1 Air · Графит · строгий тёмно-серый анодированный корпус.',
};

const SW_NOTES = {
  0: 'Переключатель приватности (Love Gen 7): все цепи замкнуты.',
  1: 'Переключатель приватности (+1): микрофоны обесточены на плате.',
  '-1': 'Переключатель приватности (-1 · «Тишина»): камеры, ИК-сетчатка и микрофоны обесточены физически.',
};

function setProColor(id, { save = true, instant = false } = {}) {
  if (!T1_PRO_COLORS[id]) return;
  demo.colorPro = id;
  root.dataset.colorPro = id;
  stage?.setProColor(id, instant);
  if (save) store.set('oy-x7t1-color-pro', id);
  syncStudioSwatches();
  syncBuySwatches();
  updateBuyUI();
  updateScreen(true);
}

function setAirColor(id, { save = true, instant = false } = {}) {
  if (!T1_AIR_COLORS[id]) return;
  demo.colorAir = id;
  root.dataset.colorAir = id;
  stage?.setAirColor(id, instant);
  if (save) store.set('oy-x7t1-color-air', id);
  syncStudioSwatches();
  syncBuySwatches();
  updateBuyUI();
  updateScreen(true);
}

function applyPaletteToSwatches(btns, product, palette, activeKey) {
  const keys = Object.keys(product.colors);
  btns.forEach((btn, idx) => {
    const key = keys[idx];
    if (!key) { btn.hidden = true; return; }
    const label = product.colors[key];
    const hex = `#${palette[key].back.toString(16).padStart(6, '0')}`;
    btn.hidden = false;
    btn.dataset.colorSwatch = key;
    btn.setAttribute('aria-label', label);
    btn.title = label;
    btn.style.setProperty('--sw', hex);
    const labelSpan = btn.querySelector('span');
    if (labelSpan) labelSpan.textContent = label;
    setBtnActive(btn, key === activeKey);
  });
}

function syncStudioSwatches() {
  const isAir = demo.studioModel === 'air';
  const product = isAir ? AIR_PRODUCT : PRO_PRODUCT;
  const palette = isAir ? T1_AIR_COLORS : T1_PRO_COLORS;
  const activeKey = isAir ? demo.colorAir : demo.colorPro;
  applyPaletteToSwatches(studioSwatches, product, palette, activeKey);

  if (caseToggleBtn) {
    caseToggleBtn.disabled = isAir;
    if (isAir && demo.studioKb) demo.studioKb = false;
    setBtnActive(caseToggleBtn, !isAir && demo.studioKb);
  }

  if (studioNote && !demo.studioKb && demo.stylusLift === 0 && demo.swPos === 0) {
    studioNote.textContent = isAir ? AIR_NOTES[demo.colorAir] : PRO_NOTES[demo.colorPro];
  }
}

function setStudioModel(model, { syncFocus = false } = {}) {
  if (model !== 'pro' && model !== 'air') return;
  demo.studioModel = model;
  if (model === 'air') demo.studioKb = false;
  studioModelBtns.forEach((b) => setBtnActive(b, b.dataset.studioModel === model));
  syncStudioSwatches();
  if (syncFocus) setFocus(model);
  else syncEffectiveStageMode();
}
bindButtonGroup(studioModelBtns, (b) => b.dataset.studioModel, (m) => setStudioModel(m, { syncFocus: true }));

bindButtonGroup(
  studioSwatches,
  (b) => b.dataset.colorSwatch,
  (color) => {
    if (demo.studioModel === 'air') setAirColor(color);
    else setProColor(color);
    if (studioNote) {
      studioNote.textContent = demo.studioModel === 'air' ? AIR_NOTES[demo.colorAir] : PRO_NOTES[demo.colorPro];
    }
  },
);

if (stylusToggleBtn) {
  setBtnActive(stylusToggleBtn, demo.stylusLift > 0.5);
  stylusToggleBtn.addEventListener('click', () => {
    demo.studioShowPrivacy = false;
    demo.stylusLift = demo.stylusLift > 0.5 ? 0 : 1;
    setBtnActive(stylusToggleBtn, demo.stylusLift > 0.5);
    if (studioNote) {
      studioNote.textContent = demo.stylusLift > 0.5
        ? 'Стилус OY 0Pen / 0Pen Air поднят над\u00A0верхней магнитной гранью зарядки.'
        : 'Магнитный стилус примагничен к\u00A0верхней грани и\u00A0заряжается.';
    }
    updateScreen(true);
  });
}

if (caseToggleBtn) {
  setBtnActive(caseToggleBtn, demo.studioKb);
  caseToggleBtn.addEventListener('click', () => {
    if (demo.studioModel === 'air') return;
    demo.studioShowPrivacy = false;
    demo.studioKb = !demo.studioKb;
    setBtnActive(caseToggleBtn, demo.studioKb);
    syncEffectiveStageMode();
    if (studioNote) {
      studioNote.textContent = demo.studioKb
        ? 'OY 0X7T1 состыкован с\u00A0комплектным чехлом OY KeyCover Pro по\u00A05\u00A0pogo-контактам.'
        : PRO_NOTES[demo.colorPro];
    }
    updateScreen(true);
  });
}

if (switchToggleBtn) {
  const swCycle = { 0: 1, 1: -1, '-1': 0 };
  setBtnActive(switchToggleBtn, demo.swPos !== 0);
  switchToggleBtn.addEventListener('click', () => {
    demo.studioShowPrivacy = true;
    demo.swPos = swCycle[String(demo.swPos)] ?? 0;
    switchToggleBtn.dataset.swPos = String(demo.swPos);
    setBtnActive(switchToggleBtn, demo.swPos !== 0);
    if (studioNote) studioNote.textContent = SW_NOTES[demo.swPos];
    syncRetinaUI();
    updateScreen(true);
  });
}

let dragStartX = 0, dragStartY = 0, startOrbitY = 0, startOrbitX = 0;
if (studioPad) {
  studioPad.addEventListener('pointerdown', (e) => {
    demo.dragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    startOrbitY = demo.orbitY;
    startOrbitX = demo.orbitX;
    studioPad.setPointerCapture?.(e.pointerId);
    studioSection?.classList.add('is-spun');
  });
  studioPad.addEventListener('pointermove', (e) => {
    if (!demo.dragging) return;
    demo.orbitY = startOrbitY + (e.clientX - dragStartX) * 0.011;
    demo.orbitX = Math.max(-0.55, Math.min(0.55, startOrbitX + (e.clientY - dragStartY) * 0.006));
  });
  const endDrag = () => { demo.dragging = false; };
  studioPad.addEventListener('pointerup', endDrag);
  studioPad.addEventListener('pointercancel', endDrag);

  studioPad.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); demo.orbitY -= 0.28; studioSection?.classList.add('is-spun'); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); demo.orbitY += 0.28; studioSection?.classList.add('is-spun'); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); demo.orbitX = Math.max(-0.55, demo.orbitX - 0.14); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); demo.orbitX = Math.min(0.55, demo.orbitX + 0.14); }
  });
}

/* ---------- #buy: конфигуратор (Single Source of Truth: PRODUCTS) ---------- */

const buy = {
  model: 'pro',      // pro | air
  config: PRO_PRODUCT.configs[0].id,
  conn: 'wifi',      // wifi | 5g
  cur: 'usd',        // usd | eur | cad | sek
};

const buyModelBtns = $$('[data-buy-model]');
const buyConnBtns = $$('[data-buy-conn]');
const buyConfigsEl = $('#buy-configs');
const buyColorsEl = $('#buy-colors');
const buyPriceEl = $('#buy-price');
const buyCurrenciesEl = $('#buy-currencies');
const buySummaryEl = $('#buy-summary');
const buyCtaBtn = $('#buy-cta');

function formatConfigLabel(id) {
  const [ram, sto] = String(id).split('/');
  if (id === '24/1024') return '24\u00A0ГБ / 1\u00A0ТБ';
  return `${ram}\u00A0ГБ / ${sto}\u00A0ГБ`;
}

function formatConfigParts(id) {
  const [ram, sto] = String(id).split('/');
  return {
    storage: sto === '1024' ? '1\u00A0ТБ' : `${sto}\u00A0ГБ`,
    ram: `${ram}\u00A0ГБ`,
  };
}

function syncBuyConfigsInPlace() {
  if (!buyConfigsEl) return;
  const product = buy.model === 'air' ? AIR_PRODUCT : PRO_PRODUCT;
  const list = product.configs;
  if (!list.some((c) => c.id === buy.config)) buy.config = list[0].id;

  const btns = $$('button', buyConfigsEl);
  if (btns.length === list.length) {
    btns.forEach((btn, idx) => {
      const cfg = list[idx];
      const parts = formatConfigParts(cfg.id);
      const active = cfg.id === buy.config;
      btn.dataset.config = cfg.id;
      const bEl = btn.querySelector('b');
      const sEl = btn.querySelector('span');
      if (bEl) bEl.textContent = parts.storage;
      if (sEl) sEl.textContent = `${parts.ram} · $${cfg.usd}`;
      setBtnActive(btn, active);
    });
  } else {
    buyConfigsEl.innerHTML = list.map((cfg) => {
      const parts = formatConfigParts(cfg.id);
      const active = cfg.id === buy.config;
      return `<button type="button" class="t-cfg-btn" aria-pressed="${active}" data-config="${cfg.id}"><b>${parts.storage}</b><span>${parts.ram} · $${cfg.usd}</span></button>`;
    }).join('');
    bindButtonGroup($$('button', buyConfigsEl), (b) => b.dataset.config, selectBuyConfig);
  }
}

function syncBuySwatches() {
  if (!buyColorsEl) return;
  const isAir = buy.model === 'air';
  const product = isAir ? AIR_PRODUCT : PRO_PRODUCT;
  const palette = isAir ? T1_AIR_COLORS : T1_PRO_COLORS;
  const activeKey = isAir ? demo.colorAir : demo.colorPro;
  const btns = $$('[data-color-swatch]', buyColorsEl);
  if (btns.length) {
    applyPaletteToSwatches(btns, product, palette, activeKey);
  } else {
    buyColorsEl.innerHTML = Object.entries(product.colors).map(([key, label]) => {
      const active = key === activeKey;
      const hex = `#${palette[key].back.toString(16).padStart(6, '0')}`;
      return `<button type="button" class="t-swatch" data-color-swatch="${key}" aria-pressed="${active}" style="--sw: ${hex}"><i></i><span>${label}</span></button>`;
    }).join('');
    bindButtonGroup($$('[data-color-swatch]', buyColorsEl), (b) => b.dataset.colorSwatch, selectBuyColor);
  }
}

function computeBuyPrices() {
  const product = buy.model === 'air' ? AIR_PRODUCT : PRO_PRODUCT;
  const cfg = product.configs.find((c) => c.id === buy.config) || product.configs[0];
  const extra = buy.conn === '5g' ? 100 : 0;
  const usd = cfg.usd + extra;
  const eur = cfg.eur + extra;
  const cad = Math.round((usd * 1.36) / 10) * 10 - 1;
  const sek = eur * 10;
  return { usd, eur, cad, sek };
}

function formatPriceInCurrency(prices, cur) {
  if (cur === 'eur') return `€${num(prices.eur)}`;
  if (cur === 'cad') return `C$${num(prices.cad)}`;
  if (cur === 'sek') return `${num(prices.sek)}\u00A0kr`;
  return `$${num(prices.usd)}`;
}

function updateBuyUI() {
  const prices = computeBuyPrices();
  if (buyPriceEl) buyPriceEl.textContent = formatPriceInCurrency(prices, buy.cur);

  if (buyCurrenciesEl) {
    const curBtns = $$('[data-currency], [data-cur]', buyCurrenciesEl);
    curBtns.forEach((b) => setBtnActive(b, (b.dataset.currency || b.dataset.cur) === buy.cur));
  }

  if (buySummaryEl) {
    const product = buy.model === 'air' ? AIR_PRODUCT : PRO_PRODUCT;
    const colLabel = buy.model === 'air'
      ? AIR_PRODUCT.colors[demo.colorAir]
      : PRO_PRODUCT.colors[demo.colorPro];
    const connLabel = buy.conn === '5g' ? 'Wi-Fi 7 + 5G' : 'Wi-Fi 7';
    const kit = buy.model === 'pro'
      ? 'в комплекте OY 0Pen, OY KeyCover Pro и OY Folio Lite'
      : 'в комплекте OY 0Pen Air';
    buySummaryEl.textContent = `${product.name} · ${formatConfigLabel(buy.config)} · ${connLabel} · ${colLabel} · ${kit}`;
  }
}

function selectBuyConfig(cfgId) {
  buy.config = cfgId;
  syncBuyConfigsInPlace();
  updateBuyUI();
}

function selectBuyColor(key) {
  if (buy.model === 'air') setAirColor(key);
  else setProColor(key);
}

function selectBuyCurrency(cur) {
  if (!/^(usd|eur|cad|sek)$/.test(cur)) return;
  buy.cur = cur;
  updateBuyUI();
}

function setBuyModel(model) {
  if (model !== 'pro' && model !== 'air') return;
  buy.model = model;
  buyModelBtns.forEach((b) => setBtnActive(b, b.dataset.buyModel === model));
  syncBuyConfigsInPlace();
  syncBuySwatches();
  updateBuyUI();
  syncEffectiveStageMode();
}

bindButtonGroup(buyModelBtns, (b) => b.dataset.buyModel, setBuyModel);

bindButtonGroup(buyConnBtns, (b) => b.dataset.buyConn, (conn) => {
  if (conn !== 'wifi' && conn !== '5g') return;
  buy.conn = conn;
  buyConnBtns.forEach((b) => setBtnActive(b, b.dataset.buyConn === conn));
  updateBuyUI();
});

if (buyConfigsEl) {
  syncBuyConfigsInPlace();
  bindButtonGroup($$('button', buyConfigsEl), (b) => b.dataset.config, selectBuyConfig);
}

if (buyColorsEl) {
  syncBuySwatches();
  bindButtonGroup($$('[data-color-swatch]', buyColorsEl), (b) => b.dataset.colorSwatch, selectBuyColor);
}

if (buyCurrenciesEl) {
  bindButtonGroup(
    $$('[data-currency], [data-cur]', buyCurrenciesEl),
    (b) => b.dataset.currency || b.dataset.cur,
    selectBuyCurrency,
  );
}

buyCtaBtn?.addEventListener('click', () => {
  const product = buy.model === 'air' ? AIR_PRODUCT : PRO_PRODUCT;
  const col = buy.model === 'air' ? AIR_PRODUCT.colors[demo.colorAir] : PRO_PRODUCT.colors[demo.colorPro];
  const conn = buy.conn === '5g' ? 'Wi-Fi 7 + 5G' : 'Wi-Fi 7';
  const prices = computeBuyPrices();
  const priceStr = formatPriceInCurrency(prices, buy.cur);
  const hexUsd = `0x${prices.usd.toString(16).toUpperCase()}`;
  toast(`${product.name} · ${formatConfigLabel(buy.config)} · ${conn} · ${col} (${priceStr} / ${hexUsd}\u00A0$) — это концепт лета 2038, заказ не\u00A0оформляется.`);
});

/* ---------- Инициализация и deep-link (#air / #pro) ---------- */

function applyHashFocus() {
  if (location.hash === '#air') {
    setFocus('air');
    setStudioModel('air');
    setBuyModel('air');
  } else if (location.hash === '#pro') {
    setFocus('pro');
    setStudioModel('pro');
    setBuyModel('pro');
  }
}

setFocus(demo.focus);
setDuoView(demo.duoView);
setHz(demo.hz);
syncRetinaUI();
setBackMode(demo.backMode);
setBench(demo.bench);
setBundle(demo.bundle);
setStudioModel(demo.studioModel);
setProColor(demo.colorPro, { save: false, instant: true });
setAirColor(demo.colorAir, { save: false, instant: true });
setBuyModel(buy.model);
buyConnBtns.forEach((b) => setBtnActive(b, b.dataset.buyConn === buy.conn));
applyHashFocus();
window.addEventListener('hashchange', applyHashFocus);

/* ---------- Плавная прокрутка, тикер и загрузка ---------- */

const smooth = createSmoothScroll({ gsap, ScrollTrigger, Lenis, reduceMQ });

function applyReduced() {
  reducedMode = reduceMQ.matches;
  stage?.setReduced(reducedMode);
  if (reducedMode) smooth.disable();
  else smooth.enable();
  drawHzDemo(performance.now());
}
applyReduced();
reduceMQ.addEventListener?.('change', applyReduced);

measureLayout();
ScrollTrigger.addEventListener('refresh', measureLayout);

function tick(t) {
  const now = t * 1000;
  detectChapter();
  if (stage) stage.setTarget(computePose());
  if (!reducedMode && hzCanvas) {
    const r = hzCanvas.getBoundingClientRect();
    if (r.bottom > 0 && r.top < window.innerHeight) {
      drawHzDemo(now);
    }
  }
}
gsap.ticker.add(tick);

window.addEventListener('resize', () => {
  measureLayout();
  drawHzDemo(performance.now());
});

document.addEventListener('visibilitychange', () => {
  stage?.setActive(stageVisible && !document.hidden);
});

const loader = $('#loader');
const loaderBar = $('.t-loader__bar');
let booted = false;

if (loaderBar && !reducedMode) {
  gsap.fromTo(loaderBar, { scaleX: 0.12, transformOrigin: 'left center' }, { scaleX: 0.88, duration: 2.0, ease: 'power2.out' });
}

function finishBoot() {
  if (booted) return;
  booted = true;
  clearTimeout(fallbackTimer);

  const elapsed = performance.now() - bootTime;
  const wait = reducedMode ? 0 : Math.max(0, 280 - elapsed);
  setTimeout(() => {
    if (loaderBar) {
      gsap.to(loaderBar, { scaleX: 1, transformOrigin: 'left center', duration: reducedMode ? 0 : 0.22, ease: 'power2.out' });
    }
    loader?.classList.add('is-done');
    loader?.setAttribute('aria-hidden', 'true');
    root.classList.add('is-entered');
    if (reducedMode) {
      introState.p = 1;
      introState.alpha = 1;
      introState.active = false;
      stage?.snap();
    } else {
      gsap.to(introState, {
        p: 1, alpha: 1, duration: 1.1, ease: 'power3.out',
        onComplete: () => { introState.active = false; },
      });
    }
    measureLayout();
    updateScreen(true);
    drawHzDemo(performance.now());
  }, wait);
}

const fallbackTimer = setTimeout(finishBoot, 4500);

if (stage) {
  Promise.allSettled([stage.ready, stage.whenAllReady?.(3800)]).then(finishBoot, finishBoot);
} else {
  finishBoot();
}
