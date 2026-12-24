import { $, $$ } from './ui.js';

export const normalize = value => value.toLowerCase().replaceAll('х', 'x').replaceAll('ё', 'е').replace(/\s+/g, '');

// Поиск использует те же ссылки, которые сборка добавляет в карту сайта.
const finder = $('.finder');
const input = $('input', finder);
const results = $('.results', finder);
const links = $$('.footer__map a').map(link => {
  const title = link.textContent;
  const section = $('.footer__map-h', link.closest('div')).textContent;
  const name = /^(0X|Moth|Butterfly|Nova)/.test(title) ? 'OY ' + title
    : /^(KBook|Osmium)/.test(title) ? 'Fyr ' + title : title;
  return { href: link.href, name, key: normalize(name + ' ' + section) };
});

function find() {
  const query = normalize(input.value);
  const items = query ? links.filter(item => item.key.includes(query)) : links.slice(0, 7);
  const label = document.createElement('p');
  label.textContent = !query ? 'Устройства Fyr и OY' : items.length ? 'Найдено ' + items.length : 'Ничего не найдено. Попробуйте другое название.';
  results.replaceChildren(label);
  for (const { href, name } of items) {
    const link = document.createElement('a');
    link.href = href;
    link.innerHTML = '<span></span><svg aria-hidden="true"><use href="#i-arrow"/></svg>';
    link.firstChild.textContent = name;
    results.append(link);
  }
  results.scrollTop = 0;
}

$('.search-open').addEventListener('click', () => {
  input.value = '';
  find();
  finder.showModal();
});
input.addEventListener('input', find);
input.addEventListener('keydown', e => {
  if (e.key === 'Escape') { e.preventDefault(); finder.close(); }
  if (e.key === 'Enter') $('a', results)?.click();
  if (e.key === 'ArrowDown') { e.preventDefault(); $('a', results)?.focus(); }
});
finder.addEventListener('click', e => {
  if (e.target === finder || e.target.closest('button, a')) finder.close();
});
