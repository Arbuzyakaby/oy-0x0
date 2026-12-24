import '../core/showroom.js';
import { $, $$ } from '../core/ui.js';

// Старые ссылки на секции страницы 0X0 (/#buy и т. п.) — туда, где они теперь живут
const OLD_IDS = ['zero', 'shutter', 'switches', 'compare', 'nogoogle', 'journal', 'features', 'network', 'security',
  'signal', 'display', 'camera', 'battery', 'perf', 'inside', 'colors', 'story', 'honest', 'box', 'highlights', 'buy', 'specs', 'final'];
const hashId = location.hash.slice(1);
if (hashId && OLD_IDS.includes(hashId)) location.replace(`/0x0/${location.search}${location.hash}`);

const banner = $('.showcase');
const slides = $$('.slide');
let current = 0;
const markers = slides.map((slide, i) => {
  const button = document.createElement('button');
  button.setAttribute('aria-label', $('h2', slide).textContent);
  button.addEventListener('click', () => showSlide(i));
  $('.markers').append(button);
  return button;
});
function showSlide(index) {
  if (index !== current) banner.classList.add('switched');
  current = (index + slides.length) % slides.length;
  slides.forEach((slide, i) => {
    slide.hidden = i !== current;
    markers[i].setAttribute('aria-pressed', String(i === current));
  });
  banner.dataset.tone = slides[current].dataset.theme;
}
showSlide(0);

$$('.slide-controls > button').forEach((btn, i) => {
  btn.addEventListener('click', () => showSlide(current + (i ? 1 : -1)));
});
let start;
banner.addEventListener('touchstart', e => { start = e.touches[0]; }, { passive: true });
banner.addEventListener('touchend', e => {
  if (!start) return;
  const end = e.changedTouches[0];
  const dx = end.clientX - start.clientX;
  if (Math.abs(dx) > Math.max(50, Math.abs(end.clientY - start.clientY))) showSlide(current + (dx < 0 ? 1 : -1));
  start = null;
});

const filters = $$('[data-filter]');
const devices = $$('.device');
const more = $('.more-devices');
const narrow = matchMedia('(max-width: 760px)');
const tablet = matchMedia('(min-width: 761px) and (max-width: 960px)');
let expanded = false;
let category = 'devices';
function renderDevices() {
  const count = tablet.matches ? 6 : narrow.matches ? 4 : 8;
  devices.forEach((device, i) => {
    device.hidden = category === 'devices' ? !expanded && i >= count
      : category === 'fyr' ? !$('h3', device).textContent.startsWith('Fyr ') : device.dataset.group !== category;
  });
  more.hidden = category !== 'devices' || devices.length <= count;
  more.setAttribute('aria-expanded', String(expanded));
  more.firstChild.textContent = expanded ? 'Свернуть' : 'Все устройства (' + devices.length + ')';
  filters.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.filter === category)));
}
function useHash() {
  const active = filters.find(btn => btn.dataset.filter === location.hash.slice(1));
  category = active?.dataset.filter ?? 'devices';
  expanded = false;
  renderDevices();
  if (active) {
    $('.filters').scrollLeft = active.offsetLeft - $('.filters').clientWidth / 2;
    $('.catalog').scrollIntoView({ behavior: 'instant' });
  }
}
filters.forEach(btn => btn.addEventListener('click', () => {
  category = btn.dataset.filter;
  history.replaceState(null, '', '#' + category);
  expanded = false;
  renderDevices();
  btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}));
more.addEventListener('click', () => {
  expanded = !expanded;
  renderDevices();
  if (!expanded) $('.catalog').scrollIntoView();
});
useHash();
window.addEventListener('hashchange', useHash);
tablet.addEventListener('change', renderDevices);

const selected = new Set();
const tray = $('.selection');
const compare = $('a', tray);
const toggles = $$('.device-compare');
function updateTray() {
  const limit = narrow.matches ? 2 : 3;
  tray.hidden = selected.size === 0;
  $('span', tray).textContent = 'Выбрано ' + selected.size + ' из ' + limit;
  compare.setAttribute('aria-disabled', String(selected.size < 2));
  if (selected.size > 1) compare.href = '/compare/?models=' + [...selected].join(',');
  else compare.removeAttribute('href');
  toggles.forEach(btn => {
    const on = selected.has(btn.closest('.device').dataset.model);
    btn.setAttribute('aria-pressed', String(on));
    btn.title = on ? 'Убрать из сравнения' : 'Добавить к сравнению';
    btn.disabled = !on && selected.size >= limit;
  });
}
toggles.forEach(btn => btn.addEventListener('click', () => {
  const id = btn.closest('.device').dataset.model;
  if (selected.has(id)) selected.delete(id);
  else selected.add(id);
  updateTray();
}));
$('button', tray).addEventListener('click', () => { selected.clear(); updateTray(); });
narrow.addEventListener('change', () => {
  if (narrow.matches && selected.size > 2) selected.delete([...selected].pop());
  renderDevices();
  updateTray();
});

/* ---------- Следующая страница почти наверняка с 3D: библиотеки — в кеш заранее ---------- */

const libs = document.querySelector('meta[name="oy-prefetch"]')?.content.split(' ').filter(Boolean) ?? [];
const conn = navigator.connection;
if (libs.length && !conn?.saveData && !/2g/.test(conn?.effectiveType ?? '')) {
  const go = () => libs.forEach((href) => {
    const l = document.createElement('link');
    l.rel = 'prefetch'; l.as = 'script'; l.href = href;
    document.head.append(l);
  });
  const idle = window.requestIdleCallback ?? ((f) => setTimeout(f, 1500));
  addEventListener('load', () => idle(go, { timeout: 4000 }), { once: true });
}
