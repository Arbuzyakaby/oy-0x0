import { PRODUCTS, ON_SALE } from '../js/data/products.js';

const devices = [
  ['0x8', 'phones', 'Жидкие ядра и камеры в растворе'],
  ['0x7plus', 'phones', '7,4″ Tandem OLED, камера 200 Мп'],
  ['0x7l1', 'phones', 'Толщина 3,333 мм, вес 99 г'],
  ['0x7t1', 'tablets', '12,4″ Tandem OLED и стилус 0Pen', 'pro-7'],
  ['osmium', 'wear', 'Часы с тритиевой подсветкой', 'home/osmium', 'Fyr Osmium X0', '/fyr/', 649],
  ['0x7', 'phones', 'Камера 200 Мп и тепловизор'],
  ['0x7e', 'phones', 'Три камеры и оптический зум 2×'],
  ['kbook', 'computers', 'Ноутбук 13,6″, вес 899 г', 'home/kbook', 'Fyr KBook 1', '/fyr/kbook/', 899],
  ['0x6texas', 'wear', 'Умные очки с CamelOS'],
  ['0x010', 'phones', 'Юбилейная модель OY'],
  ['0x7t1air', 'tablets', 'Экран 11″ и корпус без камер', 'air-7'],
  ['0x6ultra', 'phones', 'Складной экран и пять камер'],
  ['0x6plus', 'phones', 'Экран 7″ и оптический зум 5×'],
  ['0x6q', 'phones', 'Сменные модули и экран E Ink'],
  ['0x5halo', 'phones', 'Экран на обеих сторонах корпуса'],
  ['h1', 'phones', 'Первый смартфон Fyr', 'home/h1', 'Fyr H1', '/fyr/h1/', 699],
];

export function catalog() {
  return devices.map(([id, group, description, art, name, href, price], index) => {
    const p = PRODUCTS[id];
    const title = p?.name ?? name;
    const link = p?.href ?? href;
    const phone = ON_SALE.includes(id);
    const action = phone ? link + '#buy' : id === 'h1' ? link + '#price' : link;
    return `<li class="device" data-group="${group}" data-model="${id}">
      ${phone ? `<button type="button" class="device-compare" aria-pressed="false" aria-label="Сравнить ${title}" title="Добавить к сравнению"><svg aria-hidden="true"><use href="#i-compare"/></svg></button>` : ''}
      <a class="device-link" href="${link}">
        <img src="/img/${art || 'home/' + id}.webp" loading="${index < 4 ? 'eager' : 'lazy'}" decoding="async" alt="">
        <h3>${title}</h3>
        <p>${description}</p>
      </a>
      <a class="device-price" href="${action}" aria-label="Цена и подробности о ${title}">от $${p?.configs[0].usd ?? price}<svg aria-hidden="true"><use href="#i-arrow"/></svg></a>
    </li>`;
  }).join('\n');
}

export function actions(page) {
  const compare = page === '/compare/';
  return `<div class="header-actions">
    <button class="search-open" aria-label="Поиск по сайту" aria-haspopup="dialog"><svg aria-hidden="true"><use href="#i-search"/></svg></button>
    <a class="action action-small" href="${compare ? '/#phones' : '/compare/'}">
      <svg aria-hidden="true"><use href="#i-${compare ? 'grid' : 'compare'}"/></svg>${compare ? 'Каталог' : 'Сравнить'}
    </a>
  </div>`;
}

export const search = `<dialog class="finder" aria-label="Поиск по сайту">
  <div class="finder-head">
    <svg aria-hidden="true"><use href="#i-search"/></svg>
    <input autofocus type="search" placeholder="Поиск по сайту" aria-label="Название устройства или раздела">
    <button aria-label="Закрыть поиск"><svg aria-hidden="true"><use href="#i-close"/></svg></button>
  </div>
  <div class="results" aria-live="polite"></div>
</dialog>`;
