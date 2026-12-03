// Глобальное меню (разметка — tools/partials.mjs, стили — css/core.css).
// На компьютере панели «Fyr» и «Телефоны» открываются наведением и фокусом
// чистым CSS. Здесь — только телефон: «гамбургер», Esc, закрытие по ссылке.
// И подстраховка для браузеров без Speculation Rules (Safari, Firefox):
// при наведении на ссылку страница заранее скачивается в кеш.
const root = document.documentElement;
const nav = document.getElementById('gnav');
const btn = document.querySelector('.gnav__burger');

function setOpen(open) {
  root.classList.toggle('gnav-open', open);
  btn?.setAttribute('aria-expanded', String(open));
  btn?.setAttribute('aria-label', open ? 'Закрыть меню' : 'Меню');
}

if (nav && btn) {
  btn.addEventListener('click', () => setOpen(!root.classList.contains('gnav-open')));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (root.classList.contains('gnav-open')) { setOpen(false); btn.focus(); return; }
    // на компьютере Esc закрывает панель, открытую фокусом с клавиатуры
    if (nav.contains(document.activeElement)) document.activeElement.blur();
  });
  matchMedia('(min-width: 901px)').addEventListener('change', (m) => { if (m.matches) setOpen(false); });
}

// Предзагрузка по наведению, если браузер не умеет speculationrules
if (!HTMLScriptElement.supports?.('speculationrules') && !navigator.connection?.saveData) {
  const done = new Set([location.pathname]);
  const warm = (e) => {
    const a = e.target.closest?.('a[href^="/"]');
    if (!a || a.target || a.hasAttribute('download')) return;
    const url = new URL(a.href);
    if (url.origin !== location.origin || done.has(url.pathname) || url.search) return;
    done.add(url.pathname);
    const l = document.createElement('link');
    l.rel = 'prefetch';
    l.href = url.pathname;
    document.head.append(l);
  };
  document.addEventListener('pointerover', warm, { passive: true });
  document.addEventListener('focusin', warm);
}
