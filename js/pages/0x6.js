/* =========================================================================
   OY 0X6 — «Под настроение». Страница-хамелеон.
   Фон, акцент и спинка телефона перетекают из тона в тон: у каждой главы
   свой, а тон, выбранный вами («Хамелеон», «Под одежду», «Свой»), держится,
   пока его не отпустить в кольце настроения справа. На первом экране спинка
   сама перебирает двенадцать тонов. Демо: тоны, одежда и звонки со «Своим
   цветом» (спинка вспыхивает цветом контакта); селфи-видоискатель —
   расстояние, автофокус против фикс-фокуса, вечер с подсветкой экраном;
   «Клип» — склейки под бит; FIG Five в трёх играх; обратная зарядка очков
   Texas; день на одном заряде; «Рубильник» и фонарь; пять рамок; цена.
   Тот же скрипт ведёт /0x6plus/ (<html data-model="0x6plus">): модель 7″
   с перископом, три рамки и глава «5×» — зум от 0,5× до 10×.
   ========================================================================= */

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createStage } from '../core/stage.js';
import { createKeys } from '../core/keys.js';
import { createOY0X6, createOY0X6Plus, X6_COLORS, TONES, TONE_ORDER, drawSelfie, drawTele, luma } from '../models/oy0x6.js';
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
const hhmm = (h) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.round((h % 1) * 60) % 60).padStart(2, '0')}`;
const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
// 0X6 Plus: та же страница, своя модель, свои рамки и глава «5×»
const PLUS = root.dataset.model === '0x6plus';
const DEF_COLOR = PLUS ? 'azure' : 'lime';
const COLOR_KEY = PLUS ? 'oy-x6plus-color' : 'oy-x6-color';

/* ---------- 3D ---------- */

const canvas = $('#stage');
let stage = null;
try {
  stage = createStage(canvas, PLUS ? createOY0X6Plus : createOY0X6, { forceFallback: params.has('fallback') });
} catch (err) {
  console.warn('[OY] WebGL недоступен, 3D отключено.', err);
  canvas.style.display = 'none';
}

/* ---------- Состояние ---------- */

const demo = {
  color: DEF_COLOR, colorIdx: 0, turns: 0,
  tone: TONES[X6_COLORS[DEF_COLOR].tone].hex, toneLabel: TONES[X6_COLORS[DEF_COLOR].tone].label, toneId: X6_COLORS[DEF_COLOR].tone, locked: false,
  zoom: 1, zoomCur: 1,
  sw: 0, torch: 'off',
  focus: 0, af: true, night: false, blur: 0, flash: 0,
  rec: false, clips: [], shot: 0, beat: 0,
  game: 'race', charging: false, charge: 0.2, hour: 8,
  call: null, callUntil: 0,
};
let reducedMode = false;

/* ---------- Главы и кольцо настроения ---------- */

const CHAPTERS = ['hero', 'chameleon', ...(PLUS ? ['tele'] : []), 'selfie', 'clip', 'chip', 'texas', 'day', 'safe', 'colors', 'buy', 'specs'];
const PINNED = { colors: '+=220%' };
// тон главы; null — тон рамки (на первом экране спинка перебирает все сама)
const MOOD = { hero: null, chameleon: 'lilac', tele: 'lemonade', selfie: 'peach', clip: 'melon', chip: 'sea', texas: 'sand', day: 'mint', safe: 'graphite', colors: null, buy: null, specs: null };
const RING_OF = { specs: 'buy' };
const sections = Object.fromEntries(CHAPTERS.map((id) => [id, document.getElementById(id)]));
const ringLinks = $$('[data-to]');
const ringTone = $('[data-ring-tone]');
const heroTone = $('[data-hero-tone]');
const unlockBtn = $('[data-unlock]');
let current = '';

ringLinks.forEach((a) => {
  const id = MOOD[a.dataset.to];
  a.style.setProperty('--c', id ? TONES[id].hex : 'var(--frame)');
});

// тон «Хамелеона»: спинка модели, фон страницы, подписи
function setTone(hex, label, { lock = false, id = null, speed = 5 } = {}) {
  demo.tone = hex;
  demo.toneLabel = label;
  demo.toneId = id;
  if (lock) demo.locked = true;
  root.style.setProperty('--tone', hex);
  root.style.setProperty('--tone-ink', luma(hex) > 0.42 ? '#121316' : '#FFFFFF');
  ringTone.textContent = label;
  heroTone.textContent = label;
  unlockBtn.hidden = !demo.locked;
  root.classList.toggle('m-locked', demo.locked);
  syncRadio(tonesGrp, id || '');
  stage?.setBack(hex, { instant: reducedMode, speed });
  updateScreen();
}
function toneById(id, opts = {}) { setTone(TONES[id].hex, TONES[id].label, { ...opts, id }); }
function moodTone(ch) {
  const id = MOOD[ch] || X6_COLORS[demo.color].tone;
  toneById(id);
}
unlockBtn.addEventListener('click', () => {
  demo.locked = false;
  toast('Спинка снова подстраивается под главы.');
  moodTone(current);
});

function detectChapter() {
  const line = window.innerHeight * 0.5;
  let id = CHAPTERS[0];
  for (const c of CHAPTERS) if (sections[c].getBoundingClientRect().top <= line) id = c;
  if (id === current) return;
  current = id;
  const on = RING_OF[id] || id;
  const idx = ringLinks.findIndex((a) => a.dataset.to === on);
  ringLinks.forEach((a, i) => { a.classList.toggle('is-on', i === idx); a.classList.toggle('is-past', i < idx); if (i === idx) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); });
  if (!demo.locked && id !== 'hero') moodTone(id);
  if (id !== 'safe' && demo.torch !== 'off') setTorch('off');
  updateScreen();
}

/* ---------- Экран телефона ---------- */

const TORCH = {
  off: { mode: 'выключен', note: 'Фонарь выключен.' },
  white: { mode: 'белый · около 2800 м', note: 'Белый: видно примерно за 2,8 км.' },
  red: { mode: 'красный · до 4500 м', note: 'Красный виден за 4,5 км и бережёт ночное зрение.' },
  sos: { mode: 'SOS · ··· ——— ···', note: 'SOS азбукой Морзе. Работает и в «Тишине».' },
};
let lastScreenKey = '';
function updateScreen(force = false) {
  if (!stage) return;
  let mode = 'lock';
  const extra = { sw: demo.sw, pct: 78, toneLabel: demo.toneLabel, toneId: demo.toneId };
  if (performance.now() < demo.callUntil) { mode = 'call'; Object.assign(extra, { caller: demo.call.name, callColor: demo.call.hex }); }
  else if (current === 'chameleon') mode = 'tones';
  else if (current === 'tele') { mode = 'tele'; extra.zoom = demo.zoom; }
  else if (current === 'selfie') { mode = 'selfie'; Object.assign(extra, { focus: demo.focus, blur: demo.blur, night: demo.night, flash: demo.night ? 0.8 : 0 }); }
  else if (current === 'clip') { mode = 'clip'; Object.assign(extra, { clips: [...demo.clips], rec: demo.rec, shot: demo.shot }); }
  else if (current === 'chip') { mode = 'game'; extra.fps = FPS[demo.game].x6; }
  else if (current === 'texas') { mode = 'texas'; Object.assign(extra, { charge: demo.charge, charging: demo.charging }); }
  else if (current === 'day') { mode = 'day'; const d = dayAt(demo.hour); Object.assign(extra, { dayPct: d.pct / 100, dayTime: `${hhmm(demo.hour)} · ${d.what}` }); }
  else if (current === 'safe') {
    if (demo.torch !== 'off') { mode = 'torch'; Object.assign(extra, { torch: 1, torchColor: demo.torch === 'white' ? 'white' : 'red', torchMode: TORCH[demo.torch].mode }); }
    else mode = 'switch';
  }
  const key = mode + JSON.stringify(extra);
  if (key === lastScreenKey && !force) return;
  lastScreenKey = key;
  stage.setScreen(mode, extra);
}

/* ---------- Позы ---------- */

// x/y — доля половины видимой ширины/высоты; fx/fy/fz — точка модели (единицы сцены: мм × 0,01)
const BASE = { x: 0, y: 0, fx: 0, fy: 0, fz: 0, rx: 0, ry: 0, rz: 0, s: 1, dist: 5.4, float: 1, vis: 1, spin: 0, sw: 0, torch: 0, screen: 1 };
const SW_Y = 0.373;          // «Рубильник» по высоте
function makePoses(mobile) {
  const P = {
    far: { x: 0.2, y: 0.1, rx: 0.3, ry: PI + 0.6, rz: -0.25, dist: 28, float: 0 },
    hero: { x: 0.33, y: 0.02, rx: 0.08, ry: PI - 0.38, rz: 0.08, dist: 5.4 },
    chameleon: { x: 0.36, rx: 0.06, ry: PI + 0.32, rz: -0.06, dist: 5.2 },
    selfie: { x: -0.36, rx: 0.04, ry: 0.3, rz: -0.03, dist: 5.4 },
    clip: { x: 0.36, rx: 0.05, ry: -0.3, rz: 0.03, dist: 5.4 },
    chip: { x: -0.36, rx: 0.06, ry: 0.36, rz: -0.04, dist: 5.4 },
    texas: { x: 0.34, y: 0.02, rx: 0.5, ry: PI - 0.2, rz: 0.05, dist: 5.2 },
    day: { x: -0.36, rx: 0.04, ry: 0.28, rz: -0.03, dist: 5.4 },
    safe: { x: 0.3, fy: SW_Y - 0.08, rx: 0.06, ry: PI / 2 - 0.42, dist: 3.4, float: 0.3 },
    torch: { x: 0.3, y: 0.02, fy: 0.5, rx: 0.85, ry: -0.42, rz: 0.06, dist: 3.6, float: 0.15 },
    colors: { x: 0.3, rx: 0.1, ry: PI - 0.4, rz: 0.04, dist: 5 },
    hidden: { rx: 0.3, ry: PI - 0.8, dist: 16, float: 0, vis: 0 },
  };
  // у Plus после «Хамелеона» вставлена глава «5×» — дальше телефон идёт по другую сторону текста
  if (PLUS) {
    P.tele = { x: -0.36, rx: 0.05, ry: 0.3, rz: -0.03, dist: 5.6 };
    for (const k of ['selfie', 'clip', 'chip', 'texas', 'day', 'safe']) {
      const p = P[k];
      P[k] = { ...p, x: -p.x, ...(k === 'safe' ? {} : { ry: -p.ry, rz: -(p.rz ?? 0) }) };
    }
    P.torch = { ...P.torch, x: -P.torch.x };
  }
  for (const k in P) P[k] = { ...BASE, ...P[k] };
  if (!mobile) return P;
  for (const k in P) {
    const p = P[k];
    P[k] = { ...p, x: 0, y: 0.5, dist: p.dist * (p.dist < 3.8 ? 2.7 : 1.9) };
  }
  P.hero = { ...P.hero, x: 0.0, y: 0.5, dist: 10 };
  P.far = { ...P.far, y: 0.45 };
  P.colors = { ...P.colors, y: 0.42 };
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
        for (const part of n.textContent.split(/(\s+)/)) {
          if (!part) continue;
          if (/^\s+$/.test(part)) { frag.append(part); continue; }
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

/* ---------- 1. Первый экран: спинка перебирает тона ---------- */

let heroIdx = 0;
let heroTimer = 0;
function heroCycle() {
  clearTimeout(heroTimer);
  heroTimer = setTimeout(heroCycle, 2600);
  if (current !== 'hero' || demo.locked || reducedMode || document.hidden) return;
  heroIdx = (heroIdx + 1) % TONE_ORDER.length;
  toneById(TONE_ORDER[heroIdx], { speed: 3 });
}

/* ---------- 2. «Хамелеон» ---------- */

const tonesGrp = $('[data-tones]');
initRadioGroup(tonesGrp, (v) => {
  toneById(v, { lock: true });
  toast(`«${TONES[v].label}». Цвет держится сам, без энергии.`);
});

// «Под одежду»: тон близкий к одежде, но в пределах красителей слоя — чуть спокойнее
const outfitGrp = $('[data-outfit]');
const outfitNote = $('[data-outfit-note]');
const OUTFIT = { denim: 'Джинсовка', hoodie: 'Розовое худи', raincoat: 'Дождевик', leather: 'Косуха', khaki: 'Хаки' };
function tame(hex) {
  // приглушить насыщенность на 15 % и чуть осветлить: так ведёт себя электрохромный слой
  const c = parseInt(hex.slice(1), 16);
  let r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  const m = (r + g + b) / 3;
  r = Math.round(r + (m - r) * 0.15 + 8); g = Math.round(g + (m - g) * 0.15 + 8); b = Math.round(b + (m - b) * 0.15 + 8);
  return `#${[r, g, b].map((x) => Math.min(255, x).toString(16).padStart(2, '0')).join('')}`;
}
let outfitTimer = 0;
initRadioGroup(outfitGrp, (v) => {
  syncRadio(outfitGrp, v);
  const btn = $(`[data-value="${v}"]`, outfitGrp);
  const hex = tame(btn.dataset.hex);
  outfitNote.textContent = `Камера смотрит на рукав: «${OUTFIT[v]}»…`;
  clearTimeout(outfitTimer);
  outfitTimer = setTimeout(() => {
    setTone(hex, `под «${OUTFIT[v]}»`, { lock: true });
    outfitNote.textContent = `Подобрано: ${hex.toUpperCase()}. Спинка в тон, но не копия: на ткани цвет живой, на стекле — спокойнее.`;
  }, reducedMode ? 0 : 650);
});

// «Свой цвет» у контакта: спинка вспыхивает три раза, экран показывает звонок
const callNote = $('[data-call-note]');
$('[data-calls]').addEventListener('click', (e) => {
  const b = e.target.closest('[data-call]');
  if (!b) return;
  demo.call = { name: b.dataset.call, hex: b.dataset.hex };
  demo.callUntil = performance.now() + 3200;
  stage?.flashBack(b.dataset.hex, 3000);
  root.style.setProperty('--call', b.dataset.hex);
  callNote.textContent = `Звонит ${b.dataset.call}: спинка трижды мягко вспыхивает цветом контакта и возвращается к тону «${demo.toneLabel}».`;
  updateScreen();
  setTimeout(() => updateScreen(), 3300);
});
const customIn = $('[data-custom]');
customIn.addEventListener('input', () => setTone(customIn.value, `свой ${customIn.value.toUpperCase()}`, { lock: true }));

/* ---------- 3. Селфи ---------- */

const selfieCv = $('[data-selfie-cv]');
const selfieG = selfieCv.getContext('2d');
const selfieNote = $('[data-selfie-note]');
const distGrp = $('[data-dist]');
const afGrp = $('[data-af]');
const nightGrp = $('[data-night]');
const flashEl = $('[data-flash]');
let selfieVisible = false;
let selfieRaf = 0;
let hunt = 0;           // поиск фокуса после смены расстояния: 1 → 0
function sizeSelfie() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = selfieCv.clientWidth || 210;
  selfieCv.width = Math.round(w * dpr);
  selfieCv.height = Math.round(w * 16 / 9 * dpr);
}
sizeSelfie();
// фикс-фокус настроен на ~1 м: вблизи мыло
const FF_BLUR = [0.85, 0.12, 0.05];
const DIST_NOTE = {
  af: ['Рука, 30 см: фокус на глазах, город за спиной мягко размыт.', 'Палка, 90 см: лицо резкое, фон чуть чётче.', 'Компания: автофокус держит три лица сразу, кадр шире.'],
  ff: ['Фикс-фокус на 30 см: лицо мыльное. Так снимает большинство фронталок.', 'Фикс-фокус на 90 см: почти резко, фокус как раз где-то здесь.', 'Компания: фикс-фокус справляется, но лица мелкие и мягкие.'],
};
function selfieText() {
  selfieNote.textContent = DIST_NOTE[demo.af ? 'af' : 'ff'][demo.focus] + (demo.night ? ' Вечер: экран светит в тон спинки.' : '');
}
function selfieLoop() {
  selfieRaf = 0;
  if (!selfieVisible || document.hidden) return;
  hunt = Math.max(0, hunt - 0.06);
  demo.blur = demo.af ? hunt * 0.6 : FF_BLUR[demo.focus];
  demo.flash = Math.max(demo.night ? 0.8 : 0, demo.flash * 0.92);
  drawSelfie(selfieG, selfieCv.width, selfieCv.height, { t: performance.now() / 1000, focus: demo.focus, blur: demo.blur, tone: demo.tone, night: demo.night, flash: demo.night ? 0.8 : 0 });
  // экран телефона — только в своей главе, и звонок не перебивать
  if (current === 'selfie' && performance.now() >= demo.callUntil) {
    stage?.setScreen('selfie', { focus: demo.focus, blur: demo.blur, night: demo.night, flash: demo.night ? 0.8 : 0, sw: demo.sw });
    lastScreenKey = '';
  }
  if (!reducedMode) selfieRaf = requestAnimationFrame(selfieLoop);
}
function kickSelfie() { if (!selfieRaf && selfieVisible) selfieRaf = requestAnimationFrame(selfieLoop); if (reducedMode) selfieLoop(); }
initRadioGroup(distGrp, (v) => { syncRadio(distGrp, v); demo.focus = Number(v); hunt = 1; selfieText(); kickSelfie(); });
initRadioGroup(afGrp, (v) => { syncRadio(afGrp, v); demo.af = v === 'af'; hunt = demo.af ? 1 : 0; selfieText(); kickSelfie(); });
initRadioGroup(nightGrp, (v) => { syncRadio(nightGrp, v); demo.night = v === 'night'; selfieText(); kickSelfie(); });
$('[data-shot]').addEventListener('click', () => {
  if (!reducedMode) gsap.fromTo(flashEl, { opacity: 0.85, background: demo.night ? demo.tone : '#FFFFFF' }, { opacity: 0, duration: 0.5, ease: 'power2.out' });
  toast(demo.af || demo.focus > 0 ? 'Снято: 50 Мп, глаза резкие. Можно выкладывать.' : 'Снято. Лицо мягкое: без автофокуса на 30 см не попасть.');
});

/* ---------- 0X6 Plus: «5×» — от сверхширокой до перископа ---------- */

const teleCv = $('[data-tele-cv]');
const teleG = teleCv?.getContext('2d');
const teleNote = $('[data-tele-note]');
const zoomGrp = $('[data-zoom]');
let teleVisible = false;
let teleRaf = 0;
const ZOOM_NOTE = {
  0.5: '0,5× — сверхширокая 50 Мп: вся улица в кадре.',
  1: '1× — основная 200 Мп. Башня с часами где-то там, за крышами.',
  2: '2× — кроп из центра 200 Мп, без потерь: 50 Мп честного кадра.',
  5: '5× — перископ 50 Мп. Видно, который час, и голубя на карнизе.',
  10: '10× — перископ и кроп из центра: мягче, но время всё ещё читается.',
};
function sizeTele() {
  if (!teleCv) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = teleCv.clientWidth || 210;
  teleCv.width = Math.round(w * dpr);
  teleCv.height = Math.round(w * 16 / 9 * dpr);
}
sizeTele();
function teleLoop() {
  teleRaf = 0;
  if (!teleCv || !teleVisible || document.hidden) return;
  // зум едет по логарифму: 1→5 выглядит как плавный наезд, а не прыжок
  const a = Math.log(demo.zoomCur), b = Math.log(demo.zoom);
  demo.zoomCur = reducedMode ? demo.zoom : Math.exp(a + (b - a) * 0.12);
  if (Math.abs(b - Math.log(demo.zoomCur)) < 0.002) demo.zoomCur = demo.zoom;
  drawTele(teleG, teleCv.width, teleCv.height, { t: performance.now() / 1000, zoom: demo.zoomCur, tone: demo.tone });
  if (!reducedMode) teleRaf = requestAnimationFrame(teleLoop);
}
function kickTele() { if (!teleRaf && teleVisible) teleRaf = requestAnimationFrame(teleLoop); if (reducedMode) teleLoop(); }
if (zoomGrp) {
  initRadioGroup(zoomGrp, (v) => {
    syncRadio(zoomGrp, v);
    demo.zoom = Number(v);
    teleNote.textContent = ZOOM_NOTE[v];
    updateScreen();
    kickTele();
  });
  $('[data-tele-shot]').addEventListener('click', () => {
    if (!reducedMode) gsap.fromTo(flashEl, { opacity: 0.6, background: '#FFFFFF' }, { opacity: 0, duration: 0.4, ease: 'power2.out' });
    toast(demo.zoom >= 5 ? `Снято на ${String(demo.zoom).replace('.', ',')}×: часы показывают ${hhmm(new Date().getHours() + new Date().getMinutes() / 60)}.` : 'Снято. Добавьте зума — до часов ещё далеко.');
  });
}

/* ---------- 4. «Клип» ---------- */

const BPM = 120;
const BEAT_MS = 60000 / BPM;
const MAX_BEATS = 16;
const beatDots = $$('[data-beat] i');
const track = $('[data-track]');
const recBtn = $('[data-rec]');
const cutBtn = $('[data-cut]');
const clipNote = $('[data-clip-note]');
const CLIP_COLORS = ['#F08BB0', 'var(--tone)', '#FFC98A', '#8CCBF5'];
let recStart = 0;
let lastCutBeat = 0;
let clipRaf = 0;
(function buildTrack() {
  for (let i = 1; i < MAX_BEATS; i++) { const s = document.createElement('s'); s.style.left = `${(i / MAX_BEATS) * 100}%`; track.append(s); }
})();
const head = document.createElement('u');
head.style.left = '0';
track.append(head);
function paintClips(nowBeat = null) {
  $$('b', track).forEach((b) => b.remove());
  let at = 0;
  demo.clips.forEach((len, i) => {
    const b = document.createElement('b');
    b.style.left = `calc(${(at / MAX_BEATS) * 100}% + 3px)`;
    b.style.width = `calc(${(len / MAX_BEATS) * 100}% - 6px)`;
    b.style.setProperty('--c', CLIP_COLORS[i % 4]);
    track.prepend(b);
    at += len;
  });
  if (nowBeat !== null && nowBeat > at) {
    const b = document.createElement('b');
    b.style.left = `calc(${(at / MAX_BEATS) * 100}% + 3px)`;
    b.style.width = `calc(${((nowBeat - at) / MAX_BEATS) * 100}% - 6px)`;
    b.style.setProperty('--c', CLIP_COLORS[demo.clips.length % 4]);
    b.style.opacity = '.55';
    track.prepend(b);
  }
}
function stopRec(auto = false) {
  const beats = Math.min(MAX_BEATS, (performance.now() - recStart) / BEAT_MS);
  const rest = Math.round(beats) - lastCutBeat;
  if (rest > 0) demo.clips.push(rest);
  demo.rec = false;
  cancelAnimationFrame(clipRaf); clipRaf = 0;
  recBtn.setAttribute('aria-pressed', 'false');
  recBtn.textContent = '● Запись';
  cutBtn.disabled = true;
  paintClips();
  const total = demo.clips.reduce((a, c) => a + c, 0);
  clipNote.textContent = `${auto ? 'Восемь секунд — хватит для сторис. ' : ''}Готово: ${demo.clips.length} ${demo.clips.length === 1 ? 'кусок' : demo.clips.length < 5 ? 'куска' : 'кусков'}, ${(total * BEAT_MS / 1000).toFixed(1).replace('.', ',')} с, все склейки на долях. Ролик уже в галерее.`;
  updateScreen();
}
function clipLoop() {
  clipRaf = 0;
  if (!demo.rec) return;
  const beats = (performance.now() - recStart) / BEAT_MS;
  if (beats >= MAX_BEATS) { stopRec(true); return; }
  head.style.left = `${(beats / MAX_BEATS) * 100}%`;
  const b = Math.floor(beats) % 4;
  beatDots.forEach((d, i) => d.classList.toggle('is-on', i === b && beats % 1 < 0.35));
  demo.beat = 1 - (beats % 1);
  paintClips(beats);
  clipRaf = requestAnimationFrame(clipLoop);
}
recBtn.addEventListener('click', () => {
  if (demo.rec) { stopRec(); return; }
  demo.rec = true;
  demo.clips = [];
  demo.shot = 0;
  lastCutBeat = 0;
  recStart = performance.now();
  recBtn.setAttribute('aria-pressed', 'true');
  recBtn.textContent = '■ Стоп';
  cutBtn.disabled = false;
  clipNote.textContent = 'Пишем. Жмите «Склейка» на точке, когда хочется сменить кадр.';
  updateScreen();
  clipRaf = requestAnimationFrame(clipLoop);
});
function cut() {
  if (!demo.rec) return;
  const beats = (performance.now() - recStart) / BEAT_MS;
  const snap = Math.round(beats);
  const off = Math.round((beats - snap) * BEAT_MS);
  if (snap <= lastCutBeat) { clipNote.textContent = 'Слишком рано: кусок короче доли. «Клип» склейку не поставил.'; return; }
  demo.clips.push(snap - lastCutBeat);
  lastCutBeat = snap;
  demo.shot++;
  clipNote.textContent = off === 0 ? 'Точно в долю.' : `Вы ${off > 0 ? 'опоздали' : 'поспешили'} на ${Math.abs(off)} мс — склейка подвинута на долю.`;
  updateScreen();
}
cutBtn.addEventListener('click', cut);
window.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || !demo.rec || current !== 'clip') return;
  if (e.target.closest('input, textarea, button, a')) return;
  e.preventDefault();
  cut();
});

/* ---------- 5. GP35: кадры в секунду ---------- */

const FPS = {
  race: { x6: 120, x5: 102, e5: 71 },
  fort: { x6: 90, x5: 74, e5: 48 },
  dunes: { x6: 144, x5: 120, e5: 88 },
};
const gameGrp = $('[data-game]');
function paintFps() {
  const f = FPS[demo.game];
  for (const k of ['x6', 'x5', 'e5']) {
    $(`[data-fps="${k}"]`).textContent = `${f[k]} к/с`;
    $(`[data-fps-bar="${k}"]`).style.setProperty('--v', `${(f[k] / 144) * 100}%`);
  }
}
initRadioGroup(gameGrp, (v) => { syncRadio(gameGrp, v); demo.game = v; paintFps(); updateScreen(); });
paintFps();

/* ---------- 6. Texas: обратная зарядка ---------- */

const chargeBtn = $('[data-charge]');
const chargePct = $('[data-charge-pct]');
const chargeNote = $('[data-charge-note]');
let chargeTween = null;
function paintCharge() { chargePct.textContent = `${Math.round(demo.charge * 100)} %`; }
chargeBtn.addEventListener('click', () => {
  demo.charging = !demo.charging;
  chargeBtn.setAttribute('aria-pressed', String(demo.charging));
  chargeBtn.textContent = demo.charging ? 'Снять очки' : 'Положить очки';
  chargeTween?.kill();
  if (demo.charging) {
    if (demo.charge >= 0.8) demo.charge = 0.2;
    chargeNote.textContent = 'заряжаются · 10 Вт · 34 минуты здесь идут 6 секунд';
    stage?.flashBack('#FFFFFF', 900);
    chargeTween = gsap.to(demo, {
      charge: 0.8, duration: reducedMode ? 0 : 6 * (0.8 - demo.charge) / 0.6, ease: 'none',
      onUpdate: () => { paintCharge(); updateScreen(); },
      onComplete: () => { chargeNote.textContent = '80 % — дальше очки дозаряжаются медленнее, бережём ячейку'; updateScreen(); },
    });
  } else {
    chargeNote.textContent = 'очки сняты со спинки';
  }
  updateScreen();
});

/* ---------- 7. Один день ---------- */

// [час, что делаем, расход %/ч] — расход масштабируется так, чтобы к полуночи осталось 31 %
const DAY = [[8, 'подъём · музыка в метро', 5], [9.5, 'пары · заметки, фото доски', 3], [13, 'обед · видео', 9], [14, 'пары', 3], [16, 'игра · 40 минут', 14], [16.67, 'дорога домой', 4], [18, 'тренировка · трекер', 4], [20, 'съёмка «Клипа»', 10], [21, 'сериал', 6], [23, 'переписка', 4], [24, 'полночь', 0]];
const DAY_END = 31;
const raw = DAY.slice(0, -1).reduce((a, [h, , r], i) => a + (DAY[i + 1][0] - h) * r, 0);
const K_DAY = (100 - DAY_END) / raw;
function dayAt(hour) {
  let pct = 100, what = DAY[0][1];
  for (let i = 0; i < DAY.length - 1; i++) {
    const [h, w, r] = DAY[i], h1 = DAY[i + 1][0];
    if (hour <= h) break;
    what = w;
    pct -= (Math.min(hour, h1) - h) * r * K_DAY;
  }
  if (hour >= 24) what = DAY.at(-1)[1];
  return { pct: Math.max(0, pct), what };
}
const daySvg = { line: $('[data-day-line]'), area: $('[data-day-area]'), cursor: $('[data-day-cursor]'), grid: $('[data-day-grid]') };
const dayX = (h) => 20 + ((h - 8) / 16) * 560;
const dayY = (p) => 180 - (p / 100) * 165;
(function buildDay() {
  let d = '';
  for (let h = 8; h <= 24.001; h += 0.25) d += `${d ? 'L' : 'M'}${dayX(h).toFixed(1)} ${dayY(dayAt(h).pct).toFixed(1)}`;
  daySvg.line.setAttribute('d', d);
  daySvg.area.setAttribute('d', `${d}L${dayX(24)} 180L${dayX(8)} 180Z`);
  let g = '';
  for (const h of [8, 12, 16, 20, 24]) g += `<line x1="${dayX(h)}" x2="${dayX(h)}" y1="10" y2="180"/><text x="${dayX(h)}" y="196" text-anchor="middle">${hhmm(h)}</text>`;
  for (const p of [25, 50, 75, 100]) g += `<line x1="20" x2="580" y1="${dayY(p)}" y2="${dayY(p)}"/>`;
  daySvg.grid.innerHTML = g;
})();
const hourIn = $('[data-hour]');
const hourOut = $('[data-hour-out]');
const dayPct = $('[data-day-pct]');
const dayWhat = $('[data-day-what]');
function paintDay() {
  const d = dayAt(demo.hour);
  hourOut.textContent = hhmm(demo.hour);
  dayPct.textContent = `${Math.round(d.pct)} %`;
  dayWhat.textContent = `${hhmm(demo.hour)} · ${d.what}`;
  const x = dayX(demo.hour).toFixed(1);
  daySvg.cursor.setAttribute('x1', x); daySvg.cursor.setAttribute('x2', x);
  updateScreen();
}
hourIn.addEventListener('input', () => { demo.hour = Number(hourIn.value); paintDay(); });
paintDay();

/* ---------- 8. «Рубильник» и фонарь ---------- */

const swGrp = $('[data-sw]');
const safeNote = $('[data-safe-note]');
const SW_NOTE = {
  1: '«Эфир»: Tesseract 6 обесточил модем, Wi-Fi, Bluetooth и GPS. Камера и музыка работают.',
  0: 'Середина: всё включено.',
  '-1': '«Тишина»: без связи, камер и микрофонов. Фонарь и SOS остаются.',
};
initRadioGroup(swGrp, (v) => {
  syncRadio(swGrp, v);
  demo.sw = Number(v);
  safeNote.textContent = SW_NOTE[v];
  if (demo.torch !== 'off') setTorch('off');
  updateScreen();
});
const torchGrp = $('[data-torch]');
const darkEl = $('[data-dark]');
function setTorch(v) {
  syncRadio(torchGrp, v);
  demo.torch = v;
  if (v !== 'off') safeNote.textContent = TORCH[v].note;
  stage?.setTorchColor(v === 'white' ? 'white' : 'red');
  updateScreen();
}
initRadioGroup(torchGrp, setTorch);
const SOS = [1, 0, 1, 0, 1, 0, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0];
function torchLevel(now) {
  if (demo.torch === 'off') return 0;
  if (demo.torch === 'sos') return SOS[Math.floor(now / 220) % SOS.length];
  return 1;
}

/* ---------- 9. Цвета ---------- */

const COLOR_ORDER = $$('[data-colors] [data-value]').map((b) => b.dataset.value);
const COLOR_NOTES = {
  lime: '«Лайм». Рамка и капсула камер — анодированный алюминий; спинка начинает с «Кислоты».',
  gum: '«Жвачка». Розовый, как пузырь, который вот-вот лопнет. Спинка — «Персик».',
  azure: '«Лазурь». Ярко-голубая рамка и «Небо» на спинке. Летом — самый популярный.',
  asphalt: '«Асфальт». Почти чёрный, для тех, кто красит только спинку. Начинает с «Графита».',
  chalk: '«Мел». Белая рамка, «Молоко» на спинке — к ней подходит любой из двенадцати тонов.',
};
const colorGrps = [$('[data-colors]'), $('[data-colors-buy]')];
const colorNote = $('[data-color-note]');
const buyColor = $('[data-buy-color]');
function applyColor(v, { instant = false, twirl = true } = {}) {
  if (!X6_COLORS[v] || !COLOR_ORDER.includes(v)) return;
  const changed = v !== demo.color;
  demo.color = v;
  colorGrps.forEach((g) => syncRadio(g, v));
  root.dataset.color = v;
  store.set(COLOR_KEY, v);
  colorNote.textContent = COLOR_NOTES[v];
  buyColor.textContent = X6_COLORS[v].label;
  stage?.setBodyColor(v, instant);
  // рамка сменилась — спинка берёт её тон, если вы не выбрали свой
  if (demo.locked) stage?.setBack(demo.tone, { instant: true });
  else if (!MOOD[current] || current === 'colors' || current === 'buy') toneById(X6_COLORS[v].tone);
  ringLinks.forEach((a) => { if (!MOOD[a.dataset.to]) a.style.setProperty('--c', `#${X6_COLORS[v].frame.toString(16).padStart(6, '0')}`); });
  // обороты копятся: если сбросить угол в ноль, сцена догонит его и открутит телефон назад
  if (changed && twirl && !instant && !reducedMode) gsap.to(demo, { turns: Math.floor(demo.turns) + 1, duration: 1.1, ease: 'power3.inOut', overwrite: true });
}
colorGrps.forEach((g) => initRadioGroup(g, (v) => applyColor(v)));
function setColors(p) {
  const idx = Math.min(COLOR_ORDER.length - 1, Math.floor(span(p, 0.05, 0.95) * COLOR_ORDER.length));
  if (idx !== demo.colorIdx) { demo.colorIdx = idx; applyColor(COLOR_ORDER[idx]); }
}
const saved = root.dataset.color;
if (saved && saved !== DEF_COLOR && COLOR_ORDER.includes(saved)) { applyColor(saved, { instant: true }); demo.colorIdx = COLOR_ORDER.indexOf(saved); }

/* ---------- 10. Купить ---------- */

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
$('[data-buy]').addEventListener('click', () => toast('Купить здесь нельзя: это концепт. А вот настроение у вас уже есть.'));

/* ---------- Хореография ---------- */

const keyLog = [];
function checkKeys() {
  const vh = window.innerHeight;
  const order = [...keyLog].sort((a, b) => CHAPTERS.indexOf(a.id) - CHAPTERS.indexOf(b.id) || a.f - b.f);
  const pos = order.map(({ id, f }) => { const s = sts[id]; return { id, f, y: Math.round(f >= 0 ? s.start + f * (s.end - s.start) : s.start + f * vh) }; });
  const bad = [];
  for (let i = 1; i < pos.length; i++) if (pos[i].y < pos[i - 1].y) bad.push([pos[i - 1], pos[i]]);
  return bad;
}

function addKeys(P) {
  // Старая поза мягко уезжает вверх (с 0,2 главы до −0,44 экрана перед следующей),
  // новая приходит снизу уже развёрнутой (с −0,4 до −0,06): телефон не крутится
  // поверх текста, а каждый из двух ходов растянут примерно на треть экрана.
  keyLog.length = 0;
  const K = (id, f, props) => { keyLog.push({ id, f }); Keys.add(sts[id], f, props); };
  const leave = (pose) => ({ ...pose, y: pose.y + 1.3, vis: 0, float: 0 });
  const enter = (pose) => ({ ...pose, y: pose.y - 1.3, vis: 0, float: 0 });
  const show = (id, pose, prev, end = 0.2) => {
    if (prev) K(id, -0.44, leave(prev));
    K(id, -0.4, enter(pose));
    K(id, -0.06, pose);
    K(id, end, pose);
  };
  K('hero', -1, P.hero);
  K('hero', 0, P.hero);
  const seq = CHAPTERS.slice(1, CHAPTERS.indexOf('safe') + 1);
  let prev = P.hero;
  for (const id of seq) {
    if (P.mobile) {
      K(id, -0.44, leave(prev));
      K(id, -0.4, enter(P[id]));
      K(id, -0.06, P[id]);
      K(id, 0.06, P[id]);
      K(id, 0.38, leave(P[id]));
    } else show(id, P[id], prev);
    prev = P[id];
  }
  K('colors', -0.44, leave(P.safe));
  K('colors', -0.4, enter(P.colors));
  K('colors', -0.06, P.colors);
  K('colors', 0.7, P.colors);
  K('buy', -0.4, leave(P.colors));
  K('buy', 0.3, leave(P.colors));
}

function buildChoreography({ isMobile, reduce }) {
  reducedMode = reduce;
  stage?.setReduced(reduce);
  if (reduce) smooth.disable(); else smooth.enable();

  for (const id of CHAPTERS) {
    if (PINNED[id]) {
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: sections[id],
          start: 'top top', end: reduce ? 'bottom top' : PINNED[id], pin: !reduce, scrub: reduce ? false : true, anticipatePin: 1,
          onUpdate: (st) => setColors(st.progress),
        },
      });
      tl.set({}, {}, 1);
      sts[id] = tl.scrollTrigger;
    } else {
      sts[id] = ScrollTrigger.create({ trigger: sections[id], start: 'top top', end: 'bottom top' });
    }
  }

  const poses = makePoses(isMobile);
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
    $$('.m-tag').forEach((s) => {
      gsap.fromTo(s.children, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: 'back.out(2)', stagger: 0.06, scrollTrigger: { trigger: s, start: 'top 90%', toggleActions: 'play none none none' } });
    });
    $$('.m-lead, .m-tones, .m-outfits, .m-calls, .m-selfie, .m-tele, .m-clip, .m-bench, .m-facts, .m-texas, .m-feats, .m-day, .m-switch, .m-specs div, .m-buy__panel').forEach((el) => {
      if (el.closest('#hero')) return;
      gsap.fromTo(el, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.85, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 92%', toggleActions: 'play none none none' } });
    });
  }
  bindOnEnter();
  ScrollTrigger.refresh();
  return () => Keys.reset();
}
let posesNow = null;
ScrollTrigger.addEventListener('refresh', () => { Keys.compile(window.innerHeight); detectChapter(); });

let enterBound = false;
function bindOnEnter() {
  if (enterBound) return;
  enterBound = true;
  ScrollTrigger.create({ trigger: '[data-selfie-cv]', start: 'top bottom', end: 'bottom top', onToggle: (st) => { selfieVisible = st.isActive; kickSelfie(); } });
  if (teleCv) ScrollTrigger.create({ trigger: teleCv, start: 'top bottom', end: 'bottom top', onToggle: (st) => { teleVisible = st.isActive; kickTele(); } });
}

/* ---------- Каждый тик: прокрутка → модель ---------- */

let lastY = -1;
let lastDetect = 0;
let dark = 0;
let shown = 1;          // прозрачность холста догоняет прокрутку так же, как сцена догоняет позу
let lastT = performance.now();
function tick() {
  const now = performance.now();
  const dt = Math.min((now - lastT) / 1000, 0.05);
  lastT = now;
  const y = window.scrollY;
  if (y !== lastY || now - lastDetect > 500) {
    lastY = y;
    lastDetect = now;
    detectChapter();
  }
  if (demo.call && now > demo.callUntil && demo.callUntil) { demo.callUntil = 0; updateScreen(); }

  const torch = current === 'safe' ? torchLevel(now) : 0;
  const wantDark = current === 'safe' && demo.torch !== 'off' ? 0.82 : 0;
  dark += (wantDark - dark) * (reducedMode ? 1 : 1 - Math.exp(-dt * 4));
  darkEl.style.opacity = dark.toFixed(3);
  root.classList.toggle('m-dark', dark > 0.4);
  if (Keys.empty || !stage) return;
  const v = Keys.sample(y, reducedMode);

  // фонарь включён — телефон поворачивается верхней гранью к вам
  if (current === 'safe' && demo.torch !== 'off' && posesNow && !posesNow.mobile) Object.assign(v, posesNow.torch);
  v.spin = demo.turns * 2 * PI;
  v.sw = current === 'safe' ? demo.sw : 0;
  v.torch = torch;
  // гаснет только к концу пути: сначала телефон видно уезжающим
  const want = 1 - (1 - clamp01(v.vis ?? 1)) ** 2;
  // быстрая прокрутка перенесла его сверху вниз — не тащить через весь экран, а показать заново
  const jumped = Math.abs(v.y - stage.debug.cur.y) > 1.7;
  if (jumped) shown = 0;
  shown += (want - shown) * (reducedMode ? 1 : 1 - Math.exp(-dt * 5.5));
  canvas.style.opacity = shown.toFixed(3);
  // сначала поза, потом включение: проснувшись, сцена встаёт сразу на новое место
  stage.setTarget(v);
  if (jumped) stage.snap();
  stage.setActive((shown > 0.02 || want > 0.02) && !document.hidden);
}
gsap.ticker.add(tick);
if (params.has('debug')) window.__x6 = { stage, Keys, ScrollTrigger, sts, demo, checkKeys };

window.addEventListener('pointermove', (e) => {
  if (!stage || reducedMode || e.pointerType === 'touch') return;
  stage.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
}, { passive: true });
window.addEventListener('resize', () => { stage?.resize(); sizeSelfie(); sizeTele(); lastY = -1; });

/* ---------- Запуск ---------- */

async function boot() {
  const timeout = (ms) => new Promise((r) => setTimeout(r, ms));
  const fonts = document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve();
  await Promise.race([Promise.all([fonts, stage ? stage.ready : null, timeout(300)]), timeout(12000)]);
  toneById(X6_COLORS[demo.color].tone);
  stage?.redrawScreen();

  const mm = gsap.matchMedia();
  mm.add({
    isMobile: '(max-width: 760px)', isDesktop: '(min-width: 761px)',
    reduce: '(prefers-reduced-motion: reduce)', motion: '(prefers-reduced-motion: no-preference)',
  }, (ctx) => buildChoreography(ctx.conditions));

  selfieText();
  if (reducedMode) { selfieLoop(); teleLoop(); }

  const loader = $('#loader');
  const hideLoader = () => { loader.classList.add('is-done'); loader.setAttribute('aria-hidden', 'true'); };
  setTimeout(hideLoader, reducedMode ? 0 : 700);
  setTimeout(hideLoader, 1600);
  updateScreen(true);
  heroIdx = TONE_ORDER.indexOf(X6_COLORS[demo.color].tone);
  heroTimer = setTimeout(heroCycle, 2600);

  // первый экран: телефон влетает издалека, крутясь
  if (!reducedMode && stage && window.scrollY < 10) {
    const P = makePoses(window.matchMedia('(max-width: 760px)').matches);
    stage.setTarget(P.far);
    stage.snap();
    const k = { t: 0 };
    let introDone = false;
    const sample = Keys.sample.bind(Keys);
    Keys.sample = (yy, r) => {
      if (!introDone && window.scrollY > 40) { introDone = true; intro?.kill(); Keys.sample = sample; }
      if (introDone) return sample(yy, r);
      const pose = {};
      for (const key in P.hero) pose[key] = P.far[key] + (P.hero[key] - P.far[key]) * k.t;
      return pose;
    };
    let intro = null;
    intro = gsap.to(k, {
      t: 1, duration: 2, ease: 'expo.out', delay: 0.6,
      onUpdate: () => { if (window.scrollY > 40) { intro.kill(); introDone = true; Keys.sample = sample; } },
      onComplete: () => { introDone = true; Keys.sample = sample; },
    });
    const hero = splitHeads.find(({ el }) => el.closest('#hero'));
    if (hero) gsap.from(hero.words, { yPercent: 115, opacity: 0, duration: 1.1, ease: 'power4.out', stagger: 0.1, delay: 0.9 });
    gsap.from('.m-hero > *:not(.m-hero__title)', { opacity: 0, y: 20, duration: 0.9, ease: 'power3.out', stagger: 0.08, delay: 1.2 });
    gsap.from('.m-ring', { opacity: 0, x: 30, duration: 0.8, ease: 'power3.out', delay: 1.1 });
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
