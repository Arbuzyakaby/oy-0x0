// Глобальное меню (разметка — tools/partials.mjs, стили — css/core.css).
// На компьютере панели открываются по наведению и фокусу, на телефоне кнопками.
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
  for (const menu of nav.querySelectorAll('.gnav__item--menu')) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'gnav-toggle';
    toggle.setAttribute('aria-label', 'Раздел «' + menu.firstElementChild.textContent + '»');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.addEventListener('click', () => {
      const expand = toggle.getAttribute('aria-expanded') === 'false';
      for (const item of nav.querySelectorAll('.gnav-toggle')) {
        item.setAttribute('aria-expanded', String(expand && item === toggle));
      }
      toggle.scrollIntoView({ block: 'nearest' });
    });
    menu.querySelector('.gnav__fly').before(toggle);
  }
  btn.addEventListener('click', () => setOpen(!root.classList.contains('gnav-open')));
  function dismiss() {
    setOpen(false);
    if (nav.contains(document.activeElement)) document.activeElement.blur();
    nav.classList.add('dismissed');
  }
  nav.addEventListener('click', e => { if (e.target.closest('a')) dismiss(); });
  nav.addEventListener('pointerleave', () => nav.classList.remove('dismissed'));
  nav.addEventListener('focusin', () => nav.classList.remove('dismissed'));
  nav.addEventListener('pointerover', e => {
    if (e.target.closest('.gnav__top')) nav.classList.remove('dismissed');
  });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (root.classList.contains('gnav-open')) { setOpen(false); btn.focus(); return; }
    // на компьютере Esc закрывает панель, открытую фокусом с клавиатуры
    if (nav.matches(':hover, :focus-within')) dismiss();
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
