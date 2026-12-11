/* =========================================================================
   OY 0X7T1 & OY 0X7T1 Air — интерактивность страницы характеристик:
   1. Переключатель режима просмотра (Оба / Только отличия / 0X7T1 / 0X7T1 Air)
   2. Подсветка и плавная горизонтальная прокрутка активного пункта оглавления
   3. Интерактивный выбор оттенков корпуса в разделе «Цвета и материалы»
   ========================================================================= */

const main = document.getElementById('main');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- 1. Фильтр режима сравнения ---------- */

const VALID_MODES = new Set(['both', 'diff', 'pro', 'air']);
const filterBar = document.querySelector('[data-view-filter]');
const statusEl = document.querySelector('[data-filter-status]');
const filterButtons = filterBar ? [...filterBar.querySelectorAll('button[data-view]')] : [];

const diffRowsCount = document.querySelectorAll('tr[data-diff="true"]').length;

const MODE_LABELS = {
  both: 'Обе модели · все параметры',
  diff: `Только отличия · ${diffRowsCount} различий`,
  pro: 'Фокус: OY 0X7T1 (12,4″ x86-64)',
  air: 'Фокус: OY 0X7T1 Air (11,0″ ARM)',
};

function setViewMode(mode, syncUrl = true) {
  const next = VALID_MODES.has(mode) ? mode : 'both';
  if (main) main.dataset.viewMode = next;
  for (const btn of filterButtons) {
    btn.setAttribute('aria-pressed', String(btn.dataset.view === next));
  }
  if (statusEl) statusEl.textContent = MODE_LABELS[next];
  if (syncUrl) {
    try {
      const url = new URL(location.href);
      if (next === 'both') url.searchParams.delete('view');
      else url.searchParams.set('view', next);
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch {}
  }
}

if (filterBar && filterButtons.length) {
  const initial = new URLSearchParams(location.search).get('view');
  setViewMode(VALID_MODES.has(initial) ? initial : 'both', false);

  filterBar.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-view]');
    if (!btn) return;
    setViewMode(btn.dataset.view);
  });

  filterBar.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const idx = filterButtons.indexOf(document.activeElement);
    if (idx < 0) return;
    e.preventDefault();
    const nextIdx = (idx + (e.key === 'ArrowRight' ? 1 : -1) + filterButtons.length) % filterButtons.length;
    filterButtons[nextIdx].focus();
    setViewMode(filterButtons[nextIdx].dataset.view);
  });
}

/* ---------- 2. Плавная подсветка и прокрутка оглавления ---------- */

const toc = document.querySelector('.t1-toc');
const tocLinks = toc ? [...toc.querySelectorAll('a[href^="#"]')] : [];
const sections = tocLinks
  .map((a) => document.getElementById(a.getAttribute('href').slice(1)))
  .filter(Boolean);

let activeId = '';

function setActiveToc(id) {
  if (!id || id === activeId) return;
  activeId = id;
  let activeLink = null;
  for (const a of tocLinks) {
    const match = a.getAttribute('href') === `#${id}`;
    if (match) {
      a.setAttribute('aria-current', 'location');
      activeLink = a;
    } else {
      a.removeAttribute('aria-current');
    }
  }
  if (activeLink && toc) {
    // Прокручиваем только горизонтальную ленту оглавления, не сбивая вертикальный скролл
    const targetLeft = activeLink.offsetLeft - (toc.clientWidth - activeLink.offsetWidth) / 2;
    toc.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: reduce.matches ? 'auto' : 'smooth',
    });
  }
}

if (sections.length && 'IntersectionObserver' in window) {
  const visible = new Map();
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.set(entry.target.id, entry.boundingClientRect.top);
        else visible.delete(entry.target.id);
      }
      if (!visible.size) return;
      // Выбираем верхнюю видимую секцию в зоне чтения
      const best = [...visible.entries()].sort((a, b) => Math.abs(a[1] - 180) - Math.abs(b[1] - 180))[0];
      if (best) setActiveToc(best[0]);
    },
    { rootMargin: '-150px 0px -55% 0px', threshold: [0, 0.25] },
  );
  for (const sec of sections) io.observe(sec);
}

for (const a of tocLinks) {
  a.addEventListener('click', () => {
    const id = a.getAttribute('href').slice(1);
    setActiveToc(id);
  });
}

/* ---------- 3. Выбор оттенка корпуса в разделе «Цвета» ---------- */

for (const group of document.querySelectorAll('[data-swatch-group]')) {
  const model = group.dataset.swatchGroup;
  const labelEl = document.querySelector(`[data-swatch-label="${model}"]`);
  const buttons = [...group.querySelectorAll('.t1-swatch-btn')];
  group.addEventListener('click', (e) => {
    const btn = e.target.closest('.t1-swatch-btn');
    if (!btn) return;
    for (const b of buttons) b.setAttribute('aria-pressed', String(b === btn));
    if (labelEl && btn.dataset.note) labelEl.textContent = btn.dataset.note;
  });
}
