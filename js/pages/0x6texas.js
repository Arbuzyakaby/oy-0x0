/* =========================================================================
   OY 0X6 Texas — «Сквозь очки».
   Окно браузера — вид сквозь Texas: по краям контуры двух линз, «X»
   мостика, строка CamelOS 4 Horizon сверху и Nomad снизу. Очки по
   прокрутке раскрываются, поворачиваются к вам изнанкой (экран волновода
   виден только изнутри), складывают дужки, светят SignalBeam.
   Демо: FluidLens — размытая картинка, пока не найдёте диоптрии;
   RetinaKey — сетчатка, гость и прищур; Panorama — комната с экранами,
   которые висят на стене или ходят за головой; GP35 Vita — орбита и
   TripleCheck; Liquid Silicon — петля и капля жидкого металла; солнце над
   Остином прямо сейчас; HonestLight и Kill Switch; цвета; цена.
   ========================================================================= */

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createStage } from '../core/stage.js';
import { createKeys } from '../core/keys.js';
import { createOY0X6Texas, TX_COLORS } from '../models/oy0x6texas.js';
import { $, $$, clamp01, createToast, syncRadio, initRadioGroup, store } from '../core/ui.js';
import { createSmoothScroll } from '../core/scroll.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

const root = document.documentElement;
const params = new URLSearchParams(location.search);
const toast = createToast($('#toast'), gsap);
const PI = Math.PI, TAU = PI * 2;
const rad = (d) => (d * PI) / 180;
const fmt = (n, d = 1) => n.toFixed(d).replace('.', ',');
const num = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const pad2 = (n) => String(n).padStart(2, '0');
const signed = (v, d = 2) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(v), d)}`;
const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
const dprOf = () => Math.min(window.devicePixelRatio || 1, 2);
function fit(cv) {
  const dpr = dprOf();
  const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
  if (w && h && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; }
  return { w: cv.width, h: cv.height, dpr };
}
function seeded(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
function mixHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (p, sh) => (p >> sh) & 255;
  const m = (sh) => Math.round(ch(pa, sh) + (ch(pb, sh) - ch(pa, sh)) * clamp01(t));
  return `#${((1 << 24) + (m(16) << 16) + (m(8) << 8) + m(0)).toString(16).slice(1)}`;
}

/* ---------- 3D ---------- */

const canvas = $('#stage');
let stage = null;
try {
  stage = createStage(canvas, createOY0X6Texas, { forceFallback: params.has('fallback') });
} catch (err) {
  console.warn('[OY] WebGL недоступен, 3D отключено.', err);
  canvas.style.display = 'none';
}

const demo = {
  color: 'dune', colorIdx: 0,
  diopter: 0, target: -2.75, locked: false,
  retina: 'owner', scanT: 0,
  hingeFold: 0, torn: false, gap: 0,
  sun: { elev: 0, trans: 90, power: 0 }, hour: 12,
  beam: 'off',
  sw: 0, rec: false, shutter: false,
  cinema: false,
};

/* ---------- Главы ---------- */

const CHAPTERS = ['hero', 'lens', 'retina', 'panorama', 'space', 'liquid', 'sun', 'honest', 'colors', 'buy', 'specs'];
const NAMES = { hero: 'Лицо OY', lens: 'FluidLens', retina: 'RetinaKey', panorama: 'Panorama', space: 'GP35 Vita', liquid: 'Liquid Silicon', sun: 'Солнце', honest: 'HonestLight', colors: 'Цвета', buy: 'Купить', specs: 'Коротко' };
const HINTS = {
  hero: 'Прокручивайте — очки раскроются.',
  lens: 'Подстройте линзы ползунком — или доверьтесь FluidLens.',
  retina: 'Наденьте очки. Или дайте их другу.',
  panorama: 'Повесьте экран на стену и поверните голову.',
  space: 'GP35 Vita считает дни на орбите.',
  liquid: 'Петля ходит туда-обратно, металл течёт.',
  sun: '',
  honest: 'Попробуйте снимать тайком. Не выйдет.',
  colors: 'Пять цветов Техаса.',
  buy: 'Купить нельзя, посмотреть можно.',
  specs: 'Всё коротко — и ссылка на полные характеристики.',
};
const PINNED = { space: '+=160%', liquid: '+=160%', colors: '+=200%' };
const sections = Object.fromEntries(CHAPTERS.map((id) => [id, document.getElementById(id)]));
const chapterLinks = $$('[data-chapters] a');
const hudChapter = $('[data-hud-chapter]');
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
  const idx = chapterLinks.findIndex((a) => a.dataset.to === on);
  chapterLinks.forEach((a, i) => { a.classList.toggle('is-on', i === idx); a.classList.toggle('is-past', i < idx); });
  hudChapter.textContent = NAMES[id];
  spaceCv.toggleAttribute('data-on', id === 'space');
  sky.toggleAttribute('data-on', id === 'sun');
  nomad(id === 'sun' ? sunHint() : HINTS[id]);
  updateHud(true);
}

/* ---------- Вид сквозь очки: две линзы и «X» по краям окна ---------- */

const viewSvg = $('[data-view-svg]');
const viewHoles = $('[data-view-holes]');
const viewRims = $('[data-view-rims]');
const viewX = $('[data-view-x]');
const tintEl = $('[data-tint]');
// углы линзы в мм оправы (x — наружу, z — вверх) и радиусы скруглений, как в blender/build_oy0x6texas.py
const LENS = [[-24, 17], [25.4, 18.4], [21.5, -19], [-17, -21.5]];
const LENS_R = [5, 6.5, 15, 13];
function roundedPath(pts, radii) {
  const n = pts.length;
  const at = (a, b, r) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const k = Math.min(r, l / 2) / l;
    return [a[0] + dx * k, a[1] + dy * k];
  };
  let d = '';
  for (let i = 0; i < n; i++) {
    const p = pts[i], prev = pts[(i - 1 + n) % n], next = pts[(i + 1) % n];
    const a = at(p, prev, radii[i]), b = at(p, next, radii[i]);
    d += `${i ? 'L' : 'M'}${a[0].toFixed(1)} ${a[1].toFixed(1)} Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)} `;
  }
  return d + 'Z';
}
let rimLen = 0;
function buildView() {
  const w = window.innerWidth, h = window.innerHeight;
  viewSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const kx = Math.min(w * 0.0081, h * 0.03), ky = (h * 0.84) / 39.9;
  const cy = h * 0.52;
  let d = '';
  for (const side of [1, -1]) {
    const cx = w / 2 + side * 35 * kx * (w / (w + 120));
    const pts = LENS.map(([x, z]) => [cx + side * x * kx * 1.22, cy - z * ky]);
    d += roundedPath(pts, LENS_R.map((r) => r * Math.min(kx * 1.22, ky))) + ' ';
  }
  viewHoles.setAttribute('d', d);
  viewRims.setAttribute('d', d);
  // «X» мостика — между верхними краями линз, над головой у модели
  const s = Math.min(w * 0.022, h * 0.035), xc = w / 2, yc = cy - 13 * ky;
  viewX.setAttribute('d', `M${xc - s} ${yc - s}L${xc + s} ${yc + s}M${xc + s} ${yc - s}L${xc - s} ${yc + s}`);
  rimLen = viewRims.getTotalLength?.() || 0;
}
let tintCur = 0;
function tintTarget() {
  if (current === 'panorama' && demo.cinema) return 0.6;
  if (current === 'sun') return (1 - demo.sun.trans / 90) * 0.45;
  return 0;
}

/* ---------- Строка CamelOS 4 Horizon и Nomad ---------- */

const hudTime = $('[data-hud-time]');
const hudSun = $('[data-hud-sun]');
const hudBat = $('[data-hud-bat]');
const nomadEl = $('[data-nomad]');
const nomadText = $('[data-nomad-text]');
let nomadT = 0;
let nomadHold = 0;
function nomad(text, hold = 0) {
  if (!text) return;
  if (!hold && performance.now() < nomadHold) return;
  nomadHold = hold ? performance.now() + hold : 0;
  if (nomadText.textContent === text) return;
  clearTimeout(nomadT);
  if (reducedMode) { nomadText.textContent = text; return; }
  nomadEl.style.opacity = '0';
  nomadT = setTimeout(() => { nomadText.textContent = text; nomadEl.style.opacity = ''; }, 180);
}
let battery = 82;
let batT = performance.now();
function stepBattery(now) {
  const sunny = current === 'sun' && demo.sun.power > 0.05;
  const every = sunny ? 6000 / demo.sun.power : 45000;
  if (now - batT < every) return;
  batT = now;
  battery = Math.max(9, Math.min(100, battery + (sunny ? 1 : -1)));
  hudBat.textContent = `${battery} %${sunny ? ' ☀' : ''}`;
}
function clockText() {
  const d = new Date();
  hudTime.textContent = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/* ---------- Экран волновода ---------- */

let lastHudKey = '';
function updateHud(force = false) {
  if (!stage) return;
  let mode = 'home';
  const extra = { sw: demo.sw, pct: battery };
  const c = current;
  if (c === 'lens') { mode = 'lens'; extra.diopter = demo.diopter; extra.locked = demo.locked; }
  else if (c === 'retina') mode = demo.retina === 'owner' ? 'retina' : demo.retina === 'off' ? 'off' : demo.retina;
  else if (c === 'panorama') { mode = 'panorama'; extra.count = wins().length; }
  else if (c === 'space') mode = 'space';
  else if (c === 'sun') { mode = 'sun'; extra.sun = demo.sun.power; extra.tint = demo.sun.trans; }
  else if (c === 'honest') { mode = 'honest'; extra.rec = demo.rec; }
  else if (c === 'buy' || c === 'specs') mode = 'off';
  const key = mode + JSON.stringify(extra);
  if (key === lastHudKey && !force) return;
  lastHudKey = key;
  stage.setScreen(mode, extra);
}

/* ---------- 01 · FluidLens ---------- */

const eye = $('[data-eye]');
const eyeView = $('[data-eye-view]');
const eyeSharp = $('[data-eye-sharp]');
const dIn = $('[data-diopter]');
const dOut = $('[data-diopter-out]');
const dMsg = $('[data-diopter-msg]');
let wasLocked = false;
function setDiopter(v, { quiet = false } = {}) {
  demo.diopter = v;
  dIn.value = String(v);
  dOut.innerHTML = `${signed(v)}&nbsp;D`;
  const diff = Math.abs(v - demo.target);
  const blur = Math.min(12, diff * 2.2);
  eyeView.style.filter = blur < 0.05 ? '' : `blur(${blur.toFixed(2)}px)`;
  const sharp = Math.max(0, Math.round(100 - diff * 16));
  eyeSharp.textContent = `${sharp} %`;
  demo.locked = diff < 0.13;
  eye.classList.toggle('is-sharp', demo.locked);
  if (demo.locked && !wasLocked && !quiet) dMsg.innerHTML = `Резко. Ваши глаза&nbsp;— <b>${signed(demo.target)}&nbsp;D</b>. Капля в&nbsp;линзе приняла нужную форму.`;
  else if (!demo.locked && !quiet) dMsg.innerHTML = diff < 1 ? 'Почти. Ещё немного.' : 'Двигайте ползунок, пока картинка не&nbsp;станет резкой.';
  wasLocked = demo.locked;
  updateHud();
}
dIn.addEventListener('input', () => setDiopter(Number(dIn.value)));
$('[data-diopter-auto]').addEventListener('click', () => {
  const o = { v: demo.diopter };
  const done = () => {
    setDiopter(demo.target, { quiet: true });
    dMsg.innerHTML = `FluidLens нашёл ваши диоптрии за&nbsp;0,4&nbsp;с: <b>${signed(demo.target)}&nbsp;D</b>. Сканер посмотрел, как свет собирается на&nbsp;сетчатке, и&nbsp;подстроил каплю.`;
    nomad('Фокус подстроен под вас.', 2500);
  };
  if (reducedMode) { done(); return; }
  gsap.to(o, { v: demo.target, duration: 0.4, ease: 'power2.inOut', onUpdate: () => setDiopter(Math.round(o.v * 100) / 100, { quiet: true }), onComplete: done });
});
$('[data-diopter-new]').addEventListener('click', () => {
  const r = Math.random();
  const t = r < 0.7 ? -(0.75 + Math.floor(Math.random() * 24) * 0.25) : 0.75 + Math.floor(Math.random() * 12) * 0.25;
  demo.target = t;
  wasLocked = false;
  setDiopter(demo.diopter, { quiet: true });
  dMsg.innerHTML = 'Очки надел кто-то другой: картинка поплыла. Найдите его фокус.';
});

/* ---------- 02 · RetinaKey ---------- */

const retinaCv = $('[data-retina-cv]');
const retinaGrp = $('[data-retina]');
const retinaOut = $('[data-retina-out]');
const retinaLog = $('[data-retina-log]');
// сосуды: ветвятся от диска зрительного нерва; у гостя — свой рисунок
function makeVessels(seed) {
  const rnd = seeded(seed);
  const out = [];
  const grow = (x, y, a, w, len, depth) => {
    const pts = [[x, y]];
    let cx = x, cy = y, ca = a;
    const steps = 9;
    for (let i = 0; i < steps; i++) {
      ca += (rnd() - 0.5) * 0.5;
      cx += Math.cos(ca) * len / steps;
      cy += Math.sin(ca) * len / steps;
      pts.push([cx, cy]);
      if (depth < 3 && i > 2 && rnd() < 0.22) grow(cx, cy, ca + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.5), w * 0.62, len * 0.55, depth + 1);
    }
    out.push({ pts, w });
  };
  const ox = 0.64, oy = 0.5;
  for (const a of [-2.3, -2.7, 2.3, 2.75, -0.5, 0.45]) grow(ox, oy, a + (rnd() - 0.5) * 0.3, 0.012 + rnd() * 0.004, 0.42 + rnd() * 0.12, 0);
  return out;
}
const VESSELS = { owner: makeVessels(11), guest: makeVessels(4242) };
const RETINA = {
  owner: { text: 'RetinaKey узнал вас за&nbsp;<b>0,3&nbsp;с</b>, по&nbsp;двум глазам. Открыто: Panorama, почта, платежи.', log: 'владелец · открыто', bad: false },
  guest: { text: 'Чужая сетчатка. <b>Guest Eye</b>: гость видит пустые экраны и&nbsp;часы. Попытка записана в&nbsp;Love Gen&nbsp;6 Micro.', log: 'чужая сетчатка · Guest Eye', bad: true },
  panic: { text: 'Это вы, но&nbsp;прищурились. <b>Panic Glance</b> открыл «Двойника»: чистые экраны, безобидные приложения. Настоящее заперто.', log: 'прищур · «Двойник»', bad: true },
  off: { text: 'Сняли: датчик в&nbsp;носоупорах это заметил. <b>Заперто.</b> Снова откроет только ваша сетчатка.', log: 'сняты · заперто', bad: false },
};
function logRetina(text, bad) {
  const d = new Date();
  const li = document.createElement('li');
  li.className = bad ? 'is-bad' : '';
  li.innerHTML = `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())} · <b>${text}</b>`;
  retinaLog.prepend(li);
  while (retinaLog.children.length > 5) retinaLog.lastElementChild.remove();
}
function setRetina(v, { log = true } = {}) {
  if (!RETINA[v]) return;
  demo.retina = v;
  demo.scanT = performance.now();
  syncRadio(retinaGrp, v);
  retinaOut.innerHTML = RETINA[v].text;
  if (log) logRetina(RETINA[v].log, RETINA[v].bad);
  updateHud();
  if (reducedMode || current !== 'retina') drawRetina(performance.now());
}
initRadioGroup(retinaGrp, (v) => setRetina(v));
function drawRetina(now) {
  const { w, h, dpr } = fit(retinaCv);
  if (!w) return;
  const g = retinaCv.getContext('2d');
  const v = demo.retina;
  const s = Math.min(w, h);
  const cx = w / 2, cy = h / 2, R = s * 0.46;
  g.clearRect(0, 0, w, h);
  g.save();
  g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip();
  const bg = g.createRadialGradient(cx - R * 0.1, cy, R * 0.05, cx, cy, R);
  bg.addColorStop(0, '#D8643A'); bg.addColorStop(0.6, '#B0441F'); bg.addColorStop(1, '#4A140A');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  // макула и диск зрительного нерва
  const mac = g.createRadialGradient(cx - R * 0.3, cy, 0, cx - R * 0.3, cy, R * 0.22);
  mac.addColorStop(0, 'rgba(60,10,4,.55)'); mac.addColorStop(1, 'rgba(60,10,4,0)');
  g.fillStyle = mac; g.fillRect(0, 0, w, h);
  const ox = cx + (0.64 - 0.5) * 2 * R, oy = cy;
  const disc = g.createRadialGradient(ox, oy, 0, ox, oy, R * 0.14);
  disc.addColorStop(0, '#FFE6B0'); disc.addColorStop(0.7, '#F2B26A'); disc.addColorStop(1, 'rgba(242,178,106,0)');
  g.fillStyle = disc; g.beginPath(); g.arc(ox, oy, R * 0.14, 0, TAU); g.fill();
  const ves = VESSELS[v === 'guest' ? 'guest' : 'owner'];
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = '#6E0E08';
  for (const vsl of ves) {
    g.lineWidth = vsl.w * 2 * R;
    g.beginPath();
    vsl.pts.forEach(([x, y], i) => { const px = cx + (x - 0.5) * 2 * R, py = cy + (y - 0.5) * 2 * R; if (i) g.lineTo(px, py); else g.moveTo(px, py); });
    g.stroke();
  }
  // кольцо сканирования ИК 940 нм
  const t = (now - demo.scanT) / 1000;
  if (v !== 'off' && t < 1.2) {
    const k = clamp01(t / 0.6);
    g.strokeStyle = v === 'owner' ? 'rgba(255,240,200,.9)' : 'rgba(255,110,100,.9)';
    g.lineWidth = 3 * dpr;
    g.beginPath(); g.arc(cx, cy, R * k, 0, TAU); g.stroke();
    g.fillStyle = `rgba(255,255,255,${(0.12 * (1 - k)).toFixed(3)})`;
    g.fillRect(0, 0, w, h);
  }
  if (v === 'panic') {
    g.fillStyle = '#0A0503';
    const lid = R * 0.62;
    g.beginPath(); g.ellipse(cx, cy - R - lid * 0.35, R * 1.3, lid, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(cx, cy + R + lid * 0.45, R * 1.3, lid, 0, 0, TAU); g.fill();
  }
  if (v === 'off') { g.fillStyle = 'rgba(10,5,3,.82)'; g.fillRect(0, 0, w, h); }
  g.restore();
  // ободок и подпись
  g.strokeStyle = v === 'guest' ? '#FF7A6B' : getComputedStyle(root).getPropertyValue('--tx').trim() || '#E0A646';
  g.lineWidth = 2 * dpr;
  g.beginPath(); g.arc(cx, cy, R + 4 * dpr, 0, TAU); g.stroke();
  g.font = `600 ${11 * dpr}px "JetBrains Mono", monospace`;
  g.fillStyle = 'rgba(246,238,226,.75)';
  g.textAlign = 'left';
  g.fillText(v === 'off' ? 'ЗАПЕРТО' : t < 0.6 ? 'СКАН…' : v === 'owner' ? 'ВЫ · 1 НА 100 МЛН' : v === 'guest' ? 'ГОСТЬ' : 'ДВОЙНИК', 12 * dpr, h - 12 * dpr);
}

/* ---------- 03 · Panorama ---------- */

const room = $('[data-room]');
const winsEl = $('[data-wins]');
const winCount = $('[data-win-count]');
const winAdd = $('[data-win-add]');
const headIn = $('[data-head]');
const cinemaBtn = $('[data-cinema-btn]');
const placeGrp = $('[data-place]');
const MAX_WINS = 8;
const HEAD_K = 11.52; // % ширины комнаты, на которые уезжает стена при повороте головы до упора
const W = (t, x, y, w, pin, kind = '') => ({ t, x, y, w, pin, kind });
const places = {
  home: [W('Почта', 6, 10, 24, true), W('Карта · Остин', 36, 6, 27, true), W('Nomad', 70, 44, 20, false, 'nomad')],
  office: [W('KBook · экран 1', 4, 8, 28, true, 'kbook'), W('Таблица', 36, 8, 28, true), W('Созвон', 68, 8, 26, true), W('Код', 22, 50, 32, true)],
  train: [W('Кино', 28, 12, 42, false, 'film'), W('Перевод', 72, 52, 20, false)],
};
const MORE = ['Заметки', 'Музыка', 'Погода · Остин', 'Перевод', 'Фото', 'Новости', 'Fyr H1 · приложение', 'Osmium X0 · уведомления'];
let place = 'home';
let head = 0;
let moreI = 0;
const wins = () => places[place];
function renderWins() {
  winsEl.textContent = '';
  wins().forEach((wd, i) => {
    const el = document.createElement('div');
    el.className = `tx-win${wd.pin ? ' is-pinned' : ''}${wd.kind ? ` tx-win--${wd.kind}` : ''}`;
    el.setAttribute('role', 'listitem');
    el.dataset.i = String(i);
    el.style.setProperty('--w', `${wd.w}%`);
    const body = wd.kind === 'film' ? '<b>▶ 2:14:08</b>' : wd.kind === 'nomad' ? '<b>Nomad</b><i></i><i></i>' : '<i></i><i></i><i></i><i></i>';
    el.innerHTML = `<div class="tx-win__bar"><span>${wd.t}</span><button type="button" data-pin aria-pressed="${wd.pin}" aria-label="${wd.pin ? 'Открепить от комнаты' : 'Закрепить в комнате'}" title="${wd.pin ? 'Висит в комнате' : 'Ходит за головой'}">${wd.pin ? '⌖' : '◎'}</button><button type="button" data-close aria-label="Закрыть экран «${wd.t}»">×</button></div><div class="tx-win__body">${body}</div>`;
    winsEl.append(el);
  });
  placeWins();
  const n = wins().length;
  winCount.textContent = `${n} из ${MAX_WINS}`;
  winAdd.disabled = n >= MAX_WINS;
  updateHud();
}
function placeWins() {
  room.style.setProperty('--head', head.toFixed(3));
  $$('.tx-win', winsEl).forEach((el) => {
    const wd = wins()[Number(el.dataset.i)];
    if (!wd) return;
    el.style.setProperty('--x', (wd.pin ? wd.x - head * HEAD_K : wd.x).toFixed(2));
    el.style.setProperty('--y', wd.y.toFixed(2));
  });
}
function setHead(v) {
  head = Math.max(-1, Math.min(1, v));
  headIn.value = String(head);
  placeWins();
}
function addWin(t, kind = '', at = null) {
  if (wins().length >= MAX_WINS) return false;
  const n = wins().length;
  const p = at || { x: 8 + ((n * 23) % 64), y: 14 + ((n * 17) % 46) };
  // новый экран появляется перед глазами: в мировых координатах это смещение на поворот головы
  wins().push(W(t, p.x + head * HEAD_K, p.y, 24, true, kind));
  return true;
}
winAdd.addEventListener('click', () => {
  if (!addWin(MORE[moreI++ % MORE.length])) return;
  renderWins();
  nomad(wins().length === MAX_WINS ? 'Восемь из восьми: больше Panorama не держит.' : 'Новый экран закреплён там, куда вы смотрите.', 2600);
});
$('[data-karavan]').addEventListener('click', () => {
  let added = 0;
  for (let i = 2; i <= 4; i++) if (addWin(`KBook · экран ${i}`, 'kbook', { x: 6 + (i - 2) * 31, y: 56 })) added++;
  renderWins();
  if (added === 3) nomad('Karavan: KBook получил ещё три монитора. Без серверов.', 3000);
  else if (added) toast(`Поместилось только ${added}: больше восьми экранов не бывает.`);
  else toast('Мест нет: восемь из восьми. Закройте какой-нибудь экран.');
});
cinemaBtn.addEventListener('click', () => {
  demo.cinema = !demo.cinema;
  cinemaBtn.setAttribute('aria-pressed', String(demo.cinema));
  room.classList.toggle('is-cinema', demo.cinema);
  nomad(demo.cinema ? 'Cinema: ShadeGlass погас полностью, один экран на 300″.' : 'Экраны вернулись на свои места.', 3000);
});
initRadioGroup(placeGrp, (v) => {
  if (!places[v]) return;
  place = v;
  syncRadio(placeGrp, v);
  renderWins();
  nomad({ home: 'Дом: экраны там, где вы их оставили.', office: 'Офис: четыре экрана над столом.', train: 'Поезд: экраны ходят за головой — вагон качается.' }[v], 2600);
});
headIn.addEventListener('input', () => setHead(Number(headIn.value)));
winsEl.addEventListener('click', (e) => {
  const el = e.target.closest('.tx-win');
  if (!el) return;
  const wd = wins()[Number(el.dataset.i)];
  if (e.target.closest('[data-close]')) { wins().splice(Number(el.dataset.i), 1); renderWins(); return; }
  if (e.target.closest('[data-pin]')) {
    // переводим между «в комнате» и «перед глазами», не сдвигая экран на месте
    wd.x = wd.pin ? wd.x - head * HEAD_K : wd.x + head * HEAD_K;
    wd.pin = !wd.pin;
    renderWins();
    nomad(wd.pin ? `«${wd.t}» висит в комнате.` : `«${wd.t}» теперь ходит за головой.`, 2400);
  }
});
let drag = null;
winsEl.addEventListener('pointerdown', (e) => {
  const bar = e.target.closest('.tx-win__bar');
  if (!bar || e.target.closest('button')) return;
  const el = bar.closest('.tx-win');
  const wd = wins()[Number(el.dataset.i)];
  const r = room.getBoundingClientRect();
  drag = { el, wd, id: e.pointerId, sx: e.clientX, sy: e.clientY, x0: wd.x, y0: wd.y, rw: r.width, rh: r.height };
  el.classList.add('is-drag');
  bar.setPointerCapture(e.pointerId);
  e.preventDefault();
});
winsEl.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const dx = ((e.clientX - drag.sx) / drag.rw) * 100, dy = ((e.clientY - drag.sy) / drag.rh) * 100;
  drag.wd.x = drag.x0 + dx;
  drag.wd.y = Math.max(0, Math.min(84, drag.y0 + dy));
  placeWins();
});
const endDrag = () => { if (!drag) return; drag.el.classList.remove('is-drag'); drag = null; };
winsEl.addEventListener('pointerup', endDrag);
winsEl.addEventListener('pointercancel', endDrag);
// мышь по комнате — это поворот головы
room.addEventListener('pointermove', (e) => {
  if (drag || e.pointerType === 'touch' || demo.cinema) return;
  const r = room.getBoundingClientRect();
  setHead((((e.clientX - r.left) / r.width) * 2 - 1) * 1.1);
});
room.addEventListener('pointerleave', () => { if (!drag && !reducedMode) gsap.to({ v: head }, { v: 0, duration: 0.6, ease: 'power2.out', onUpdate() { setHead(this.targets()[0].v); } }); });

/* ---------- 04 · GP35 Vita: орбита и TripleCheck ---------- */

const spaceCv = $('[data-space-cv]');
const spaceDays = $('[data-space-days]');
const spaceHits = $('[data-space-hits]');
const tripleOut = $('[data-triple-out]');
const cores = $$('[data-core]');
const STARS = (() => { const r = seeded(9); return Array.from({ length: 160 }, () => [r(), r(), r()]); })();
const streaks = [];
let rayBusy = false;
let spaceP = 0;
function setSpace(p) {
  spaceP = p;
  const days = Math.round(p * 412);
  spaceDays.textContent = `${days} ${days % 10 === 1 && days % 100 !== 11 ? 'день' : [2, 3, 4].includes(days % 10) && ![12, 13, 14].includes(days % 100) ? 'дня' : 'дней'}`;
  spaceHits.textContent = num(Math.round(p * 412 * 2861));
}
function drawSpace(now) {
  const { w, h, dpr } = fit(spaceCv);
  if (!w) return;
  const g = spaceCv.getContext('2d');
  const t = now / 1000;
  g.clearRect(0, 0, w, h);
  for (const [x, y, b] of STARS) {
    g.globalAlpha = 0.25 + 0.6 * b * (reducedMode ? 1 : 0.7 + 0.3 * Math.sin(t * 1.3 + b * 40));
    g.fillStyle = '#fff';
    g.fillRect(x * w, y * h * 0.8, (0.6 + b) * dpr, (0.6 + b) * dpr);
  }
  g.globalAlpha = 1;
  // Земля внизу и атмосфера
  const R = Math.max(w, h) * 1.1, ex = w * 0.5, ey = h + R * 0.84;
  const glow = g.createRadialGradient(ex, ey, R * 0.98, ex, ey, R * 1.06);
  glow.addColorStop(0, 'rgba(90,160,255,.55)'); glow.addColorStop(1, 'rgba(90,160,255,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(ex, ey, R * 1.06, 0, TAU); g.fill();
  const earth = g.createRadialGradient(ex, ey - R * 0.9, R * 0.1, ex, ey, R);
  earth.addColorStop(0, '#1C4A7A'); earth.addColorStop(0.8, '#0B1E36'); earth.addColorStop(1, '#0A1626');
  g.fillStyle = earth; g.beginPath(); g.arc(ex, ey, R, 0, TAU); g.fill();
  // спутник Vita-1 идёт по дуге; положение — доля прокрутки главы
  const a = -PI / 2 + (spaceP - 0.5) * 0.7 + (reducedMode ? 0 : Math.sin(t * 0.2) * 0.01);
  const sx = ex + Math.cos(a) * R * 1.14, sy = ey + Math.sin(a) * R * 1.14;
  g.save();
  g.translate(sx, sy);
  g.rotate(a + PI / 2);
  g.fillStyle = '#2E4A86';
  g.fillRect(-26 * dpr, -3 * dpr, 18 * dpr, 6 * dpr);
  g.fillRect(8 * dpr, -3 * dpr, 18 * dpr, 6 * dpr);
  g.fillStyle = '#D9D2C2';
  g.fillRect(-6 * dpr, -6 * dpr, 12 * dpr, 12 * dpr);
  g.restore();
  g.font = `600 ${10 * dpr}px "JetBrains Mono", monospace`;
  g.fillStyle = 'rgba(246,238,226,.6)';
  g.fillText('VITA-1 · GP35', sx + 30 * dpr, sy - 8 * dpr);
  // космические частицы: короткие яркие штрихи
  if (!reducedMode && Math.random() < 0.08) streaks.push({ x: Math.random() * w, y: Math.random() * h * 0.7, a: Math.random() * TAU, t: now, l: (40 + Math.random() * 80) * dpr });
  for (let i = streaks.length - 1; i >= 0; i--) {
    const s = streaks[i];
    const k = (now - s.t) / 400;
    if (k > 1) { streaks.splice(i, 1); continue; }
    g.strokeStyle = s.big ? `rgba(255,140,120,${1 - k})` : `rgba(200,220,255,${(1 - k) * 0.8})`;
    g.lineWidth = (s.big ? 3 : 1.2) * dpr;
    g.beginPath();
    g.moveTo(s.x, s.y);
    g.lineTo(s.x + Math.cos(s.a) * s.l * k, s.y + Math.sin(s.a) * s.l * k);
    g.stroke();
  }
}
$('[data-ray]').addEventListener('click', () => {
  if (rayBusy) return;
  rayBusy = true;
  const i = Math.floor(Math.random() * 3);
  const { w, h } = fit(spaceCv);
  streaks.push({ x: w * 0.1, y: h * 0.1, a: 0.6, t: performance.now(), l: Math.hypot(w, h) * 0.8, big: true });
  cores[i].classList.add('is-hit');
  cores[i].querySelector('b').textContent = '✗';
  tripleOut.innerHTML = `Частица перевернула бит: <b>ядро ${i + 1}</b> ответило иначе. Два других совпали&nbsp;— TripleCheck берёт их ответ, а&nbsp;ядро ${i + 1} пересчитывает.`;
  setTimeout(() => {
    cores[i].classList.remove('is-hit');
    cores[i].querySelector('b').textContent = '✓';
    tripleOut.innerHTML = `Ядро ${i + 1} пересчитало и&nbsp;снова совпало. Три ответа из&nbsp;трёх&nbsp;— открыто.`;
    rayBusy = false;
  }, reducedMode ? 900 : 1800);
});

/* ---------- 05 · Liquid Silicon: петля и капля ---------- */

const hingeArm = $('[data-hinge-arm]');
const chPath = $('[data-ch]');
const flowPath = $('[data-flow]');
const tearPath = $('[data-tear]');
const drop = $('[data-drop]');
const hingeAngle = $('[data-hinge-angle]');
const hingeCount = $('[data-hinge-count]');
const hingeState = $('[data-hinge-state]');
let hinges = 1204;
let closedOnce = false;
let flowLen = 300;
let dropS = 0;
const PIVOT = [170, 110];
function setHinge(fold) {
  demo.hingeFold = fold;
  const deg = -fold * 80;
  const th = rad(deg);
  const P = (s) => `${(PIVOT[0] + s * Math.cos(th)).toFixed(1)} ${(PIVOT[1] + s * Math.sin(th)).toFixed(1)}`;
  const d = `M30 110 H150 Q170 110 ${P(20)} L${P(160)}`;
  chPath.setAttribute('d', d);
  flowPath.setAttribute('d', d);
  hingeArm.setAttribute('transform', `rotate(${deg.toFixed(2)} ${PIVOT[0]} ${PIVOT[1]})`);
  tearPath.setAttribute('transform', `rotate(${deg.toFixed(2)} ${PIVOT[0]} ${PIVOT[1]})`);
  flowLen = flowPath.getTotalLength?.() || 300;
  hingeAngle.textContent = `${Math.round(fold * 90)}°`;
  if (fold > 0.96 && !closedOnce) { closedOnce = true; hinges++; hingeCount.innerHTML = num(hinges).replace(' ', '&nbsp;'); }
  if (fold < 0.5) closedOnce = false;
  paintFlow();
}
function paintFlow() {
  const tearAt = flowLen - 80;
  if (demo.gap > 0.3) {
    flowPath.style.strokeDasharray = `${(tearAt - demo.gap / 2).toFixed(1)} ${demo.gap.toFixed(1)} ${flowLen}`;
  } else flowPath.style.strokeDasharray = '';
}
function stepDrop(dt) {
  const tearAt = flowLen - 80 - demo.gap / 2 - 6;
  const speed = 120;
  if (!reducedMode) dropS += dt * speed;
  if (dropS > flowLen) dropS = 0;
  if (demo.gap > 0.3 && dropS > tearAt) dropS = tearAt;
  const p = flowPath.getPointAtLength(dropS);
  drop.setAttribute('cx', p.x.toFixed(1));
  drop.setAttribute('cy', p.y.toFixed(1));
}
$('[data-tear-btn]').addEventListener('click', (e) => {
  if (demo.torn) return;
  demo.torn = true;
  e.currentTarget.disabled = true;
  demo.gap = 16;
  tearPath.style.opacity = '1';
  hingeState.textContent = 'надорван';
  paintFlow();
  const heal = () => {
    hingeState.textContent = 'цел: металл стёкся';
    tearPath.style.opacity = '0';
    demo.torn = false;
    demo.gap = 0;
    paintFlow();
    e.currentTarget.disabled = false;
    nomad('FlowTrace: канал снова цел. Пайки нет — чинить нечего.', 3000);
  };
  if (reducedMode) { setTimeout(heal, 900); return; }
  setTimeout(() => { hingeState.textContent = 'стекается…'; }, 700);
  gsap.to(demo, { gap: 0, duration: 1.4, delay: 0.8, ease: 'power2.inOut', onUpdate: paintFlow, onComplete: heal });
});
function setLiquid(p) {
  // за главу петля дважды открывается и закрывается
  setHinge(0.5 - 0.5 * Math.cos(p * TAU * 2));
}

/* ---------- 06 · Солнце над Остином ---------- */

const LAT = 30.27, LON = -97.74;
const sky = $('[data-sky-bg]');
const arc = $('[data-arc]');
const arcSun = $('[data-arc-sun]');
const sunTime = $('[data-sun-time]');
const sunElev = $('[data-sun-elev]');
const sunTint = $('[data-sun-tint]');
const sunPower = $('[data-sun-power]');
const hourIn = $('[data-hour]');
const beamGrp = $('[data-beam]');
function austinNow() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date()).map((p) => [p.type, p.value]));
  const y = +parts.year, m = +parts.month, d = +parts.day, hh = +parts.hour, mm = +parts.minute;
  const offset = Math.round(((Date.UTC(y, m - 1, d, hh, mm) - Date.now()) / 3.6e6) * 4) / 4;
  return { y, m, d, hour: hh + mm / 60, offset };
}
let austin = { y: 2036, m: 3, d: 20, hour: 12, offset: -5 };
try { austin = austinNow(); } catch { /* без Intl — весеннее равноденствие */ }
// Высота солнца по формулам NOAA: склонение, уравнение времени, часовой угол
function elevation(hourLocal) {
  const doy = Math.floor((Date.UTC(austin.y, austin.m - 1, austin.d) - Date.UTC(austin.y, 0, 0)) / 864e5);
  const utcH = hourLocal - austin.offset;
  const gm = (TAU / 365) * (doy - 1 + (utcH - 12) / 24);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(gm) - 0.032077 * Math.sin(gm) - 0.014615 * Math.cos(2 * gm) - 0.040849 * Math.sin(2 * gm));
  const decl = 0.006918 - 0.399912 * Math.cos(gm) + 0.070257 * Math.sin(gm) - 0.006758 * Math.cos(2 * gm) + 0.000907 * Math.sin(2 * gm) - 0.002697 * Math.cos(3 * gm) + 0.00148 * Math.sin(3 * gm);
  const tst = utcH * 60 + eqt + 4 * LON;
  const ha = rad(tst / 4 - 180);
  const cz = Math.sin(rad(LAT)) * Math.sin(decl) + Math.cos(rad(LAT)) * Math.cos(decl) * Math.cos(ha);
  return 90 - (Math.acos(Math.max(-1, Math.min(1, cz))) * 180) / PI;
}
const sunSpan = (() => {
  let rise = 6, set = 18;
  let prev = elevation(0);
  for (let hh = 0.05; hh <= 24; hh += 0.05) {
    const e = elevation(hh);
    if (prev <= 0 && e > 0) rise = hh;
    if (prev > 0 && e <= 0) set = hh;
    prev = e;
  }
  return { rise, set };
})();
function hhmm(h) { const m = Math.round(((h % 24) + 24) % 24 * 60); return `${pad2(Math.floor(m / 60) % 24)}:${pad2(m % 60)}`; }
function sunHint() {
  const e = demo.sun.elev;
  if (e > 30) return `В Остине ${hhmm(demo.hour)}, солнце высоко: ShadeGlass темнеет, панели заряжают.`;
  if (e > 0) return `В Остине ${hhmm(demo.hour)}, солнце низко: стёкла почти прозрачны.`;
  return `В Остине ${hhmm(demo.hour)}, ночь. Включите SignalBeam.`;
}
const SKY = { night: ['#0A0C16', '#0E0B08'], dusk: ['#2E1C34', '#4E2412'], day: ['#1A3350', '#3E2C1A'] };
function setHour(hh, { hint = true } = {}) {
  demo.hour = hh;
  hourIn.value = String(hh);
  const e = elevation(hh);
  const day = e > 0;
  const trans = day ? Math.round(90 - 78 * clamp01(e / 60)) : 90;
  const power = day ? clamp01(Math.sin(rad(e)) / Math.sin(rad(78))) : 0;
  demo.sun = { elev: e, trans, power };
  sunTime.textContent = hhmm(hh);
  sunElev.innerHTML = day ? `${Math.round(e)}°` : `ниже на&nbsp;${Math.round(-e)}°`;
  sunTint.innerHTML = `пропускает ${trans}&nbsp;%`;
  sunPower.innerHTML = day ? `~${Math.round(40 * power)}&nbsp;мин за&nbsp;час` : 'ничего: ночь';
  // точка на дуге: днём — солнце от восхода к закату, ночью — луна
  const { rise, set } = sunSpan;
  let t = day ? (hh - rise) / (set - rise) : (((hh - set + 24) % 24) / (24 - (set - rise)));
  t = clamp01(t);
  const bx = (1 - t) ** 2 * 10 + 2 * (1 - t) * t * 160 + t * t * 310;
  const by = (1 - t) ** 2 * 130 + 2 * (1 - t) * t * -60 + t * t * 130;
  arcSun.setAttribute('cx', bx.toFixed(1));
  arcSun.setAttribute('cy', by.toFixed(1));
  arc.classList.toggle('is-night', !day);
  const [a, b] = e < -6 ? SKY.night : e < 6 ? [mixHex(SKY.night[0], SKY.dusk[0], (e + 6) / 12), mixHex(SKY.night[1], SKY.dusk[1], (e + 6) / 12)] : [mixHex(SKY.dusk[0], SKY.day[0], (e - 6) / 30), mixHex(SKY.dusk[1], SKY.day[1], (e - 6) / 30)];
  sky.style.setProperty('--sky-a', a);
  sky.style.setProperty('--sky-b', b);
  hudSun.textContent = day ? `☀ ${Math.round(e)}°` : '☾';
  if (hint && current === 'sun') nomad(sunHint(), 0);
  updateHud();
}
hourIn.addEventListener('input', () => setHour(Number(hourIn.value)));
$('[data-hour-now]').addEventListener('click', () => {
  try { austin = austinNow(); } catch { /* оставляем */ }
  setHour(Math.round(austin.hour * 4) / 4);
});
initRadioGroup(beamGrp, (v) => {
  syncRadio(beamGrp, v);
  demo.beam = v;
  stage?.setBeamColor(v === 'red' || v === 'sos' ? 'red' : 'white');
  if (v === 'red') nomad('Красный свет не сбивает ночное зрение.', 2600);
  if (v === 'sos') nomad('SOS: три коротких, три длинных, три коротких.', 2600);
});
const SOS = [1, 0, 1, 0, 1, 0, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0];
function beamLevel(now) {
  if (demo.beam === 'off' || current !== 'sun') return 0;
  if (demo.beam === 'sos') return SOS[Math.floor(now / 220) % SOS.length];
  return demo.beam === 'red' ? 0.8 : 1;
}

/* ---------- 07 · HonestLight и Kill Switch ---------- */

const swGrp = $('[data-switch]');
const finder = $('[data-finder]');
const recLabel = $('[data-rec-label]');
const recBtn = $('[data-rec]');
const shutBtn = $('[data-shutter]');
const powerList = $('[data-power]');
function paintHonest() {
  const silent = demo.sw === 1, air = demo.sw === -1;
  finder.classList.toggle('is-rec', demo.rec);
  finder.classList.toggle('is-shut', demo.shutter);
  recLabel.innerHTML = demo.rec ? (demo.shutter ? 'шторка закрыта · огоньки горят' : 'снимает · огоньки горят') : silent ? 'обесточена' : 'не&nbsp;снимает';
  recBtn.setAttribute('aria-pressed', String(demo.rec));
  recBtn.textContent = demo.rec ? 'Остановить' : 'Снимать';
  shutBtn.setAttribute('aria-pressed', String(demo.shutter));
  const rows = [
    ['Камера 50 Мп', !silent],
    ['HonestLight', demo.rec],
    ['Микрофоны × 5', !silent],
    ['RetinaKey', !silent],
    ['FM4 Mini · 5G', !air],
    ['Wi-Fi 7 · BT 6', !air],
    ['GP35 Vita', true],
    ['Экраны', true],
  ];
  powerList.innerHTML = rows.map(([n, on]) => `<li class="${on ? '' : 'is-off'}"><span>${n}</span><b>${on ? (n === 'HonestLight' ? 'горит' : 'ток') : n === 'HonestLight' ? 'не горит' : 'нет тока'}</b></li>`).join('');
  updateHud();
}
initRadioGroup(swGrp, (v) => {
  demo.sw = Number(v);
  syncRadio(swGrp, v);
  if (demo.sw === 1 && demo.rec) { demo.rec = false; nomad('Silent: камера обесточена, запись оборвалась на полуслове.', 3000); }
  else nomad(demo.sw === 1 ? 'Silent: камера, микрофоны и сканеры без тока.' : demo.sw === -1 ? 'Air: никакой сети. Всё остальное работает.' : 'On: всё включено.', 2600);
  paintHonest();
});
recBtn.addEventListener('click', () => {
  if (demo.sw === 1 && !demo.rec) { toast('Kill Switch в положении Silent: у камеры нет тока. Снимать нечем.'); return; }
  demo.rec = !demo.rec;
  if (demo.rec) nomad('Огоньки на «X» горят: все вокруг видят, что вы снимаете.', 3000);
  paintHonest();
});
shutBtn.addEventListener('click', () => {
  demo.shutter = !demo.shutter;
  nomad(demo.shutter ? 'Шторка закрыла камеру: стекло потемнело.' : 'Шторка открыта.', 2200);
  paintHonest();
});

/* ---------- 08 · Цвета ---------- */

const COLOR_ORDER = ['dune', 'canyon', 'sage', 'cotton', 'midnight'];
const COLOR_NOTES = {
  dune: 'Бархан — цвет дюны в полдень. Лицо модели.',
  canyon: 'Каньон — ржаво-красный камень Пало-Дуро на закате.',
  sage: 'Шалфей — серо-зелёный куст у дороги через прерию.',
  cotton: 'Хлопок — белый, как поле перед сбором. Ацетат и правда из хлопка.',
  midnight: 'Полночь — небо над пустыней, когда звёзд больше, чем темноты.',
};
const colorGrps = [$('[data-colors]'), $('[data-colors-buy]')];
const colorText = $('[data-color-text]');
const buyColor = $('[data-buy-color]');
function applyColor(v, { instant = false } = {}) {
  if (!TX_COLORS[v]) return;
  demo.color = v;
  colorGrps.forEach((g) => syncRadio(g, v));
  root.dataset.color = v;
  store.set('oy-x6t-color', v);
  colorText.textContent = COLOR_NOTES[v];
  buyColor.textContent = TX_COLORS[v].label;
  stage?.setBodyColor(v, instant);
  if (current === 'retina') drawRetina(performance.now());
}
colorGrps.forEach((g) => initRadioGroup(g, (v) => { applyColor(v); demo.colorIdx = COLOR_ORDER.indexOf(v); }));
function setColors(p) {
  const idx = Math.min(COLOR_ORDER.length - 1, Math.floor(clamp01((p - 0.04) / 0.92) * COLOR_ORDER.length));
  if (idx !== demo.colorIdx) { demo.colorIdx = idx; applyColor(COLOR_ORDER[idx]); }
}

/* ---------- 09 · Купить ---------- */

const curGrp = $('[data-cur]');
const memGrp = $('[data-mem]');
const sizeGrp = $('[data-size]');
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
initRadioGroup(sizeGrp, (v) => syncRadio(sizeGrp, v));
paintTotal(false);
$('[data-buy]').addEventListener('click', () => toast('Купить здесь нельзя: это концепт. Зато вы посмотрели на мир сквозь него.'));

/* ---------- Позы ---------- */

const BASE = { x: 0, y: 0, fx: 0, fy: 0, fz: 0, fzk: 1, rx: 0.12, ry: 0, rz: 0, s: 1, dist: 5.8, float: 1, vis: 1, spin: 0, fold: 0, hud: 0, shade: 0.35 };
// x — середина пустой колонки главы: очки стоят между текстом и демо
function gapX(id, fallback = 0) {
  const g = sections[id]?.querySelector('.tx-gap');
  if (!g || !g.offsetWidth) return fallback;
  const r = g.getBoundingClientRect();
  return ((r.left + r.width / 2) / window.innerWidth) * 2 - 1;
}
function gapY(id) {
  const g = sections[id]?.querySelector('.tx-gap');
  if (!g) return 0.4;
  const sec = sections[id];
  const top = g.getBoundingClientRect().top - sec.getBoundingClientRect().top + g.offsetHeight / 2;
  return 1 - 2 * (top / window.innerHeight);
}
// очки спереди, изнанкой к вам (там экран) и сверху (там петли)
function makePoses(mobile) {
  const P = {
    far: { x: 0.25, y: 0.6, rx: 0.7, ry: -1.9, rz: 0.25, dist: 22, float: 0, fold: 1 },
    hero: { x: 0.46, y: 0.24, rx: 0.14, ry: -0.42, rz: 0.02, dist: 5.4 },
    lens: { x: gapX('lens'), rx: 0.18, ry: PI - 0.36, dist: 5.9, fold: 0.22, hud: 1, shade: 0.12 },
    retina: { x: gapX('retina'), rx: 0.06, ry: PI + 0.36, dist: 5.8, fold: 0.22, hud: 1, shade: 0.12 },
    space0: { x: gapX('space'), rx: 0.32, ry: -0.95, dist: 6.8 },
    space1: { x: gapX('space'), rx: 0.22, ry: 0.85, dist: 6.8 },
    liquid: { x: gapX('liquid'), rx: 0.95, ry: 0.5, rz: 0.1, dist: 6.6 },
    sun: { x: gapX('sun'), rx: 0.12, ry: -0.95, dist: 7 },
    honest: { x: gapX('honest'), fy: 0.06, fzk: 0, rx: 0.06, ry: -0.24, dist: 4.8 },
    colors0: { x: gapX('colors', 0.5), rx: 0.16, ry: -0.6, dist: 5 },
    colors1: { x: gapX('colors', 0.5), rx: 0.16, ry: TAU - 0.6, dist: 5 },
  };
  for (const k in P) P[k] = { ...BASE, ...P[k] };
  if (!mobile) return P;
  // на телефоне очки широкие для узкого экрана: отходим, чтобы поместились по ширине
  const aspect = window.innerWidth / window.innerHeight;
  const need = 2.2 / (2 * Math.tan(rad(14)) * aspect);
  for (const k in P) {
    if (k === 'far') continue;
    const id = k.replace(/[01]$/, '');
    P[k] = { ...P[k], x: 0, y: sections[id] ? gapY(id) : 0.4, dist: Math.max(P[k].dist, need * (k === 'honest' ? 0.75 : 1)), s: 1 };
  }
  P.hero = { ...P.hero, x: 0, y: 0.56, dist: need * 0.95 };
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
    const one = (id, pose) => { K(id, -0.45, hide({ ...pose, y: pose.y - 2.4 })); K(id, -0.05, pose); K(id, 0.12, pose); K(id, 0.42, hide(pose)); };
    K('hero', 0.6, hide(P.hero));
    for (const id of ['lens', 'retina', 'sun', 'honest']) one(id, P[id]);
    K('space', -0.4, hide({ ...P.space0, y: P.space0.y - 2.4 }));
    K('space', 0, P.space0);
    K('space', 0.9, P.space1);
    K('space', 1, hide(P.space1));
    K('liquid', -0.4, hide({ ...P.liquid, y: P.liquid.y - 2.4 }));
    K('liquid', 0, P.liquid);
    K('liquid', 1, P.liquid);
    K('sun', -0.6, hide(P.liquid));
    K('colors', -0.4, hide({ ...P.colors0, y: P.colors0.y - 2.4 }));
    K('colors', 0, P.colors0);
    K('colors', 0.95, P.colors1);
    K('buy', 0.05, hide(P.colors1));
    return;
  }
  // на компьютере очки не уходят, кроме комнаты Panorama: там они «на вас»
  for (const id of ['lens', 'retina']) { K(id, -0.25, P[id]); K(id, 0.3, P[id]); }
  K('panorama', -0.2, hide(P.retina));
  K('space', -0.6, hide(P.space0));
  K('space', -0.1, P.space0);
  K('space', 1, P.space1);
  K('liquid', -0.35, P.liquid);
  K('liquid', 1, P.liquid);
  for (const id of ['sun', 'honest']) { K(id, -0.25, P[id]); K(id, 0.3, P[id]); }
  K('colors', 0, P.colors0);
  K('colors', 1, P.colors1);
  K('buy', -0.6, P.colors1);
  K('buy', -0.15, { ...P.colors1, vis: 0, dist: 9, float: 0 });
}

function buildChoreography(cond) {
  reducedMode = cond.reduce;
  isMobile = cond.isMobile;
  stage?.setReduced(reducedMode);
  if (reducedMode) smooth.disable(); else smooth.enable();
  const SETTERS = { space: setSpace, liquid: setLiquid, colors: setColors };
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
  if (reducedMode) { setSpace(1); setLiquid(0); }
  if (!reducedMode) {
    $$('.tx-h2, .tx-lead, .tx-demo, .tx-tag, .tx-specs div, .tx-room, .tx-card').forEach((el) => {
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
  buildView();
  detectChapter();
});

/* ---------- Каждый кадр ---------- */

let lastY = -1;
let lastDetect = 0;
let lastT = performance.now();
let lastMinute = -1;
let beamK = 0;
function tick() {
  const now = performance.now();
  const dt = Math.min((now - lastT) / 1000, 0.05);
  lastT = now;
  const y = window.scrollY;
  if (y !== lastY || now - lastDetect > 500) { lastY = y; lastDetect = now; detectChapter(); }
  const m = new Date().getMinutes();
  if (m !== lastMinute) { lastMinute = m; clockText(); }
  stepBattery(now);

  // ShadeGlass тонирует всё окно: в полдень над Остином и в Cinema
  const tt = tintTarget();
  tintCur += (tt - tintCur) * (reducedMode ? 1 : 1 - Math.exp(-dt * 3));
  tintEl.style.opacity = tintCur.toFixed(3);

  if (current === 'retina') drawRetina(now);
  if (current === 'space') drawSpace(now);
  if (current === 'liquid' || current === 'space' || current === 'sun') stepDrop(dt);

  const beam = beamLevel(now);
  beamK += (beam - beamK) * (reducedMode ? 1 : 1 - Math.exp(-dt * 12));

  if (Keys.empty || !stage) return;
  const v = Keys.sample(y, reducedMode);
  const fold = current === 'liquid' ? demo.hingeFold : v.fold;
  v.fold = fold;
  v.fz = -(0.62 * (1 - fold) + 0.06) * (v.fzk ?? 1);
  v.sw = demo.sw;
  v.honest = demo.rec ? 1 : 0;
  v.cam = demo.shutter ? 1 : 0;
  v.flow = current === 'liquid' ? 1 : 0;
  v.ir = current === 'retina' && demo.retina !== 'off' && now - demo.scanT < 900 ? 1 : 0;
  v.beam = beamK;
  if (current === 'sun') { v.shade = 1 - demo.sun.trans / 100; v.solar = demo.sun.power; } else v.solar = 0;
  if (current === 'retina' && demo.retina === 'off') v.hud = 0;
  const visK = clamp01(v.vis ?? 1);
  canvas.style.opacity = visK.toFixed(3);
  stage.setActive(visK > 0.02 && !document.hidden);
  stage.setTarget(v);
}
gsap.ticker.add(tick);
if (params.has('debug')) window.__x6t = { stage, Keys, ScrollTrigger, sts, demo };

window.addEventListener('pointermove', (e) => {
  if (!stage || reducedMode || e.pointerType === 'touch') return;
  stage.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
}, { passive: true });
let resizeT = 0;
window.addEventListener('resize', () => {
  stage?.resize();
  lastY = -1;
  clearTimeout(resizeT);
  resizeT = setTimeout(() => { buildView(); placeWins(); drawRetina(performance.now()); }, 150);
});

/* ---------- Запуск ---------- */

async function boot() {
  const timeout = (ms) => new Promise((r) => setTimeout(r, ms));
  const fonts = document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve();
  await Promise.race([Promise.all([fonts, stage ? stage.ready : null, timeout(300)]), timeout(12000)]);

  const saved = root.dataset.color;
  if (saved && saved !== 'dune' && TX_COLORS[saved]) { applyColor(saved, { instant: true }); demo.colorIdx = COLOR_ORDER.indexOf(saved); }
  setDiopter(0, { quiet: true });
  setRetina('owner', { log: false });
  logRetina('владелец · открыто', false);
  renderWins();
  setSpace(0);
  setHinge(0);
  setHour(Math.round(austin.hour * 4) / 4, { hint: false });
  paintHonest();
  clockText();
  hudBat.textContent = `${battery} %`;
  buildView();

  const mm = gsap.matchMedia();
  mm.add({
    isMobile: '(max-width: 860px)', isDesktop: '(min-width: 861px)',
    reduce: '(prefers-reduced-motion: reduce)', motion: '(prefers-reduced-motion: no-preference)',
  }, (ctx) => buildChoreography(ctx.conditions));

  const loader = $('#loader');
  const hideLoader = () => { loader.classList.add('is-done'); loader.setAttribute('aria-hidden', 'true'); };
  setTimeout(hideLoader, reducedMode ? 0 : 600);
  setTimeout(hideLoader, 1600);
  updateHud(true);

  // края линз прорисовываются, как будто вы надели очки; потом очки подлетают и раскрывают дужки
  if (!reducedMode && rimLen) {
    gsap.fromTo([viewRims], { strokeDasharray: `${rimLen} ${rimLen}`, strokeDashoffset: rimLen }, { strokeDashoffset: 0, duration: 1.8, ease: 'power2.inOut', delay: 0.4, onComplete: () => { viewRims.style.strokeDasharray = ''; viewRims.style.strokeDashoffset = ''; } });
    gsap.from(viewX, { opacity: 0, duration: 0.8, delay: 1.4 });
    gsap.from('.tx-hud, .tx-chapters a', { opacity: 0, y: -6, duration: 0.5, stagger: 0.04, delay: 1.2 });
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
      // дужки раскрываются позже, чем очки долетают
      for (const key in P.hero) pose[key] = P.far[key] + (P.hero[key] - P.far[key]) * (key === 'fold' ? clamp01((k.t - 0.55) / 0.45) : k.t);
      return pose;
    };
    intro = gsap.to(k, { t: 1, duration: 2.8, ease: 'expo.out', delay: 0.8, onComplete: finish });
    gsap.from('.tx-hero > *', { opacity: 0, y: 24, duration: 0.9, ease: 'power3.out', stagger: 0.09, delay: 1.1 });
    gsap.from('.tx-hero__facts li', { opacity: 0, x: 20, duration: 0.7, stagger: 0.1, delay: 1.6 });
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
