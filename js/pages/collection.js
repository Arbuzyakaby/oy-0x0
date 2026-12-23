import { PRODUCTS } from '../data/products.js';

const $ = selector => document.querySelector(selector);
const phone = document.documentElement.dataset.device === 'phone';
const products = { phone: PRODUCTS['0x7l1'], pro: PRODUCTS['0x7t1'], air: PRODUCTS['0x7t1air'] };
const state = {
  model: phone ? 'phone' : location.hash === '#air' ? 'air' : 'pro',
  memory: 0, connection: 'wifi', view: phone ? 'back' : 'front',
};
const colors = {};
for (const [model, product] of Object.entries(products)) {
  colors[model] = product.defaultColor;
  try {
    const saved = localStorage.getItem(storageKey(model));
    if (Object.hasOwn(product.colors, saved)) colors[model] = saved;
  } catch {}
}
function storageKey(model) {
  return model === 'phone' ? 'oy-x7l1-color' : 'oy-x7t1-color-' + model;
}

function group(key, choices) {
  const parent = $('[data-group="'+key+'"]');
  parent.replaceChildren();
  for (const [value, label] of Object.entries(choices)) {
    const button = document.createElement('button');
    button.dataset.value = value;
    if (key === 'color') {
      button.title = label;
      button.setAttribute('aria-label', label);
      button.dataset.swatch = value;
      button.style.setProperty('--paint', products[state.model].swatches[value]);
    } else button.textContent = label;
    button.onclick = () => select(key, value);
    parent.append(button);
  }
}

function select(key, value) {
  if (key === 'color') {
    colors[state.model] = value;
    try { localStorage.setItem(storageKey(state.model), value); } catch {}
    state.view = 'back';
  } else state[key] = value;
  if (key === 'model') {
    const product = products[value];
    group('color', product.colors);
    group('memory', product.configs.map(({id}) => {
      const [ram, disk] = id.split('/');
      return ram + ' / ' + (disk >= 1024 ? disk/1024 + ' ТБ' : disk + ' ГБ');
    }));
    group('view', {
      front:'Экран', back:'Спинка', edge:'Профиль',
      ...(phone ? { layers:'Слои', dock:'AirPuck' } : value === 'pro' ? { keyboard:'KeyCover', folio:'Folio' } : {}),
    });
    state.view = phone ? 'back' : 'front';
  }
  for (const button of document.querySelectorAll('[data-group] button')) {
    const group = button.parentElement.dataset.group;
    const active = group === 'color' ? colors[state.model] : state[group];
    button.setAttribute('aria-pressed', String(active) === button.dataset.value);
  }
  $('#finish').textContent = products[state.model].colors[colors[state.model]];
  $('.summary').textContent = 'Концепт. Устройство не продаётся.';
  price();
  if (key !== 'memory' && key !== 'connection') showModel();
}

function price() {
  const config = products[state.model].configs[state.memory];
  const extra = state.connection === '5g' ? 100 : 0;
  const usd = config.usd + extra;
  const eur = config.eur + extra;
  const cad = phone ? [1749,1949,2299][state.memory] : Math.round(usd * .136)*10 - 1;
  $('output').textContent = {
    USD:'$'+usd, EUR:'€'+eur, CAD:'C$'+cad, SEK:(eur*10).toLocaleString('ru')+' kr',
  }[$('select').value];
}

let stage;
const canvas = $('.preview canvas');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const poses = {
  front:[-.12,-.32], back:[-.15,2.77], edge:[-.08,1.52],
  layers:[-.37,-.92], dock:[.16,2.52], keyboard:[.22,-.32], folio:[.17,-.37],
};
let rx, ry;
function showModel() {
  const { model, view } = state;
  $('.preview img').src = '/img/'+(phone ? view === 'front' ? 'front' : 'back' : model)+'-7.webp';
  if (!stage) return;
  [rx,ry] = poses[view];
  const cover = view === 'keyboard' || view === 'folio';
  if (phone) stage.setBodyColor(colors.phone);
  else {
    stage.setBodyColor(model, colors[model]);
    stage.apply({focus:model, casesMode:cover ? view : 'none', screenMode:cover ? 'desktop' : 'silk'});
  }
  stage.setTarget({
    rx, ry, float:0, explode:view === 'layers' ? 1 : 0, dock:view === 'dock' ? 1 : 0,
    s:phone ? view === 'layers' ? 1.15 : 1.41 : cover ? .77 : model === 'air' ? .99 : .88,
  });
  $('.angles p').textContent = ({
    layers:'Стекло, экран, каркас, батарея, антенная плёнка и задняя панель.',
    dock:'AirPuck заряжает телефон и передаёт данные без разъёма в корпусе.',
    edge:phone ? 'Толщина корпуса 3,333 мм. Слева расположен рубильник приватности.' : '',
  })[view] || 'Потяните за модель или используйте стрелки';
}

async function initViewer() {
  try {
    const [{createStage}, factory] = await Promise.all([
      import('../core/stage.js'),
      phone ? import('../models/oy0x7l1.js') : import('../models/oy0x7t1.js'),
    ]);
    const viewer = createStage(canvas, phone ? factory.createOY0X7L1 : factory.createOY0X7T1,
      {fitCanvas:true, forceFallback:new URLSearchParams(location.search).has('fallback')});
    await viewer.ready;
    await viewer.whenAllReady?.();
    stage = viewer;
    stage.setReduced(reduced.matches);
    reduced.addEventListener('change', () => stage.setReduced(reduced.matches));
    showModel();
    stage.snap();
    stage.resize();
    $('.preview img').hidden = true;
    $('.angles').hidden = false;
    new IntersectionObserver(([entry]) => stage.setActive(entry.isIntersecting)).observe(canvas);
  } catch (error) {
    console.warn('3D недоступно',error);
    canvas.hidden = true;
    document.querySelector('[data-explore]').textContent = 'Выбрать комплектацию ↓';
  }
}
const lazy = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) return;
  lazy.disconnect();
  initViewer();
}, {rootMargin:'600px'});
lazy.observe(canvas);

function rotate(dx,dy) {
  if (!stage) return;
  ry += dx;
  rx = Math.min(1.45, Math.max(-1.45,rx+dy));
  stage.setTarget({rx,ry});
}
let x,y;
canvas.onpointerdown = e => {
  canvas.setPointerCapture(e.pointerId);
  x=e.clientX;
  y=e.clientY;
};
canvas.onpointermove = e => {
  if (!canvas.hasPointerCapture(e.pointerId)) return;
  rotate((e.clientX-x)*.012,(e.clientY-y)*.012);
  x=e.clientX;
  y=e.clientY;
};
canvas.onkeydown = e => {
  const delta = {ArrowLeft:[-.28,0],ArrowRight:[.28,0],ArrowUp:[0,-.2],ArrowDown:[0,.2]}[e.key];
  if (delta) {
    e.preventDefault();
    rotate(...delta);
  }
};

if (!phone) {
  group('model',{pro:'0X7T1',air:'0X7T1 Air'});
  group('connection',{wifi:'Wi-Fi 7','5g':'Wi-Fi 7 + 5G'});
  window.addEventListener('hashchange', () => {
    if (['#air','#pro'].includes(location.hash)) select('model',location.hash.slice(1));
  });
  document.querySelectorAll('[data-select]').forEach(link => {
    link.onclick = () => select('model',link.dataset.select);
  });
}
select('model',state.model);
$('[data-explore]').onclick = () => {
  if (!phone) select('model','pro');
  select('view',$('[data-explore]').dataset.explore);
};
$('select').onchange = () => select('currency',$('select').value);
$('#confirm').onclick = () => {
  const product = products[state.model];
  const summary = [product.name,$('#finish').textContent,product.configs[state.memory].id+' ГБ'];
  if (!phone) summary.push(state.connection === 'wifi' ? 'Wi-Fi 7' : 'Wi-Fi 7 + 5G');
  summary.push($('output').textContent);
  $('.summary').textContent = summary.join(' · ') + '. Это концепт. Заказ не отправлен.';
};
