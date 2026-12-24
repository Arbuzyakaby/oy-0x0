import { PRODUCTS, COMPARE, COMPARE_MODELS, SHORT_NAMES, ON_SALE } from '../data/products.js';
import { createStage } from '../core/stage.js';
import { createOY0X0 } from '../models/oy0x0.js';
import { createOY0X1 } from '../models/oy0x1.js';
import { createOY0X1E } from '../models/oy0x1e.js';
import { createOY0X2E } from '../models/oy0x2e.js';
import { createOY0X3E } from '../models/oy0x3e.js';
import { createOY0X1Pro } from '../models/oy0x1pro.js';
import { createOY0X1Q } from '../models/oy0x1q.js';
import { createOY0X2 } from '../models/oy0x2.js';
import { createOY0X2Q } from '../models/oy0x2q.js';
import { createOY0X2Pro } from '../models/oy0x2pro.js';
import { createOYMoth, createOYMoth2 } from '../models/oymoth.js';
import { createOYNova } from '../models/oynova.js';
import { createOYButterfly } from '../models/oybutterfly.js';
import { createOY0X5Butterfly } from '../models/oy0x5butterfly.js';
import { createOY0X5Halo } from '../models/oy0x5halo.js';
import { createOY0X4Q, createOY0X6Q } from '../models/oy0x4q.js';
import { createOY0X4 } from '../models/oy0x4.js';
import { createOY0X5 } from '../models/oy0x5.js';
import { createOY0X6, createOY0X6Plus } from '../models/oy0x6.js';
import { createOY0X5E } from '../models/oy0x5e.js';
import { createOY0X6E } from '../models/oy0x6e.js';
import { createOY0X7E } from '../models/oy0x7e.js';
import { createOY0X8 } from '../models/oy0x8.js';
import { createOY0X7Plus } from '../models/oy0x7plus.js';
import { createOY0X7 } from '../models/oy0x7.js';
import { createOY0X7L1 } from '../models/oy0x7l1.js';
import { createOY0X5Pro } from '../models/oy0x5pro.js';
import { createOY0X6Ultra } from '../models/oy0x6ultra.js';
import { createOY0X010 } from '../models/oy0x010.js';
import { createPro } from '../models/pro.js';
import { $, $$, initRadioGroup, syncRadio } from '../core/ui.js';
import { normalize } from '../core/showroom.js';
import { readModels, presets, changeModel, highlights } from '../core/comparison.js';

const params = new URLSearchParams(location.search);
const PI = Math.PI;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const FACTORY = { '0x8': createOY0X8, '0x7e': createOY0X7E, '0x7': createOY0X7, '0x7plus': createOY0X7Plus, '0x7l1': createOY0X7L1, '0x1e': createOY0X1E, '0x2e': createOY0X2E, '0x3e': createOY0X3E, '0x0': createOY0X0, '0x010': createOY0X010, '0x2': createOY0X2, '0x2q': createOY0X2Q, '0x4q': createOY0X4Q, '0x6q': createOY0X6Q, '0x4': createOY0X4, '0x5': createOY0X5, '0x6': createOY0X6, '0x6plus': createOY0X6Plus, '0x6ultra': createOY0X6Ultra, '0x5e': createOY0X5E, '0x6e': createOY0X6E, '0x5pro': createOY0X5Pro, '0x1': createOY0X1, '0x1q': createOY0X1Q, '0x2pro': createOY0X2Pro, moth: createOYMoth, moth2: createOYMoth2, nova: createOYNova, butterfly: createOYButterfly, '0x5butterfly': createOY0X5Butterfly, '0x5halo': createOY0X5Halo, '0x1pro': createOY0X1Pro, pro: createPro };
// Высота корпуса, мм: телефоны стоят на одной линии в одном масштабе, как на витрине
const HEIGHT = { '0x8': 161, '0x7e': 155.8, '0x7': 150.8, '0x7plus': 172.5, '0x7l1': 156.0, '0x1e': 152, '0x2e': 150, '0x3e': 150, '0x0': 146, '0x010': 146, '0x2': 161, '0x2q': 142.4, '0x4q': 150.4, '0x6q': 150.4, '0x4': 151.2, '0x5': 150.8, '0x6': 150.6, '0x6plus': 163.8, '0x6ultra': 130, '0x5e': 156.4, '0x6e': 156.4, '0x5pro': 164.2, '0x1': 161, '0x1q': 142.4, '0x2pro': 166, moth: 166.7, moth2: 166.7, nova: 164.8, butterfly: 120, '0x5butterfly': 128, '0x5halo': 152, '0x1pro': 163.5, pro: 150 };
const TURN = { '0x8': PI - 0.44, '0x7e': PI - 0.44, '0x7': PI - 0.44, '0x7plus': PI - 0.44, '0x7l1': 0.42, '0x1e': -PI + 0.5, '0x2e': -PI + 0.5, '0x3e': -PI + 0.5, '0x0': -PI + 0.5, '0x010': -PI + 0.5, '0x2': -PI + 0.32, '0x2q': -PI + 0.5, '0x4q': -PI + 0.45, '0x6q': -PI + 0.45, '0x4': -PI + 0.45, '0x5': -PI + 0.45, '0x6': -PI + 0.45, '0x6plus': -PI + 0.45, '0x6ultra': -PI + 0.45, '0x5e': -PI + 0.45, '0x6e': -PI + 0.45, '0x5pro': -PI + 0.5, '0x1': -PI + 0.32, '0x1q': -PI + 0.5, '0x2pro': -PI - 0.4, moth: -PI + 0.45, moth2: -PI + 0.45, nova: -PI + 0.42, butterfly: -PI + 0.45, '0x5butterfly': -PI + 0.45, '0x5halo': -0.5, '0x1pro': -PI - 0.45, pro: -PI - 0.5 };
const pose = (id) => ({ x: 0, y: -0.9, fx: 0, fy: -HEIGHT[id] / 200, fz: 0, rx: 0.04, ry: TURN[id], rz: 0, dist: 4.3, float: 0.25, screen: 1, ...(id === 'butterfly' || id === '0x5butterfly' || id === '0x5halo' || id === '0x6ultra' ? { fold: 1 } : {}) });

const LINES = [
  ['Базовые', ['0x8', '0x7plus', '0x7', '0x7l1', '0x010', '0x6plus', '0x6', '0x5', '0x4', '0x2', '0x1', '0x0'], 'жидкое железо 2040 ip79 базовый обычный plus плюс большой десять юбилей 2037 2038 спектр cpix'],
  ['Essential', ['0x7e', '0x6e', '0x5e', '0x3e', '0x2e', '0x1e'], 'e эссеншл ессеншл недорогой 2038'],
  ['Q · модульные', ['0x6q', '0x4q', '0x2q', '0x1q'], 'q кью модуль модульный'],
  ['Складные', ['0x6ultra', '0x5halo', '0x5butterfly', 'moth2', 'butterfly', 'moth'], 'складной складные книжка раскладушка fold'],
  ['Pro', ['0x5pro', '0x2pro', 'nova', '0x1pro', 'pro'], 'про флагман'],
].map(([name, ids, alias]) => [name, ids.filter((id) => COMPARE_MODELS.includes(id)), alias]);
{
  const listed = new Set(LINES.flatMap(([, ids]) => ids));
  const rest = COMPARE_MODELS.filter((id) => !listed.has(id));
  if (rest.length) LINES.push(['Другие', rest, '']);
}
const mobile = matchMedia('(max-width: 760px)');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const page = $('.comparison');
const models = $('[data-cols]');
const names = $('.names');
const picker = $('.picker');
const query = $('.model-query input');
const sale = $('[data-sale]');
const diff = $('[data-diff]');
const choices = $('.choices');
const defaultColor = id => id === '0x7plus' ? 'titanium' : PRODUCTS[id].defaultColor;
const colors = {};
const stages = new Map();
const sections = [...new Set(COMPARE.map(row => row[0]))].filter(name => name !== 'Цена');
const chevron = '<svg aria-hidden="true"><use href="#i-down"/></svg>';
let picks = readModels(params.get('models'));
const savedColors = params.get('colors')?.split(',') ?? [];
picks.forEach((id, i) => {
  if (Object.hasOwn(PRODUCTS[id].swatches, savedColors[i])) colors[id] = savedColors[i];
});
let position = 0;
let visible = true;
const shown = () => picks.slice(0, mobile.matches ? 2 : 3);
const colorOf = id => colors[id] || defaultColor(id);
const swatch = id => PRODUCTS[id].swatches[colorOf(id)];
const price = p => (p.discontinued ? 'Ранее от $' : 'от $') + p.configs[0].usd;
function save() {
  const url = new URL(location.href);
  url.searchParams.set('models', picks.join(','));
  const chosen = picks.map(colorOf);
  if (picks.some((id, i) => chosen[i] !== defaultColor(id))) {
    url.searchParams.set('colors', chosen.join(','));
  } else url.searchParams.delete('colors');
  if (diff.checked) url.searchParams.set('diff', '1');
  else url.searchParams.delete('diff');
  history.replaceState(null, '', url);
}

// Сцены принадлежат моделям, поэтому при перестановке телефонов можно
// перенести их вместе с карточками, не создавая новые контексты WebGL.
function attachScene(card, id) {
  const canvas = $('canvas', card);
  const placeholder = $('.preview', card);
  try {
    const stage = createStage(canvas, FACTORY[id], { fitCanvas: true, forceFallback: params.has('fallback') });
    stages.set(id, stage);
    stage.setTarget(pose(id));
    stage.setBodyColor(colorOf(id), true);
    stage.setReduced(reduce.matches);
    stage.setActive(visible && !document.hidden);
    stage.ready.then(() => {
      if (stages.get(id) === stage) placeholder.hidden = true;
    }).catch(() => { canvas.hidden = true; });
  } catch {
    canvas.hidden = true;
  }
}
function syncMotion() {
  for (const stage of stages.values()) {
    stage.setReduced(reduce.matches);
    stage.setActive(visible && !document.hidden);
  }
}
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  syncMotion();
}).observe(models);
document.addEventListener('visibilitychange', syncMotion);
reduce.addEventListener('change', syncMotion);

function makeCard(id) {
  const p = PRODUCTS[id];
  const next = PRODUCTS[p.successor];
  const card = document.createElement('article');
  const color = colorOf(id);
  const preview = ON_SALE.includes(id)
    ? `<img class="preview" alt="" src="/img/home/${id}.webp">`
    : '<i class="preview"></i>';
  const buyText = next ? 'Преемник' : p.soon ? 'Цены' : 'Купить';
  card.className = 'model';
  card.dataset.id = id;
  card.style.setProperty('--color', swatch(id));
  card.innerHTML = `
    <h2><button class="pick" data-pick-btn aria-haspopup="dialog" aria-label="Сменить ${p.name}">${SHORT_NAMES[id]} ${chevron}</button></h2>
    <a class="stage" href="${p.href}" tabindex="-1" aria-hidden="true">${preview}<canvas></canvas></a>
    <div class="swatches" role="radiogroup" aria-label="Цвет ${p.name}">
      ${Object.entries(p.swatches).map(([key,hex]) =>
        `<button role="radio" data-value="${key}" aria-label="${p.colors[key]}" title="${p.colors[key]}" style="--swatch:${hex}"></button>`).join('')}
    </div>
    <p class="color-name">${p.colors[color]}</p>
    <p class="cost">${price(p)} <span>€${p.configs[0].eur}</span></p>
    <div class="links">
      <a class="action action-small" href="${next?.href ?? p.href + '#buy'}" aria-label="${next ? 'Преемник ' + next.name : buyText + ' ' + p.name}">${buyText}</a>
      <a href="${p.href}" aria-label="Подробнее о ${p.name}">Подробнее</a>
    </div>`;
  const group = $('.swatches', card);
  syncRadio(group, color);
  initRadioGroup(group, value => {
    colors[id] = value;
    card.style.setProperty('--color', swatch(id));
    $('.color-name', card).textContent = p.colors[value];
    syncRadio(group, value);
    save();
    stages.get(id)?.setBodyColor(value);
    $(`[data-id="${id}"]`, names).style.setProperty('--color', swatch(id));
  });
  return card;
}

function render() {
  const ids = shown();
  page.style.setProperty('--columns', ids.length);
  for (const card of $$('.model', models)) {
    const id = card.dataset.id;
    if (ids.includes(id)) continue;
    stages.get(id)?.dispose();
    stages.delete(id);
    card.remove();
  }
  for (const id of ids) {
    const card = $(`[data-id="${id}"]`, models);
    if (card) models.append(card);
    else {
      const created = makeCard(id);
      models.append(created);
      attachScene(created, id);
    }
  }
  names.innerHTML = ids.map(id => `<button data-id="${id}" aria-haspopup="dialog" style="--color:${swatch(id)}">${SHORT_NAMES[id]} ${chevron}</button>`).join('');
  $$('[data-preset]').forEach(btn => {
    const group = presets[btn.dataset.preset][1];
    btn.setAttribute('aria-pressed', String(ids.every((id,i) => group[i] === id)));
  });
  updatePresets();
  for (const btn of $$('[data-count]')) {
    btn.setAttribute('aria-pressed', String(Number(btn.dataset.count) === ids.length));
  }
  renderSpecs(ids);
  save();
}

const presetRow = $('[data-presets]');
presetRow.innerHTML = presets.map(([label,ids], index) =>
  `<button data-preset="${index}" title="${ids.map(id => SHORT_NAMES[id]).join(', ')}">${label}</button>`).join('');
const extraPresets = document.createElement('button');
extraPresets.className = 'extra-presets';
presetRow.append(extraPresets);
let expanded = false;
function updatePresets() {
  const buttons = $$('[data-preset]', presetRow);
  const selected = buttons.find(btn => btn.getAttribute('aria-pressed') === 'true');
  const first = buttons.slice(0, 5);
  if (selected && !first.includes(selected)) first[4] = selected;
  buttons.forEach(btn => { btn.hidden = !mobile.matches && !expanded && !first.includes(btn); });
  extraPresets.hidden = mobile.matches;
  extraPresets.setAttribute('aria-expanded', String(expanded));
  extraPresets.innerHTML = (expanded ? 'Свернуть' : 'Ещё') + chevron;
}
extraPresets.addEventListener('click', () => {
  expanded = !expanded;
  updatePresets();
});
$('.count-control').addEventListener('click', event => {
  const count = Number(event.target.closest('button')?.dataset.count);
  if (!count || count === picks.length) return;
  if (count === 3) openPicker(2);
  else { picks.pop(); render(); }
});
presetRow.addEventListener('click', event => {
  const btn = event.target.closest('[data-preset]');
  if (!btn) return;
  picks = presets[btn.dataset.preset][1].slice(0, mobile.matches ? 2 : picks.length);
  if (mobile.matches) btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  expanded = false;
  render();
});

// Один диалог для всех колонок, доступный также из закреплённой строки.
function filterChoices() {
  const term = normalize(query.value);
  let count = 0;
  let html = '';
  for (const [group, ids, alias] of LINES) {
    const filtered = ids.filter(id => {
      const p = PRODUCTS[id];
      if (sale.checked && p.discontinued) return false;
      if (position === picks.length && picks.includes(id)) return false;
      return normalize([id, p.name, group, alias].join(' ')).includes(term);
    });
    if (!filtered.length) continue;
    count += filtered.length;
    html += `<h3>${group}</h3>`;
    for (const id of filtered) {
      const index = shown().indexOf(id);
      const status = index === position ? 'Выбрано' : index !== -1 ? 'Поменять местами' : price(PRODUCTS[id]);
      html += `<button data-id="${id}" style="--color:${swatch(id)}" aria-pressed="${index === position}">${SHORT_NAMES[id]}<small>${status}</small></button>`;
    }
  }
  $('.availability span').textContent = 'Найдено ' + count;
  choices.innerHTML = html || '<p>Нет совпадений. Измените запрос или фильтр.</p>';
  choices.scrollTop = 0;
}
function openPicker(index) {
  position = index;
  query.value = '';
  sale.checked = false;
  filterChoices();
  picker.showModal();
}
page.addEventListener('click', e => {
  const button = e.target.closest('.pick, .names button');
  if (button) openPicker(picks.indexOf(button.closest('[data-id]').dataset.id));
});
query.addEventListener('input', filterChoices);
sale.addEventListener('change', filterChoices);
picker.addEventListener('click', e => {
  if (e.target === picker || e.target.closest('[data-close]')) picker.close();
  const option = e.target.closest('.choices button');
  if (!option) return;
  const fromBar = bar.classList.contains('stuck');
  picker.close();
  picks = changeModel(picks, position, option.dataset.id);
  render();
  $$(fromBar ? '.names button' : '.pick')[position]?.focus({ preventScroll: true });
});
picker.addEventListener('keydown', e => {
  if (e.key === 'Escape') { e.preventDefault(); picker.close(); return; }
  const list = $$('button', choices);
  if (!list.length) return;
  if (e.target === query && e.key === 'Enter') { e.preventDefault(); list[0].click(); return; }
  const index = list.indexOf(e.target);
  if (index < 0 && e.target !== query) return;
  const steps = { ArrowDown: 1, ArrowUp: -1, PageDown: 6, PageUp: -6 };
  const step = steps[e.key];
  if (!step) return;
  e.preventDefault();
  if (index + step < 0) query.focus();
  else list[Math.min(index + step, list.length - 1)].focus();
});

// В расчёт отличий входят только видимые колонки.
const specs = $('[data-body]');
const jump = $('.jump');
const bar = $('.comparison-bar');
const collapsed = new Set();
const sectionId = name => 'cx-sec-' + sections.indexOf(name);
const plural = new Intl.PluralRules('ru');
const endings = { one: 'отличие', few: 'отличия', many: 'отличий' };
function renderSpecs(ids) {
  const columns = ids.map(id => 2 + COMPARE_MODELS.indexOf(id));
  let links = '';
  let html = '';
  for (const section of sections) {
    let count = 0;
    let rows = '';
    for (const row of COMPARE.filter(r => r[0] === section)) {
      const values = columns.map(i => row[i]);
      const same = new Set(values).size === 1;
      if (!same) count++;
      if (diff.checked && same) continue;
      const best = highlights(row[1], values);
      rows += `<div class="spec-row"><dt>${esc(row[1])}</dt>
        ${values.map((v,i) => `<dd><span class="sr-only">${SHORT_NAMES[ids[i]]} </span>${esc(v)}${best[i] ? `<small>${best[i]}</small>` : ''}</dd>`).join('')}
      </div>`;
    }
    if (!rows) continue;
    const id = sectionId(section);
    links += `<a href="#${id}">${section}</a>`;
    html += `<details id="${id}" ${collapsed.has(id) ? '' : 'open'}>
      <summary><h2>${section}</h2><span>${count} ${endings[plural.select(count)]}</span>${chevron}</summary>
      <dl>${rows}</dl>
    </details>`;
  }
  jump.innerHTML = links;
  specs.innerHTML = html || '<p>Все характеристики совпадают.</p>';
  updateBar();
}
specs.addEventListener('toggle', e => {
  if (e.target.open) collapsed.delete(e.target.id);
  else collapsed.add(e.target.id);
}, true);
jump.addEventListener('click', e => {
  const link = e.target.closest('a');
  if (!link) return;
  $(link.hash).open = true;
});
function updateBar() {
  const header = $('.site-header').offsetHeight;
  const stuck = models.getBoundingClientRect().bottom <= header + names.offsetHeight;
  bar.classList.toggle('stuck', stuck);
  const edge = header + bar.offsetHeight + names.offsetHeight + 45;
  const current = $$('details', specs).filter(el => el.getBoundingClientRect().top <= edge).pop() || $('details', specs);
  for (const a of $$('a', jump)) {
    const active = a.hash === '#' + current?.id;
    if (active && !a.hasAttribute('aria-current')) jump.scrollLeft = a.offsetLeft - 12;
    if (active) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  }
}
diff.checked = params.get('diff') === '1';
diff.addEventListener('change', () => { renderSpecs(shown()); save(); });
window.addEventListener('scroll', updateBar, { passive: true });
window.addEventListener('resize', updateBar);
mobile.addEventListener('change', render);

let timer;
$('[data-share]').addEventListener('click', async () => {
  const toast = $('#toast');
  try {
    await navigator.clipboard.writeText(location.href);
    toast.textContent = 'Ссылка скопирована';
  } catch {
    toast.textContent = 'Скопируйте ссылку ' + location.href;
  }
  toast.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { toast.hidden = true; }, 4000);
});
render();
