/* =========================================================================
   Главная — минималистичная витрина в духе apple.com: плитки с предрендеренными
   кадрами, модельный ряд, таблица различий и тихий раздел о CamelOS.
   Ни three.js, ни GSAP, ни Lenis: картинки сняты 3D-сценой заранее
   (tools/render.mjs), таблица различий собрана при сборке (tools/partials.mjs).
   ========================================================================= */

// Старые ссылки на секции страницы 0X0 (/#buy и т. п.) — туда, где они теперь живут
const OLD_IDS = ['zero', 'shutter', 'switches', 'compare', 'nogoogle', 'journal', 'features', 'network', 'security',
  'signal', 'display', 'camera', 'battery', 'perf', 'inside', 'colors', 'story', 'honest', 'box', 'highlights', 'buy', 'specs', 'final'];
const hashId = location.hash.slice(1);
if (hashId && OLD_IDS.includes(hashId)) location.replace(`/0x0/${location.search}${location.hash}`);

const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Баннер «Фестиваль Новинок 2038»: параллакс и пауза ---------- */

const fest = document.getElementById('festival');
if (fest) {
  const toggle = fest.querySelector('[data-fest-toggle]');
  let paused = reduce.matches;

  const syncPause = () => {
    fest.classList.toggle('is-paused', paused);
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(paused));
      toggle.setAttribute('aria-label', paused ? 'Возобновить анимацию баннера' : 'Приостановить анимацию баннера');
    }
    if (paused) {
      fest.style.setProperty('--mx', '0');
      fest.style.setProperty('--my', '0');
    }
  };
  syncPause();

  toggle?.addEventListener('click', () => {
    paused = !paused;
    syncPause();
  });

  // Мягкий 3D-параллакс от указателя на десктопе
  if (matchMedia('(pointer: fine)').matches) {
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    const tick = () => {
      raf = 0;
      if (paused) return;
      cx += (tx - cx) * 0.1;
      cy += (ty - cy) * 0.1;
      fest.style.setProperty('--mx', cx.toFixed(4));
      fest.style.setProperty('--my', cy.toFixed(4));
      if (Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002) {
        raf = requestAnimationFrame(tick);
      }
    };
    const wake = () => { if (!raf && !paused) raf = requestAnimationFrame(tick); };
    fest.addEventListener('pointermove', (e) => {
      if (paused) return;
      const r = fest.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      ty = ((e.clientY - r.top) / r.height) * 2 - 1;
      wake();
    }, { passive: true });
    fest.addEventListener('pointerleave', () => { tx = 0; ty = 0; wake(); });
  }
}

/* ---------- Появление: плитки и секции мягко выходят при прокрутке ---------- */

if ('IntersectionObserver' in window && !reduce.matches) {
  root.classList.add('reveal-on');
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -6% 0px' });
  // .line__row наблюдаем целиком, чтобы правые карточки карусели не застревали невидимыми
  document.querySelectorAll('.tile, [data-reveal], .line__row').forEach((el) => io.observe(el));
}

/* ---------- Модельный ряд: стрелки прокрутки, как у Apple ---------- */

for (const row of document.querySelectorAll('[data-line]')) {
  const nav = document.createElement('div');
  nav.className = 'paddles';
  nav.setAttribute('role', 'group');
  nav.setAttribute('aria-label', 'Прокрутка модельного ряда');
  nav.innerHTML = '<button type="button" class="paddle paddle--prev" aria-label="Предыдущие модели"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5L8 12l6.5 6.5"/></svg></button>'
    + '<button type="button" class="paddle paddle--next" aria-label="Следующие модели"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 5.5L16 12l-6.5 6.5"/></svg></button>';
  row.after(nav);
  const [prev, next] = nav.querySelectorAll('button');
  const step = () => Math.max(row.clientWidth * 0.72, 260);
  prev.addEventListener('click', () => row.scrollBy({ left: -step(), behavior: reduce.matches ? 'auto' : 'smooth' }));
  next.addEventListener('click', () => row.scrollBy({ left: step(), behavior: reduce.matches ? 'auto' : 'smooth' }));
  const sync = () => {
    const max = row.scrollWidth - row.clientWidth - 2;
    prev.disabled = row.scrollLeft <= 2;
    next.disabled = row.scrollLeft >= max;
    nav.hidden = max <= 0;
  };
  row.addEventListener('scroll', sync, { passive: true });
  new ResizeObserver(sync).observe(row);
}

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
