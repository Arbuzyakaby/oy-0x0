// Общая шапка и карта сайта — из одного места.
//
// Раньше логотип, меню из тринадцати ссылок и карта сайта в подвале были
// вписаны в каждую из 38 страниц вручную. Теперь страницы держат только своё
// (кнопку «Купить» в шапке, свои строки в подвале), а общее Vite вставляет
// при сборке и в разработке:
//
//   <a class="brand">…</a><nav class="site-nav">…</nav>  →  глобальное меню (gnav)
//   <nav class="footer__map">…</nav>                      →  карта сайта
//
// Модели, цены и «снято с продажи» берутся из js/data/products.js.
import { PRODUCTS, ON_SALE, GLASSES, TABLETS, COMPARE, COMPARE_MODELS } from '../js/data/products.js';

import { catalog, actions, search } from './showroom.mjs';

const SHORT = (id) => PRODUCTS[id].name.replace(/^OY /, '');
const FROM = (id) => `от $${PRODUCTS[id].configs[0].usd}`;
// одной строкой, как в подписи под моделью на полке
const TAG = {
  '0x8': 'Жидкое железо · IP79',
  '0x7e': 'Просто телефон. Первый 2038',
  '0x7': '30-й OY. «Спектр» и CPix Lite',
  '0x7plus': '7,4″ · «Объём» без очков',
  '0x7l1': '3,333 мм · 99 г · 0 камер и портов',
  '0x010': 'Десять лет OY, конец 2037',
  '0x6e': 'Тот же кусок, камеры стоя',
  '0x6q': 'Модули и E Ink на спинке',
  moth2: 'Раскладушка',
  '0x6': 'Спинка под настроение',
  '0x6plus': 'Экран 7″ и перископ 5×',
  '0x6ultra': 'Книжка. Один за троих',
  '0x5pro': 'Смотрит в оба',
  '0x5butterfly': 'Книжка. Новая игра+',
  '0x5halo': 'Экран со всех сторон',
  '0x6texas': 'Умные очки',
  '0x7t1': '12,4″ Tandem OLED · GP50 x86-64',
  '0x7t1air': '11,0″ IPS · GP45 Max ARM',
};
const NEWEST = '0x8';
// снятые — от новых к старым, как в старой карте сайта
const OLD = ['0x6', '0x6e', '0x4q', '0x5butterfly', '0x5pro', 'moth2', '0x5e', '0x5', 'butterfly', '0x2pro', 'nova', '0x4', '0x3e', '0x2q', 'moth', '0x2', '0x2e', '0x1pro', '0x1q', '0x1', '0x1e', '0x0', 'pro'];

const FYR = [
  { href: '/fyr/h1/', name: 'Fyr H1', tag: 'Первый телефон Fyr' },
  { href: '/fyr/', name: 'Osmium X0', tag: 'Часы' },
  { href: '/fyr/kbook/', name: 'KBook 1', tag: 'Ноутбук' },
];

export const NAV = { FYR, ON_SALE, TABLETS, GLASSES, OLD, TAG, NEWEST };

const BRAND = `<a class="brand" href="/" aria-label="Fyr и телефоны OY — на главную">
      <svg class="brand__fyr" viewBox="0 0 46 30" aria-hidden="true"><path class="brand__fyr-beam" d="M23 6L42 0.5V11.5Z"/><path d="M8 24V10a4 4 0 0 1 4-4h3M4 13h9M19 12v6a4 4 0 0 0 8 0M27 12v12a4 4 0 0 1-7.4 2.2M34 24v-8a4 4 0 0 1 4-4h3"/><circle class="brand__fyr-lamp" cx="23" cy="6" r="1.8"/></svg><span class="brand__sep" aria-hidden="true">/</span><svg class="brand__mark" viewBox="0 0 64 24" aria-hidden="true"><circle cx="10" cy="12" r="8.2"/><path d="M28 6.5l8 11M36 6.5l-8 11"/><circle cx="54" cy="12" r="8.2"/></svg>
      <span class="brand__name">OY</span>
    </a>`;

const cur = (href, page) => (href === page ? ' aria-current="page"' : '');

const latest = [NEWEST, '0x7plus', '0x7l1'];
const phoneMenu = [...latest, ...ON_SALE.filter(id => !latest.includes(id))];
const thumb = id => `<img class="gnav-thumb" loading="lazy" src="/img/home/${id}-1x.webp" alt="">`;

function gnav(page) {
  const phone = (id) => `<li><a class="gnav__big" href="${PRODUCTS[id].href}"${cur(PRODUCTS[id].href, page)}>${thumb(id)}<span>${SHORT(id)}${id === NEWEST ? ' <i class="gnav__new">Новинка</i>' : PRODUCTS[id].soon ? ' <i class="gnav__new gnav__new--soon">Скоро</i>' : ''}</span><small>${FROM(id)}</small></a></li>`;
  const fyr = (d) => `<li><a class="gnav__big" href="${d.href}"${cur(d.href, page)}>${thumb(d.href.split('/')[2] || 'osmium')}<span>${d.name}</span><small>${d.tag}</small></a></li>`;
  const old = (id) => `<li><a href="${PRODUCTS[id].href}"${cur(PRODUCTS[id].href, page)}>${SHORT(id)}</a></li>`;
  const inPhones = [...ON_SALE, ...OLD].some((id) => PRODUCTS[id].href === page);
  const inFyr = FYR.some((d) => d.href === page) || page === '/fyr/chronicle/';
  const inGlasses = GLASSES.some((id) => page.startsWith(PRODUCTS[id].href));
  const inTablets = page.startsWith('/0x7t1/');
  const top = (href, label) => `<li class="gnav__item"><a class="gnav__top" href="${href}"${cur(href, page)}>${label}</a></li>`;
  return `${BRAND}
    <nav class="gnav" id="gnav" aria-label="Разделы сайта">
      <ul class="gnav__list">
        <li class="gnav__item gnav__item--menu${inFyr ? ' is-here' : ''}">
          <a class="gnav__top" href="/fyr/">Fyr</a>
          <div class="gnav__fly"><div class="gnav__fly-in">
            <div class="gnav__col gnav__col--main"><p class="gnav__h">Устройства Fyr</p><ul>${FYR.map(fyr).join('')}</ul></div>
            <div class="gnav__col"><p class="gnav__h">О Fyr</p><ul><li><a href="/fyr/chronicle/"${cur('/fyr/chronicle/', page)}>Как OY стала Fyr</a></li><li><a href="/os/">CamelOS 2.0</a></li></ul></div>
          </div></div>
        </li>
        <li class="gnav__item gnav__item--menu${inPhones ? ' is-here' : ''}">
          <a class="gnav__top" href="/#phones">Смартфоны</a>
          <div class="gnav__fly"><div class="gnav__fly-in">
            <div class="gnav__col gnav__col--main gnav__col--wide"><p class="gnav__h">Смартфоны OY</p><ul>${phoneMenu.map(phone).join('')}</ul></div>
            <div class="gnav__col"><p class="gnav__h">Выбрать</p><ul><li><a href="/compare/">Сравнить модели</a></li><li><a href="/accessories/">Аксессуары</a></li><li><a href="/#phones">Все телефоны</a></li></ul></div>
            <div class="gnav__col"><p class="gnav__h">Сняты с продажи</p><ul class="gnav__old">${OLD.map(old).join('')}</ul></div>
          </div></div>
        </li>
        <li class="gnav__item gnav__item--menu${inTablets ? ' is-here' : ''}">
          <a class="gnav__top" href="/0x7t1/"${cur('/0x7t1/', page)}>Планшеты</a>
          <div class="gnav__fly"><div class="gnav__fly-in">
            <div class="gnav__col gnav__col--main"><p class="gnav__h">Планшеты OY</p><ul><li><a class="gnav__big" href="/0x7t1/"${cur('/0x7t1/', page)}><img class="gnav-thumb" loading="lazy" src="/img/pro-7.webp" alt=""><span>0X7T1 &amp; 0X7T1 Air <i class="gnav__new">Новинка</i></span><small>Air от $499, 0X7T1 от $829</small></a></li></ul></div>
            <div class="gnav__col"><p class="gnav__h">Подробнее</p><ul><li><a href="/0x7t1/specs/"${cur('/0x7t1/specs/', page)}>Характеристики 0X7T1 и 0X7T1 Air</a></li><li><a href="/os/">CamelOS 4 Horizon</a></li></ul></div>
          </div></div>
        </li>
        <li class="gnav__item gnav__item--menu${inGlasses ? ' is-here' : ''}">
          <a class="gnav__top" href="${PRODUCTS[GLASSES[0]].href}">Очки</a>
          <div class="gnav__fly"><div class="gnav__fly-in">
            <div class="gnav__col gnav__col--main"><p class="gnav__h">Очки OY</p><ul>${GLASSES.map(phone).join('')}</ul></div>
            <div class="gnav__col"><p class="gnav__h">Подробнее</p><ul>${GLASSES.map((id) => `<li><a href="${PRODUCTS[id].href}specs/"${cur(`${PRODUCTS[id].href}specs/`, page)}>Характеристики ${SHORT(id)}</a></li>`).join('')}<li><a href="/os/">CamelOS</a></li></ul></div>
          </div></div>
        </li>
        ${top('/os/', 'CamelOS')}
        ${top('/accessories/', 'Аксессуары')}
        ${top('/compare/', 'Сравнить')}
      </ul>
    </nav>
    <button class="gnav__burger" type="button" aria-controls="gnav" aria-expanded="false" aria-label="Меню"><span></span><span></span></button>`;
}

function compareNext(page) {
  const model = COMPARE_MODELS.find(id => PRODUCTS[id].href === page.replace(/specs\/$/, ''));
  if (!model) return '';
  const choices = phoneMenu.filter(id => id !== model).slice(0, 3);
  const links = choices.map(id => `<a href="/compare/?models=${model},${id}" aria-label="Сравнить ${SHORT(model)} и ${SHORT(id)}">
    <img src="/img/home/${id}-1x.webp" alt="" loading="lazy">
    <span>${SHORT(id)}</span><small>${FROM(id)}</small>
  </a>`);
  return `<nav class="compare-next" aria-label="Сравнение моделей">
    <div><p>С чем сравнить <br>${PRODUCTS[model].name}?</p>
    <a href="/#phones">Все смартфоны</a></div>
    ${links.join('')}
  </nav>`;
}

function sitemap(page) {
  const li = (href, label, cls = '') => `<li><a${cls} href="${href}"${cur(href, page)}>${label}</a></li>`;
  return `<nav class="footer__map" aria-label="Карта сайта">
        <div><p class="footer__map-h">Fyr</p><ul>${FYR.map((d) => li(d.href, d.name)).join('')}${li('/fyr/chronicle/', 'Хроника: как OY стала Fyr')}</ul></div>
        <div><p class="footer__map-h">Смартфоны OY</p><ul>${phoneMenu.map((id) => li(PRODUCTS[id].href, SHORT(id))).join('')}</ul></div>
        <div><p class="footer__map-h">Планшеты OY</p><ul>${li('/0x7t1/', '0X7T1 и 0X7T1 Air')}${li('/0x7t1/specs/', '0X7T1 и Air: характеристики')}</ul></div>
        <div><p class="footer__map-h">Очки OY</p><ul>${GLASSES.map((id) => li(PRODUCTS[id].href, SHORT(id)) + li(`${PRODUCTS[id].href}specs/`, `${SHORT(id)}: характеристики`)).join('')}</ul></div>
        <div><p class="footer__map-h">Выбрать</p><ul>${li('/#phones', 'Все телефоны')}${li('/compare/', 'Сравнить модели')}${li('/accessories/', 'Аксессуары')}${li('/os/', 'CamelOS 2.0')}</ul></div>
        <div><p class="footer__map-h">Сняты с продажи</p><ul class="footer__map-old">${OLD.map((id) => li(PRODUCTS[id].href, SHORT(id))).join('')}</ul></div>
      </nav>`;
}

// Мгновенные переходы. При наведении (moderate) браузер скачивает HTML
// следующей страницы, а при нажатии (conservative) — готовит её целиком.
// Полный пререндер по наведению не нужен: страницы с 3D запустили бы WebGL
// в фоне и отняли кадры у текущей. Chrome и Edge; остальным — js/core/gnav.js.
const RULE = (eagerness) => ({ where: { and: [{ href_matches: '/*' }, { not: { href_matches: '/*\\?*' } }, { not: { selector_matches: '[target], [download]' } }] }, eagerness });
const SPECULATION = `<script type="speculationrules">${JSON.stringify({ prefetch: [RULE('moderate')], prerender: [RULE('conservative')] })}</script>`;

// «Главные различия» на главной: компактная таблица в стиле Apple —
// жирный факт и короткая подпись под ним вместо длинных абзацев со /compare/.
const MINI_CELLS = {
  citadel: {
    '0x8': ['Tesseract 8', '512 ГБ для ключей'],
    '0x7e': ['Palladium 7', '32 ГБ · «Пломба»'],
    '0x7': ['Tesseract 7', '512 ГБ · журнал «Веко»'],
    '0x7plus': ['Tesseract 7 Plus', 'CPix Plus'],
    '0x7l1': ['Tesseract 7 Nano', '512 ГБ · 0 портов'],
    '0x010': ['Tesseract 7', '512 ГБ · «Третья подпись»'],
    '0x6e': ['Palladium 6', '32 ГБ · «Пломба»'],
    '0x6q': ['Tesseract 6', '256 ГБ · «Ключ модуля»'],
    '0x6': ['Tesseract 6', '128 ГБ · «Карантин USB»'],
    '0x6plus': ['Tesseract 6', '128 ГБ · «Карантин USB»'],
    '0x6ultra': ['Love Gen 6', '256 ГБ · «Карантин .exe»'],
    '0x5halo': ['Love Gen 5', '256 ГБ · «Хват» и «Окно»'],
  },
  keys: {
    '0x8': ['Два рубильника', '«Эфир» и «Органы»'],
    '0x7e': ['«Рубильник»', '«Эфир» и «Тишина»'],
    '0x7': ['Два «Рубильника»', '«Эфир» и «Органы»'],
    '0x7plus': ['Два рубильника', '«Эфир» и «Органы»'],
    '0x7l1': ['Микро-рубильник', 'Заподлицо в 3,333 мм'],
    '0x010': ['3 kill switch', 'Камеры, связь, GPS'],
    '0x6e': ['«Рубильник»', '«Эфир» и «Тишина»'],
    '0x6q': ['Кнопки «0» и «1»', 'Индикация на E Ink'],
    '0x6': ['«Рубильник»', '«Эфир» и «Тишина»'],
    '0x6plus': ['«Рубильник»', '«Эфир» и «Тишина»'],
    '0x6ultra': ['Два «Рубильника»', '«Тишина» и «Затмение»'],
    '0x5halo': ['«Рубильник»', 'На титановой грани'],
  },
  cams: {
    '0x8': ['2 камеры', '200 Мп · зум 3–10×'],
    '0x7e': ['3 камеры', '50 Мп + 2× · «Объём»'],
    '0x7': ['2 + «Спектр»', '200 Мп, 50 Мп, тепловизор'],
    '0x7plus': ['3 + Depth X', '200 Мп · зум 3–7×'],
    '0x7l1': ['0 задних камер', 'Фронт 16 Мп MetaLens'],
    '0x010': ['3 камеры', 'Механическая шторка'],
    '0x6e': ['3 камеры', 'Стерео для 0X6 Texas'],
    '0x6q': ['4 камеры', '6 модулей «Планки»'],
    '0x6': ['3 камеры', '200 Мп + 50 Мп'],
    '0x6plus': ['4 камеры', 'Перископ 5× «Монокль»'],
    '0x6ultra': ['5 камер', '«Тубус 2» до 20×'],
    '0x5halo': ['3 под CPix 3', 'Видоискатель с любой стороны'],
  },
  battery: {
    '0x8': ['7200 мАч', '120 Вт · солнечная панель'],
    '0x7e': ['5600 мАч', '45 Вт · Qi2.2'],
    '0x7': ['5800 мАч', '80 Вт · Qi2.2 25 Вт'],
    '0x7plus': ['7800 мАч', '120 Вт · без проводов 50 Вт'],
    '0x7l1': ['4200 мАч Solid-State', '45 Вт · AirBus 60 ГГц'],
    '0x010': ['8000 мАч', '130 Вт · Si-C'],
    '0x6e': ['5300 мАч', '«Резонанс» 25 Вт'],
    '0x6q': ['7600 мАч', 'Замена за 15 мин'],
    '0x6': ['5000 мАч', '65 Вт · Si-C'],
    '0x6plus': ['5600 мАч', '65 Вт · Si-C'],
    '0x6ultra': ['6400 мАч', '120 Вт · две ячейки'],
    '0x5halo': ['5600 мАч', 'Две ячейки · Si-C'],
  },
  protect: {
    '0x8': ['IP79', 'Умные сетки динамиков'],
    '0x7e': ['IP68'],
    '0x7': ['IP68'],
    '0x7plus': ['IP68 и IP69'],
    '0x7l1': ['IP69K', '0 портов · до 10 м'],
    '0x010': ['IP68'],
    '0x6e': ['IP68'],
    '0x6q': ['IP68'],
    '0x6': ['IP68'],
    '0x6plus': ['IP68'],
    '0x6ultra': ['IP68 / IP69', 'Даже с шайбой'],
    '0x5halo': ['IP54', 'Halo Care в цене'],
  },
};

function mini() {
  const labels = { price: 'Цена', citadel: 'Безопасность', keys: 'Отключение', cams: 'Камеры', battery: 'Аккумулятор', protect: 'Защита' };
  const N = COMPARE_MODELS.length;
  const cols = ON_SALE.map((id) => 2 + COMPARE_MODELS.indexOf(id));
  const head = `<tr><th scope="col"><span class="sr-only">Параметр</span></th>${ON_SALE.map((id) => `<th scope="col"><a href="${PRODUCTS[id].href}">${SHORT(id)}</a></th>`).join('')}</tr>`;
  const cell = (key, id, fallback) => {
    if (key === 'price') return `<b class="cmp__price">${FROM(id)}</b>`;
    const pair = MINI_CELLS[key]?.[id];
    if (!pair) return fallback;
    return pair[1] ? `<b>${pair[0]}</b><small>${pair[1]}</small>` : `<b>${pair[0]}</b>`;
  };
  const rows = COMPARE.filter((r) => labels[r[2 + N]])
    .map((r) => {
      const key = r[2 + N];
      return `<tr><th scope="row">${labels[key]}</th>${ON_SALE.map((id, i) => `<td>${cell(key, id, r[cols[i]])}</td>`).join('')}</tr>`;
    }).join('');
  return { head, rows };
}

// метки в исходниках страниц
const GNAV = '<!--#gnav-->';
const MAP = '<!--#sitemap-->';
const MINI_HEAD = '<!--#mini-head-->';
const MINI_ROWS = '<!--#mini-rows-->';
// старая разметка — для одноразовой миграции (tools/partials.mjs --migrate)
const RE_HEADER = /<a class="brand" href="\/"[^>]*>[\s\S]*?<\/a>\s*<nav class="site-nav"[^>]*>[\s\S]*?<\/nav>/g;
const RE_MAP = /<nav class="footer__map"[^>]*>[\s\S]*?<\/nav>/g;

export function applyPartials(html, page) {
  const hasNav = html.includes(GNAV);
  let out = html.replaceAll(GNAV, () => gnav(page)).replaceAll(MAP, () => compareNext(page) + sitemap(page));
  if (out.includes('<!--#actions-->')) {
    out = out.replace('<!--#actions-->', actions(page)).replace('<!--#search-->', search);
  }
  if (out.includes('<!--#catalog-->')) out = out.replace('<!--#catalog-->', catalog);
  if (out.includes(MINI_ROWS)) { const m = mini(); out = out.replace(MINI_HEAD, m.head).replace(MINI_ROWS, m.rows); }
  if (html.includes(MAP)) out = out.replace('</head>', '  <link rel="stylesheet" href="/css/site.css">\n</head>');
  if (hasNav) out = out.replace('</head>', '  <script type="module" src="/js/core/gnav.js"></script>\n</head>');
  return out.replace('</head>', `  ${SPECULATION}\n</head>`);
}

export function partials() {
  let root = '';
  return {
    name: 'oy-partials',
    configResolved(c) { root = c.root.replace(/\\/g, '/').replace(/\/$/, ''); },
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const file = ctx.filename.replace(/\\/g, '/');
        const rel = file.startsWith(root) ? file.slice(root.length) : ctx.path;
        const page = rel.replace(/index\.html$/, '').replace(/\.html$/, '');
        return applyPartials(html, page || '/');
      },
    },
  };
}

// node tools/partials.mjs --migrate <файлы> — заменить вписанные блоки метками
if (process.argv.includes('--migrate')) {
  const { readFileSync, writeFileSync } = await import('node:fs');
  for (const f of process.argv.slice(2).filter((a) => !a.startsWith('--'))) {
    const s = readFileSync(f, 'utf8');
    const out = s.replace(RE_HEADER, GNAV).replace(RE_MAP, MAP);
    if (out !== s) { writeFileSync(f, out); console.log('→', f, (out.match(/<!--#gnav-->/g) || []).length, (out.match(/<!--#sitemap-->/g) || []).length); }
    else console.log('  ', f, 'без изменений');
  }
}
