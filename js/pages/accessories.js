/* =========================================================================
   Аксессуары Fyr и OY — «К каждому — своё».
   1) выбор устройства; 2) его полка: витрина с цветами и список по видам,
   ниже — общее «ко всему остальному»; 3) таблица «Что к чему» для общих
   вещей; 4) комплект с итогом в долларах или евро (у Fyr — ещё и в hex).
   Выбор живёт в адресе: ?d=0x6e&item=plate-resonance&cur=eur.
   Комплект и валюта — в localStorage этого браузера, больше нигде.
   ========================================================================= */

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ACCESSORIES, CURRENT, DEVICES, GROUPS, KINDS, imageOf } from '../data/accessories.js';
import { $, $$, createToast, initRadioGroup, store, syncRadio } from '../core/ui.js';
const hexPrice = (n) => `0x${Math.round(n).toString(16).toUpperCase()}`;
import { createSmoothScroll } from '../core/scroll.js';
import { createSplitReveals } from '../core/text.js';

gsap.registerPlugin(ScrollTrigger);
const root = document.documentElement;
root.classList.add('anim');
const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
const narrowMQ = window.matchMedia('(max-width: 899px)');
const smooth = createSmoothScroll({ gsap, ScrollTrigger, Lenis, reduceMQ });
const toast = createToast($('#toast'), gsap);

// без прототипа: ?item=constructor из адреса не найдёт «вещь»
const BY_ID = Object.assign(Object.create(null), Object.fromEntries(ACCESSORIES.map((a) => [a.id, a])));
const ALL = 'all';
const KIT_KEY = 'oy-acc-kit';
const CUR_KEY = 'oy-acc-cur';

/* ---------- Мелочи ---------- */

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const plain = (html) => html.replace(/<sup[\s\S]*?<\/sup>/g, '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ');
// Имя модели в названии вещи не рвётся по строкам: «0X6&nbsp;Essential», «Osmium&nbsp;X0»
const MODEL_RE = /0X\d?Q? (?:Essential|Pro|Butterfly|Halo|Texas|Moth(?: 2)?|Nova)|Fyr H1|Osmium X0|KBook 1/g;
const glue = (html) => html.replace(MODEL_RE, (m) => m.replace(/ /g, '&nbsp;'));
// сноска в тексте может встретиться дважды (витрина и лист) — id у ссылок не нужны
const noIds = (html) => html.replace(/\sid="fnr-\d+"/g, '');
const plural = (n, one, few, many) => {
  const a = n % 10; const b = n % 100;
  if (a === 1 && b !== 11) return one;
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
  return many;
};
// «OY» и «Fyr» могут уйти на свою строку, а сама модель — «0X6 Essential», «0X Moth 2» — не рвётся
const nbspName = (name) => name.replace(/^(OY|Fyr) (.+)$/, (_, brand, model) => `${brand} ${model.replace(/ /g, ' ')}`);

const live = document.createElement('p');
live.className = 'sr-only';
live.setAttribute('aria-live', 'polite');
document.body.append(live);
const say = (msg) => { live.textContent = ''; requestAnimationFrame(() => { live.textContent = msg; }); };

/* ---------- Что к чему подходит ---------- */

const own = (d) => ACCESSORIES.filter((a) => a.scope !== 'all' && a.fits.includes(d));
const shared = (d) => ACCESSORIES.filter((a) => a.scope === 'all' && a.fits.includes(d));
const SHARED = ACCESSORIES.filter((a) => a.scope === 'all');
const OLD = Object.keys(DEVICES).filter((d) => DEVICES[d].group === 'old' && own(d).length + shared(d).length > 0);

/* ---------- Состояние ---------- */

const params = new URLSearchParams(window.location.search);
const validDevice = (d) => d === ALL || (!!d && Object.hasOwn(DEVICES, d));

function loadKit() {
  try {
    const raw = JSON.parse(store.get(KIT_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((k) => BY_ID[k?.id] && Number.isInteger(k.c) && k.c >= 0 && k.c < (BY_ID[k.id].colors?.length || 1)) : [];
  } catch { return []; }
}

const state = {
  device: '0x6',
  item: null,
  color: {},
  cur: params.get('cur') === 'eur' || params.get('cur') === 'usd' ? params.get('cur') : (store.get(CUR_KEY) === 'eur' ? 'eur' : 'usd'),
  kit: loadKit(),
};
{
  const d = params.get('d');
  const it = BY_ID[params.get('item')];
  if (validDevice(d)) state.device = d;
  else if (it && it.scope !== 'all') state.device = it.fits[0];
  if (it && (state.device === ALL || it.fits.includes(state.device))) state.item = it.id;
}

/* ---------- Цены ---------- */

const sign = (cur = state.cur) => (cur === 'usd' ? '$' : '€');
const money = (n, cur = state.cur) => `${sign(cur)}${n.toLocaleString('ru-RU')}`;
const wasOf = (a, cur = state.cur) => (cur === 'usd' ? a.was : Math.round((a.was * a.eur) / a.usd));

function priceHTML(a) {
  const n = a[state.cur];
  if (a.brand === 'fyr') {
    return `<span class="acc-price"><b>${hexPrice(n)}&nbsp;${sign()}</b><small>${money(n)}</small></span>`;
  }
  const was = a.was ? `<s><span class="sr-only">было </span>${money(wasOf(a))}</s>` : '';
  return `<span class="acc-price"><b>${money(n)}</b>${was}</span>`;
}
const priceText = (a) => (a.brand === 'fyr' ? `${hexPrice(a[state.cur])} ${sign()} · ${money(a[state.cur])}` : money(a[state.cur]));

/* ---------- 1. Герой: факты ---------- */

$('[data-hero-facts]').innerHTML = [
  [ACCESSORIES.length, plural(ACCESSORIES.length, 'вещь', 'вещи', 'вещей')],
  [CURRENT.length, `${plural(CURRENT.length, 'устройство', 'устройства', 'устройств')} в продаже`],
  [OLD.length, `${plural(OLD.length, 'снятое', 'снятых', 'снятых')}, аксессуары ещё есть`],
  [0, 'чипов в чехлах'],
].map(([n, t]) => `<span><b>${n}</b>${t}</span>`).join('');

/* ---------- 2. Выбор устройства ---------- */

const pick = $('[data-pick]');
const countLine = (d) => {
  const n = own(d).length; const s = shared(d).length;
  return `${n} ${plural(n, 'свой', 'своих', 'своих')} · ${s} ${plural(s, 'общий', 'общих', 'общих')}`;
};
const check = '<span class="acc-dev__check" aria-hidden="true"><svg><use href="#i-check"/></svg></span>';

$('[data-rail]').innerHTML = CURRENT.map((id) => {
  const d = DEVICES[id];
  return `<button type="button" role="radio" class="acc-dev" data-value="${id}" aria-checked="false" tabindex="-1" style="--tone:${d.tone}">
    ${d.tag ? `<span class="acc-tag">${d.tag}</span>` : ''}${check}
    <span class="acc-dev__img"><img src="${d.img}" alt="" decoding="async"></span>
    <span class="acc-dev__name">${esc(d.short)}</span>
    <span class="acc-dev__n mono">${countLine(id)}</span>
  </button>`;
}).join('') + `<button type="button" role="radio" class="acc-dev acc-dev--all" data-value="${ALL}" aria-checked="false" tabindex="-1" style="--tone:#FFB547">
    ${check}
    <span class="acc-dev__img"><span class="acc-dev__mosaic">${['case-0x6', 'pen-0x5pro', 'puck-xm50', 'module-classic4'].map((id) => `<img src="${imageOf(BY_ID[id])}" alt="" decoding="async">`).join('')}</span></span>
    <span class="acc-dev__name">Всё сразу</span>
    <span class="acc-dev__n mono">${ACCESSORIES.length} ${plural(ACCESSORIES.length, 'вещь', 'вещи', 'вещей')}</span>
  </button>`;

$('[data-old]').innerHTML = OLD.map((id) => `<button type="button" role="radio" class="acc-chip" data-value="${id}" aria-checked="false" tabindex="-1">${esc(DEVICES[id].short)} <span>${own(id).length + shared(id).length}</span></button>`).join('');

/* ---------- 3. Полка ---------- */

const shelf = $('[data-shelf]');
const stageEl = $('[data-stage]');
const sheet = $('[data-sheet]');
const sheetStage = $('[data-sheet-stage]');

function shelfGroups() {
  const d = state.device;
  if (d === ALL) {
    const seen = new Set();
    const take = (list) => list.filter((a) => !seen.has(a.id) && seen.add(a.id));
    const groups = CURRENT.map((id) => ({ title: DEVICES[id].short, href: DEVICES[id].href, items: take(own(id)) }));
    groups.push({ title: 'Ко всему', items: take(SHARED) });
    groups.push({ title: 'Сняты с продажи', items: take(ACCESSORIES.filter((a) => a.fits.every((f) => DEVICES[f].group === 'old'))) });
    return { own: groups.filter((g) => g.items.length), rest: [] };
  }
  const mine = own(d);
  const groups = KINDS.map((k) => ({ title: k, items: mine.filter((a) => a.kind === k) })).filter((g) => g.items.length);
  return { own: groups, rest: shared(d) };
}
const visibleItems = () => { const g = shelfGroups(); return [...g.own.flatMap((x) => x.items), ...g.rest]; };

const inKit = (id, c) => state.kit.some((k) => k.id === id && (c === undefined || k.c === c));
const colorOf = (a) => state.color[a.id] ?? 0;

function rowHTML(a) {
  const tag = a.stock === 'warehouse' ? '<span class="acc-tag acc-tag--stock">Склад</span>' : a.tag ? `<span class="acc-tag">${a.tag}</span>` : '';
  const kit = inKit(a.id) ? '<span class="acc-row__in"><svg aria-hidden="true"><use href="#i-check"/></svg><span class="sr-only">, в комплекте</span></span>' : '';
  const role = narrowMQ.matches ? 'aria-haspopup="dialog"' : `aria-pressed="${a.id === state.item}"`;
  return `<li><button type="button" class="acc-row" data-item="${a.id}" ${role}>
    <span class="acc-row__img"><img src="${imageOf(a, colorOf(a))}" alt="" width="160" height="160" loading="lazy" decoding="async">${kit}</span>
    <span class="acc-row__t"><span class="acc-row__name">${glue(a.name)}${tag}</span><span class="acc-row__line">${glue(a.line)}</span></span>
    ${priceHTML(a)}
  </button></li>`;
}
const listHTML = (groups) => groups.map((g) => `<section class="acc-group">
    <h3 class="acc-group__h"><span>${esc(g.title)} · ${g.items.length}</span>${g.href ? `<a href="${g.href}">Страница</a>` : ''}</h3>
    <ul class="acc-rows" role="list">${g.items.map(rowHTML).join('')}</ul>
  </section>`).join('');

function fitsHTML(a) {
  let list = a.fits.filter((d) => DEVICES[d].group !== 'old' || d === state.device);
  if (!list.length) list = a.fits;
  const rest = a.fits.length - list.length;
  return list.map((d) => `<li${d === state.device ? ' class="is-here"' : ''}>${esc(DEVICES[d].short)}</li>`).join('')
    + (rest ? `<li>и ещё ${rest} ${plural(rest, 'снятый', 'снятых', 'снятых')} с продажи</li>` : '');
}

let stageSeq = 0;
function stageHTML(a) {
  const ci = colorOf(a);
  const col = a.colors?.[ci];
  const id = `stage-${++stageSeq}`;
  const tone = col?.[0] ?? (DEVICES[a.fits[0]]?.tone || '#FFB547');
  const sw = a.colors?.length > 1
    ? `<div class="acc-stage__swatches" role="radiogroup" aria-label="Цвет">${a.colors.map((c, i) => `<button type="button" role="radio" class="acc-sw" data-value="${i}" aria-checked="${i === ci}" tabindex="${i === ci ? 0 : -1}" aria-label="${esc(c[1])}" style="--c:${c[0]}"><i></i></button>`).join('')}</div>`
    : '';
  const brand = a.brand === 'fyr' ? '<span class="acc-tag acc-tag--fyr">Fyr</span>' : '<span class="mono">OY</span>';
  const tag = a.stock === 'warehouse' ? '<span class="acc-tag acc-tag--stock">Склад OY Europe</span>' : a.tag ? `<span class="acc-tag">${a.tag}</span>` : '';
  const on = inKit(a.id, ci);
  return `<figure class="acc-stage__fig" style="--sw:${tone}">
      <img src="${imageOf(a, ci)}" width="800" height="800" alt="${esc(plain(a.name))}${col ? `, цвет «${esc(col[1])}»` : ''}" decoding="async" data-stage-img>
      ${col && a.colors.length > 1 ? `<figcaption class="acc-stage__colorname mono" data-colorname>${esc(col[1])}</figcaption>` : ''}
      ${sw}
    </figure>
    <div class="acc-stage__body">
      <p class="acc-stage__meta">${brand}<span>${esc(a.kind)}</span>${tag}</p>
      <h3 class="acc-stage__name" id="${id}">${glue(a.name)}</h3>
      <p class="acc-stage__text">${glue(noIds(a.text))}</p>
      <details class="acc-stage__more">
        <summary>Характеристики и совместимость</summary>
        <dl class="acc-specs">${(a.specs || []).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>
        <ul class="acc-fits" role="list" aria-label="Подходит">${fitsHTML(a)}</ul>
      </details>
      <div class="acc-stage__foot">
        ${priceHTML(a)}
        <button type="button" class="btn btn--lamp acc-add" data-add aria-pressed="${on}">
          <svg class="i-off" aria-hidden="true"><use href="#i-plus"/></svg><svg class="i-on" aria-hidden="true"><use href="#i-check"/></svg><span data-add-label>${on ? 'В комплекте' : 'В комплект'}</span>
        </button>
      </div>
    </div>`;
}

const canVT = () => typeof document.startViewTransition === 'function' && !reduceMQ.matches;
// быстрые нажатия обрывают прошлый переход — это нормально, ошибку глушим
function vt(fn) {
  const t = document.startViewTransition(fn);
  [t.ready, t.finished, t.updateCallbackDone].forEach((p) => p.catch(() => {}));
}
function withTransition(fn) {
  if (canVT() && !narrowMQ.matches) vt(fn);
  else fn();
}

function renderStage(el = stageEl) {
  const a = BY_ID[state.item];
  if (!a) { el.innerHTML = ''; return; }
  el.innerHTML = stageHTML(a);
  if (el === sheetStage) sheet.setAttribute('aria-labelledby', $('.acc-stage__name', el).id);
}

function renderLists() {
  const g = shelfGroups();
  const ownEl = $('[data-own]');
  const dev = DEVICES[state.device];
  const emptyMsg = dev?.group === 'old'
    ? 'Своих аксессуаров у&nbsp;него не&nbsp;осталось: склад разобрали. Общие&nbsp;— ниже.'
    : 'Своих чехлов и&nbsp;переходников ему не&nbsp;нужно: работает с&nbsp;любым Qi2.2 и&nbsp;проводными наушниками. Общие аксессуары&nbsp;— ниже.';
  ownEl.innerHTML = g.own.length ? listHTML(g.own) : `<p class="acc-rest__note">${emptyMsg}</p>`;
  const restWrap = $('[data-rest-wrap]');
  restWrap.hidden = !g.rest.length;
  if (g.rest.length) {
    $('[data-rest-note]').textContent = 'Блок, кабель, док и всё, что не привязано к модели, но ему подходит.';
    $('[data-rest]').innerHTML = `<ul class="acc-rows" role="list">${g.rest.map(rowHTML).join('')}</ul>`;
  }
}

function renderShelfHead() {
  const d = state.device;
  const dev = DEVICES[d];
  shelf.style.setProperty('--tone', dev?.tone || '#FFB547');
  const link = $('[data-shelf-link]');
  if (d === ALL) {
    $('[data-shelf-group]').textContent = 'Весь каталог';
    $('[data-shelf-title]').textContent = 'Всё, что есть.';
    $('[data-shelf-line]').textContent = `${ACCESSORIES.length} ${plural(ACCESSORIES.length, 'вещь', 'вещи', 'вещей')} для ${CURRENT.length} устройств в продаже и ${OLD.length} снятых. Сначала новое.`;
    link.href = '/compare/';
    link.textContent = 'Сравнить телефоны →';
  } else {
    $('[data-shelf-group]').textContent = GROUPS[dev.group];
    $('[data-shelf-title]').textContent = `Для ${nbspName(dev.name)}.`;
    $('[data-shelf-line]').textContent = dev.line
      || 'Снят с продажи. Fyr поддерживает его на CamelOS 2, а аксессуары к нему ещё лежат на складе.';
    link.href = dev.href;
    link.textContent = `Страница ${dev.short} →`;
  }
}

function syncRows() {
  $$('.acc-row', shelf).forEach((r) => {
    if (r.hasAttribute('aria-pressed')) r.setAttribute('aria-pressed', String(r.dataset.item === state.item));
  });
}

function updateURL() {
  const p = new URLSearchParams();
  p.set('d', state.device);
  if (state.item) p.set('item', state.item);
  if (state.cur === 'eur') p.set('cur', 'eur');
  history.replaceState(null, '', `${window.location.pathname}?${p}${window.location.hash}`);
}

// На телефоне ряд карточек прокручивается: выбранная должна быть видна
function revealCard() {
  const rail = $('[data-rail]');
  const card = $('[aria-checked="true"]', rail);
  if (!card || rail.scrollWidth <= rail.clientWidth) return;
  const r = card.getBoundingClientRect(); const rr = rail.getBoundingClientRect();
  if (r.left >= rr.left && r.right <= rr.right) return;
  rail.scrollTo({ left: rail.scrollLeft + r.left - rr.left - parseFloat(getComputedStyle(rail).paddingLeft), behavior: reduceMQ.matches ? 'auto' : 'smooth' });
}

function setDevice(d, { animate = true } = {}) {
  if (!validDevice(d)) return;
  const changed = d !== state.device;
  state.device = d;
  const items = visibleItems();
  if (!items.some((a) => a.id === state.item) || changed) state.item = items[0]?.id ?? null;
  syncRadio(pick, d);
  revealCard();
  renderShelfHead();
  renderLists();
  withTransition(() => renderStage());
  markColumn();
  updateURL();
  if (changed) say(`Полка: ${d === ALL ? 'всё сразу' : DEVICES[d].name}. ${items.length} ${plural(items.length, 'вещь', 'вещи', 'вещей')}.`);
  if (animate && changed && !reduceMQ.matches) {
    gsap.from($$('.acc-row', shelf), { opacity: 0, y: 14, duration: 0.5, ease: 'expo.out', stagger: 0.025, clearProps: 'opacity,transform' });
  }
}

function selectItem(id) {
  const a = BY_ID[id];
  if (!a) return;
  state.item = id;
  updateURL();
  if (narrowMQ.matches) {
    renderStage(sheetStage);
    if (!sheet.open) { sheet.showModal(); smooth.lenis?.stop(); }
    sheet.scrollTop = 0;
    return;
  }
  syncRows();
  withTransition(() => renderStage());
}

function setColor(el, i) {
  const a = BY_ID[state.item];
  if (!a?.colors?.[i]) return;
  state.color[a.id] = i;
  const c = a.colors[i];
  const apply = () => {
    const img = $('[data-stage-img]', el);
    img.src = imageOf(a, i);
    img.alt = `${plain(a.name)}, цвет «${c[1]}»`;
    $('.acc-stage__fig', el).style.setProperty('--sw', c[0]);
    const name = $('[data-colorname]', el);
    if (name) name.textContent = c[1];
    syncRadio($('.acc-stage__swatches', el), String(i));
    syncAdd(el);
  };
  if (canVT() && el === stageEl) vt(apply);
  else apply();
  const rowImg = $(`.acc-row[data-item="${a.id}"] img`, shelf);
  if (rowImg) rowImg.src = imageOf(a, i);
}

function syncAdd(el) {
  const a = BY_ID[state.item];
  const btn = $('[data-add]', el);
  if (!a || !btn) return;
  const on = inKit(a.id, colorOf(a));
  btn.setAttribute('aria-pressed', String(on));
  $('[data-add-label]', btn).textContent = on ? 'В комплекте' : 'В комплект';
}

// Витрина и лист: цвета, «В комплект»
function bindStage(el) {
  el.addEventListener('click', (e) => {
    const sw = e.target.closest('.acc-sw');
    if (sw) { setColor(el, Number(sw.dataset.value)); return; }
    if (e.target.closest('[data-add]')) toggleKit(state.item, colorOf(BY_ID[state.item]), el);
  });
  el.addEventListener('keydown', (e) => {
    const sw = e.target.closest('.acc-sw');
    if (!sw) return;
    const list = $$('.acc-sw', sw.parentElement);
    const i = list.indexOf(sw);
    let n = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % list.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + list.length) % list.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = list.length - 1;
    if (n < 0) return;
    e.preventDefault();
    setColor(el, n);
    list[n].focus();
  });
}
bindStage(stageEl);
bindStage(sheetStage);

shelf.addEventListener('click', (e) => {
  const row = e.target.closest('.acc-row');
  if (row) selectItem(row.dataset.item);
});

/* ---------- Валюта ---------- */

const curGroup = $('[data-cur]');
function setCur(cur) {
  if (cur !== 'usd' && cur !== 'eur') return;
  state.cur = cur;
  store.set(CUR_KEY, cur);
  syncRadio(curGroup, cur);
  renderLists();
  renderStage();
  if (sheet.open) renderStage(sheetStage);
  renderMatrixPrices();
  renderKit();
  updateURL();
}
initRadioGroup(curGroup, setCur);

/* ---------- 4. Что к чему ---------- */

const matrix = $('[data-matrix]');
matrix.insertAdjacentHTML('beforeend', `
  <thead><tr><th scope="col"><span class="sr-only">Аксессуар</span></th>${CURRENT.map((d) => `<th scope="col" data-col="${d}"><button type="button" class="acc-matrix__colbtn" data-col-pick="${d}" aria-pressed="false">${esc(DEVICES[d].short)}</button></th>`).join('')}</tr></thead>
  <tbody>${SHARED.map((a) => `<tr>
    <th scope="row"><span class="acc-matrix__item"><img src="${imageOf(a)}" alt="" width="88" height="88" loading="lazy" decoding="async"><span>${glue(a.name)}<small data-mprice="${a.id}"></small></span></span></th>
    ${CURRENT.map((d) => `<td data-col="${d}">${a.fits.includes(d) ? '<span class="acc-dot" role="img" aria-label="подходит"></span>' : '<span class="acc-dash" role="img" aria-label="не подходит">—</span>'}</td>`).join('')}
  </tr>`).join('')}</tbody>
  <tfoot><tr><th scope="row">Своих аксессуаров</th>${CURRENT.map((d) => `<td data-col="${d}">${own(d).length}</td>`).join('')}</tr></tfoot>`);

function renderMatrixPrices() {
  $$('[data-mprice]', matrix).forEach((el) => { el.textContent = priceText(BY_ID[el.dataset.mprice]); });
}
function markColumn() {
  $$('[data-col]', matrix).forEach((el) => el.classList.toggle('is-col', el.dataset.col === state.device));
  $$('[data-col-pick]', matrix).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.colPick === state.device)));
}

function goShelf() {
  const top = shelf.getBoundingClientRect().top;
  if (top > 0 && top < window.innerHeight * 0.6) return;
  if (smooth.lenis) smooth.lenis.scrollTo(shelf, { duration: 1.1 });
  else shelf.scrollIntoView({ behavior: reduceMQ.matches ? 'auto' : 'smooth' });
}

matrix.addEventListener('click', (e) => {
  const b = e.target.closest('[data-col-pick]');
  if (!b) return;
  setDevice(b.dataset.colPick);
  goShelf();
});

initRadioGroup(pick, (d) => setDevice(d));
pick.addEventListener('click', (e) => { if (e.target.closest('[role="radio"]')) goShelf(); });

/* ---------- Комплект ---------- */

const kitDlg = $('[data-kit]');
const pill = $('[data-pill]');

function saveKit() { store.set(KIT_KEY, JSON.stringify(state.kit)); }
const kitTotal = () => state.kit.reduce((s, k) => s + BY_ID[k.id][state.cur], 0);

function toggleKit(id, c, el) {
  const a = BY_ID[id];
  if (inKit(id, c)) {
    state.kit = state.kit.filter((k) => !(k.id === id && k.c === c));
    say(`Убрано из комплекта: ${plain(a.name)}. Итого ${money(kitTotal())}.`);
  } else {
    state.kit.push({ id, c });
    say(`В комплекте: ${plain(a.name)}. Итого ${money(kitTotal())}.`);
    if (!reduceMQ.matches) { pill.classList.remove('is-bump'); void pill.offsetWidth; pill.classList.add('is-bump'); }
  }
  saveKit();
  if (el) syncAdd(el);
  renderKit();
  // значок «в комплекте» в строке
  const row = $(`.acc-row[data-item="${id}"]`, shelf);
  if (row) row.closest('li').outerHTML = rowHTML(a);
}

function renderKit() {
  const n = state.kit.length;
  const total = kitTotal();
  $('[data-kit-count]').textContent = n;
  $('[data-kit-open].acc-kitbtn').setAttribute('aria-label', n ? `Комплект: ${n} ${plural(n, 'вещь', 'вещи', 'вещей')}, ${money(total)}` : 'Комплект пуст');
  pill.hidden = !n || kitDlg.open;
  $('[data-pill-sum]').textContent = `${n} · ${money(total)}`;
  pill.setAttribute('aria-label', `Комплект: ${n} ${plural(n, 'вещь', 'вещи', 'вещей')}, ${money(total)}`);
  $('[data-pill-thumbs]').innerHTML = state.kit.slice(-3).map((k) => `<img src="${imageOf(BY_ID[k.id], k.c)}" alt="" width="76" height="76">`).join('');

  $('[data-kit-empty]').hidden = n > 0;
  $('[data-kit-foot]').hidden = n === 0;
  $('[data-kit-list]').innerHTML = state.kit.map((k, i) => {
    const a = BY_ID[k.id];
    const col = a.colors?.length > 1 ? a.colors[k.c][1] : '';
    return `<li class="acc-kit__row">
      <img src="${imageOf(a, k.c)}" alt="" width="120" height="120" loading="lazy">
      <p><b>${glue(a.name)}</b><small>${col ? `${esc(col)} · ` : ''}${esc(a.kind)}</small></p>
      ${priceHTML(a)}
      <button type="button" class="acc-kit__rm" data-rm="${i}" aria-label="Убрать: ${esc(plain(a.name))}${col ? `, ${esc(col)}` : ''}"><svg aria-hidden="true"><use href="#i-close"/></svg></button>
    </li>`;
  }).join('');
  $('[data-kit-total]').textContent = money(total);
  $('[data-kit-hex]').textContent = state.kit.some((k) => BY_ID[k.id].brand === 'fyr') ? `Fyr записала бы так: ${hexPrice(total)} ${sign()}` : '';
}

function openKit() {
  renderKit();
  kitDlg.showModal();
  pill.hidden = true;
  smooth.lenis?.stop();
}
$$('[data-kit-open]').forEach((b) => b.addEventListener('click', openKit));

kitDlg.addEventListener('click', (e) => {
  const rm = e.target.closest('[data-rm]');
  if (rm) {
    const i = Number(rm.dataset.rm);
    const k = state.kit[i];
    state.kit.splice(i, 1);
    saveKit();
    renderKit();
    renderLists();
    syncAdd(stageEl);
    say(`Убрано: ${plain(BY_ID[k.id].name)}.`);
    const next = $$('[data-rm]', kitDlg)[Math.min(i, state.kit.length - 1)] || $('[data-close]', kitDlg);
    next.focus();
    return;
  }
  if (e.target.closest('[data-kit-order]')) {
    toast('Это концепт: ничего не продаётся. Комплект останется в этом браузере.');
    return;
  }
  if (e.target.closest('[data-kit-clear]')) {
    state.kit = [];
    saveKit();
    renderKit();
    renderLists();
    syncAdd(stageEl);
    $('[data-close]', kitDlg).focus();
    say('Комплект пуст.');
  }
});

// Окна: крестик, клик по подложке, закрытие
[kitDlg, sheet].forEach((dlg) => {
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg || e.target.closest('[data-close]')) dlg.close();
  });
  dlg.addEventListener('close', () => {
    if (!kitDlg.open && !sheet.open) smooth.lenis?.start();
    if (dlg === sheet) { renderLists(); }
    renderKit();
  });
});

// С телефона на компьютер и обратно: строки меняют роль, лист закрывается
narrowMQ.addEventListener('change', () => {
  if (!narrowMQ.matches && sheet.open) sheet.close();
  renderLists();
  renderStage();
});

/* ---------- Старт ---------- */

syncRadio(curGroup, state.cur);
renderMatrixPrices();
setDevice(state.device, { animate: false });
if (state.item && params.get('item') && BY_ID[params.get('item')]) {
  state.item = params.get('item');
  syncRows();
  renderStage();
}
renderKit();

/* ---------- Появления ---------- */

const splits = createSplitReveals($$('[data-split]'), { gsap });
gsap.matchMedia().add({ reduce: '(prefers-reduced-motion: reduce)', motion: '(prefers-reduced-motion: no-preference)' }, ({ conditions: { reduce } }) => {
  if (reduce) smooth.disable(); else smooth.enable();
  if (kitDlg.open || sheet.open) smooth.lenis?.stop();
  root.classList.toggle('reduced', reduce);
  splits.buildAll(reduce);
  $$('[data-reveal]').forEach((el) => {
    gsap.fromTo(el, { opacity: 0, y: reduce ? 0 : 24 }, { opacity: 1, y: 0, duration: reduce ? 0.4 : 0.9, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 94%', once: true } });
  });
  if (!reduce) {
    gsap.fromTo('.acc-hero__stage', { opacity: 0, scale: 1.05 }, { opacity: 1, scale: 1, duration: 1.6, ease: 'expo.out', delay: 0.15 });
    gsap.to('.acc-hero__stage img', { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '[data-hero]', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.from('.acc-dev, .acc-chip', { opacity: 0, y: 30, duration: 0.9, ease: 'expo.out', stagger: 0.04, clearProps: 'opacity,transform', scrollTrigger: { trigger: pick, start: 'top 80%', once: true } });
  }
  return () => splits.unsplitAll();
});
