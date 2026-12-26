import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync as fsExists } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRODUCTS, ON_SALE, COMPARE_MODELS } from '../../js/data/products.js';
import { ACCESSORIES, DEVICES } from '../../js/data/accessories.js';
import { applyPartials } from '../../tools/partials.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
// Страницу читаем такой, какой её отдаст сборка: с шапкой и картой сайта из
// tools/partials.mjs. Статика (картинки, шрифты, превью) лежит в public/.
const read = (p) => {
  const s = readFileSync(join(ROOT, p), 'utf8');
  return p.endsWith('.html') ? applyPartials(s, '/' + p.replace(/index\.html$/, '').replace(/\.html$/, '')) : s;
};
const PUBLIC = join(ROOT, 'public');
const existsSync = (p) => fsExists(p) || (p.startsWith(ROOT) && fsExists(join(PUBLIC, p.slice(ROOT.length))));
// dist/ — собранная копия, tools/render/ — служебная страница рендера
const NOT_PAGES = new Set(['dist', 'node_modules', 'public', 'tools']);
const TOP = readdirSync(ROOT).filter((d) => existsSync(join(ROOT, d, 'index.html')) && !d.startsWith('.') && !NOT_PAGES.has(d));
// вложенные страницы: /fyr/kbook/, /fyr/chronicle/
const NESTED = TOP.flatMap((d) => readdirSync(join(ROOT, d), { withFileTypes: true })
  .filter((e) => e.isDirectory() && existsSync(join(ROOT, d, e.name, 'index.html'))).map((e) => `${d}/${e.name}/index.html`));
const PAGES = ['index.html', ...TOP.map((d) => `${d}/index.html`), ...NESTED];

test('import map каждой страницы — валидный JSON, локальные модули существуют', () => {
  for (const p of PAGES) {
    const m = read(p).match(/<script type="importmap">([\s\S]*?)<\/script>/);
    if (!m) continue;
    const map = JSON.parse(m[1]).imports;
    for (const [k, v] of Object.entries(map)) {
      if (!k.startsWith('/js/')) continue;
      assert.ok(existsSync(join(ROOT, v.split('?')[0])), `${p}: ${v}`);
    }
  }
});

test('стили, скрипты и картинки, на которые ссылаются страницы, существуют', () => {
  for (const p of PAGES) {
    for (const [, url] of read(p).matchAll(/(?:href|src)="(\/(?:css|js|img|models)\/[^"?#]+)/g)) {
      assert.ok(existsSync(join(ROOT, url)), `${p}: ${url}`);
    }
  }
});

test('у каждой модели в продаже есть страница и превью ссылки', () => {
  for (const id of ON_SALE) {
    const href = PRODUCTS[id].href;
    assert.ok(existsSync(join(ROOT, href, 'index.html')), href);
    const og = read(`${href.slice(1)}index.html`).match(/property="og:image" content="https:\/\/oy0x\.online\/([^"]+)"/)[1];
    assert.ok(existsSync(join(ROOT, og)), og);
  }
});

test('шапка всех страниц ведёт на модели в продаже', () => {
  for (const p of PAGES) {
    const nav = read(p).match(/<nav class="site-nav"[^>]*>([\s\S]*?)<\/nav>/);
    if (!nav) continue;
    for (const id of ON_SALE) assert.ok(nav[1].includes(`href="${PRODUCTS[id].href}"`), `${p}: нет ${id}`);
    assert.ok(!nav[1].includes('#returned'), `${p}: ссылка на вернувшуюся 0X1`);
    for (const p2 of Object.values(PRODUCTS).filter((x) => x.discontinued)) {
      assert.ok(!nav[1].includes(`href="${p2.href}"`), `${p}: снятый ${p2.id} в шапке`);
    }
  }
});

test('страница 0X2 Pro: девять слоёв, у каждого id и подпись, все ссылки на слои ведут к существующим id', () => {
  const html = read('0x2pro/index.html');
  const layers = [...html.matchAll(/<section class="layer[^"]*" id="([^"]+)" data-layer="([^"]+)"/g)];
  assert.equal(layers.length, 9);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  // у слоёв одна h1 — на первом
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
});

test('у снятых моделей на странице есть плашка и ссылка на преемника', () => {
  for (const p of Object.values(PRODUCTS).filter((x) => x.discontinued)) {
    const html = read(`${p.href.slice(1)}index.html`);
    assert.ok(html.includes('disc-plate'), `${p.id}: нет плашки`);
    assert.ok(html.includes(`href="${PRODUCTS[p.successor].href}"`), `${p.id}: нет ссылки на ${p.successor}`);
  }
});

test('страница 0X Moth: девять глав, у каждой id и подпись, все ссылки на главы ведут к существующим id', () => {
  const html = read('moth/index.html');
  const chapters = [...html.matchAll(/<section class="ch[^"]*" id="([^"]+)" data-chapter="([^"]+)"/g)];
  assert.equal(chapters.length, 9);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  // шесть цветов на странице — те же, что в данных
  for (const id of Object.keys(PRODUCTS.moth.colors)) assert.ok(html.includes(`data-value="${id}"`), id);
});

test('Moth — только «мотылёк»: на страницах и в коде Moth другого слова для него нет', () => {
  // «бабочка» на сайте теперь есть — это OY 0X Butterfly; Moth по-прежнему только мотылёк
  const word = new RegExp('бабоч' + 'к', 'i');
  const files = ['moth/index.html', 'moth2/index.html', 'js/pages/moth.js', 'js/models/oymoth.js', 'css/moth.css'];
  for (const f of files) assert.ok(!word.test(read(f)), f);
});

test('страница 0X Nova: тринадцать глав «Обсерватории», одна h1, якоря ведут к существующим id', () => {
  const html = read('nova/index.html');
  const chapters = [...html.matchAll(/<section class="nv[^"]*" id="([^"]+)" data-chapter="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['nova', 'observatory', 'zoom', 'sensors', 'selfie', 'pen', 'display', 'argon', 'nogames', 'torch', 'citadel', 'power', 'buy']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  // цена на странице — из данных; Nova снят с продажи: «был от» и путь к 0X6 Ultra вместо выбора памяти
  assert.ok(html.includes(`data-usd="${PRODUCTS.nova.configs[0].usd}" data-eur="${PRODUCTS.nova.configs[0].eur}"`));
  assert.ok(html.includes('disc-plate') && html.includes('href="/0x6ultra/"') && !html.includes('Смотреть 0X5 Pro') && !html.includes('data-mem-switch'));
  assert.match(html, /был от/);
});

test('у каждого аксессуара есть рендер, цены в $ и €, совместимость — известные устройства', () => {
  for (const a of ACCESSORIES) {
    assert.ok(existsSync(join(ROOT, 'img', 'accessories', `${a.id}.webp`)), a.id);
    assert.ok(Number.isInteger(a.usd) && Number.isInteger(a.eur), `${a.id}: цена`);
    assert.ok(a.fits.length > 0 && a.fits.every((f) => DEVICES[f]), `${a.id}: совместимость`);
    if (a.stock === 'warehouse') assert.ok(a.was > a.usd, `${a.id}: склад без скидки`);
  }
  assert.equal(new Set(ACCESSORIES.map((a) => a.id)).size, ACCESSORIES.length, 'повторяется id');
  assert.ok(existsSync(join(ROOT, 'img', 'accessories', 'hero.webp')));
  assert.ok(existsSync(join(ROOT, 'og-accessories.jpg')));
});


test('о том, что прячет Erbium, на сайте ни слова; имени партнёра нет нигде', () => {
  // docs/, README и blender/ — не сайт, там можно; партнёр по коллабу на сайте — только «крупный китайский бренд»
  const banned = [/deuterium/i, /дейтери/i, /эмулят/i, /emulat/i, /windows/i, /playstation/i, /\bps ?[123]\b/i, /xbox/i, /tencent/i, /т[еэ]нс[еэ]нт/i, /wechat/i, /weixin/i];
  const walk = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((d) => {
    const rel = `${dir}/${d.name}`;
    return d.isDirectory() ? walk(rel) : /\.(html|js|css|json)$/.test(d.name) ? [rel] : [];
  });
  const files = [...PAGES, '404.html', ...walk('js'), ...walk('css')];
  // Fyr KBook 1 честно запускает Windows 11 рядом с CamelOS и x86 через «Мираж» — к Erbium это не относится
  const kbook = /^(fyr\/kbook\/|js\/pages\/fyr-kbook|js\/models\/fyrkbook|css\/fyr-kbook)/;
  const kbookOk = ['эмулят', 'emulat', 'windows'];
  for (const f of files) {
    if (!existsSync(join(ROOT, f))) continue;
    const text = read(f);
    for (const re of banned) {
      if (kbook.test(f) && kbookOk.includes(re.source)) continue;
      assert.ok(!re.test(text), `${f}: ${re}`);
    }
  }
});

test('открытого письма сотрудников OY больше нет: ни страницы, ни ссылок, ни анонсов', () => {
  assert.ok(!existsSync(join(ROOT, 'letter')), 'папка letter/ осталась');
  assert.ok(!existsSync(join(ROOT, 'og-letter.jpg')));
  for (const p of [...PAGES, '404.html']) assert.ok(!read(p).includes('/letter/'), `${p}: ссылка на /letter/`);
});

test('режима «Перехват» Fyr больше нет: ни скриптов, ни стилей, ни щит-кнопки на страницах', () => {
  assert.ok(!existsSync(join(ROOT, 'css', 'fyr.css')), 'css/fyr.css остался');
  assert.ok(!existsSync(join(ROOT, 'js', 'fyr')), 'папка js/fyr/ осталась');
  for (const p of [...PAGES, '404.html']) {
    const html = read(p);
    assert.ok(!html.includes('/css/fyr.css'), `${p}: остался fyr.css`);
    assert.ok(!html.includes('/js/fyr/'), `${p}: остался скрипт js/fyr/`);
    assert.ok(!html.includes("sessionStorage.getItem('fyr')"), `${p}: осталась проверка вкладки`);
    assert.ok(!html.includes('data-fyr-shield'), `${p}: осталась кнопка щита`);
  }
});

test('страница /fyr/: открытая, одиннадцать глав «Год спустя», одна h1, якоря ведут к существующим id, в шапке каждой страницы OY', () => {
  const html = read('fyr/index.html');
  assert.ok(!html.includes('noindex'), 'Fyr больше не прячется');
  assert.ok(!html.includes('data-fyr-return'), 'возвращать OY больше не нужно');
  assert.ok(html.includes('data-fyr-page'));
  const chapters = [...html.matchAll(/<section class="fy fy--[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['hero', 'year', 'osmium', 'inside', 'tritium', 'gfc', 'camel', 'bands', 'family', 'specs', 'price']);
  // часы на CamelOS 2.0; hex-цены сходятся с десятичными подписями
  assert.ok(html.includes('CamelOS'));
  for (const [, dec, hex] of html.matchAll(/data-hex="([^"]+)">(0x[0-9A-F]+)/g)) {
    assert.equal(parseInt(hex, 16), Number(dec.replace(/[^0-9]/g, '')), `${hex} ≠ ${dec}`);
  }
  assert.ok(existsSync(join(ROOT, 'img', 'fyr', 'family.webp')));
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.ok(existsSync(join(ROOT, 'og-fyr.jpg')));
  assert.ok(existsSync(join(ROOT, 'models', 'fyrosmium.glb')));
  assert.ok(!Object.values(PRODUCTS).some((p) => /fyr/i.test(p.href)), 'Fyr не продукт OY');
  for (const p of PAGES) {
    const nav = read(p).match(/<nav class="site-nav"[^>]*>([\s\S]*?)<\/nav>/);
    if (nav) assert.ok(nav[1].includes('<a class="site-nav__fyr" href="/fyr/">Osmium X0</a>'), `${p}: нет Osmium X0 в шапке`);
  }
});

test('страница /fyr/kbook/: открытая, главы по порядку, одна h1, якоря и hex-цены сходятся, слоган со /fyr/ ведёт сюда', () => {
  const html = read('fyr/kbook/index.html');
  assert.ok(!html.includes('noindex'));
  assert.ok(html.includes('data-fyr-page'));
  const chapters = [...html.matchAll(/<section class="fy fy--[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['intercept', 'days', 'back', 'case', 'chip', 'd1', 'shutter', 'open', 'boot', 'setup', 'rtds', 'mirage', 'watch', 'trash', 'compare', 'specs', 'price']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.ok((html.match(/class="fy-jab"/g) || []).length >= 30, 'подколов меньше 30');
  assert.ok(!/touch\s*(&nbsp;)?\s*id/i.test(html), 'Touch ID — чужая марка, у Fyr «Печать»');
  assert.ok(!/microsoft\.com|class="[^"]*windows-logo/i.test(html), 'вторая система RTDS — без интерфейса и логотипов Microsoft');
  // hex на кнопках цен совпадает с десятичной подписью
  for (const [, dec, hex] of html.matchAll(/data-hex="([^"]+)">(0x[0-9A-F]+)/g)) {
    assert.equal(parseInt(hex, 16), Number(dec.replace(/[^0-9]/g, '')), `${hex} ≠ ${dec}`);
  }
  // сделка: неустойка 31 млн, выкуп 0,9 млн, итог 30,1 млн
  assert.equal(0x1D905C0, 31_000_000);
  assert.equal(0xDBBA0, 900_000);
  assert.ok(html.includes('+0x1D905C0 $') && html.includes('−0xDBBA0 $'));
  assert.ok(existsSync(join(ROOT, 'og-fyr-kbook.jpg')));
  assert.ok(existsSync(join(ROOT, 'models', 'fyrkbook.glb')));
  assert.ok(read('fyr/index.html').includes('<a class="fy-next__hex mono" href="/fyr/kbook/">'), 'слоган «Это следующее» не ведёт на KBook');
  for (const p of PAGES) {
    const nav = read(p).match(/<nav class="site-nav"[^>]*>([\s\S]*?)<\/nav>/);
    if (nav) assert.ok(nav[1].includes('<a class="site-nav__fyr" href="/fyr/kbook/">KBook 1</a>'), `${p}: нет KBook 1 в шапке`);
  }
});

test('снятые весной 2031-го: на страницах плашка, нет выбора памяти, кнопки ведут к преемнику', () => {
  for (const id of ['0x0', '0x2e', '0x1e', '0x1', '0x1q', '0x1pro']) {
    const p = PRODUCTS[id];
    const html = read(`${p.href.slice(1)}index.html`);
    assert.ok(html.includes('disc-plate'), `${id}: нет плашки`);
    assert.ok(!html.includes('data-mem-switch'), `${id}: выбор памяти`);
    assert.ok(html.includes(`href="${PRODUCTS[p.successor].href}"`), `${id}: нет ссылки на преемника`);
    assert.ok(!/вернулся в продажу|Снова в продаже/.test(html.replace(/<footer[\s\S]*$/, '').replace(/class="price-card__note">[^<]*/, '')), `${id}: «снова в продаже»`);
  }
});

test('0X3 Essential — реверанс 0X0: тот же сюжет прокрутки, четыре ползунка, фонарь на 5000 м и прощание с 0X0; снят с продажи, линейку продолжает 0X6 Essential', () => {
  const html = read('0x3e/index.html');
  for (const id of ['hero', 'zero', 'switches', 'compare', 'signal', 'display', 'cesium', 'assist', 'camera', 'inside', 'colors', 'farewell', 'buy', 'final']) assert.ok(html.includes(`id="${id}"`), id);
  assert.equal((html.match(/class="ks-item" data-ks="\d"/g) || []).length, 4);
  assert.match(html, /5000&nbsp;м/);
  assert.match(html, /Спасибо, 0X0\./);
  assert.ok(html.includes('href="/0x0/"'));
  assert.ok(html.includes('/js/pages/0x3e.js'));
  assert.ok(html.includes('disc-plate') && html.includes('price-card--disc') && !html.includes('data-mem-switch'), 'не снят с продажи');
  assert.ok(html.includes('href="/0x6e/"'), 'нет ссылки на 0X6 Essential');
  for (const c of Object.keys(PRODUCTS['0x3e'].colors)) assert.ok(html.includes(`data-value="${c}"`), c);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.ok(existsSync(join(ROOT, 'models', 'oy0x3e.glb')));
});

test('салюта больше нет: ни модуля, ни вызовов, ни кнопки на витрине', () => {
  assert.ok(!existsSync(join(ROOT, 'js', 'core', 'farewell.js')));
  for (const f of ['js/pages/home.js', 'js/pages/base.js', 'css/core.css', 'css/home.css', 'index.html']) {
    assert.doesNotMatch(read(f), /playFarewell|salute/i, f);
  }
});

test('витрина: телефоны OY в продаже под Fyr, без устаревших плашек', () => {
  const html = read('index.html');
  assert.match(html, /<title>Fyr — Osmium X0, KBook 1 и телефоны OY<\/title>/);
  for (const id of ON_SALE) {
    assert.ok(html.includes(`data-model="${id}"`), `${id}: нет на витрине`);
    assert.ok(html.includes(`href="${PRODUCTS[id].href}#buy"`), `${id}: нет карточки`);
  }
  for (const p of Object.values(PRODUCTS).filter((x) => x.discontinued)) assert.ok(!html.includes(`data-model="${p.id}"`), `${p.id}: снят, а на витрине`);
  assert.ok(!html.includes('id="returned"'));
  assert.ok(!html.includes('id="shift"'));
  assert.ok(!html.includes('id="nothing"'));
  assert.ok(!html.includes('class="ribbon"'));
  assert.ok(html.includes('id="os"'));
  for (const re of [/CamelOS/, /Спасибо, 0X0/]) assert.match(html, re);
});

test('ни юаней, ни eXtream: ни на одной странице, ни в скриптах и стилях', () => {
  const walk = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((d) => {
    const rel = `${dir}/${d.name}`;
    return d.isDirectory() ? walk(rel) : /\.(html|js|css)$/.test(d.name) ? [rel] : [];
  });
  assert.ok(!existsSync(join(ROOT, 'extream')), 'папка extream/ осталась');
  for (const f of ['og-extream.jpg', 'models/extreamy1.glb', 'css/extream.css', 'js/models/extreamy1.js', 'fonts/tektur-latin.woff2']) assert.ok(!existsSync(join(ROOT, f)), f);
  for (const f of [...PAGES, '404.html', ...walk('js'), ...walk('css')]) {
    const text = read(f);
    assert.ok(!/¥|data-cny|data-price-cny|в(&nbsp;| )юанях,/.test(text), `${f}: юани`);
    assert.ok(!/\/extream\/|site-nav__x|xbanner|Tektur/.test(text), `${f}: eXtream`);
  }
  // о продаже eXtream сказано в хронике
  assert.match(read('fyr/chronicle/index.html'), /eXtream, игровой суббренд OY, продан XZF/);
});

test('CamelOS 2.0: одна система Fyr без аккаунта и облака; обновятся все смартфоны OY, часы и ноутбук, Butterfly, 0X4Q, 0X4, 0X5, 0X5 Essential и 0X5 Pro — из коробки', () => {
  const html = read('os/index.html');
  assert.match(html, /class="cm-page"/);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  for (const id of ['overview', 'cut', 'setup', 'caravan', 'features', 'guard', 'oasis', 'devices', 'move']) assert.ok(html.includes(`id="${id}"`), id);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  for (const re of [/CamelOS 2\.0/, /Oasis&nbsp;2/, /Караван/, /Погонщик/, /Маяк/, /Сторож/, /Колодец/, /Привал/, /data-race-go/, /data-setup-next/, /data-hash-go/, /Проверьте хеш/]) assert.match(html, re);
  // шага входа нет: в первой настройке ни почты, ни пароля
  const setup = html.slice(html.indexOf('id="setup"'), html.indexOf('id="caravan"'));
  assert.doesNotMatch(setup, /type="(email|password)"/);
  assert.ok(!existsSync(join(ROOT, 'js', 'pages', 'os4.js')) && !existsSync(join(ROOT, 'css', 'os.css')), 'остатки OY OS 4.5');
  // все смартфоны OY, которые когда-либо выходили, и оба устройства Fyr — в списке обновления
  const all = html.slice(html.indexOf('devices__all'), html.indexOf('</ul>', html.indexOf('devices__all')));
  const phones = Object.values(PRODUCTS);
  assert.equal(phones.length, 34); // 33 телефона OY и очки 0X6 Texas
  for (const p of phones) assert.ok(all.includes(`href="${p.href}"`), `${p.id}: нет в списке CamelOS 2.0`);
  for (const href of ['/fyr/', '/fyr/kbook/']) assert.ok(all.includes(`href="${href}"`), href);
  // в шапке всех страниц раздел называется CamelOS
  for (const p of PAGES) {
    const nav = read(p).match(/<nav class="site-nav"[^>]*>([\s\S]*?)<\/nav>/);
    if (nav && nav[1].includes('href="/os/"')) assert.ok(/href="\/os\/"[^>]*>CamelOS</.test(nav[1]), `${p}: в шапке не CamelOS`);
  }
});

test('хроника /fyr/chronicle/: восемь глав по порядку, одна h1, якоря сходятся, весь сюжет на месте', () => {
  const html = read('fyr/chronicle/index.html');
  assert.ok(html.includes('data-fyr-page'));
  assert.ok(!html.includes('noindex'));
  const chapters = [...html.matchAll(/<section class="chr-(?:ch|key|now)[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['arrest', 'split', 'xzf', 'cloud', 'exodus', 'key', 'win', 'now']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  for (const re of [/Xiaomi/, /XNA/, /OY&nbsp;Europe/, /XZF/, /Huawei/, /70&nbsp;%/, /Манхэттенский залив/, /выгрузить свои данные из&nbsp;американских дата-центров/, /OY&nbsp;OS&nbsp;5/, /самым продаваемым смартфоном в&nbsp;Евросоюзе/, /Moth&nbsp;2/]) assert.match(html, re);
  assert.ok(html.includes('/js/pages/fyr-chronicle.js'));
  assert.ok(existsSync(join(ROOT, 'og-fyr-chronicle.jpg')));
});

test('главная — в каталоге есть устройства Fyr и OY, один h1, ссылки на модели и хронику', () => {
  const html = read('index.html');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  const catalog = html.match(/<ul class="devices"[^>]*>([\s\S]*?)<\/ul>/)[1];
  const cards = [...catalog.matchAll(/<li class="device"[^>]*data-model="([^"]+)"[^>]*>([\s\S]*?)<\/li>/g)];
  const fyr = { h1: '/fyr/h1/', osmium: '/fyr/', kbook: '/fyr/kbook/' };
  const expected = [...ON_SALE, '0x6texas', '0x7t1', '0x7t1air', ...Object.keys(fyr)];
  assert.deepEqual(cards.map(match => match[1]).sort(), expected.sort());
  for (const [, id, card] of cards) {
    const href = fyr[id] ?? PRODUCTS[id].href;
    assert.ok(card.includes(`href="${href}"`), id);
    assert.ok(existsSync(join(PUBLIC, card.match(/<img src="([^"]+)"/)[1])), id);
    assert.equal(card.includes('class="device-compare"'), ON_SALE.includes(id), id);
    if (PRODUCTS[id]) assert.ok(card.includes(`от $${PRODUCTS[id].configs[0].usd}`), id);
  }
  // на главной нет ни одной живой 3D-сцены: картинки сняты заранее
  assert.ok(!html.includes('<canvas'), 'на главной остался canvas');
  for (const f of ['h1', 'osmium', 'kbook', ...ON_SALE]) {
    assert.ok(existsSync(join(ROOT, 'img', 'home', `${f}.webp`)) && existsSync(join(ROOT, 'img', 'home', `${f}-1x.webp`)), `нет картинки ${f}`);
  }
  assert.ok(html.includes('href="/fyr/chronicle/"'));
  // история о №1 осталась на странице хроники, а старого баннера и плашки «№1 в ЕС» больше нет
  assert.ok(!html.includes('id="win"'));
  assert.ok(!html.includes('№1 в ЕС'));
  assert.match(html, /Одна система\. Ничего лишнего\./);
  assert.ok(!read('0x2pro/index.html').includes('class="win-chip'));
});

test('страницы OY: в шапке логотип «fyr / OY», в подвале плашка переходного периода со ссылкой на хронику', () => {
  for (const p of PAGES) {
    if (p.startsWith('fyr/') || p === 'index.html') continue;
    const html = read(p);
    assert.ok(html.includes('<p class="transit-plate">'), `${p}: нет плашки`);
    assert.ok(/class="transit-plate">[\s\S]*?href="\/fyr\/chronicle\/"/.test(html), `${p}: плашка не ведёт на хронику`);
    if (html.includes('<nav class="site-nav"')) assert.ok(html.includes('class="brand__fyr"'), `${p}: нет fyr в логотипе`);
  }
});

test('страница /fyr/h1/: первый телефон Fyr — главы по порядку, одна h1, якоря и hex-цены сходятся, ссылки со всего сайта', () => {
  const html = read('fyr/h1/index.html');
  assert.ok(html.includes('data-fyr-page') && html.includes('data-h1'));
  const chapters = [...html.matchAll(/<section class="h1s h1s--[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['intro', 'promise', 'design', 'colors', 'frost-glass', 'display', 'chip', 'cores', 'camera', 'kodak', 'citadel', 'rubilnik', 'torch', 'camelos', 'specs', 'price']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  // hex на кнопках цен совпадает с десятичной подписью, у старшей версии тоже
  const num = (s) => Number(s.replace(/[^0-9]/g, ''));
  for (const [, dec, hex] of html.matchAll(/data-hex="([^"]+)"[^>]*>(0x[0-9A-F]+)/g)) assert.equal(parseInt(hex, 16), num(dec), `${hex} ≠ ${dec}`);
  for (const [, hex, dec] of html.matchAll(/data-alt-hex="(0x[0-9A-F]+)[^"]*" data-alt-dec="([^"]+)"/g)) assert.equal(parseInt(hex, 16), num(dec), `${hex} ≠ ${dec}`);
  assert.equal(0x2BB, 699);
  assert.equal(0x31F, 799);
  // пять цветов, у всех — радиокнопка; Kodak — с оговоркой о товарном знаке
  for (const c of ['sea', 'mars', 'sunset', 'mountain', 'kodak']) assert.ok(html.includes(`data-value="${c}"`), c);
  assert.match(html, /Kodak&nbsp;— товарный знак Eastman Kodak Company/);
  assert.match(html, /Snapdragon 8 Elite Extreme Gen/);
  assert.ok(existsSync(join(ROOT, 'models', 'fyrh1.glb')));
  assert.ok(existsSync(join(ROOT, 'og-fyr-h1.jpg')));
  assert.ok(!Object.values(PRODUCTS).some((p) => p.href === '/fyr/h1/'), 'H1 — телефон Fyr, не OY');
  for (const p of PAGES) {
    const nav = read(p).match(/<nav class="site-nav"[^>]*>([\s\S]*?)<\/nav>/);
    if (nav) assert.ok(nav[1].includes('<a class="site-nav__fyr" href="/fyr/h1/">H1</a>'), `${p}: нет H1 в шапке`);
  }
  assert.ok(read('index.html').includes('data-model="h1"'), 'нет карточки H1 на главной');
  assert.ok(read('os/index.html').includes('href="/fyr/h1/"'), 'H1 нет в списке CamelOS 2.0');
});

test('страница /butterfly/: первый OY от Fyr — главы по порядку, одна h1, якоря сходятся, пять цветов и четыре версии памяти из данных', () => {
  const html = read('butterfly/index.html');
  const chapters = [...html.matchAll(/<section class="bf bf--[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['hero', 'promise', 'unfold', 'screens', 'hinge', 'eye', 'cameras', 'chip', 'citadel', 'switches', 'colors', 'power', 'buy', 'specs']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  for (const c of Object.keys(PRODUCTS.butterfly.colors)) assert.ok(html.includes(`data-value="${c}"`), c);
  for (const c of PRODUCTS.butterfly.configs) {
    assert.ok(html.includes(`data-value="${c.id}" data-usd="${c.usd}" data-eur="${c.eur}"`), c.id);
  }
  for (const re of [/Fyr GP10 Semi/, /Citadel&nbsp;5X/, /«Две двери»/, /«Шарнир»/, /«Веко»/, /«Мёртвая петля»/, /«Кокон»/, /«Эфир»/, /«Глаза и&nbsp;уши»/, /CPix&nbsp;2/, /Kodak&nbsp;— товарный знак Eastman Kodak Company/]) assert.match(html, re);
  assert.ok(html.includes('href="/butterfly/specs/"'));
  assert.ok(existsSync(join(ROOT, 'models', 'oybutterfly.glb')));
  assert.ok(existsSync(join(ROOT, 'og-butterfly.jpg')));
});

test('страница /butterfly/specs/: все разделы характеристик, одна h1, оглавление ведёт к существующим id', () => {
  const html = read('butterfly/specs/index.html');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  const rows = [...html.matchAll(/<section class="bf-sp__row" id="([^"]+)"/g)].map((m) => m[1]);
  for (const id of ['capacity', 'size', 'displays', 'water', 'chip', 'camera', 'video', 'front', 'power', 'security', 'switches', 'peace', 'cellular', 'location', 'buttons', 'sensors', 'sim', 'wallet', 'calls', 'media', 'os', 'a11y', 'apps', 'environment', 'languages', 'box']) assert.ok(rows.includes(id), id);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  for (const c of PRODUCTS.butterfly.configs) assert.ok(html.includes(`$${c.usd} · €${c.eur}`), c.id);
});

test('страница /0x4q/: сделано в амбаре — главы по порядку, одна h1, якоря сходятся, линия метро ведёт на главы, цвета и память из данных', () => {
  const html = read('0x4q/index.html');
  const chapters = [...html.matchAll(/<section class="q q--[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['hero', 'brand', 'design', 'planka', 'modules', 'regions', 'nc4', 'tesseract', 'keys', 'torch', 'camelos', 'power', 'colors', 'buy', 'specs']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  for (const [, stop] of html.matchAll(/data-stop="([^"]+)"/g)) assert.ok(ids.has(stop), `станция ${stop}`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  for (const c of Object.keys(PRODUCTS['0x4q'].colors)) assert.ok(html.includes(`data-value="${c}"`), c);
  // снят: вместо покупки — путь к 0X6Q, «был от» с ценой из данных
  assert.match(html, /Снят с&nbsp;продажи · преемник&nbsp;— <a href="\/0x6q\/">0X6Q<\/a>/);
  assert.ok(html.includes(`<b>$${PRODUCTS['0x4q'].configs[0].usd}</b>`) && html.includes('был от'));
  assert.ok(!html.includes('data-usd='), 'у снятого нет калькулятора');
  // шесть модулей, две версии, марка у Fyr — пока
  for (const m of ['classic', 'shutter', 'night', 'thermal', 'beam', 'cap']) assert.ok(html.includes(`data-value="${m}"`), m);
  for (const re of [/Fyr GP20 Slim/, /Snapdragon 8 Gen&nbsp;5/, /Tesseract&nbsp;5/, /NC4/, /CamelOS&nbsp;2\.5/, /Марка&nbsp;— у&nbsp;Fyr/, /<s>0X3Q<\/s>/, /«Эхо&nbsp;2»/]) assert.match(html, re);
  assert.ok(html.includes('href="/0x4q/specs/"'));
  assert.ok(existsSync(join(ROOT, 'models', 'oy0x4q.glb')));
  assert.ok(existsSync(join(ROOT, 'og-0x4q.jpg')));
  assert.ok(read('os/index.html').includes('href="/0x4q/"'), '0X4Q нет в списке CamelOS');
});

test('страница /0x4q/specs/: все разделы, одна h1, оглавление сходится, цены из данных, переключатель версий', () => {
  const html = read('0x4q/specs/index.html');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  const rows = [...html.matchAll(/<section class="q-sp__row" id="([^"]+)"/g)].map((m) => m[1]);
  for (const id of ['capacity', 'size', 'display', 'chip', 'bench', 'modem', 'modules', 'camera', 'video', 'power', 'security', 'keys', 'cellular', 'os', 'repair', 'box']) assert.ok(rows.includes(id), id);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  for (const c of PRODUCTS['0x4q'].configs) assert.ok(html.includes(`$${c.usd} · €${c.eur}`), c.id);
  assert.ok(html.includes('data-only="eu"') && html.includes('data-only="na"') && html.includes('data-ver-switch'));
});

test('страница /0x4/: чертёж на миллиметровке — главы по порядку, одна h1, якоря и риски штангенциркуля сходятся, цвета из данных; снят с продажи — карточка 0X5 вместо калькулятора', () => {
  const html = read('0x4/index.html');
  const chapters = [...html.matchAll(/<section class="x x--[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['hero', 'profile', 'stack', 'layers', 'battery', 'camera', 'chip', 'citadel', 'switch', 'torch', 'colors', 'buy', 'specs']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  for (const [, tick] of html.matchAll(/data-tick="([^"]+)"/g)) assert.ok(ids.has(tick), `риска ${tick}`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  for (const c of Object.keys(PRODUCTS['0x4'].colors)) assert.ok(html.includes(`data-value="${c}"`), c);
  assert.ok(!html.includes('data-mem'), 'калькулятор снятого 0X4 остался');
  assert.match(html, /был от<\/span> <b>\$799/);
  // восемь слоёв разреза складываются ровно в 5,75 мм
  const layers = [...html.matchAll(/<li style="--t: ([\d.]+)" data-k=/g)].map((m) => Number(m[1]));
  assert.equal(layers.length, 8);
  assert.equal(Math.round(layers.reduce((a, b) => a + b, 0) * 100), 575);
  for (const z of ['0.5', '1', '2', '4', 'macro']) assert.ok(html.includes(`data-value="${z}"`), `зум ${z}`);
  for (const re of [/5,75&nbsp;мм/, /170&nbsp;г/, /Fyr&nbsp;GP20/, /Citadel&nbsp;6&nbsp;Slim/, /4000&nbsp;мАч/, /200&nbsp;Мп/, /«Водяной знак»/, /«Рубильник»/]) assert.match(html, re);
  assert.ok(html.includes('href="/0x4/specs/"'));
  assert.ok(existsSync(join(ROOT, 'models', 'oy0x4.glb')));
  assert.ok(existsSync(join(ROOT, 'og-0x4.jpg')));
  assert.ok(read('os/index.html').includes('href="/0x4/"'), '0X4 нет в списке CamelOS');
  assert.ok(!read('index.html').includes('data-model="0x4"'), 'снятый 0X4 остался на витрине');
  assert.ok(read('index.html').includes('href="/0x4/"'), '0X4 нет в списке снятых на главной');
});

test('страница /0x4/specs/: все листы, одна h1, оглавление сходится, цены из данных', () => {
  const html = read('0x4/specs/index.html');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  const rows = [...html.matchAll(/<section class="x-sp__row" id="([^"]+)"/g)].map((m) => m[1]);
  for (const id of ['capacity', 'size', 'section', 'display', 'chip', 'camera', 'video', 'front', 'power', 'security', 'switch', 'torch', 'cellular', 'sensors', 'os', 'missing', 'box']) assert.ok(rows.includes(id), id);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  for (const c of PRODUCTS['0x4'].configs) assert.ok(html.includes(`$${c.usd} · €${c.eur}`), c.id);
});

test('страница /0x5/: кардиомонитор — двенадцать глав-отведений, одна h1, якоря и удары кардиограммы сходятся, цвета из данных; снят с продажи — карточка 0X6 вместо калькулятора', () => {
  const html = read('0x5/index.html');
  const chapters = [...html.matchAll(/<section class="v v--[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['hero', 'anatomy', 'homes', 'relay', 'thin', 'camera', 'graphics', 'tesseract', 'switch', 'torch', 'colors', 'buy', 'specs']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  const ticks = [...html.matchAll(/data-tick="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(ticks.length, 12);
  for (const t of ticks) assert.ok(ids.has(t), `удар ${t}`);
  // двенадцать отведений ЭКГ подписывают главы
  const leads = [...html.matchAll(/class="v-(?:lead-)?ch mono" aria-hidden="true"><b>([^<]+)<\/b>/g)].map((m) => m[1]);
  assert.deepEqual(leads, ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6']);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  for (const c of Object.keys(PRODUCTS['0x5'].colors)) assert.ok(html.includes(`data-value="${c}"`), c);
  assert.ok(!html.includes('data-mem'), 'калькулятор снятого 0X5 остался');
  assert.match(html, /был от<\/span> <b>\$849/);
  assert.ok(html.includes('disc-plate') && html.includes('href="/0x6/"'));
  for (const z of ['0.5', '1', '2', '5', '10', 'macro']) assert.ok(html.includes(`data-value="${z}"`), `зум ${z}`);
  for (const re of [/Два сердца/, /GP30&nbsp;Duo/, /OY&nbsp;Vitals/, /FIG&nbsp;Four/, /Tesseract&nbsp;5/, /«Только Дом»/, /data-hack/, /data-defib/, /data-rt/, /6,1&nbsp;мм/]) assert.match(html, re);
  assert.ok(html.includes('href="/0x5/specs/"'));
  assert.ok(existsSync(join(ROOT, 'models', 'oy0x5.glb')));
  assert.ok(existsSync(join(ROOT, 'og-0x5.jpg')));
  assert.ok(read('os/index.html').includes('href="/0x5/"'), '0X5 нет в списке CamelOS');
  assert.ok(!read('index.html').includes('data-model="0x5"'), 'снятый 0X5 остался на витрине');
  assert.ok(read('index.html').includes('href="/0x5/"'), '0X5 нет в списке снятых на главной');
});

test('страница /0x5/specs/: все разделы, одна h1, оглавление сходится, цены из данных, «Мир» и «Дом» расписаны отдельно', () => {
  const html = read('0x5/specs/index.html');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  const rows = [...html.matchAll(/<section class="v-sp__row" id="([^"]+)"/g)].map((m) => m[1]);
  for (const id of ['capacity', 'size', 'section', 'water', 'display', 'vitals', 'map', 'graphics', 'camera', 'video', 'front', 'power', 'security', 'switch', 'peace', 'cellular', 'location', 'buttons', 'sensors', 'sim', 'wallet', 'calls', 'media', 'os', 'a11y', 'apps', 'environment', 'box']) assert.ok(rows.includes(id), id);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  for (const c of PRODUCTS['0x5'].configs) assert.ok(html.includes(`$${c.usd} · €${c.eur}`), c.id);
  assert.match(html, /«Мир» · наверху/);
  assert.match(html, /«Дом» · внизу/);
});

test('страница /0x5e/: цех — двенадцать операций техкарты, одна тёмная глава «Ночь», одна h1, якоря и риски бруска сходятся, цвета из данных, сотый деплой; снят с продажи, преемник — 0X6 Essential', () => {
  const html = read('0x5e/index.html');
  const chapters = [...html.matchAll(/<section class="e e--[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['hero', 'mill', 'seam', 'glow', 'resonance', 'cesium', 'seal', 'camera', 'switch', 'torch', 'colors', 'buy', 'specs']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  const ops = [...html.matchAll(/data-op="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(ops.length, 12);
  for (const o of ops) assert.ok(ids.has(o), `риска ${o}`);
  // главы подписаны операциями технологической карты, последняя — сотая
  const labels = [...html.matchAll(/class="e-op mono" aria-hidden="true"><b>ОП (\d+)<\/b>/g)].map((m) => m[1]);
  assert.deepEqual(labels, ['005', '010', '020', '025', '030', '040', '050', '060', '070', '080', '090', '100']);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  for (const c of Object.keys(PRODUCTS['0x5e'].colors)) assert.ok(html.includes(`data-value="${c}"`), c);
  assert.ok(!html.includes('data-mem'), 'калькулятор снятого 0X5 Essential остался');
  assert.match(html, /был от<\/span> <b>\$509/);
  assert.ok(html.includes('disc-plate') && html.includes('href="/0x6e/"'));
  for (const re of [/Из одного куска/, /6,78&nbsp;МГц/, /Cesium&nbsp;5/, /Palladium&nbsp;5/, /«Пломба»/, /Отпечаток в&nbsp;кнопке/, /data-mill/, /data-res/, /data-open/, /data-hours/, /люминофор/, /3,5&nbsp;мм/, /0x64/, /Деплой №&nbsp;100/]) assert.match(html, re);
  for (const z of ['1', '2', 'portrait']) assert.ok(html.includes(`data-value="${z}"`), `камера ${z}`);
  assert.ok(html.includes('href="/0x5e/specs/"') && html.includes('href="/0x3e/"'));
  assert.ok(existsSync(join(ROOT, 'models', 'oy0x5e.glb')));
  assert.ok(existsSync(join(ROOT, 'og-0x5e.jpg')));
  assert.ok(read('os/index.html').includes('href="/0x5e/"'), '0X5 Essential нет в списке CamelOS');
  assert.ok(!read('index.html').includes('data-model="0x5e"'), 'снятый 0X5 Essential остался на витрине');
  assert.ok(read('index.html').includes('href="/0x5e/"'), '0X5 Essential нет в списке снятых на главной');
  assert.ok(!read('index.html').includes('data-model="0x3e"'), 'снятый 0X3 Essential на витрине');
});

test('страница /0x5e/specs/: все разделы, одна h1, оглавление сходится, цены из данных, «Резонанс» и «Пломба» расписаны', () => {
  const html = read('0x5e/specs/index.html');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  const rows = [...html.matchAll(/<section class="e-sp__row" id="([^"]+)"/g)].map((m) => m[1]);
  for (const id of ['capacity', 'size', 'body', 'seam', 'water', 'display', 'chip', 'camera', 'video', 'front', 'power', 'resonance', 'security', 'switch', 'torch', 'cellular', 'buttons', 'sensors', 'os', 'missing', 'environment', 'box']) assert.ok(rows.includes(id), id);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  for (const c of PRODUCTS['0x5e'].configs) assert.ok(html.includes(`$${c.usd} · €${c.eur}`), c.id);
  assert.match(html, /6,78&nbsp;МГц/);
  assert.match(html, /«Пломба»/);
  assert.match(html, /Отпечаток в&nbsp;кнопке/);
});

test('страница /0x5pro/: электронная бумага и таблица Сивцева — тринадцать строк-глав, одна h1, якоря и строки таблицы сходятся, цвета и память из данных', () => {
  const html = read('0x5pro/index.html');
  const chapters = [...html.matchAll(/<section class="o o--[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['hero', 'cpix', 'retina', 'tube', 'zoom', 'flex', 'vapor', 'hz', 'eink', 'love', 'switch', 'colors', 'buy', 'specs']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  const ticks = [...html.matchAll(/data-tick="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(ticks.length, 13);
  for (const t of ticks) assert.ok(ids.has(t), `строка ${t}`);
  // каждая глава подписана строкой таблицы, и строка в навигации та же, что над главой
  const rows = [...html.matchAll(/class="o-row mono" aria-hidden="true"><b>([^<]+)<\/b>/g)].map((m) => m[1]);
  const chart = [...html.matchAll(/data-tick="[^"]+"><b>([^<]+)<\/b>/g)].map((m) => m[1]);
  assert.deepEqual(rows, chart);
  assert.equal(rows[0], 'Ш Б');
  assert.equal(rows[rows.length - 1], '○ X ○');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  for (const c of Object.keys(PRODUCTS['0x5pro'].colors)) assert.ok(html.includes(`data-value="${c}"`), c);
  // 0X5 Pro снят в декабре 2036-го: калькулятора нет, «был от» и путь к 0X6 Ultra
  assert.ok(!html.includes('data-mem'), 'калькулятор снятого 0X5 Pro остался');
  assert.match(html, /был от<\/span> <b>\$1149/);
  assert.ok(html.includes('disc-plate') && html.includes('href="/0x6ultra/"'));
  for (const re of [/Смотрит в&nbsp;оба/, /CPix&nbsp;3/, /магнит/, /пьезоэлемент/, /сетчатк/, /20&nbsp;мм/, /E&nbsp;Ink/, /0Pen&nbsp;2/, /Love Gen&nbsp;5/, /GP30 Pro/, /гибк/, /0,1–180&nbsp;Гц/, /data-pad/, /data-dial/, /data-drop/, /data-scan/, /data-bend/]) assert.match(html, re);
  assert.ok(html.includes('href="/0x5pro/specs/"') && html.includes('href="/0x2pro/"') && html.includes('href="/nova/"'));
  assert.ok(existsSync(join(ROOT, 'models', 'oy0x5pro.glb')));
  assert.ok(existsSync(join(ROOT, 'og-0x5pro.jpg')));
  assert.ok(read('os/index.html').includes('href="/0x5pro/"'), '0X5 Pro нет в списке CamelOS');
  assert.ok(!read('index.html').includes('data-model="0x5pro"'), 'снятый 0X5 Pro остался на витрине');
  assert.ok(read('index.html').includes('href="/0x5pro/"'), '0X5 Pro нет в списке снятых на главной');
  for (const id of ['0x2pro', 'nova']) assert.ok(!read('index.html').includes(`data-model="${id}"`), `снятый ${id} на витрине`);
});

test('страница /0x5pro/specs/: все разделы, одна h1, оглавление сходится, цены из данных, CPix 3 без моторчиков', () => {
  const html = read('0x5pro/specs/index.html');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  const rows = [...html.matchAll(/<section class="o-sp__row" id="([^"]+)"/g)].map((m) => m[1]);
  for (const id of ['capacity', 'size', 'water', 'display', 'cpix', 'retina', 'chip', 'flex', 'graphics', 'vapor', 'tube', 'camera', 'video', 'front', 'eink', 'pen', 'power', 'security', 'switch', 'torch', 'cellular', 'location', 'buttons', 'sensors', 'os', 'environment', 'box']) assert.ok(rows.includes(id), id);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  for (const c of PRODUCTS['0x5pro'].configs) assert.ok(html.includes(`$${c.usd} · €${c.eur}`), c.id);
  assert.match(html, /Моторчиков в&nbsp;CPix&nbsp;3 нет/);
  assert.match(html, /пьезоэлементы/);
});

test('страница /0x5butterfly/: игра «Новая игра+» — титул, семь уровней, инвентарь, скин, сохранение, характеристики и титры; одна h1, якоря сходятся, цвета и память из данных', () => {
  const html = read('0x5butterfly/index.html');
  const chapters = [...html.matchAll(/<section class="b b--[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['hero', 'imago', 'eyes', 'eclipse', 'ultra', 'rtx', 'exe', 'boss', 'inventory', 'skins', 'buy', 'stats', 'credits']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  // уровни подписаны по порядку
  const levels = [...html.matchAll(/<b>Уровень 0(\d)/g)].map((m) => +m[1]);
  assert.deepEqual(levels, [1, 2, 3, 4, 5, 6, 7]);
  for (const c of Object.keys(PRODUCTS['0x5butterfly'].colors)) assert.ok(html.includes(`data-value="${c}"`), c);
  // 0X5 Butterfly снят в декабре 2036-го: калькулятора нет, «был от» и путь к 0X6 Ultra
  assert.ok(!html.includes('data-mem'), 'калькулятор снятого 0X5 Butterfly остался');
  assert.match(html, /был от \$1999/);
  assert.ok(html.includes('disc-plate') && html.includes('href="/0x6ultra/"'));
  for (const re of [/Новая игра\+/, /GP30 Ultra/, /FIG&nbsp;FourNV/, /NVIDIA/, /RTX/, /DLSS/, /CamelOS&nbsp;3\.1/, /\.exe/, /«Имаго»/, /сканер/, /«Затмение»/, /ND/, /Love Gen&nbsp;5 Semi/, /CPix&nbsp;3/, /Третья фронталка/, /Project Texas/, /2036/, /август 2034/i]) assert.match(html, re);
  for (const re of [/data-hud/, /data-pause/, /data-g-rtx/, /data-g-dlss/, /data-nd/, /data-sp-grid/, /data-move/, /data-rtx-cv/, /data-eye="out"/, /data-eye="in"/]) assert.match(html, re);
  assert.ok(html.includes('href="/0x5butterfly/specs/"') && html.includes('href="/butterfly/"'));
  assert.ok(existsSync(join(ROOT, 'models', 'oy0x5butterfly.glb')));
  assert.ok(existsSync(join(ROOT, 'og-0x5butterfly.jpg')));
  assert.ok(read('os/index.html').includes('href="/0x5butterfly/"'), '0X5 Butterfly нет в списке CamelOS');
  assert.ok(!read('index.html').includes('data-model="0x5butterfly"'), 'снятый 0X5 Butterfly остался на витрине');
  assert.ok(read('index.html').includes('href="/0x5butterfly/"'), '0X5 Butterfly нет в списке снятых на главной');
  assert.ok(!read('index.html').includes('data-model="butterfly"'), 'снятый 0X Butterfly на витрине');
});

test('0X5 Butterfly: пасхалка «Техас» — пять слов дают Т, Е, Х, А, С, три солнечные панели и капля жидкого кремния', () => {
  const html = read('0x5butterfly/index.html');
  const words = new Map();
  for (const [, i, word] of html.matchAll(/data-tx="(\d)"[^>]*>([^<]+)<\/button>/g)) words.set(+i, word);
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => words.get(i)[0].toUpperCase()).join(''), 'ТЕХАС');
  const suns = new Set([...html.matchAll(/data-sun="(\d)"/g)].map((m) => m[1]));
  assert.deepEqual([...suns].sort(), ['0', '1', '2']);
  assert.match(html, /data-drop /);
  assert.match(html, /data-post-open/);
});

test('страница /0x5butterfly/specs/: все разделы, одна h1, оглавление сходится, цены из данных, что пропало — честно', () => {
  const html = read('0x5butterfly/specs/index.html');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  const rows = [...html.matchAll(/<section class="b-sp__row" id="([^"]+)"/g)].map((m) => m[1]);
  for (const id of ['capacity', 'size', 'water', 'hinge', 'display', 'cpix', 'retina', 'chip', 'graphics', 'cooling', 'camera', 'eclipse', 'video', 'front', 'power', 'security', 'switches', 'torch', 'cellular', 'location', 'buttons', 'sensors', 'os', 'lost', 'environment', 'box']) assert.ok(rows.includes(id), id);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  for (const c of PRODUCTS['0x5butterfly'].configs) assert.ok(html.includes(`$${c.usd} · €${c.eur}`), c.id);
  assert.match(html, /Третья фронталка/);
  assert.match(html, /шестнадцатью лепестками/);
});

test('0X Butterfly снят: плашка, «был от» и путь к 0X6 Ultra', () => {
  const html = read('butterfly/index.html');
  assert.ok(html.includes('disc-plate') && html.includes('преемник&nbsp;— <a href="/0x6ultra/">0X6&nbsp;Ultra</a>'));
  assert.match(html, /был от/);
});

test('страница /0x5halo/: обёртка — ореол по краю окна, двенадцать глав, одна h1, якоря и точки глав сходятся, цвета и память из данных', () => {
  const html = read('0x5halo/index.html');
  const chapters = [...html.matchAll(/<section class="ha ha--[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['hero', 'fold', 'sides', 'dead', 'touch', 'cams', 'edges', 'bottom', 'fragile', 'chip', 'colors', 'buy', 'specs']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  // точки глав на ореоле ведут на главы; у каждой главы до «Купить» — своя лента
  const orbit = [...html.matchAll(/data-orbit-to="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(orbit, chapters.slice(0, -1));
  assert.equal((html.match(/data-band>/g) || []).length, chapters.indexOf('buy'));
  for (const c of Object.keys(PRODUCTS['0x5halo'].colors)) assert.ok(html.includes(`data-value="${c}"`), c);
  for (const c of PRODUCTS['0x5halo'].configs) assert.ok(html.includes(`data-value="${c.id}" data-usd="${c.usd}" data-eur="${c.eur}"`), c.id);
  for (const re of [/Со всех/, /GP35 Ultra/, /FIG&nbsp;FourNV/, /CamelOS&nbsp;3\.5/, /«Обруч»/, /«Изнанка»/, /рулон/, /CPix&nbsp;3/, /Love Gen&nbsp;5/, /«Сквозь»/, /3,5&nbsp;мм/, /титан/, /IP54/, /Halo Care/, /Ни фронтальной/, /«Рубильник»/, /март 2035/i, /Деплой №&nbsp;106 · 0x6A/]) assert.match(html, re);
  for (const re of [/data-rim-path/, /data-grip-cv/, /data-dead-cv/, /data-touch-zone/, /data-cam/, /data-note/, /data-torch/, /data-port="jack"/, /data-port="switch"/, /data-drop>/, /data-wall/, /data-cores/, /data-colors-buy/]) assert.match(html, re);
  assert.ok(html.includes('href="/0x5halo/specs/"') && html.includes('href="/0x5butterfly/"'));
  assert.ok(existsSync(join(ROOT, 'models', 'oy0x5halo.glb')));
  assert.ok(existsSync(join(ROOT, 'og-0x5halo.jpg')));
  assert.ok(read('os/index.html').includes('href="/0x5halo/"'), '0X5 Halo нет в списке CamelOS');
  assert.ok(read('index.html').includes('data-model="0x5halo"'), '0X5 Halo нет на витрине');
  assert.ok(!existsSync(join(ROOT, 'preview', 'halo-model')), 'временная витрина модели осталась');
});

test('страница /0x5halo/specs/: все стороны корпуса и все разделы, одна h1, оглавление сходится, цены из данных, хрупкость — честно', () => {
  const html = read('0x5halo/specs/index.html');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  const rows = [...html.matchAll(/<section class="ha-sp__row" id="([^"]+)"/g)].map((m) => m[1]);
  for (const id of ['capacity', 'size', 'materials', 'water', 'care', 'face', 'screens', 'cpix', 'camera', 'video', 'selfie', 'hinge', 'spine', 'back', 'roll', 'edges', 'keys', 'torch', 'topsensors', 'bottom', 'switch', 'audio', 'chip', 'graphics', 'obod', 'cooling', 'power', 'fingerprint', 'security', 'cellular', 'location', 'sensors', 'sim', 'os', 'grip', 'dead', 'peace', 'wallet', 'calls', 'media', 'a11y', 'apps', 'environment', 'languages', 'box']) assert.ok(rows.includes(id), id);
  const faces = [...html.matchAll(/<p class="ha-sp__face mono" aria-hidden="true"><span>([^<]+)</g)].map((m) => m[1]);
  assert.deepEqual(faces, ['Корпус', 'Лицо', 'Корешок', 'Изнанка', 'Грани', 'Низ', 'Внутри', 'Система', 'Остальное']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  for (const c of PRODUCTS['0x5halo'].configs) assert.ok(html.includes(`$${c.usd} · €${c.eur}`), c.id);
  for (const re of [/IP54/, /не&nbsp;герметична/, /Halo Care/, /5G NR FDD/, /Модель OY-H5/, /фронтальной камеры у&nbsp;Halo нет/]) assert.match(html, re);
});

test('глобальное меню из одного шаблона: на страницах OY метка вместо вписанной шапки, в меню — все модели в продаже, H1, снятые и текущая страница', () => {
  for (const p of PAGES) {
    const src = readFileSync(join(ROOT, p), 'utf8');
    if (p.startsWith('fyr/')) continue; // у страниц Fyr своё меню глав
    assert.ok(src.includes('<!--#gnav-->'), `${p}: нет метки <!--#gnav-->`);
    assert.ok(!src.includes('class="site-nav"'), `${p}: старая вписанная шапка`);
    assert.ok(src.includes('<!--#sitemap-->'), `${p}: нет метки карты сайта`);
    const nav = read(p).match(/<nav class="gnav"[\s\S]*?<\/nav>/)[0];
    for (const id of ON_SALE) assert.ok(nav.includes(`href="${PRODUCTS[id].href}"`), `${p}: нет ${id}`);
    for (const x of Object.values(PRODUCTS).filter((x) => x.discontinued)) assert.ok(nav.includes(`href="${x.href}"`), `${p}: нет снятого ${x.id}`);
    assert.ok(nav.includes('href="/fyr/h1/"'), `${p}: нет H1`);
    const here = '/' + p.replace(/index\.html$/, '');
    if (nav.includes(`href="${here}"`)) assert.ok(nav.includes(`href="${here}" aria-current="page"`), `${p}: текущая страница не отмечена`);
  }
});

test('сборка: ни CDN, ни import map, ни ручных ?v= — версии ставит Vite', () => {
  for (const p of [...PAGES, '404.html']) {
    const s = readFileSync(join(ROOT, p), 'utf8');
    assert.ok(!s.includes('cdn.jsdelivr.net'), `${p}: CDN`);
    assert.ok(!s.includes('type="importmap"'), `${p}: import map`);
    assert.ok(!/\?v=[0-9a-f]{10}/.test(s), `${p}: ручная версия`);
  }
  const models = readdirSync(join(ROOT, 'js', 'models')).map((f) => readFileSync(join(ROOT, 'js', 'models', f), 'utf8')).join('');
  assert.ok(!/\.glb\?v=/.test(models), 'версия у GLB');
});

test('стили: страницы подключают только /css/*.css, порядок как в исходнике (fonts → core → …); префиксные пары — сначала -webkit-', () => {
  for (const p of PAGES) {
    const links = [...read(p).matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => m[1]);
    for (const href of links) assert.match(href, /^\/css\/[\w-]+\.css$/, `${p}: ${href}`);
    const at = (n) => links.indexOf(`/css/${n}.css`);
    if (at('fonts') >= 0 && at('core') >= 0) assert.ok(at('fonts') < at('core'), `${p}: fonts.css раньше core.css`);
  }
  // при сжатии из пары «свойство; -webkit-свойство» остаётся последнее — префиксное
  const bad = /(?<![-\w])([a-z-]+)\s*:[^;{}]+;\s*-webkit-\1\s*:/;
  for (const f of readdirSync(join(ROOT, 'css')).filter((n) => n.endsWith('.css'))) {
    const m = readFileSync(join(ROOT, 'css', f), 'utf8').match(bad);
    assert.equal(m, null, `css/${f}: «${m?.[1]}» стоит раньше «-webkit-${m?.[1]}»`);
  }
});

test('страница /0x6texas/: сквозь очки — оправа по краю окна, одиннадцать глав, одна h1, якоря и точки глав сходятся, цвета и память из данных', () => {
  const html = read('0x6texas/index.html');
  const chapters = [...html.matchAll(/<section class="tx tx--[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['hero', 'lens', 'retina', 'panorama', 'space', 'liquid', 'sun', 'honest', 'colors', 'buy', 'specs']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.deepEqual([...html.matchAll(/data-to="([^"]+)"/g)].map((m) => m[1]), chapters.slice(0, -1));
  for (const c of Object.keys(PRODUCTS['0x6texas'].colors)) assert.ok(html.includes(`data-value="${c}"`), c);
  for (const c of PRODUCTS['0x6texas'].configs) assert.ok(html.includes(`data-value="${c.id}" data-usd="${c.usd}" data-eur="${c.eur}"`), c.id);
  for (const re of [/GP35 Vita/, /Vita-1/, /TripleCheck/, /FluidLens/, /FlowTrace/, /RetinaKey/, /Panorama/, /HonestLight/, /ShadeGlass/, /SignalBeam/, /Nomad/, /CamelOS&nbsp;4/]) assert.match(html, re);
  // без «погонщиков»: ассистент очков — Nomad
  assert.doesNotMatch(html, /Погонщик/);
  for (const re of [/data-view-svg/, /data-diopter/, /data-retina-cv/, /data-room/, /data-space-cv/, /data-hinge/, /data-hour/, /data-beam/, /data-switch/, /data-colors-buy/]) assert.match(html, re);
  assert.ok(html.includes('href="/0x6texas/specs/"'));
  assert.ok(existsSync(join(ROOT, 'models', 'oy0x6texas.glb')));
  assert.ok(existsSync(join(ROOT, 'og-0x6texas.jpg')));
  assert.ok(existsSync(join(ROOT, 'img', 'home', '0x6texas.webp')) && existsSync(join(ROOT, 'img', 'home', '0x6texas-1x.webp')));
  assert.ok(read('os/index.html').includes('href="/0x6texas/"'), '0X6 Texas нет в списке CamelOS');
});

test('страница /0x6texas/specs/: все разделы, одна h1, оглавление сходится, цены из данных, «Погонщик» только на старых системах', () => {
  const html = read('0x6texas/specs/index.html');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  const rows = [...html.matchAll(/<section class="tx-sp__row" id="([^"]+)"/g)].map((m) => m[1]);
  for (const id of ['capacity', 'size', 'water', 'display', 'panorama', 'fluidlens', 'retinakey', 'guest', 'camera', 'switch', 'chip', 'vita1', 'triplecheck', 'liquid', 'beam', 'power', 'os', 'nomad', 'box']) assert.ok(rows.includes(id), id);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  for (const c of PRODUCTS['0x6texas'].configs) assert.ok(html.includes(`$${c.usd} · €${c.eur}`), c.id);
  // первый GP35 летал в космос, а 0X5 Halo — первый GP35 в телефоне
  assert.ok(html.includes('href="/0x5halo/"'));
  assert.match(read('0x5halo/specs/index.html'), /href="\/0x6texas\/specs\/#vita1"/);
});

test('меню: у очков свой раздел «Очки» и колонка в карте сайта', () => {
  const html = read('index.html');
  const nav = html.match(/<nav class="gnav"[\s\S]*?<\/nav>/)[0];
  assert.match(nav, /<a class="gnav__top" href="\/0x6texas\/"[^>]*>Очки</);
  assert.ok(html.includes('href="/0x6texas/specs/"'), 'нет характеристик очков в карте сайта');
  assert.ok(nav.indexOf('>Очки<') > nav.indexOf('>Телефоны<'));
});

test('страница /0x6/: под настроение — страница-хамелеон, одиннадцать глав, кольцо настроения, одна h1, якоря сходятся, цвета и память из данных', () => {
  const html = read('0x6/index.html');
  const chapters = [...html.matchAll(/<section class="m m--[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['hero', 'chameleon', 'selfie', 'clip', 'chip', 'texas', 'day', 'safe', 'colors', 'buy', 'specs']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  // кольцо настроения ведёт на все главы, кроме «Коротко»
  assert.deepEqual([...html.matchAll(/data-to="([^"]+)"/g)].map((m) => m[1]), chapters.slice(0, -1));
  for (const c of Object.keys(PRODUCTS['0x6'].colors)) assert.ok(html.includes(`data-value="${c}"`), c);
  // двенадцать тонов «Хамелеона»
  const tones = html.slice(html.indexOf('data-tones'), html.indexOf('</div>', html.indexOf('data-tones')));
  assert.equal((tones.match(/role="radio"/g) || []).length, 12);
  for (const re of [/«Хамелеон»/, /Fyr&nbsp;GP35/, /FIG&nbsp;Five/, /Tesseract&nbsp;6/, /«Клип»/, /«Рубильник»/, /50&nbsp;Мп/, /5000&nbsp;мАч/, /0X6 Texas/, /CamelOS&nbsp;4/, /disc-plate/, /был от/]) assert.match(html, re);
  for (const re of [/data-ring/, /data-tones/, /data-outfit/, /data-calls/, /data-custom/, /data-selfie-cv/, /data-rec/, /data-cut/, /data-fps-bar/, /data-charge/, /data-day-svg/, /data-hour/, /data-sw/, /data-torch/]) assert.match(html, re);
  assert.ok(html.includes('href="/0x6/specs/"'));
  assert.ok(existsSync(join(ROOT, 'models', 'oy0x6.glb')));
  assert.ok(existsSync(join(ROOT, 'og-0x6.jpg')));
  assert.ok(read('os/index.html').includes('href="/0x6/"'), '0X6 нет в списке CamelOS');
  assert.ok(!read('index.html').includes('data-model="0x6"'), '0X6 снят с продажи и убран с витрины');
});

test('страница /0x6/specs/: все разделы, одна h1, оглавление сходится, цены из данных, двенадцать тонов «Хамелеона»', () => {
  const html = read('0x6/specs/index.html');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  const rows = [...html.matchAll(/<section class="m-sp__row" id="([^"]+)"/g)].map((m) => m[1]);
  for (const id of ['capacity', 'size', 'chameleon', 'water', 'display', 'chip', 'graphics', 'camera', 'video', 'clip', 'front', 'power', 'texas', 'security', 'switch', 'peace', 'cellular', 'location', 'buttons', 'sensors', 'sim', 'wallet', 'calls', 'media', 'os', 'a11y', 'apps', 'environment', 'box']) assert.ok(rows.includes(id), id);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  for (const c of PRODUCTS['0x6'].configs) assert.ok(html.includes(`$${c.usd} · €${c.eur}`), c.id);
  assert.equal((html.match(/<li><i style="--c:#[0-9A-F]{6}"><\/i>/g) || []).length, 12);
  for (const re of [/0x31F/, /Модель OY-6A/, /150,6&nbsp;мм/, /71,2&nbsp;мм/, /169&nbsp;г/]) assert.match(html, re);
});

test('страница /0x6plus/: та же страница-хамелеон, что у 0X6, плюс глава «5×» с перископом; три рамки, цены и память из данных', () => {
  const html = read('0x6plus/index.html');
  assert.match(html, /<html[^>]* data-model="0x6plus"/);
  assert.ok(html.includes('src="/js/pages/0x6.js"'), 'скрипт страницы — общий с 0X6');
  const chapters = [...html.matchAll(/<section class="m m--[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['hero', 'chameleon', 'tele', 'selfie', 'clip', 'chip', 'texas', 'day', 'safe', 'colors', 'buy', 'specs']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.deepEqual([...html.matchAll(/data-to="([^"]+)"/g)].map((m) => m[1]), chapters.slice(0, -1));
  // рамок — ровно столько, сколько в данных, в обеих группах
  for (const g of ['data-colors>', 'data-colors-buy>']) {
    const grp = html.slice(html.indexOf(g), html.indexOf('</div>', html.indexOf(g)));
    assert.deepEqual([...grp.matchAll(/data-value="([^"]+)"/g)].map((m) => m[1]), Object.keys(PRODUCTS['0x6plus'].colors), g);
  }
  for (const c of PRODUCTS['0x6plus'].configs) assert.ok(html.includes(`data-value="${c.id}" data-usd="${c.usd}" data-eur="${c.eur}"`), c.id);
  const zoom = html.slice(html.indexOf('data-zoom>'), html.indexOf('</div>', html.indexOf('data-zoom>')));
  assert.deepEqual([...zoom.matchAll(/data-value="([^"]+)"/g)].map((m) => m[1]), ['0.5', '1', '2', '5', '10']);
  for (const re of [/7″/, /5600&nbsp;мАч/, /«Монокль»/, /перископ/, /0x3B5/, /Fyr GP35/, /Tesseract&nbsp;6/, /«Рубильник»/, /data-tele-cv/]) assert.match(html, re);
  assert.ok(html.includes('href="/0x6plus/specs/"') && html.includes('href="/0x6/"'));
  assert.ok(existsSync(join(ROOT, 'models', 'oy0x6plus.glb')));
  assert.ok(existsSync(join(ROOT, 'og-0x6plus.jpg')));
  assert.ok(read('os/index.html').includes('href="/0x6plus/"'), '0X6 Plus нет в списке CamelOS');
  assert.ok(read('index.html').includes('data-model="0x6plus"'), '0X6 Plus нет на витрине');
});

test('страница /0x6plus/specs/: все разделы, одна h1, оглавление сходится, цены из данных, 7″ и перископ в горизонтальной капсуле', () => {
  const html = read('0x6plus/specs/index.html');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  for (const c of PRODUCTS['0x6plus'].configs) assert.ok(html.includes(`$${c.usd} · €${c.eur}`), c.id);
  for (const re of [/0x3B5/, /163,8&nbsp;мм/, /77,4&nbsp;мм/, /198&nbsp;г/, /7,0″/, /Перископ «Монокль»/, /5600&nbsp;мАч/, /Лазурь, Асфальт, Мел/, /Капсула камер/, /0X5 Butterfly/, /октября 2036/]) assert.match(html, re);
  assert.ok(!/Лайм|Жвачка|островок/.test(html), 'у Plus нет «Лайма», «Жвачки» и отдельного островка');
});

test('0X5 снят: плашка, «был от» и путь к 0X7 на странице и в характеристиках; старые базовые ведут к 0X7', () => {
  for (const p of ['0x5/index.html', '0x5/specs/index.html']) {
    const html = read(p);
    assert.match(html, /Снят с&nbsp;продажи · преемник&nbsp;— <a href="\/0x7\/">0X7<\/a>/, p);
  }
  for (const p of ['0x1/index.html', '0x2/index.html', '0x4/index.html', '0x4/specs/index.html', '0x6/index.html']) assert.ok(read(p).includes('преемник&nbsp;— <a href="/0x7/">0X7</a>') && !read(p).includes('Смотреть 0X5'), `${p}: преемник не 0X7`);
});

test('страница /0x7/: 30-й смартфон OY, десять глав, одна h1, якоря, CPix Lite, «Спектр», два рубильника, GP50, от $639', () => {
  const html = read('0x7/index.html');
  const chapters = [...html.matchAll(/<section class="m-s m-s--[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['hero', 'form', 'cpix', 'edges', 'eyes', 'spectrum', 'chip', 'power', 'studio', 'buy']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  for (const c of Object.keys(PRODUCTS['0x7'].colors)) assert.ok(html.includes(`data-value="${c}"`), c);
  for (const c of PRODUCTS['0x7'].configs) assert.ok(html.includes(`data-value="${c.id}" data-usd="${c.usd}" data-eur="${c.eur}"`), c.id);
  for (const re of [/CPix&nbsp;Lite/, /«Спектр»/, /Fyr&nbsp;GP50/, /Tesseract&nbsp;7/, /5800&nbsp;мАч/, /0x27F/, /data-sw-net/, /data-sw-sense/, /data-cpix-toggle/, /data-spec-mode/]) assert.match(html, re);
  assert.ok(existsSync(join(ROOT, 'models', 'oy0x7.glb')));
  assert.ok(existsSync(join(ROOT, 'og-0x7.jpg')));
  assert.ok(read('os/index.html').includes('href="/0x7/"'));
  assert.ok(read('index.html').includes('data-model="0x7"'));
});

test('страница /0x6e/: тот же кусок — тринадцать операций техкарты с «Поворотом», снят с продажи ради 0X7 Essential', () => {
  const html = read('0x6e/index.html');
  const chapters = [...html.matchAll(/<section class="e e--[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['hero', 'mill', 'turn', 'seam', 'glow', 'resonance', 'cesium', 'seal', 'camera', 'switch', 'torch', 'colors', 'buy', 'specs']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  const ops = [...html.matchAll(/data-op="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(ops.length, 13);
  for (const o of ops) assert.ok(ids.has(o), `риска ${o}`);
  const labels = [...html.matchAll(/class="e-op mono" aria-hidden="true"><b>ОП (\d+)<\/b>/g)].map((m) => m[1]);
  assert.deepEqual(labels, ['005', '010', '015', '020', '025', '030', '040', '050', '060', '070', '080', '090', '100']);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.match(html, /<html lang="ru" data-e6 data-color="blue">/);
  for (const c of Object.keys(PRODUCTS['0x6e'].colors)) assert.ok(html.includes(`data-value="${c}"`), c);
  for (const re of [/Тот же кусок/, /6,78&nbsp;МГц/, /25&nbsp;Вт/, /Cesium&nbsp;6/, /Palladium&nbsp;6/, /«Пломба»/, /«Объём»/, /data-turn/, /data-mill/, /data-res/, /data-open/, /data-hours/, /3,5&nbsp;мм/, /disc-plate/, /был от/]) assert.match(html, re);
  for (const z of ['1', '2', 'portrait', 'stereo']) assert.ok(html.includes(`data-value="${z}"`), `камера ${z}`);
  assert.ok(!html.includes('e-deploy') && !/Деплой №/.test(html));
  const own = readFileSync(join(ROOT, '0x6e/index.html'), 'utf8');
  const body = own.slice(own.indexOf('<body'));
  assert.doesNotMatch(body.replace(/<[^>]+>/g, ''), /0X[567] Essential/);
  assert.ok(html.includes('href="/0x6e/specs/"') && html.includes('href="/0x5e/"') && html.includes('href="/0x7e/"'));
  assert.ok(existsSync(join(ROOT, 'models', 'oy0x6e.glb')));
  assert.ok(existsSync(join(ROOT, 'og-0x6e.jpg')));
  assert.ok(read('os/index.html').includes('href="/0x6e/"'), '0X6 Essential нет в списке CamelOS');
});

test('страница /0x7e/: просто телефон — минималистичная галерея из восьми сцен, четыре спокойных цвета и спецверсия «Макет», от $319', () => {
  const html = read('0x7e/index.html');
  const scenes = [...html.matchAll(/<section class="m-s m-s--[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(scenes, ['hero', 'form', 'screen', 'edges', 'eyes', 'power', 'studio', 'buy']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.match(html, /<html lang="ru" data-e7 data-color="chalk">/);
  for (const c of Object.keys(PRODUCTS['0x7e'].colors)) assert.ok(html.includes(`data-value="${c}"`), c);
  for (const c of PRODUCTS['0x7e'].configs) assert.ok(html.includes(`data-value="${c.id}" data-usd="${c.usd}" data-eur="${c.eur}"`), c.id);
  for (const re of [/Просто[\s\S]*телефон\./, /весна 2038/, /\$319/, /0x13F/, /Макет/, /data-screen-demo/, /data-cam-line="main"/, /data-cam-line="tele"/, /Qi2\.2/, /data-orbit/, /data-sw/, /data-torch/, /3,5&nbsp;мм/, /href="\/0x7e\/specs\/"/, /href="\/0x6e\/"/]) assert.match(html, re);
  assert.ok(existsSync(join(ROOT, 'models', 'oy0x7e.glb')));
  assert.ok(existsSync(join(ROOT, 'og-0x7e.jpg')));
  assert.ok(existsSync(join(ROOT, 'img', 'home', '0x7e.webp')) && existsSync(join(ROOT, 'img', 'home', '0x7e-1x.webp')));
  assert.ok(read('os/index.html').includes('href="/0x7e/"'), '0X7 Essential нет в списке CamelOS');
  assert.ok(read('index.html').includes('data-model="0x7e"'), '0X7 Essential нет на витрине');
  const cmp = read('js/pages/compare.js');
  for (const needle of ['createOY0X7E', "'0x7e': createOY0X7E", "'0x7e': 155.8", "['Essential', ['0x7e'"]) assert.ok(cmp.includes(needle), `compare.js: нет ${needle}`);
});

test('страница /0x7e/specs/: все разделы, одна h1, оглавление сходится, цены и hex из данных', () => {
  const html = read('0x7e/specs/index.html');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  const rows = [...html.matchAll(/<section class="m-sp__row" id="([^"]+)"/g)].map((m) => m[1]);
  for (const id of ['capacity', 'changes', 'size', 'display', 'chip', 'security', 'camera', 'power', 'cellular', 'os', 'missing', 'box']) assert.ok(rows.includes(id), id);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  for (const c of PRODUCTS['0x7e'].configs) assert.ok(html.includes(`$${c.usd} · €${c.eur}`), c.id);
  for (const [hex, usd] of [['0x13F', 319], ['0x167', 359], ['0x18F', 399]]) { assert.equal(parseInt(hex, 16), usd); assert.ok(html.includes(hex), hex); }
  for (const re of [/Cesium&nbsp;7/, /Palladium&nbsp;7/, /Qi2\.2/, /5600&nbsp;мАч/, /172&nbsp;г/, /7,4&nbsp;мм/, /Весна 2038/]) assert.match(html, re);
});

test('страница /0x6e/specs/: все разделы, одна h1, оглавление сходится, цены и hex из данных, «Объём» и что изменилось с 0X5 Essential', () => {
  const html = read('0x6e/specs/index.html');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  const rows = [...html.matchAll(/<section class="e-sp__row" id="([^"]+)"/g)].map((m) => m[1]);
  for (const id of ['capacity', 'size', 'body', 'changes', 'seam', 'water', 'display', 'chip', 'camera', 'stereo', 'video', 'front', 'power', 'resonance', 'security', 'switch', 'torch', 'cellular', 'buttons', 'sensors', 'os', 'missing', 'environment', 'box']) assert.ok(rows.includes(id), id);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  for (const c of PRODUCTS['0x6e'].configs) assert.ok(html.includes(`$${c.usd} · €${c.eur}`), c.id);
  for (const [hex, usd] of [['0x225', 549], ['0x257', 599], ['0x27F', 639]]) { assert.equal(parseInt(hex, 16), usd); assert.ok(html.includes(hex), hex); }
  for (const re of [/6,78&nbsp;МГц/, /25&nbsp;Вт/, /«Пломба»/, /«Объём»/, /Cesium&nbsp;6/, /Palladium&nbsp;6/, /184&nbsp;г/]) assert.match(html, re);
});

test('0X6 Essential и 0X5 Essential сняты: плашка, «был от» и путь к 0X7 Essential; старые Essential и 0X0 ведут к 0X7 Essential', () => {
  for (const p of ['0x6e/index.html', '0x6e/specs/index.html', '0x5e/index.html', '0x5e/specs/index.html']) {
    assert.ok(read(p).includes('Снят с&nbsp;продажи · преемник&nbsp;— <a href="/0x7e/">0X7&nbsp;Essential</a>'), p);
  }
  for (const p of ['0x0/index.html', '0x1e/index.html', '0x2e/index.html', '0x3e/index.html']) {
    const html = read(p);
    assert.ok(html.includes('преемник&nbsp;— <a href="/0x7e/">0X7&nbsp;Essential</a>') && !html.includes('Смотреть 0X6 Essential'), `${p}: преемник всё ещё 0X6 Essential`);
  }
});

test('страница /0x6ultra/: книга в тринадцать глав — обложка, посвящение, разворот, «Стол», чип, «Мираж 4», «Вихрь», шайба, перо, замок, питание, краски, выходные данные; цены и память из данных', () => {
  const html = read('0x6ultra/index.html');
  assert.match(html, /<html[^>]* data-x6u/);
  const chapters = [...html.matchAll(/<section class="u u--[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['hero', 'dedication', 'spread', 'desk', 'chip', 'mirage', 'whirl', 'tube', 'pen', 'privacy', 'power', 'colors', 'buy', 'specs']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  // оглавление ведёт ко всем главам, кроме характеристик
  assert.deepEqual([...html.matchAll(/data-to="([^"]+)"/g)].map((m) => m[1]), chapters.slice(0, -1));
  for (const g of ['data-colors>', 'data-colors-buy>']) {
    const grp = html.slice(html.indexOf(g), html.indexOf('</div>', html.indexOf(g)));
    assert.deepEqual([...grp.matchAll(/data-value="([^"]+)"/g)].map((m) => m[1]), Object.keys(PRODUCTS['0x6ultra'].colors), g);
  }
  for (const c of PRODUCTS['0x6ultra'].configs) assert.ok(html.includes(`data-value="${c.id}" data-usd="${c.usd}" data-eur="${c.eur}"`), c.id);
  for (const re of [/Один за&nbsp;троих/, /GP40 UltraD/, /AMD/, /FIG SixNV/, /NVIDIA/, /x86-64/, /«Имаго&nbsp;2»/, /«Тубус&nbsp;2»/, /E&nbsp;Ink/, /0Pen&nbsp;3/, /Love Gen&nbsp;6/, /«Мираж&nbsp;4»/, /«Вихрь»/, /«Стол»/, /«Затмение»/, /6400&nbsp;мАч/, /8,1″/]) assert.match(html, re);
  for (const re of [/data-dedic/, /data-race/, /data-note/, /data-torch/, /data-fan-db/, /data-unfold/]) assert.match(html, re);
  // заменил троих — и все трое названы на странице
  for (const id of ['moth2', '0x5pro', '0x5butterfly']) assert.ok(html.includes(`href="/${id}/"`), id);
  assert.ok(html.includes('href="/0x6ultra/specs/"'));
  assert.ok(existsSync(join(ROOT, 'models', 'oy0x6ultra.glb')));
  assert.ok(existsSync(join(ROOT, 'og-0x6ultra.jpg')));
  assert.ok(read('os/index.html').includes('href="/0x6ultra/"'), '0X6 Ultra нет в списке CamelOS');
  assert.ok(read('index.html').includes('data-model="0x6ultra"'), '0X6 Ultra нет на витрине');
  assert.ok(read('index.html').includes('src="/img/home/0x6ultra.webp"'), 'нет рендера 0X6 Ultra на главной');
});

test('страница /0x6ultra/specs/: все разделы, одна h1, оглавление сходится, цены из данных, x86-64 вместе с AMD', () => {
  const html = read('0x6ultra/specs/index.html');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  const rows = [...html.matchAll(/<section class="u-sp__row" id="([^"]+)"/g)].map((m) => m[1]);
  for (const id of ['capacity', 'size', 'hinge', 'water', 'display', 'eink', 'chip', 'graphics', 'desk', 'mirage', 'cooling', 'camera', 'eclipse', 'video', 'front', 'pen', 'power', 'security', 'switches', 'torch', 'cellular', 'location', 'buttons', 'sensors', 'os', 'colors', 'environment', 'box']) assert.ok(rows.includes(id), id);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  for (const c of PRODUCTS['0x6ultra'].configs) assert.ok(html.includes(`$${c.usd} · €${c.eur}`), c.id);
  for (const re of [/238&nbsp;г/, /8,1″/, /6400&nbsp;мАч/, /x86-64/, /AMD/, /NVIDIA/, /Love Gen&nbsp;6/, /«Вихрь»/, /декабр/]) assert.match(html, re);
});

test('Moth 2, 0X5 Pro и 0X5 Butterfly сняты: плашка и путь к 0X6 Ultra на страницах и в характеристиках; Moth, Nova, 0X2 Pro и 0X Butterfly ведут к 0X6 Ultra', () => {
  const plate = 'Снят с&nbsp;продажи · преемник&nbsp;— <a href="/0x6ultra/">0X6&nbsp;Ultra</a>';
  for (const p of ['moth2/index.html', '0x5pro/index.html', '0x5pro/specs/index.html', '0x5butterfly/index.html', '0x5butterfly/specs/index.html']) {
    const html = read(p);
    assert.ok(html.includes(plate), p);
    assert.ok(!html.includes('data-buy>') && !html.includes('href="#buy">Купить'), `${p}: осталась кнопка «Купить»`);
  }
  assert.match(read('moth2/index.html'), /был от<\/span>/);
  for (const p of ['moth/index.html', 'nova/index.html', '0x2pro/index.html', 'butterfly/index.html']) {
    const html = read(p);
    assert.ok(html.includes('преемник&nbsp;— <a href="/0x6ultra/">0X6&nbsp;Ultra</a>'), `${p}: преемник не 0X6 Ultra`);
    assert.ok(!/Смотреть (0X5 Pro|0X5 Butterfly|Moth 2)/.test(html), `${p}: ведёт к снятому`);
  }
  // Halo остаётся, но 0X5 Butterfly рядом с ним больше не продаётся
  assert.ok(!read('0x5halo/index.html').includes('остаётся в&nbsp;продаже: книжке'));
});

test('страница /0x6q/: почти ничего не поменялось — та же страница, что у 0X4Q, плюс глава «Табличка» с E Ink; цвета, память и модули из данных; 0X4Q снят', () => {
  const html = read('0x6q/index.html');
  assert.match(html, /<html[^>]* data-model="0x6q"/);
  assert.ok(html.includes('src="/js/pages/0x4q.js"'), 'скрипт страницы — общий с 0X4Q');
  const chapters = [...html.matchAll(/<section class="q q--[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['hero', 'brand', 'design', 'ink', 'planka', 'modules', 'regions', 'nc6', 'tesseract', 'keys', 'torch', 'camelos', 'power', 'colors', 'buy', 'specs']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  for (const [, stop] of html.matchAll(/data-stop="([^"]+)"/g)) assert.ok(ids.has(stop), `станция ${stop}`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  for (const c of Object.keys(PRODUCTS['0x6q'].colors)) assert.ok(html.includes(`data-value="${c}"`), c);
  for (const c of PRODUCTS['0x6q'].configs) assert.ok(html.includes(`data-value="${c.id}" data-usd="${c.usd}" data-eur="${c.eur}"`), c.id);
  // те же шесть модулей и семь картинок «Таблички»
  for (const m of ['classic', 'shutter', 'night', 'thermal', 'beam', 'cap']) assert.ok(html.includes(`data-value="${m}"`), m);
  const ink = html.slice(html.indexOf('data-ink>'), html.indexOf('</div>', html.indexOf('data-ink>')));
  assert.deepEqual([...ink.matchAll(/data-value="([^"]+)"/g)].map((m) => m[1]), ['plaque', 'clock', 'note', 'module', 'battery', 'sos', 'kill']);
  for (const re of [/Fyr GP35/, /Tesseract&nbsp;6/, /NC6/, /7600&nbsp;мАч/, /E&nbsp;Ink/, /CamelOS&nbsp;4/]) assert.match(html, re);
  assert.ok(html.includes('href="/0x6q/specs/"') && html.includes('href="/0x4q/"'));
  assert.ok(existsSync(join(ROOT, 'models', 'oy0x6q.glb')));
  assert.ok(existsSync(join(ROOT, 'og-0x6q.jpg')));
  assert.ok(existsSync(join(ROOT, 'img', 'home', '0x6q.webp')));
  assert.ok(read('os/index.html').includes('href="/0x6q/"'), '0X6Q нет в списке CamelOS');
  assert.ok(read('index.html').includes('data-model="0x6q"') && !read('index.html').includes('href="/0x4q/#buy"'), 'на витрине 0X6Q вместо 0X4Q');
  for (const p of ['0x1q/index.html', '0x2q/index.html', '0x4q/index.html', '0x4q/specs/index.html']) assert.ok(read(p).includes('href="/0x6q/'), `${p}: нет пути к 0X6Q`);
});

test('страница /0x6q/specs/: одна версия, все разделы, одна h1, оглавление сходится, цены из данных, «Что изменилось» и E Ink', () => {
  const html = read('0x6q/specs/index.html');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  const rows = [...html.matchAll(/<section class="q-sp__row" id="([^"]+)"/g)].map((m) => m[1]);
  for (const id of ['diff', 'capacity', 'size', 'display', 'eink', 'chip', 'bench', 'modem', 'modules', 'camera', 'video', 'power', 'security', 'keys', 'cellular', 'os', 'repair', 'box']) assert.ok(rows.includes(id), id);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  for (const c of PRODUCTS['0x6q'].configs) assert.ok(html.includes(`$${c.usd} · €${c.eur}`), c.id);
  for (const re of [/8,4&nbsp;мм/, /150,4&nbsp;мм/, /7600&nbsp;мАч/, /Fyr GP35/, /NC6/, /Tesseract&nbsp;6/, /«Табличка»/, /[Дд]екабрь 2036/]) assert.match(html, re);
  assert.ok(!html.includes('data-ver-switch'), 'версия одна — переключателя нет');
});

test('страница /0x010/: оммаж 0X0 к десятилетию OY — те же главы, что у 0X0, плюс «Десять лет» и «Тогда и сейчас»; одна h1, якоря сходятся, цены и цвета из данных', () => {
  const html = read('0x010/index.html');
  assert.ok(html.includes('src="/js/pages/0x010.js"') && html.includes('href="/css/0x010.css"'));
  const chapters = [...html.matchAll(/<section class="section[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(chapters, ['hero', 'zero', 'decade', 'shutter', 'switches', 'then', 'nogoogle', 'tesseract', 'journal', 'signal', 'display', 'camera', 'battery', 'perf', 'inside', 'colors', 'story', 'honest', 'box', 'highlights', 'buy', 'final']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  // десять лет — одиннадцать декабрей, с 2027-го по 2037-й, без пропусков
  assert.deepEqual([...html.matchAll(/<p class="year__n mono">(\d{4})<\/p>/g)].map((m) => +m[1]), [2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035, 2036, 2037]);
  for (const c of Object.keys(PRODUCTS['0x010'].colors)) assert.ok(html.includes(`data-value="${c}"`), c);
  for (const c of PRODUCTS['0x010'].configs) assert.ok(html.includes(`data-value="${c.id}" data-usd="${c.usd}" data-eur="${c.eur}"`), c.id);
  // цена — как у 0X0 в 2027-м
  assert.deepEqual(PRODUCTS['0x010'].configs.map((c) => c.usd), PRODUCTS['0x0'].configs.map((c) => c.usd));
  for (const v of ['white', 'red', 'sos']) assert.ok(html.includes(`data-value="${v}"`), `фонарь ${v}`);
  assert.ok(html.includes('data-year-switch') && html.includes('data-theme-switch'));
  for (const re of [/Fyr GP40/, /Tesseract&nbsp;7/, /«Третья подпись»/, /8000&nbsp;мАч/, /10&nbsp;000&nbsp;м/, /2027&nbsp;· 2037/, /Конец 2037/]) assert.match(html, re);
  assert.ok(html.includes('href="/0x010/specs/"') && html.includes('href="/0x0/"'));
  assert.ok(existsSync(join(ROOT, 'models', 'oy0x010.glb')));
  assert.ok(existsSync(join(ROOT, 'og-0x010.jpg')));
  assert.ok(read('os/index.html').includes('href="/0x010/"'), '0X010 нет в списке CamelOS');
  assert.ok(read('index.html').includes('data-model="0x010"') && read('index.html').includes('src="/img/home/0x010.webp"'), '0X010 нет на главной');
  assert.ok(read('0x0/index.html').includes('href="/0x010/"'), 'со страницы 0X0 нет пути к 0X010');
  assert.ok(read('js/pages/compare.js').includes("'0x010': createOY0X010"), '0X010 нет в «Сравнении»');
});

test('страница /0x010/specs/: все разделы, одна h1, оглавление сходится, цены из данных, «Что изменилось» за десять лет', () => {
  const html = read('0x010/specs/index.html');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  const rows = [...html.matchAll(/<section class="z-sp__row" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(rows, ['diff', 'capacity', 'size', 'display', 'chip', 'bench', 'security', 'switches', 'signal', 'camera', 'video', 'power', 'modem', 'cellular', 'keys', 'os', 'repair', 'box']);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, href] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(href), `нет #${href}`);
  for (const c of PRODUCTS['0x010'].configs) assert.ok(html.includes(`$${c.usd} · €${c.eur}`), c.id);
  assert.match(html, /0X0 · конец 2027<\/th><th>0X010 · конец 2037/);
  assert.ok(html.includes('href="/0x010/#buy"'));
});

test('0X7 Plus — цены и комплектации совпадают на обеих страницах и в каталоге', () => {
  const product = PRODUCTS['0x7plus'];
  const page = read('0x7plus/index.html');
  const specs = read('0x7plus/specs/index.html');
  assert.deepEqual(product.configs.map(c => [c.id, c.usd]), [['16/512', 929], ['24/1024', 1129], ['32/2048', 1429]]);
  for (const html of [page, specs]) {
    const header = html.match(/<header class="site-header"[\s\S]*?<\/header>/)[0];
    assert.match(header, /#buy">от(?:&nbsp;| )\$929</);
    assert.doesNotMatch(html.slice(html.indexOf('<main'), html.indexOf('</main>')), /Спектр|тепловизор/i);
  }
  for (const { id, usd, eur } of product.configs) {
    assert.ok(page.includes(`data-value="${id}" data-usd="${usd}" data-eur="${eur}"`), id);
    assert.ok(specs.includes(`$${usd} · €${eur}`), id);
  }
  for (const color of Object.keys(product.colors)) assert.ok(page.includes(`data-value="${color}"`));
  assert.ok(existsSync(join(ROOT, 'models', 'oy0x7plus.glb')));
});

test('на главной есть отдельный кадр для телефона и локальный фильм без автозапуска', () => {
  const page = read('index.html');
  const cover = page.match(/<source media="[^"]+" srcset="\/([^"]+)"/)[1];
  const movie = page.match(/class="play-film" href="\/([^"]+\.mp4)"/)[1];
  for (const file of [cover, movie]) assert.ok(fsExists(join(PUBLIC, file)), file);
  const video = page.match(/<video\b[^>]*>/)[0];
  assert.match(video, /controls/);
  assert.match(video, /preload="none"/);
  assert.doesNotMatch(video, /autoplay/);
});

test('из каждого обзора можно сравнить открытый телефон с тремя другими', () => {
  for (const id of COMPARE_MODELS) {
    const html = read(PRODUCTS[id].href.slice(1) + 'index.html');
    const nav = html.match(/<nav class="compare-next"[\s\S]*?<\/nav>/)[0];
    const pairs = [...nav.matchAll(/href="\/compare\/\?models=([^,]+),([^"]+)"/g)];
    assert.equal(new Set(pairs.map(pair => pair[2])).size, 3, id);
    for (const [, current, other] of pairs) {
      assert.equal(current, id);
      assert.notEqual(current, other);
      assert.ok(ON_SALE.includes(other));
    }
  }
});
