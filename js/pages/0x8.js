import Lenis from 'lenis';
import { createKeys } from '../core/keys.js';
import { createStage } from '../core/stage.js';
import { $, $$, clamp01, initRadioGroup, syncRadio } from '../core/ui.js';
import { PRODUCTS, getConfig } from '../data/products.js';
import { createOY0X8 } from '../models/oy0x8.js';

const product = PRODUCTS['0x8'];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const scenes = $$('.x8-scene');
const film = $('.x8-film');
const stageEl = $('.x8-stage');
const force = $('#force');
const lift = $('[data-lift]');
const status = $('[role="status"]');
const finishes = $('.x8-finishes');
const memory = $('.x8-memory');
let color = product.defaultColor;
let config = product.configs[0];
let studio;
let motion;
let lenis;
let overrideLift = null;
let active = -1;

function radio(group, value, change) {
  syncRadio(group, value);
  initRadioGroup(group, id => {
    syncRadio(group, id);
    status.hidden = true;
    change(id);
  });
}
for (const swatch of $$('button', finishes)) {
  swatch.style.setProperty('--swatch', product.swatches[swatch.dataset.value]);
}
radio(finishes, color, id => {
  color = id;
  $('span', finishes).textContent = product.colors[id];
  studio?.setBodyColor(id);
  if (!studio) $('.x8-product img').style.filter = id === 'graphite' ? 'brightness(.6)' : id === 'silver' ? 'brightness(1.6)' : '';
});
radio(memory, config.id, id => {
  config = getConfig('0x8', id);
  $('.x8-total output').textContent = '$' + config.usd;
});
$('[data-buy]').addEventListener('click', () => {
  status.hidden = false;
  status.textContent = 'OY 0X8 · ' + product.colors[color] + ' · ' + config.id.split('/')[1] / 1024 +
    ' ТБ · $' + config.usd + '. Это концепт. Телефон не продаётся.';
});

function initStudio() {
  const box = $('.x8-product');
  const canvas = $('canvas', box);
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) {
      studio?.setActive(false);
      return;
    }
    if (studio) {
      studio.setActive(true);
      return;
    }
    box.dataset.live = '';
    try {
      studio = createStage(canvas, createOY0X8, { fitCanvas: true });
      studio.setReduced(reduced.matches);
      studio.setBodyColor(color);
      studio.setTarget({ ry: Math.PI - .44, rx: .08, dist: 4.55, float: 0 });
      studio.ready.catch(() => { delete box.dataset.live; });
    } catch {
      delete box.dataset.live;
      observer.disconnect();
    }
  }, { rootMargin: '250px' });
  observer.observe(box);
  let angle = Math.PI - .44;
  canvas.addEventListener('pointerdown', event => canvas.setPointerCapture(event.pointerId));
  canvas.addEventListener('pointermove', event => {
    if (!canvas.hasPointerCapture(event.pointerId)) return;
    angle += event.movementX * .012;
    studio?.setTarget({ ry: angle });
  });
}
initStudio();

const keys = createKeys();
const pi = Math.PI;
let stops = [];
let frameHeight = 0;
let offset = 0;
const chapters = $$('.x8-nav div a');

// Сцена и текст вычисляются из одной позиции. Прокрутка назад обращает все движения.
function layout() {
  keys.reset();
  const rect = stageEl.getBoundingClientRect();
  frameHeight = rect.height;
  offset = parseFloat(getComputedStyle(stageEl).top);
  const mobile = innerWidth <= 760;
  const narrow = rect.width / rect.height < 1.35;
  const x = mobile ? 0 : .45;
  const y = mobile ? -.4 : 0;
  const zoom = mobile ? Math.max(1.82, rect.height / rect.width * .94) : narrow ? 1.2 : 1;
  const closeUp = mobile ? 1.5 : 1;
  stops = scenes.map(el => {
    const start = el.offsetTop;
    return { start, end: start + el.offsetHeight - frameHeight };
  });
  const pose = (i, t, state) => {
    const base = { x, y, fx: 0, fy: 0, fz: 0, rx: .06, rz: 0, dist: 4.5,
      float: 0, open: 0, slide: 0, lift: 0, floatLens: 0, sun: 0, seal: 0, ...state };
    base.dist *= zoom;
    keys.add(stops[i], t, base);
  };
  pose(0, 0, { ry: pi - .42, rz: -.23, dist: 4.65, float: .48 });
  pose(0, 1, { ry: pi - .78, rz: -.09, dist: 4.15 });
  pose(1, 0, { ry: pi - .61, rz: .12, dist: 3.75 });
  pose(1, 1, { ry: pi - 1.26, rz: .25, dist: 3.55 });
  pose(2, 0, { ry: pi - 1.17, open: 1, dist: 4.55 });
  pose(2, .38, { ry: pi - .89, open: 1, dist: 4.3 });
  pose(2, .7, { ry: pi - .65, open: 1, slide: .68, dist: 3.2, fy: .15 });
  pose(2, 1, { ry: pi - .18, open: 1, slide: 1, dist: 1.72 * closeUp, fy: .25 });
  keys.add(stops[3], -.55, { ry: pi - .46, fy: .5, open: .6, slide: 1, dist: 2.9 * zoom });
  pose(3, 0, { ry: pi - .42, fy: .57, fz: -.08, dist: 2.03, floatLens: .65 });
  pose(3, 1, { ry: pi - .12, fy: .57, fz: -.08, dist: 1.95, floatLens: 1 });
  pose(4, 0, { ry: .7, fy: .69, fz: .06, dist: 1.62, lift: .15 });
  pose(4, .45, { ry: .85, fy: .69, fz: .09, dist: 1.7, lift: 1 });
  pose(4, 1, { ry: .55, fy: .69, fz: .09, dist: 1.8, lift: 1 });
  pose(5, 0, { ry: -.28, rz: -.12, dist: 4.6 });
  pose(5, 1, { ry: .25, rz: -.04, dist: 4.46 });
  pose(6, 0, { ry: .75, rx: -.36, rz: .38, dist: 4.9 });
  pose(6, 1, { ry: .5, rx: .95, rz: .45, fy: -.78, dist: 2.1, seal: 1 });
  pose(7, 0, { ry: pi - .25, rz: -.12, fy: -.03, fz: -.04, dist: 2.45, sun: 1 });
  keys.add(stops[0], 0, { phase: 0 });
  keys.add(stops[7], 0, { phase: 38 }, true);
  keys.compile(frameHeight);
  update();
}

function update() {
  const pos = offset - film.getBoundingClientRect().top;
  const state = keys.sample(pos);
  let index = 0;
  for (const [i, stop] of stops.entries()) {
    const enter = i ? clamp01(1 + (pos - stop.start) / (frameHeight * .42)) : 1;
    const exit = i === stops.length - 1 ? 1 : clamp01(1 - (pos - stop.end) / (frameHeight * .42));
    const opacity = enter * exit;
    const copy = scenes[i].firstElementChild;
    copy.style.setProperty('--opacity', opacity);
    copy.style.setProperty('--shift', (enter - exit) * -30 + 'px');
    if (pos >= stop.start - frameHeight * .5) index = i;
  }
  if (index !== active) {
    overrideLift = null;
    active = index;
    for (const link of chapters) {
      if (link.hash === '#' + scenes[active].id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  if (active === 4 && overrideLift !== null) state.lift = overrideLift;
  const action = state.lift > .5 ? 'Убрать объектив' : 'Выдвинуть объектив';
  if (lift.textContent !== action) lift.textContent = action;
  state.press = active === 5 ? force.valueAsNumber / 1024 : 0;
  motion.setTarget(state);
  stageEl.style.setProperty('--dusk', 1 - clamp01((pos - stops[0].start) / frameHeight));
  stageEl.style.setProperty('--ripples', .3 + state.floatLens * .45 + state.press * .55);
  stageEl.style.setProperty('--wave', 1 + .24 * state.press);
  stageEl.style.setProperty('--sun', state.sun);
  stageEl.style.setProperty('--water', clamp01(1 - Math.abs(pos - stops[6].start) / frameHeight));
}

force.addEventListener('input', () => {
  $('.x8-force output').textContent = force.value + ' / 1 024';
  if (motion) update();
});
lift.addEventListener('click', () => {
  overrideLift = motion.debug.target.lift > .5 ? 0 : 1;
  update();
});

function stopFilm() {
  lenis?.destroy();
  lenis = null;
  motion?.dispose();
  motion = null;
  document.documentElement.classList.remove('x8-live');
  lift.hidden = true;
  removeEventListener('scroll', update);
  removeEventListener('resize', layout);
}
async function startFilm() {
  if (reduced.matches || innerHeight < 540 || new URLSearchParams(location.search).has('fallback')) return;
  document.documentElement.classList.add('x8-live');
  try {
    motion = createStage($('canvas', stageEl), createOY0X8, { fitCanvas: true });
    layout();
    motion.setActive(false);
    const stage = motion;
    await stage.ready;
    if (stage !== motion) return;
    lift.hidden = false;
    layout();
    motion.setActive(true);
    new IntersectionObserver(([entry]) => {
      if (motion === stage) stage.setActive(entry.isIntersecting);
    }).observe(film);
    addEventListener('resize', layout);
    addEventListener('scroll', update, { passive: true });
    lenis = new Lenis({ autoRaf: true, lerp: .085, smoothWheel: true, syncTouch: false,
      anchors: true,
      prevent: node => node.matches?.('input, .gnav, .x8-product') });
  } catch (error) {
    console.warn('0X8: статичный обзор', error);
    stopFilm();
  }
}
reduced.addEventListener('change', () => {
  studio?.setReduced(reduced.matches);
  stopFilm();
  startFilm();
});
startFilm();
