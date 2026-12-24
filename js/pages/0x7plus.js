import { gsap } from 'gsap';
import { createStage } from '../core/stage.js';
import { $, $$, createToast, initRadioGroup, store, syncRadio } from '../core/ui.js';
import { createOY0X7Plus, X7_PLUS_COLORS } from '../models/oy0x7plus.js';

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fallback = new URLSearchParams(location.search).has('fallback');
const toast = createToast($('#toast'), gsap);
const COLOR_KEY = 'oy-x7plus-color';
const storedColor = store.get(COLOR_KEY);
let color = Object.hasOwn(X7_PLUS_COLORS, storedColor) ? storedColor : 'eclipse';
let currency = 'usd';
let selectedCamera = null;
let studioAngle = 2.82;
let studioPitch = -0.07;
const stages = {};

function radio(selector, onChange) {
  const group = $(selector);
  initRadioGroup(group, (value) => {
    syncRadio(group, value);
    onChange(value);
  });
  return group;
}

const depth = $('[data-depth]');
const range = $('[data-depth-range]');
function changeView(x, y = 0) {
  const position = Math.round(Math.max(-1, Math.min(1, x)) * 100);
  depth.style.setProperty('--view-x', position / 100);
  depth.style.setProperty('--view-y', Math.max(-1, Math.min(1, y)));
  range.value = position;
}
range.addEventListener('input', () => changeView(range.valueAsNumber / 100));
radio('[data-depth-mode]', (value) => {
  depth.dataset.mode = value;
  range.disabled = value === 'flat';
});
depth.addEventListener('pointermove', (event) => {
  if (depth.dataset.mode === 'flat' || reduced.matches ||
    (event.pointerType === 'touch' && event.buttons === 0)) return;
  const rect = depth.getBoundingClientRect();
  changeView((event.clientX - rect.left) / rect.width * 2 - 1, (event.clientY - rect.top) / rect.height * 2 - 1);
});
depth.addEventListener('pointerdown', (event) => {
  if (depth.dataset.mode === 'flat' || reduced.matches) return;
  const rect = depth.getBoundingClientRect();
  changeView((event.clientX - rect.left) / rect.width * 2 - 1);
});

const cameras = {
  main: { x: 0.238, text: 'Дюймовый сенсор и переменная диафрагма f/1.4–4.0.' },
  wide: { x: 0.100, text: 'Угол обзора 128° и макро с расстояния от 1 см.' },
  zoom: { x: -0.216, text: 'Перископический модуль с плавным оптическим зумом от 3× до 7×.' },
  depth: { x: -0.048, text: 'LiDAR измеряет глубину на расстоянии до 30 м для пространственных кадров и 3D-сканов.' },
};

function pose(id) {
  const stage = stages[id];
  if (!stage) return;
  if (id === 'hero') stage.setTarget({ x: 0.075, y: -0.06, rx: -0.04, ry: -0.34, rz: -0.21, dist: 4.36, float: 0.88 });
  if (id === 'camera') {
    const lens = cameras[selectedCamera];
    stage.setTarget(lens
      ? { ry: Math.PI - .08, rx: .09, rz: .12, fy: .69, fx: lens.x, y: .20, dist: 2.3, float: 0 }
      : { ry: Math.PI - .34, rx: .08, rz: .17, fy: 0, fx: 0, y: 0, dist: 4.65, float: .48 });
  }
  if (id === 'studio') stage.setTarget({ ry: studioAngle, rx: studioPitch, rz: .10, dist: 4.55, float: 0 });
}
radio('[data-cameras]', (value) => {
  selectedCamera = value;
  $('[data-camera-note]').textContent = cameras[value].text;
  pose('camera');
});

const colorGroup = radio('[data-colors]', (value) => {
  color = value;
  store.set(COLOR_KEY, value);
  updateColor();
});
function updateColor() {
  const finish = X7_PLUS_COLORS[color];
  root.dataset.color = color;
  $('[data-color-label]').textContent = finish.label;
  $('[data-studio]').style.setProperty('--studio-color', '#' + finish.back.toString(16).padStart(6, '0'));
  syncRadio(colorGroup, color);
  stages.studio?.setBodyColor(color);
}
updateColor();

const memoryGroup = radio('[data-memory]', () => {
  updatePrice();
});
radio('[data-currency]', (value) => {
  currency = value;
  updatePrice();
});
function updatePrice() {
  const button = $('button[aria-checked=true]', memoryGroup);
  $('[data-price]').textContent = (currency === 'eur' ? '€' : '$') + button.dataset[currency];
}
$('[data-buy]').addEventListener('click', () => {
  toast('OY 0X7 Plus · ' + memoryGroup.querySelector('[aria-checked=true] strong').textContent + ' · ' + X7_PLUS_COLORS[color].label + '. Это концепт. Телефон не продаётся.');
});

function initModel(container) {
  const canvas = $('canvas', container);
  const id = container.dataset.model;
  canvas.hidden = false;
  let stage;
  try {
    stage = createStage(canvas, createOY0X7Plus, { fitCanvas: true, forceFallback: fallback });
  } catch {
    canvas.hidden = true;
    return;
  }
  stages[id] = stage;
  stage.setReduced(reduced.matches);
  stage.setBodyColor(id === 'studio' ? color : id === 'hero' ? 'sunset' : 'eclipse', true);
  pose(id);
  stage.ready.then(() => {
    container.dataset.live = '';
    if (id === 'studio') $('[data-studio-controls]').hidden = false;
  }).catch(() => {
    canvas.hidden = true;
    stage.dispose();
    delete stages[id];
  });
  if (id === 'hero') {
    container.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      const rect = container.getBoundingClientRect();
      stage.setPointer((event.clientX - rect.left) / rect.width * 2 - 1, (event.clientY - rect.top) / rect.height * 2 - 1);
    });
    container.addEventListener('pointerleave', () => stage.setPointer(0, 0));
  }
}

const containers = $$('[data-model]');
if ('IntersectionObserver' in window) {
  const activity = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting && !target.hasAttribute('data-initialized')) {
        target.dataset.initialized = '';
        initModel(target);
      }
      stages[target.dataset.model]?.setActive(isIntersecting);
    }
  }, { rootMargin: '90px' });
  containers.forEach((container) => activity.observe(container));
} else {
  containers.forEach(initModel);
}

reduced.addEventListener('change', () => {
  Object.values(stages).forEach((stage) => stage.setReduced(reduced.matches));
});

const studioCanvas = $('[data-model="studio"] canvas');
let drag = null;
studioCanvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || !event.isPrimary) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  studioCanvas.setPointerCapture(event.pointerId);
});
studioCanvas.addEventListener('pointermove', (event) => {
  if (drag?.id !== event.pointerId) return;
  studioAngle += (event.clientX - drag.x) * .012;
  studioPitch = Math.max(-.55, Math.min(.55, studioPitch + (event.clientY - drag.y) * .009));
  drag.x = event.clientX;
  drag.y = event.clientY;
  pose('studio');
});
studioCanvas.addEventListener('lostpointercapture', () => { drag = null; });
$$('[data-rotate]').forEach((button) => {
  button.addEventListener('click', () => {
    studioAngle += Number(button.dataset.rotate) * Math.PI / 4;
    pose('studio');
  });
});
