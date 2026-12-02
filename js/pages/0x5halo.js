/* =========================================================================
   OY 0X5 Halo — «Со всех сторон». Страница-обёртка.
   Окно браузера — корпус Halo: по его краю идёт экран-«ореол» с бегущей
   строкой; свет прокрутки обходит окно по периметру (полный круг — вся
   страница), главы — точки на этом круге. Где у края курсор, там «ладонь»:
   ореол под ней гаснет. Через каждую главу едет лента с её названием и
   уходит за край окна, возвращаясь с другой стороны. Телефон по прокрутке
   обходит вокруг себя.
   Демо: раскрытие по прокрутке с сечением петли; «Хват и стороны» —
   развёртка экрана и ладонь; редактор мёртвых зон, который рисует прямо на
   3D-модели; отпечаток в любом месте главы; камеры без «переда»; строка по
   граням и фонарь «Маяк»; титановая грань с портами; честное падение и
   трещина, обведённая мёртвой зоной; кольцо 32 ядер GP35 Ultra; четыре
   титана; калькулятор цены.
   ========================================================================= */

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createStage } from '../core/stage.js';
import { createKeys } from '../core/keys.js';
import { createOY0X5Halo, HALO_COLORS, HALO_DIMS, drawFace, leftPose } from '../models/oy0x5halo.js';
import { $, $$, clamp01, createToast, syncRadio, initRadioGroup, store } from '../core/ui.js';
import { createSmoothScroll } from '../core/scroll.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

const root = document.documentElement;
const params = new URLSearchParams(location.search);
const toast = createToast($('#toast'), gsap);
const span = (p, a, b) => clamp01((p - a) / (b - a));
const PI = Math.PI, TAU = PI * 2;
const fmt = (n, d = 1) => n.toFixed(d).replace('.', ',');
const num = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const pad2 = (n) => String(n).padStart(2, '0');
const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
const dprOf = () => Math.min(window.devicePixelRatio || 1, 2);
function fit(cv) {
  const dpr = dprOf();
  const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
  if (w && h && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; }
  return { w: cv.width, h: cv.height, dpr };
}
const { T, S, HF, LR, VH } = HALO_DIMS;
const SEG = { back: [0, HF], spine: [HF, HF + S], front: [HF + S, LR] };

/* ---------- 3D ---------- */

const canvas = $('#stage');
let stage = null;
try {
  stage = createStage(canvas, createOY0X5Halo, { forceFallback: params.has('fallback') });
} catch (err) {
  console.warn('[OY] WebGL недоступен, 3D отключено.', err);
  canvas.style.display = 'none';
}

const demo = {
  color: 'noon', colorIdx: 0, foldP: 0, grip: 'right', cam: 'world', torch: 'off', note: '',
  touch: null, crack: null, colorsP: 0, twirl: 0,
};

/* ---------- Главы ---------- */

const CHAPTERS = ['hero', 'fold', 'sides', 'dead', 'touch', 'cams', 'edges', 'bottom', 'fragile', 'chip', 'colors', 'buy', 'specs'];
const NAMES = { hero: 'Со всех сторон', fold: 'Корешок', sides: 'Хват и стороны', dead: 'Мёртвые зоны', touch: 'Отпечаток', cams: 'Камеры', edges: 'Грани', bottom: 'Титан', fragile: 'Честно', chip: 'GP35 Ultra', colors: 'Цвета', buy: 'Купить', specs: 'Коротко' };
const PINNED = { fold: '+=170%', colors: '+=220%' };
const sections = Object.fromEntries(CHAPTERS.map((id) => [id, document.getElementById(id)]));
let current = '';
let reducedMode = false;
let isMobile = false;

function detectChapter() {
  const line = window.innerHeight * 0.5;
  let id = CHAPTERS[0];
  for (const c of CHAPTERS) if (sections[c].getBoundingClientRect().top <= line) id = c;
  if (id === current) return;
  current = id;
  const on = id === 'specs' ? 'buy' : id;
  const idx = orbitLinks.findIndex((a) => a.dataset.orbitTo === on);
  orbitLinks.forEach((a, i) => { a.classList.toggle('is-on', i === idx); a.classList.toggle('is-past', i < idx); });
  updateScreen();
  rimText();
}

/* ---------- Ореол по краю окна ---------- */

const rim = $('[data-rim]');
const rimSvg = $('[data-rim-svg]');
const rimPath = $('[data-rim-path]');
const rimDone = $('[data-rim-done]');
const rimSpark = $('[data-rim-spark]');
const rimTextEl = $('[data-rim-text]');
const orbitLinks = $$('[data-orbit-to]');
const torchlight = $('[data-torchlight]');
let rimLen = 1;
let rimOffset = 0;
let rimTextW = 1;

function rimInset() { return parseFloat(getComputedStyle(root).getPropertyValue('--rim')) || 14; }
function buildRim() {
  const w = window.innerWidth, h = window.innerHeight;
  const i = rimInset(), r = Math.min(34, Math.min(w, h) * 0.06);
  rimSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  // по часовой стрелке от середины верхней грани: так строка читается сверху слева направо
  const x0 = i, y0 = i, x1 = w - i, y1 = h - i;
  const d = `M${w / 2} ${y0} H${x1 - r} A${r} ${r} 0 0 1 ${x1} ${y0 + r} V${y1 - r} A${r} ${r} 0 0 1 ${x1 - r} ${y1} H${x0 + r} A${r} ${r} 0 0 1 ${x0} ${y1 - r} V${y0 + r} A${r} ${r} 0 0 1 ${x0 + r} ${y0} Z`;
  for (const p of [rimPath, rimDone, rimSpark]) p.setAttribute('d', d);
  rimLen = rimPath.getTotalLength();
  placeOrbit();
  rimText();
}
function rimText() {
  const d = new Date();
  const parts = ['OY 0X5 HALO', NAMES[current] || NAMES.hero, `${pad2(d.getHours())}:${pad2(d.getMinutes())}`];
  if (demo.note) parts.push(`СООБЩЕНИЕ: ${demo.note}`);
  const unit = parts.join(' · ').toUpperCase() + ' · ';
  rimTextEl.textContent = unit;
  const one = rimTextEl.getComputedTextLength() || 300;
  rimTextW = one;
  rimTextEl.textContent = unit.repeat(Math.max(2, Math.ceil(rimLen / one) + 2));
}
// Точки глав на периметре: доля круга = доля прокрутки до начала главы
function placeOrbit() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const w = window.innerWidth, h = window.innerHeight, inset = rimInset();
  for (const a of orbitLinks) {
    const sec = sections[a.dataset.orbitTo];
    const top = sec.getBoundingClientRect().top + window.scrollY;
    const f = Math.min(0.995, clamp01(top / max));
    const p = rimPath.getPointAtLength(f * rimLen);
    a.style.transform = `translate(${p.x}px, ${p.y}px)`;
    a.dataset.side = p.y <= inset + 2 ? 'top' : p.y >= h - inset - 2 ? 'bottom' : p.x >= w / 2 ? 'right' : 'left';
  }
}
// «Ладонь»: у края окна, где курсор, ореол гаснет
window.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  const near = Math.min(e.clientX, e.clientY, window.innerWidth - e.clientX, window.innerHeight - e.clientY) < 110;
  rim.style.setProperty('--mx', near ? `${e.clientX}px` : '-999px');
  rim.style.setProperty('--my', near ? `${e.clientY}px` : '-999px');
}, { passive: true });
document.addEventListener('pointerleave', () => { rim.style.setProperty('--mx', '-999px'); });

/* ---------- Ленты глав: уезжают за край и возвращаются ---------- */

const bands = $$('[data-band]').map((el, i) => {
  const text = el.textContent.trim() + ' ';
  el.textContent = '';
  const a = document.createElement('span');
  a.textContent = text;
  const b = a.cloneNode(true);
  el.append(a, b);
  return { el, a, w: 1, dir: i % 2 ? 1 : -1, sec: el.closest('section') };
});
function measureBands() { for (const b of bands) b.w = b.a.getBoundingClientRect().width || 1; }
function stepBands(y) {
  for (const b of bands) {
    const top = b.sec.offsetTop;
    const k = (y - top) * 0.45 * b.dir;
    const x = -(((k % b.w) + b.w) % b.w);
    b.el.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
  }
}

/* ---------- Экран модели ---------- */

let lastScreenKey = '';
function updateScreen(force = false) {
  if (!stage) return;
  let mode = 'lock', back = 'off';
  const extra = { dimBack: 0, dimFront: 0, cpix: 0, vf: 'front', ticker: '', touch: null, crack: null };
  let mask = null;
  const c = current;
  if (c === 'fold') { back = 'wall'; }
  else if (c === 'sides') { mode = 'grip'; Object.assign(extra, GRIPS[demo.grip].dims); mask = gripMask; }
  else if (c === 'dead') { mode = 'grip'; mask = deadMask; }
  else if (c === 'touch') { mode = 'touch'; extra.touch = demo.touch; }
  else if (c === 'cams') { mode = 'camera'; extra.vf = CAMS[demo.cam].vf; back = CAMS[demo.cam].back; }
  else if (c === 'edges') { mode = 'edges'; extra.ticker = demo.note ? `СООБЩЕНИЕ: ${demo.note.toUpperCase()} · ` : 'ГРАНИ · CAMELOS 3.5 · '; }
  else if (c === 'fragile') { mode = 'crack'; extra.crack = demo.crack; }
  else if (c === 'chip') mode = 'chip';
  else if (c === 'colors') { mode = 'wall'; back = 'wall'; }
  const key = mode + back + JSON.stringify(extra) + (mask ? maskVer : '-');
  if (key === lastScreenKey && !force) return;
  lastScreenKey = key;
  stage.setScreen(mode, extra);
  stage.setBack(back);
  stage.setMask(mask);
  stage.setEdge({ ticker: demo.note ? `СООБЩЕНИЕ: ${demo.note.toUpperCase()} · ` : '' });
}

/* ---------- 01 · Корешок: сечение петли и счётчики ---------- */

const foldAngle = $('[data-fold-angle]');
const foldR = $('[data-fold-r]');
const foldDiag = $('[data-fold-diag]');
const foldRoll = $('[data-fold-roll]');
const arcR = $('[data-arc-r]'), arcL = $('[data-arc-l]'), arcS = $('[data-arc-s]');
function arcPt(s, th) {
  if (th < 1e-4) return [S / 2 - s, 0];
  const r = S / th, f = s / r;
  return [S / 2 - r * Math.sin(f), -r + r * Math.cos(f)];
}
function drawFoldSvg(f) {
  const th = f * PI, k = 2.4, ox = 150, oz = 14, L = 46;
  const P = ([x, z]) => `${(ox + x * k).toFixed(1)} ${(oz - z * k).toFixed(1)}`;
  // правая половина: прямоугольник от петли вправо
  arcR.setAttribute('d', `M${P([S / 2, 0])} L${P([S / 2 + L, 0])} L${P([S / 2 + L, -T])} L${P([S / 2, -T])} Z`);
  const lp = leftPose(th);
  const tl = ([x, z]) => [x * Math.cos(lp.ry) + z * Math.sin(lp.ry) + lp.x, -x * Math.sin(lp.ry) + z * Math.cos(lp.ry) + lp.z];
  arcL.setAttribute('d', `M${P(tl([-S / 2, 0]))} L${P(tl([-S / 2 - L, 0]))} L${P(tl([-S / 2 - L, -T]))} L${P(tl([-S / 2, -T]))} Z`);
  let d = `M${P([S / 2 + L, 0])} L${P([S / 2, 0])}`;
  for (let i = 1; i <= 24; i++) d += ` L${P(arcPt((S * i) / 24, th))}`;
  d += ` L${P(tl([-S / 2 - L, 0]))}`;
  arcS.setAttribute('d', d);
}
function setFold(p) {
  demo.foldP = p;
  const f = 1 - p;                      // 1 — сложен
  const th = f * PI;
  foldAngle.textContent = `${Math.round(p * 180)}°`;
  foldR.innerHTML = th < 0.02 ? '∞, ровно' : `${fmt(S / th)}&nbsp;мм`;
  foldDiag.innerHTML = f > 0.55 ? '6,5″ + 6,5″ сзади' : f > 0.05 ? 'палатка' : '8,2″';
  const vis = S - T * th;
  foldRoll.innerHTML = vis < 0.3 ? '0&nbsp;мм, всё в&nbsp;рулоне' : `${fmt(vis)}&nbsp;мм снаружи`;
  drawFoldSvg(f);
}

/* ---------- Маски развёртки: 4 px на мм ---------- */

const PX = 4;
const MW = Math.round(LR * PX), MH = Math.round(VH * PX);
// слои часто читаются (доля мёртвой площади) — просим браузер держать их в памяти, а не на видеокарте
const mkLayer = () => { const c = document.createElement('canvas'); c.width = MW; c.height = MH; c.getContext('2d', { willReadFrequently: true }); return c; };
const hatch = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 14;
  return c;
})();
function paintHatch() {
  const g = hatch.getContext('2d');
  g.clearRect(0, 0, 14, 14);
  g.strokeStyle = HALO_COLORS[demo.color].ring;
  g.globalAlpha = 0.8;
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(-2, 16); g.lineTo(16, -2); g.moveTo(-2, 2); g.lineTo(2, -2); g.moveTo(12, 16); g.lineTo(16, 12); g.stroke();
}
paintHatch();
let maskVer = 0;
// свет — чёрный слой, касания — штриховка; маска модели — их сумма
function compose(dst, light, touch) {
  const g = dst.getContext('2d');
  g.clearRect(0, 0, MW, MH);
  g.drawImage(light, 0, 0);
  // штриховка там, где слой касаний непрозрачен
  const tmp = composeTmp.getContext('2d');
  tmp.clearRect(0, 0, MW, MH);
  tmp.globalCompositeOperation = 'source-over';
  tmp.drawImage(touch, 0, 0);
  tmp.globalCompositeOperation = 'source-in';
  tmp.fillStyle = tmp.createPattern(hatch, 'repeat');
  tmp.fillRect(0, 0, MW, MH);
  tmp.globalCompositeOperation = 'source-over';
  g.drawImage(composeTmp, 0, 0);
  maskVer++;
}
const composeTmp = mkLayer();
function coverage(layer) {
  const d = layer.getContext('2d').getImageData(0, 0, MW, MH).data;
  let n = 0;
  for (let i = 3; i < d.length; i += 16) if (d[i] > 40) n++;
  return (n * 4) / (MW * MH);
}

// Развёртка рядом с демо: копия экрана модели (или своя отрисовка, если нет WebGL)
const netSrc = document.createElement('canvas');
netSrc.width = MW; netSrc.height = MH;
function drawNet(cv, mask, extra = {}, crop = null) {
  const { w, h } = fit(cv);
  if (!w) return;
  const g = cv.getContext('2d');
  drawFace(netSrc, 'grip', { color: demo.color, mask, fold: 1, ...extra });
  g.clearRect(0, 0, w, h);
  if (crop) g.drawImage(netSrc, 0, crop[0] * MH, MW, (crop[1] - crop[0]) * MH, 0, 0, w, h);
  else g.drawImage(netSrc, 0, 0, w, h);
  // границы сегментов
  g.strokeStyle = 'rgba(255,255,255,.22)';
  g.setLineDash([4, 6]);
  g.lineWidth = 1;
  for (const x of [HF, HF + S]) { const px = (x / LR) * w; g.beginPath(); g.moveTo(px, 0); g.lineTo(px, h); g.stroke(); }
  g.setLineDash([]);
}

/* ---------- 02 · Хват и стороны ---------- */

// Зоны — в мм развёртки: w от свободного края спины (0) до свободного края лица, y сверху.
// Сложенный телефон смотрит на вас лицом: корешок — слева, свободные грани — справа.
const E = (w, y, rx, ry, kind = 'both') => ({ w, y, rx, ry, kind });
const GRIPS = {
  right: {
    zones: [E(26, 100, 26, 44), E(67, 58, 5, 7), E(68, 78, 5, 7), E(68, 98, 5, 7), E(132, 112, 9, 22, 'touch')],
    dims: { dimBack: 1, dimFront: 0 },
    text: 'К&nbsp;вам&nbsp;— лицо, корешок слева. <b>Спина погасла</b>: на&nbsp;ней ладонь. Подушечки пальцев на&nbsp;корешке и&nbsp;основание большого у&nbsp;края лица экран не&nbsp;слушает&nbsp;— но&nbsp;под большим пальцем он&nbsp;светит.',
  },
  left: {
    zones: [E(36, 100, 26, 44), E(6, 62, 6, 7), E(6, 82, 6, 7), E(6, 102, 6, 7), E(84, 112, 9, 22, 'touch')],
    dims: { dimBack: 1, dimFront: 0 },
    text: 'Левой рукой: ладонь&nbsp;— на&nbsp;спине, пальцы обхватили свободные грани. <b>Спина погасла</b>, а&nbsp;меню CamelOS&nbsp;3.5 переехали к&nbsp;левому краю лица, под большой палец.',
  },
  game: {
    zones: [E(30, 16, 30, 16), E(30, 134, 30, 16), E(107, 14, 30, 13, 'touch'), E(107, 136, 30, 13, 'touch')],
    dims: { dimBack: 0.6, dimFront: 0 },
    text: 'Боком, двумя руками: ладони на&nbsp;концах спины&nbsp;— там <b>ни света, ни касаний</b>. Под большими пальцами на&nbsp;лице экран светит, но&nbsp;касания отдаёт игре, а&nbsp;не&nbsp;системе: случайно не&nbsp;свернёте.',
  },
  ear: {
    zones: [E(107, 75, 34, 80)],
    dims: { dimBack: 0, dimFront: 1 },
    text: 'У&nbsp;уха лицо прижато к&nbsp;щеке: <b>оно выключено целиком</b>, щека ничего не&nbsp;нажмёт. Спина показывает собеседника и&nbsp;кнопку «Отбой»&nbsp;— для того, кто рядом.',
  },
  table: {
    zones: [E(107, 75, 34, 80, 'touch')],
    dims: { dimBack: 0, dimFront: 1 },
    text: 'Лицом вниз на&nbsp;столе: <b>лицо погасло</b> и&nbsp;не&nbsp;слушает стол. Время и&nbsp;уведомления&nbsp;— на&nbsp;спине и&nbsp;на&nbsp;корешке: их&nbsp;видно сверху.',
  },
  pocket: {
    zones: [E(30, 75, 34, 80), E(107, 75, 34, 80)],
    dims: { dimBack: 1, dimFront: 1 },
    text: 'В&nbsp;кармане <b>всё выключено</b> и&nbsp;ничего не&nbsp;нажимается. Светит только корешок: если он&nbsp;выглядывает из&nbsp;кармана, по&nbsp;нему видно, кто звонит.',
  },
};
const gripCv = $('[data-grip-cv]');
const gripOut = $('[data-grip-out]');
const gripGrp = $('[data-grip]');
const gripLight = mkLayer(), gripTouch = mkLayer(), gripMask = mkLayer();
function setGrip(v) {
  if (!GRIPS[v]) return;
  demo.grip = v;
  syncRadio(gripGrp, v);
  const G = GRIPS[v];
  const gl = gripLight.getContext('2d'), gt = gripTouch.getContext('2d');
  gl.clearRect(0, 0, MW, MH); gt.clearRect(0, 0, MW, MH);
  let area = 0;
  for (const z of G.zones) {
    const draw = (g) => { g.fillStyle = '#000'; g.beginPath(); g.ellipse(z.w * PX, z.y * PX, z.rx * PX, z.ry * PX, 0, 0, TAU); g.fill(); };
    if (z.kind !== 'touch') draw(gl);
    draw(gt);
    area += PI * z.rx * z.ry;
  }
  compose(gripMask, gripLight, gripTouch);
  gripOut.innerHTML = `${G.text} <span class="mono">Не&nbsp;слушают касаний: ~${Math.round(Math.min(area, LR * VH) / 100)}&nbsp;см².</span>`;
  drawNet(gripCv, gripMask, G.dims, [0.12, 0.88]);
  updateScreen();
}
initRadioGroup(gripGrp, setGrip);

/* ---------- 03 · Мёртвые зоны ---------- */

const deadCv = $('[data-dead-cv]');
const deadOut = $('[data-dead-out]');
const modeGrp = $('[data-dead-mode]');
const profGrp = $('[data-profile]');
const deadLight = mkLayer(), deadTouch = mkLayer(), deadMask = mkLayer();
const mine = { light: mkLayer(), touch: mkLayer() };
let brush = 'both';
let profile = 'mine';
initRadioGroup(modeGrp, (v) => { brush = v; syncRadio(modeGrp, v); });
function deadRefresh(stats = true) {
  compose(deadMask, deadLight, deadTouch);
  drawNet(deadCv, deadMask);
  if (stats) {
    const l = coverage(deadLight), t = coverage(deadTouch);
    deadOut.innerHTML = l + t < 0.002 ? 'Мёртвых зон нет.' : `Не&nbsp;светится ${Math.round(l * 100)}&nbsp;% · не&nbsp;слушает касаний ${Math.round(t * 100)}&nbsp;%${profile === 'mine' ? '' : ` · профиль «${PROFILES[profile].name}»`}`;
  }
  updateScreen();
}
const PROFILES = {
  pocket: { name: 'Карман', draw(l, t) { for (const g of [l, t]) { g.fillStyle = '#000'; g.fillRect(0, 0, HF * PX, MH); g.fillRect((HF + S) * PX, 0, MW, MH); } t.fillRect(HF * PX, 0, S * PX, MH); } },
  car: { name: 'За рулём', draw(l, t) { for (const g of [l, t]) { g.fillStyle = '#000'; g.fillRect(0, 0, HF * PX, MH); } t.fillRect(HF * PX, 0, S * PX, MH); t.fillRect((HF + S) * PX, 0, MW, 22 * PX); } },
  game: { name: 'Игра', draw(l, t) { l.fillStyle = '#000'; l.fillRect(0, 0, HF * PX, MH); t.fillStyle = '#000'; t.fillRect(0, 0, (HF + S) * PX, MH); t.fillRect((HF + S) * PX, 0, MW, 18 * PX); t.fillRect((HF + S) * PX, MH - 18 * PX, MW, 18 * PX); } },
};
initRadioGroup(profGrp, (v) => {
  syncRadio(profGrp, v);
  const gl = deadLight.getContext('2d'), gt = deadTouch.getContext('2d');
  if (profile === 'mine') { mine.light.getContext('2d').clearRect(0, 0, MW, MH); mine.light.getContext('2d').drawImage(deadLight, 0, 0); mine.touch.getContext('2d').clearRect(0, 0, MW, MH); mine.touch.getContext('2d').drawImage(deadTouch, 0, 0); }
  profile = v;
  gl.clearRect(0, 0, MW, MH); gt.clearRect(0, 0, MW, MH);
  if (v === 'mine') { gl.drawImage(mine.light, 0, 0); gt.drawImage(mine.touch, 0, 0); }
  else PROFILES[v].draw(gl, gt);
  deadRefresh();
});
$('[data-dead-clear]').addEventListener('click', () => {
  deadLight.getContext('2d').clearRect(0, 0, MW, MH);
  deadTouch.getContext('2d').clearRect(0, 0, MW, MH);
  deadRefresh();
});
let painting = null;
function paintAt(e) {
  const r = deadCv.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * MW, y = ((e.clientY - r.top) / r.height) * MH;
  const from = painting.last || [x, y];
  painting.last = [x, y];
  const stroke = (layer, erase) => {
    const g = layer.getContext('2d');
    g.save();
    g.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
    g.strokeStyle = '#000'; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 9 * PX * 2;
    g.beginPath(); g.moveTo(from[0], from[1]); g.lineTo(x, y); g.stroke();
    g.restore();
  };
  if (brush === 'erase') { stroke(deadLight, true); stroke(deadTouch, true); }
  else {
    if (brush !== 'touch') stroke(deadLight, false);
    if (brush !== 'light') stroke(deadTouch, false);
  }
  if (profile !== 'mine') { profile = 'mine'; syncRadio(profGrp, 'mine'); }
  deadRefresh(false);
}
deadCv.addEventListener('pointerdown', (e) => { painting = { id: e.pointerId, last: null }; deadCv.setPointerCapture(e.pointerId); paintAt(e); });
deadCv.addEventListener('pointermove', (e) => { if (painting && painting.id === e.pointerId) paintAt(e); });
const endPaint = () => { if (!painting) return; painting = null; deadRefresh(); };
deadCv.addEventListener('pointerup', endPaint);
deadCv.addEventListener('pointercancel', endPaint);

/* ---------- 04 · Отпечаток где угодно ---------- */

const touchZone = $('[data-touch-zone]');
const touchCv = $('[data-touch-cv]');
const touchOut = $('[data-touch-out]');
const touchCount = $('[data-touch-count]');
const FINGERS = ['правый указательный', 'правый большой', 'левый указательный', 'правый средний', 'левый большой', 'правый безымянный'];
const prints = [];
let hold = null;
let recognized = 0;
function startHold(x, y, kb = false) {
  hold = { x, y, t0: performance.now(), done: false, kb };
  touchOut.innerHTML = 'Читаю рисунок кожи…';
}
function finishHold(ok) {
  if (!hold) return;
  const h = hold;
  hold = null;
  if (!ok) { touchOut.innerHTML = 'Слишком коротко: подержите <b>полсекунды</b>.'; return; }
  recognized++;
  const finger = FINGERS[(recognized - 1) % FINGERS.length];
  touchOut.innerHTML = `Узнал: <b>${finger}</b>. Открыто за&nbsp;0,25&nbsp;с.`;
  touchCount.textContent = `Касаний узнано: ${recognized}`;
  prints.push({ x: h.x, y: h.y, t: performance.now(), ok: true });
  const r = touchZone.getBoundingClientRect();
  demo.touch = { u: (HF + S) / LR + ((h.x / r.width) * HF) / LR, v: clamp01(h.y / r.height), k: 1, ok: true };
  updateScreen();
}
touchZone.addEventListener('pointerdown', (e) => {
  if (e.target.closest('a, button, input, label')) return;
  const r = touchZone.getBoundingClientRect();
  startHold(e.clientX - r.left, e.clientY - r.top);
});
window.addEventListener('pointerup', () => { if (hold && !hold.kb) finishHold(performance.now() - hold.t0 > 450); });
$('[data-touch-btn]').addEventListener('click', () => {
  const r = touchZone.getBoundingClientRect();
  startHold(r.width * (0.3 + Math.random() * 0.4), r.height * (0.3 + Math.random() * 0.4), true);
  setTimeout(() => finishHold(true), 500);
});
// узор отпечатка: волнистые овалы, растут, пока палец прижат
function drawPrint(g, x, y, k, a, dpr) {
  g.save();
  g.translate(x * dpr, y * dpr);
  g.strokeStyle = getComputedStyle(root).getPropertyValue('--ring').trim() || '#FFE2A8';
  g.lineWidth = 1.6 * dpr;
  for (let i = 0; i < 14; i++) {
    const rr = (6 + i * 5.2) * dpr * (0.4 + 0.6 * k);
    g.globalAlpha = a * (1 - i / 16);
    g.beginPath();
    for (let j = 0; j <= 48; j++) {
      const t = (j / 48) * TAU;
      const wob = 1 + 0.06 * Math.sin(t * 5 + i * 1.3);
      const px = Math.cos(t) * rr * 0.78 * wob, py = Math.sin(t) * rr * wob;
      if (j) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.stroke();
  }
  g.restore();
}
function stepTouch(now) {
  const { w, h, dpr } = fit(touchCv);
  if (!w) return;
  const g = touchCv.getContext('2d');
  g.clearRect(0, 0, w, h);
  if (hold) {
    const k = clamp01((now - hold.t0) / 450);
    drawPrint(g, hold.x, hold.y, k, 0.9, dpr);
    if (k >= 1 && !hold.done && !hold.kb) { hold.done = true; finishHold(true); }
  }
  for (let i = prints.length - 1; i >= 0; i--) {
    const p = prints[i];
    const a = 1 - (now - p.t) / 1800;
    if (a <= 0) { prints.splice(i, 1); continue; }
    drawPrint(g, p.x, p.y, 1 + (1 - a) * 0.4, a * 0.7, dpr);
  }
}

/* ---------- 05 · Камеры ---------- */

const CAMS = {
  world: { fold: 1, ry: -0.45, cpix: 1, vf: 'front', back: 'off', text: 'Сложен, камеры смотрят от&nbsp;вас. <b>Видоискатель&nbsp;— на&nbsp;лице</b>, к&nbsp;вам. Спина вокруг окна CPix тёмная: свет не&nbsp;попадёт в&nbsp;кадр.' },
  selfie: { fold: 1, ry: PI + 0.45, cpix: 1, vf: 'back', back: 'off', text: 'Переверните сложенный Halo: <b>1″ смотрит на&nbsp;вас</b>, и&nbsp;видоискатель загорается вокруг неё, на&nbsp;той&nbsp;же стороне. Селфи на&nbsp;основную камеру.' },
  open: { fold: 0, ry: PI + 0.35, cpix: 1, vf: 'none', back: 'viewfinder', text: 'Раскрыт, лицом к&nbsp;миру: <b>видоискатель&nbsp;— вся «Изнанка», 8,1″</b>. Кадр как на&nbsp;планшете, а&nbsp;снимает 1″.' },
  portrait: { fold: 0, ry: -0.3, cpix: 1, vf: 'face', back: 'viewfinder', text: 'Портрет: тот, кого вы снимаете, <b>видит себя на&nbsp;8,2″</b> и&nbsp;поправляет волосы, а&nbsp;вы&nbsp;— кадр на&nbsp;«Изнанке».' },
};
const camGrp = $('[data-cam]');
const camOut = $('[data-cam-out]');
function setCam(v) {
  if (!CAMS[v]) return;
  demo.cam = v;
  syncRadio(camGrp, v);
  camOut.innerHTML = CAMS[v].text;
  updateScreen();
}
initRadioGroup(camGrp, setCam);

/* ---------- 06 · Грани ---------- */

const noteForm = $('[data-note-form]');
const noteIn = $('[data-note]');
noteForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const v = noteIn.value.replace(/\s+/g, ' ').trim().slice(0, 40);
  demo.note = v;
  rimText();
  updateScreen(true);
  if (v) toast('Побежало по граням — и по краю окна.');
});
const torchGrp = $('[data-torch]');
initRadioGroup(torchGrp, (v) => {
  syncRadio(torchGrp, v);
  demo.torch = v;
  stage?.setTorchColor(v === 'red' || v === 'sos' ? 'red' : 'white');
  rim.classList.toggle('is-red', v === 'red' || v === 'sos');
  torchlight.classList.toggle('is-red', v === 'red' || v === 'sos');
});
const SOS = [1, 0, 1, 0, 1, 0, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0];
function torchLevel(now) {
  if (demo.torch === 'off' || current !== 'edges') return 0;
  if (demo.torch === 'sos') return SOS[Math.floor(now / 220) % SOS.length];
  return 1;
}

/* ---------- 07 · Титан ---------- */

const PORTS = {
  usb: ['USB-C', 'USB4 до&nbsp;40&nbsp;Гбит/с, DisplayPort до&nbsp;8K. Зарядка 80&nbsp;Вт. Пока телефон заблокирован, только заряжает.'],
  jack: ['3,5&nbsp;мм', 'Обычный разъём для наушников, с&nbsp;ЦАП на&nbsp;32&nbsp;бит. Внизу левой половины, под титановым ободком.'],
  spk1: ['Динамик правой половины', 'Один из&nbsp;двух настоящих. Ещё четыре&nbsp;— под экраном: возбудители заставляют звучать само стекло.'],
  spk2: ['Динамик левой половины', 'В&nbsp;сложенном телефоне два динамика смотрят вниз одним этажом, в&nbsp;раскрытом расходятся на&nbsp;14&nbsp;см: стерео как у&nbsp;планшета.'],
  mic: ['Микрофоны', 'Три снизу и&nbsp;два в&nbsp;верхних гранях под&nbsp;CPix. «Рубильник» в&nbsp;нижнем положении обесточивает все пять.'],
  sim: ['Лоток nano-SIM', 'Одна физическая SIM и&nbsp;eSIM. Скрепка&nbsp;— в&nbsp;коробке.'],
  switch: ['«Рубильник»', 'Единственная настоящая кнопка Halo. Вверх&nbsp;— «Эфир»: без связи. Вниз&nbsp;— «Тишина»: камеры, микрофоны и&nbsp;сканер обесточены. Нажмите ещё раз, чтобы переключить.'],
};
const portOut = $('[data-port-out]');
const knob = $('[data-ti-knob]');
let swPos = 0;
const SW_TEXT = ['посередине: всё работает', 'вверх: «Эфир», связь выключена', 'вниз: «Тишина», глаза и&nbsp;уши обесточены'];
function showPort(id) {
  const [t, d] = PORTS[id];
  portOut.innerHTML = `<b>${t}</b> ${d}${id === 'switch' ? ` Сейчас ${SW_TEXT[swPos]}.` : ''}`;
  $$('[data-port]').forEach((g) => g.classList.toggle('is-on', g.dataset.port === id));
}
$$('[data-port]').forEach((g) => {
  g.addEventListener('pointerenter', () => showPort(g.dataset.port));
  g.addEventListener('focus', () => showPort(g.dataset.port));
  const act = () => {
    if (g.dataset.port === 'switch') { swPos = (swPos + 1) % 3; knob.style.transform = `translateX(${[18, 0, 36][swPos]}px)`; }
    showPort(g.dataset.port);
  };
  g.addEventListener('click', act);
  g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
});
knob.style.transform = 'translateX(18px)';

/* ---------- 08 · Честно хрупкий ---------- */

const crackCv = $('[data-crack-cv]');
const dropOut = $('[data-drop-out]');
const wallBtn = $('[data-wall]');
const hGrp = $('[data-height]'), sGrp = $('[data-surface]');
let dropH = '1', dropS = 'wood';
initRadioGroup(hGrp, (v) => { dropH = v; syncRadio(hGrp, v); });
initRadioGroup(sGrp, (v) => { dropS = v; syncRadio(sGrp, v); });
// исход: 0 — цел, 1 — царапина, 2 — трещина у угла, 3 — паутина
const OUTCOME = { wood: { '0.5': 0, 1: 0, '1.5': 1 }, tile: { '0.5': 0, 1: 2, '1.5': 3 }, asphalt: { '0.5': 1, 1: 2, '1.5': 3 } };
const OUT_TEXT = [
  'Цел. Стекло гнётся и&nbsp;пружинит, а&nbsp;паркет мягче, чем кажется.',
  'Царапина на&nbsp;грани. Экран работает, строка по&nbsp;грани бежит поверх неё.',
  'Трещина у&nbsp;угла. Всё работает&nbsp;— обведите её мёртвой зоной и&nbsp;дотяните до&nbsp;замены.',
  'Паутина через всё лицо. Это замена панели: по&nbsp;Halo Care бесплатно, 40 минут.',
];
let rng = 7;
const rand = () => { rng = (rng * 16807) % 2147483647; return rng / 2147483647; };
function makeCrack(level) {
  const lines = [];
  const ox = level === 3 ? 0.55 : 0.92, oy = level === 3 ? 0.42 : 0.94;
  const n = level === 3 ? 11 : level === 2 ? 4 : 1;
  for (let i = 0; i < n; i++) {
    const a = (level === 3 ? (i / n) * TAU : PI + 0.4 + rand() * 0.9) + rand() * 0.3;
    const len = level === 3 ? 0.35 + rand() * 0.4 : level === 2 ? 0.12 + rand() * 0.16 : 0.06;
    const pts = [[ox, oy]];
    let x = ox, y = oy;
    for (let j = 0; j < 6; j++) { x += Math.cos(a + (rand() - 0.5) * 0.6) * len / 6; y += Math.sin(a + (rand() - 0.5) * 0.6) * len / 6 * 0.42; pts.push([x, y]); }
    lines.push(pts);
  }
  return { lines, zone: null, level, ox, oy };
}
function drawCrackCv() {
  const { w, h } = fit(crackCv);
  if (!w) return;
  // лицо сложенного Halo: правая часть развёртки
  drawFace(netSrc, 'crack', { color: demo.color, crack: demo.crack, fold: 1 });
  const g = crackCv.getContext('2d');
  g.clearRect(0, 0, w, h);
  g.drawImage(netSrc, (SEG.front[0] / LR) * MW, 0, (HF / LR) * MW, MH, 0, 0, w, h);
}
$('[data-drop]').addEventListener('click', () => {
  const level = OUTCOME[dropS][dropH];
  demo.crack = level ? makeCrack(level) : null;
  wallBtn.disabled = !(level === 2 || level === 3);
  dropOut.innerHTML = `${['Паркет', 'Плитка', 'Асфальт'][['wood', 'tile', 'asphalt'].indexOf(dropS)]}, ${fmt(Number(dropH))}&nbsp;м: ${OUT_TEXT[level]}`;
  if (!reducedMode) {
    gsap.fromTo(crackCv, { y: -40, rotate: -4 }, { y: 0, rotate: 0, duration: 0.5, ease: 'bounce.out' });
  }
  setTimeout(() => { drawCrackCv(); updateScreen(); }, reducedMode ? 0 : 320);
});
wallBtn.addEventListener('click', () => {
  if (!demo.crack) return;
  const c = demo.crack;
  c.zone = c.level === 3 ? { u: 0.5, v: 0.42, r: 0.48 } : { u: 0.86, v: 0.9, r: 0.2 };
  dropOut.innerHTML = c.level === 3
    ? 'Обвели почти всё лицо: оно погасло, CamelOS&nbsp;3.5 перенесла интерфейс на&nbsp;спину. Телефон работает, но&nbsp;пора в&nbsp;сервис.'
    : 'Трещина обведена: <b>там нет ни&nbsp;света, ни&nbsp;касаний</b>, интерфейс её обходит. Палец не&nbsp;порежете, случайно ничего не&nbsp;нажмёте.';
  wallBtn.disabled = true;
  drawCrackCv();
  updateScreen();
});

/* ---------- 09 · GP35 Ultra ---------- */

const coresSvg = $('[data-cores]');
const loadIn = $('[data-load]');
const loadOut = $('[data-load-out]');
const NS = 'http://www.w3.org/2000/svg';
const coreEls = [];
for (let i = 0; i < 32; i++) {
  const a = (i / 32) * TAU - PI / 2;
  const kind = i < 8 ? 'big' : i < 20 ? 'mid' : 'eco';
  const c = document.createElementNS(NS, 'circle');
  c.setAttribute('cx', (150 + Math.cos(a) * 118).toFixed(1));
  c.setAttribute('cy', (150 + Math.sin(a) * 118).toFixed(1));
  c.setAttribute('r', kind === 'big' ? 11 : kind === 'mid' ? 8 : 6);
  c.setAttribute('class', `c c--${kind}`);
  coresSvg.append(c);
  coreEls.push({ el: c, kind });
}
coresSvg.insertAdjacentHTML('beforeend', '<circle class="gpu" cx="150" cy="150" r="66"/><text x="150" y="152">FIG</text><text class="s" x="150" y="174">FOURNV · 24</text>');
// под нагрузкой просыпаются сначала экономные ядра, потом средние, потом большие
const WAKE = [...coreEls.filter((c) => c.kind === 'eco'), ...coreEls.filter((c) => c.kind === 'mid'), ...coreEls.filter((c) => c.kind === 'big')];
function setLoad(v) {
  const n = Math.round((v / 100) * 32);
  WAKE.forEach((c, i) => c.el.classList.toggle('is-off', i >= Math.max(2, n)));
  loadOut.innerHTML = `${v}&nbsp;%`;
}
loadIn.addEventListener('input', () => setLoad(Number(loadIn.value)));
setLoad(30);

/* ---------- 10 · Цвета ---------- */

const COLOR_ORDER = ['noon', 'dusk', 'corona', 'newmoon'];
const COLOR_NOTES = {
  noon: '«Полдень». Натуральный полированный титан и тёплый белый ореол — как солнце, которое стоит прямо над головой.',
  dusk: '«Сумерки». Синий анодированный титан и сиреневый ореол — небо через полчаса после заката.',
  corona: '«Корона». Золотистый титан и оранжевый ореол — то, что видно вокруг Солнца во время полного затмения.',
  newmoon: '«Новолуние». Чёрный титан и тонкий серебряный ореол — луна, которой почти нет.',
};
const colorGrps = [$('[data-colors]'), $('[data-colors-buy]')];
const colorNote = $('[data-color-note]');
const buyColor = $('[data-buy-color]');
function applyColor(v, { instant = false } = {}) {
  if (!HALO_COLORS[v]) return;
  const changed = v !== demo.color;
  demo.color = v;
  colorGrps.forEach((g) => syncRadio(g, v));
  root.dataset.color = v;
  store.set('oy-x5h-color', v);
  colorNote.textContent = COLOR_NOTES[v];
  buyColor.textContent = HALO_COLORS[v].label;
  stage?.setBodyColor(v, instant);
  paintHatch();
  compose(gripMask, gripLight, gripTouch);
  compose(deadMask, deadLight, deadTouch);
  drawNet(gripCv, gripMask, GRIPS[demo.grip].dims, [0.12, 0.88]);
  drawNet(deadCv, deadMask);
  drawCrackCv();
  if (changed && !instant && !reducedMode && current === 'colors') gsap.fromTo(demo, { twirl: 0 }, { twirl: 1, duration: 1.1, ease: 'power3.inOut', onComplete: () => { demo.twirl = 0; } });
  updateScreen(true);
}
colorGrps.forEach((g) => initRadioGroup(g, (v) => applyColor(v)));
function setColors(p) {
  demo.colorsP = p;
  const idx = Math.min(COLOR_ORDER.length - 1, Math.floor(span(p, 0.04, 0.96) * COLOR_ORDER.length));
  if (idx !== demo.colorIdx) { demo.colorIdx = idx; applyColor(COLOR_ORDER[idx]); }
}

/* ---------- 11 · Купить ---------- */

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
$('[data-buy]').addEventListener('click', () => toast('Купить здесь нельзя: это концепт. Зато вы обошли его со всех сторон.'));

/* ---------- Позы ---------- */

const BASE = { x: 0, y: 0, fx: 0, fy: 0, fz: 0, rx: 0.1, ry: 0, rz: 0, s: 1, dist: 5.4, float: 1, vis: 1, spin: 0, fold: 1, cpix: 0, torch: 0, screen: 1 };
// x — середина пустой колонки главы: телефон стоит между текстом и демо
function gapX(id, fallback = 0) {
  const g = sections[id]?.querySelector(':scope .ha-gap');
  if (!g || !g.offsetWidth) return fallback;
  const r = g.getBoundingClientRect();
  return ((r.left + r.width / 2) / window.innerWidth) * 2 - 1;
}
function gapY(id) {
  const g = sections[id]?.querySelector(':scope .ha-gap');
  if (!g) return 0.4;
  const sec = sections[id];
  const top = g.getBoundingClientRect().top - sec.getBoundingClientRect().top + g.offsetHeight / 2;
  return 1 - 2 * (top / window.innerHeight);
}
// Каждая следующая глава поворачивает телефон дальше в ту же сторону: за страницу он обходит себя несколько раз
function makePoses(mobile) {
  const P = {
    far: { x: 0.3, y: 0.2, rx: 0.4, ry: -2.2, rz: -0.3, dist: 26, float: 0 },
    hero: { x: 0.34, y: 0.04, rx: 0.12, ry: -0.55, rz: 0.03, dist: 5.2 },
    fold0: { x: gapX('fold'), rx: 0.32, ry: 0.95, dist: 5.6, fold: 1 },
    fold1: { x: gapX('fold'), rx: 0.2, ry: -0.1, dist: 7.2, fold: 0 },
    sides: { x: gapX('sides'), rx: 0.1, ry: TAU - 0.4, dist: 5.6 },
    dead: { x: gapX('dead', 0.7), rx: 0.1, ry: TAU + PI * 0.55, dist: 6.8, s: 0.85 },
    touch: { x: gapX('touch'), rx: 0.08, ry: 2 * TAU - 0.35, dist: 5.6 },
    cams: { x: gapX('cams'), rx: 0.1, ry: 2 * TAU, dist: 5.4, cpix: 1 },
    edges: { x: gapX('edges'), rx: 0.62, ry: 3 * TAU - 0.55, dist: 5.2 },
    bottom: { x: gapX('bottom'), fy: -0.62, rx: -1.12, ry: 3 * TAU + 0.28, dist: 3.4 },
    fragile: { x: gapX('fragile', 0.7), rx: 0.08, ry: 4 * TAU - 0.3, dist: 6.4, s: 0.9 },
    chip: { x: gapX('chip'), rx: 0.1, ry: 4 * TAU + 0.4, dist: 5.4 },
    colors0: { x: gapX('colors'), rx: 0.14, ry: 5 * TAU - 0.6, dist: 5.2 },
    colors1: { x: gapX('colors'), rx: 0.14, ry: 6 * TAU - 0.6, dist: 5.2 },
  };
  for (const k in P) P[k] = { ...BASE, ...P[k] };
  if (!mobile) return P;
  for (const k in P) {
    if (k === 'far') continue;
    const id = k.replace(/[01]$/, '');
    P[k] = { ...P[k], x: 0, y: sections[id] ? gapY(id) : 0.4, dist: P[k].dist * 1.9, s: 1 };
  }
  P.hero = { ...P.hero, x: 0, y: 0.45, dist: 8.6 };
  P.bottom = { ...P.bottom, dist: 6.4 };
  P.mobile = true;
  return P;
}

const Keys = createKeys();
const sts = {};
const smooth = createSmoothScroll({ gsap, ScrollTrigger, Lenis, reduceMQ });

function addKeys(P) {
  const K = (id, f, props) => Keys.add(sts[id], f, props);
  const hide = (p) => ({ ...p, vis: 0, float: 0, y: p.y + 1.2 });
  K('hero', -1, P.hero);
  K('hero', 0.2, P.hero);
  if (P.mobile) {
    // на телефоне модель живёт в «окне» в начале главы и уплывает вверх вместе с ним
    const one = (id, pose) => { K(id, -0.45, hide({ ...pose, y: pose.y - 2.4 })); K(id, -0.05, pose); K(id, 0.12, pose); K(id, 0.42, hide(pose)); };
    K('hero', 0.6, hide(P.hero));
    for (const id of ['sides', 'dead', 'touch', 'cams', 'edges', 'bottom', 'fragile', 'chip']) one(id, P[id]);
    K('fold', -0.4, hide({ ...P.fold0, y: P.fold0.y - 2.4 }));
    K('fold', 0, P.fold0);
    K('fold', 0.12, P.fold0);
    K('fold', 0.85, P.fold1);
    K('fold', 1, hide(P.fold1));
    K('colors', -0.4, hide({ ...P.colors0, y: P.colors0.y - 2.4 }));
    K('colors', 0, P.colors0);
    K('colors', 0.95, P.colors1);
    K('buy', 0.05, hide(P.colors1));
    return;
  }
  // на компьютере телефон не уходит: между главами он поворачивается, пока страница едет
  K('fold', 0, P.fold0);
  K('fold', 0.12, P.fold0);
  K('fold', 0.85, P.fold1);
  K('fold', 1, P.fold1);
  for (const id of ['sides', 'dead', 'touch', 'cams', 'edges', 'bottom', 'fragile', 'chip']) { K(id, -0.2, P[id]); K(id, 0.3, P[id]); }
  K('colors', 0, P.colors0);
  K('colors', 1, P.colors1);
  K('buy', -0.6, { ...P.colors1, vis: 1 });
  K('buy', -0.15, { ...P.colors1, vis: 0, dist: 9, float: 0 });
}

function buildChoreography(cond) {
  reducedMode = cond.reduce;
  isMobile = cond.isMobile;
  stage?.setReduced(reducedMode);
  if (reducedMode) smooth.disable(); else smooth.enable();
  const SETTERS = { fold: setFold, colors: setColors };
  for (const id of CHAPTERS) {
    if (PINNED[id]) {
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: sections[id], start: 'top top', end: reducedMode ? 'bottom top' : PINNED[id], pin: !reducedMode, scrub: reducedMode ? false : true, anticipatePin: 1,
          onUpdate: (st) => SETTERS[id](st.progress),
        },
      });
      tl.set({}, {}, 1);
      sts[id] = tl.scrollTrigger;
    } else {
      sts[id] = ScrollTrigger.create({ trigger: sections[id], start: 'top top', end: 'bottom top' });
    }
  }
  setFold(reducedMode ? 1 : 0);
  if (!reducedMode) {
    $$('.ha-h2, .ha-lead, .ha-demo, .ha-tag, .ha-specs div').forEach((el) => {
      if (el.closest('#hero')) return;
      gsap.fromTo(el, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 92%', toggleActions: 'play none none none' } });
    });
  }
  ScrollTrigger.refresh();
  return () => Keys.reset();
}
// позы зависят от раскладки: пересчитываем после каждого refresh
ScrollTrigger.addEventListener('refresh', () => {
  Keys.reset();
  addKeys(makePoses(isMobile));
  Keys.compile(window.innerHeight);
  measureBands();
  buildRim();
  detectChapter();
});

/* ---------- Каждый кадр: прокрутка → ореол, ленты, модель ---------- */

let lastY = -1;
let lastDetect = 0;
let lastT = performance.now();
let lastMinute = -1;
let torchK = 0;
function tick() {
  const now = performance.now();
  const dt = Math.min((now - lastT) / 1000, 0.05);
  lastT = now;
  const y = window.scrollY;
  if (y !== lastY || now - lastDetect > 500) { lastY = y; lastDetect = now; detectChapter(); }
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const p = clamp01(y / max);
  // свет прокрутки обходит окно; строка бежит по кругу
  rimDone.style.strokeDasharray = `${(p * 1000).toFixed(1)} 1000`;
  rimSpark.style.strokeDashoffset = `${(-(p * 1000) + 11).toFixed(1)}`;
  if (!reducedMode) {
    rimOffset = (rimOffset + dt * 46) % rimTextW;
    rimTextEl.setAttribute('startOffset', (-rimOffset).toFixed(1));
    stepBands(y);
  }
  const m = new Date().getMinutes();
  if (m !== lastMinute) { lastMinute = m; rimText(); }
  if (current === 'touch' || hold || prints.length) stepTouch(now);

  const torch = torchLevel(now);
  torchK += (torch - torchK) * (reducedMode ? 1 : 1 - Math.exp(-dt * 10));
  rim.classList.toggle('is-lit', torchK > 0.5);
  torchlight.style.opacity = (torchK * 0.9).toFixed(3);

  if (Keys.empty || !stage) return;
  const v = Keys.sample(y, reducedMode);
  if (current === 'dead' && !reducedMode) v.ry = (v.ry ?? 0) + Math.sin(now / 2600) * 1.3;
  if (current === 'sides') { if (demo.grip === 'table') v.ry += PI; }
  if (current === 'cams') { const C = CAMS[demo.cam]; v.fold = C.fold; v.ry = (v.ry ?? 0) + C.ry; v.cpix = C.cpix; if (!C.fold) v.dist = (v.dist ?? 5.4) * 1.18; }
  if (demo.twirl) v.spin = demo.twirl * TAU;
  v.torch = torch;
  const visK = clamp01(v.vis ?? 1);
  canvas.style.opacity = visK.toFixed(3);
  stage.setActive(visK > 0.02 && !document.hidden);
  stage.setTarget(v);
}
gsap.ticker.add(tick);
if (params.has('debug')) window.__x5h = { stage, Keys, ScrollTrigger, sts, demo };

window.addEventListener('pointermove', (e) => {
  if (!stage || reducedMode || e.pointerType === 'touch') return;
  stage.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
}, { passive: true });
let resizeT = 0;
window.addEventListener('resize', () => {
  stage?.resize();
  lastY = -1;
  clearTimeout(resizeT);
  resizeT = setTimeout(() => { buildRim(); measureBands(); drawNet(gripCv, gripMask, GRIPS[demo.grip].dims, [0.12, 0.88]); drawNet(deadCv, deadMask); drawCrackCv(); }, 150);
});

/* ---------- Запуск ---------- */

async function boot() {
  const timeout = (ms) => new Promise((r) => setTimeout(r, ms));
  const fonts = document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve();
  await Promise.race([Promise.all([fonts, stage ? stage.ready : null, timeout(300)]), timeout(12000)]);

  const saved = root.dataset.color;
  if (saved && saved !== 'noon' && HALO_COLORS[saved]) { applyColor(saved, { instant: true }); demo.colorIdx = COLOR_ORDER.indexOf(saved); }
  setGrip('right');
  setCam('world');
  deadRefresh();
  drawCrackCv();
  buildRim();
  measureBands();

  const mm = gsap.matchMedia();
  mm.add({
    isMobile: '(max-width: 860px)', isDesktop: '(min-width: 861px)',
    reduce: '(prefers-reduced-motion: reduce)', motion: '(prefers-reduced-motion: no-preference)',
  }, (ctx) => buildChoreography(ctx.conditions));

  const loader = $('#loader');
  const hideLoader = () => { loader.classList.add('is-done'); loader.setAttribute('aria-hidden', 'true'); };
  setTimeout(hideLoader, reducedMode ? 0 : 600);
  setTimeout(hideLoader, 1600);
  updateScreen(true);

  // ореол загорается: линия обходит окно, потом телефон подлетает и разворачивается
  if (!reducedMode) {
    gsap.fromTo(rimPath, { strokeDasharray: `${rimLen} ${rimLen}`, strokeDashoffset: rimLen }, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut', delay: 0.35, onComplete: () => { rimPath.style.strokeDasharray = ''; rimPath.style.strokeDashoffset = ''; } });
    gsap.from('.ha-orbit a', { opacity: 0, scale: 0.4, duration: 0.5, stagger: 0.06, delay: 1.2 });
  }
  if (!reducedMode && stage && window.scrollY < 10) {
    const P = makePoses(window.matchMedia('(max-width: 860px)').matches);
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
    intro = gsap.to(k, { t: 1, duration: 2.4, ease: 'expo.out', delay: 0.8, onComplete: finish });
    gsap.from('.ha-hero > *', { opacity: 0, y: 24, duration: 0.9, ease: 'power3.out', stagger: 0.09, delay: 1.1 });
    gsap.from('.ha-hero__facts li', { opacity: 0, x: 20, duration: 0.7, stagger: 0.1, delay: 1.6 });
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
