import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRODUCTS, getConfig, getPrice, colorAvailable } from '../../js/data/products.js';

test('цены 0X0: 14/512 убран, чтобы не спорить с 0X2', () => {
  assert.deepEqual(
    PRODUCTS['0x0'].configs.map((c) => [c.id, c.usd, c.eur]),
    [['8/128', 449, 539], ['12/128', 489, 579], ['12/256', 519, 609]],
  );
});

test('цвета 0X0', () => {
  assert.deepEqual(PRODUCTS['0x0'].colors, { red: 'Сигнальный Красный', ice: 'Арктический ледник' });
  assert.equal(PRODUCTS['0x0'].defaultColor, 'red');
});

test('getConfig находит конфигурацию и возвращает null для неизвестной', () => {
  assert.deepEqual(getConfig('0x0', '12/256'), { id: '12/256', usd: 519, eur: 609 });
  assert.equal(getConfig('0x0', '16/1024'), null);
  assert.equal(getConfig('nope', '8/128'), null);
});

test('цены 0X0 Pro по спецификации', () => {
  assert.deepEqual(
    PRODUCTS.pro.configs.map((c) => [c.id, c.usd, c.eur]),
    [['10/256', 749, 859], ['16/512', 879, 999], ['20/1024', 1049, 1189]],
  );
});

test('цвета Pro и эксклюзивный мрамор', () => {
  assert.deepEqual(PRODUCTS.pro.colors, {
    emerald: 'Лесной Изумрудный', chernit: 'Чернит', marble: 'Средиземноморский Мрамор',
  });
  assert.equal(PRODUCTS.pro.defaultColor, 'emerald');
  assert.equal(colorAvailable('pro', '10/256', 'marble'), false);
  assert.equal(colorAvailable('pro', '16/512', 'marble'), true);
  assert.equal(colorAvailable('pro', '10/256', 'chernit'), true);
});

test('getPrice учитывает наценку за мрамор', () => {
  assert.deepEqual(getPrice('pro', '16/512', 'emerald'), { usd: 879, eur: 999 });
  assert.deepEqual(getPrice('pro', '16/512', 'marble'), { usd: 1029, eur: 1169 });
  assert.deepEqual(getPrice('pro', '20/1024', 'marble'), { usd: 1199, eur: 1359 });
  assert.equal(getPrice('pro', '10/256', 'marble'), null);
  assert.deepEqual(getPrice('0x0', '8/128', 'red'), { usd: 449, eur: 539 });
});

test('сравнение: цены совпадают с конфигурациями', async () => {
  const { COMPARE, COMPARE_MODELS } = await import('../../js/data/products.js');
  const n = COMPARE_MODELS.length;
  const usd = COMPARE.find((r) => r[2 + n] === 'price');
  const eur = COMPARE.find((r) => r[1] === 'Европа');
  COMPARE_MODELS.forEach((id, i) => {
    if (PRODUCTS[id].discontinued) return;
    assert.equal(usd[2 + i], `от $${PRODUCTS[id].configs[0].usd}`);
    // евро настоящие только у тех, кто уже продаётся в Европе
    assert.equal(eur[2 + i], `от €${PRODUCTS[id].configs[0].eur} · ${PRODUCTS[id].eu ? 'в продаже' : 'скоро'}`);
  });
  for (const r of COMPARE) assert.ok(r.length >= 2 + n && r.slice(0, 2 + n).every((x) => typeof x === 'string' && x.length));
});

test('в продаже шесть моделей OY: весной 2031-го сняты 0X0, 0X2 Essential и вся линейка 0X1, зимой вышел 0X Butterfly, весной 2032-го — 0X4Q, а 0X2Q снят, осенью — 0X4, а 0X2 снят, весной 2033-го — 0X5 и 0X5 Essential, а 0X4 и 0X3 Essential сняты, в марте 2034-го — 0X5 Pro, а 0X2 Pro и Nova сняты, в августе — 0X5 Butterfly, а 0X Butterfly снят, в марте 2035-го — 0X5 Halo, и никто не снят, в апреле 2036-го — 0X6, а 0X5 снят, в сентябре — 0X6 Essential, а 0X5 Essential снят, в октябре — 0X6 Plus, и никто не снят, в декабре — 0X6 Ultra, а Moth 2, 0X5 Pro и 0X5 Butterfly сняты, и 0X6Q, а 0X4Q снят', async () => {
  const { ON_SALE } = await import('../../js/data/products.js');
  for (const id of ['0x0', '0x2e', '0x1e', '0x1', '0x1q', '0x1pro', 'pro', 'moth', '0x2q', '0x2', '0x4', '0x3e', '0x2pro', 'nova', 'butterfly', '0x5', '0x5e', '0x6e', '0x6', 'moth2', '0x5pro', '0x5butterfly', '0x4q']) {
    assert.equal(PRODUCTS[id].discontinued, true, id);
    assert.equal(PRODUCTS[id].tag, 'Снят с продажи', id);
    assert.ok(!PRODUCTS[id].returned, id);
  }
  // 0X010 к десятилетию OY: в меню и на витрине с конца 2036-го, выйдет в конце 2037-го
  assert.deepEqual(ON_SALE, ['0x7e', '0x010', '0x7', '0x6q', '0x7plus', '0x6plus', '0x7l1', '0x6ultra', '0x5halo']);
});

test('у снятых моделей есть преемник в продаже', () => {
  assert.deepEqual(
    Object.values(PRODUCTS).filter((p) => p.discontinued).map((p) => [p.id, p.successor]),
    [['0x1e', '0x7e'], ['0x2e', '0x7e'], ['0x3e', '0x7e'], ['0x5e', '0x7e'], ['0x6e', '0x7e'], ['0x0', '0x7e'], ['0x2', '0x7'], ['moth', '0x6ultra'], ['moth2', '0x6ultra'], ['0x2q', '0x6q'], ['0x2pro', '0x6ultra'], ['nova', '0x6ultra'], ['0x4q', '0x6q'], ['0x4', '0x7'], ['0x5', '0x7'], ['0x6', '0x7'], ['0x5pro', '0x6ultra'], ['butterfly', '0x6ultra'], ['0x5butterfly', '0x6ultra'], ['0x1', '0x7'], ['0x1q', '0x6q'], ['0x1pro', '0x6ultra'], ['pro', '0x6ultra']],
  );
  for (const p of Object.values(PRODUCTS)) if (p.successor) assert.ok(!PRODUCTS[p.successor].discontinued);
});

test('лестница цен: модели в продаже идут по возрастанию, 0X3 Essential заканчивался дешевле 0X2, 0X5 и 0X6 Essential дешевле 0X4Q', async () => {
  const { ON_SALE } = await import('../../js/data/products.js');
  const from = ON_SALE.map((id) => PRODUCTS[id].configs[0].usd);
  assert.deepEqual(from, [...from].sort((a, b) => a - b));
  assert.ok(PRODUCTS['0x3e'].configs.at(-1).usd < PRODUCTS['0x2'].configs[0].usd);
  assert.ok(PRODUCTS['0x5e'].configs.at(-1).usd < PRODUCTS['0x4q'].configs[0].usd);
  assert.ok(PRODUCTS['0x6e'].configs.at(-1).usd < PRODUCTS['0x4q'].configs[0].usd);
});

test('цены и цвета 0X2: память 11, 17, 21', () => {
  assert.deepEqual(
    PRODUCTS['0x2'].configs.map((c) => [c.id, c.usd, c.eur]),
    [['11/256', 579, 669], ['17/512', 679, 779], ['21/1024', 829, 949]],
  );
  assert.deepEqual(PRODUCTS['0x2'].colors, { honey: 'Медовый', leaf: 'Листовой Зелёный', blossom: 'Цветочный Розовый' });
  assert.equal(PRODUCTS['0x2'].defaultColor, 'honey');
});

test('цены и цвета 0X2Q', () => {
  assert.deepEqual(
    PRODUCTS['0x2q'].configs.map((c) => [c.id, c.usd, c.eur]),
    [['17/512', 799, 919], ['21/1024', 949, 1079]],
  );
  assert.deepEqual(PRODUCTS['0x2q'].colors, { sand: 'Песочный Белый', tesseract: 'Тессеракт' });
  assert.deepEqual(getPrice('0x2q', '21/1024', 'sand'), { usd: 949, eur: 1079 });
});

test('сравнение: цвета совпадают с моделями', async () => {
  const { COMPARE, COMPARE_MODELS } = await import('../../js/data/products.js');
  const row = COMPARE.find((r) => r[1] === 'Цвета');
  COMPARE_MODELS.forEach((id, i) => assert.equal(row[2 + i], Object.values(PRODUCTS[id].colors).join(', '), id));
});

test('цены и цвета 0X1 Essential', () => {
  assert.deepEqual(
    PRODUCTS['0x1e'].configs.map((c) => [c.id, c.usd, c.eur]),
    [['8/128', 349, 419], ['8/256', 399, 469]],
  );
  assert.deepEqual(PRODUCTS['0x1e'].colors, { mint: 'Мята', sand: 'Песок', coal: 'Уголь' });
  assert.equal(PRODUCTS['0x1e'].defaultColor, 'mint');
});

test('0X2 Essential: от $399, один цвет — «Красный Маяк»', () => {
  assert.deepEqual(
    PRODUCTS['0x2e'].configs.map((c) => [c.id, c.usd, c.eur]),
    [['8/128', 399, 479], ['8/256', 449, 529]],
  );
  assert.deepEqual(PRODUCTS['0x2e'].colors, { beacon: 'Красный Маяк' });
  assert.equal(PRODUCTS['0x2e'].defaultColor, 'beacon');
  // встаёт между 0X1 Essential и 0X0
  assert.ok(PRODUCTS['0x1e'].configs[0].usd < 399 && 399 < PRODUCTS['0x0'].configs[0].usd);
});

test('0X2 Pro: 17, 21, 29 ГБ от $889, четыре цвета, первый OY в Европе', () => {
  assert.deepEqual(
    PRODUCTS['0x2pro'].configs.map((c) => [c.id, c.usd, c.eur]),
    [['17/512', 889, 1019], ['21/1024', 1039, 1189], ['29/2048', 1289, 1469]],
  );
  assert.deepEqual(PRODUCTS['0x2pro'].colors, { sky: 'Парижское Небо', peach: 'Персик', provence: 'Прованс', maple: 'Канадский Клён' });
  assert.equal(PRODUCTS['0x2pro'].defaultColor, 'sky');
  // дешевле предшественника
  assert.ok(PRODUCTS['0x2pro'].configs[0].usd < PRODUCTS['0x1pro'].configs[0].usd);
  assert.deepEqual(Object.values(PRODUCTS).filter((p) => p.eu).map((p) => p.id), ['0x3e', '0x5e', '0x6e', '0x7e', '0x010', 'moth', 'moth2', '0x2pro', 'nova', '0x4q', '0x6q', '0x4', '0x5', '0x6', '0x7', '0x7plus', '0x7l1', '0x6plus', '0x5pro', 'butterfly', '0x5butterfly', '0x6ultra', '0x5halo', '0x6texas']);
});

test('цены и цвета 0X1 Pro', () => {
  assert.deepEqual(
    PRODUCTS['0x1pro'].configs.map((c) => [c.id, c.usd, c.eur]),
    [['12/256', 899, 1029], ['16/512', 999, 1139], ['24/1024', 1199, 1359]],
  );
  assert.deepEqual(PRODUCTS['0x1pro'].colors, { obsidian: 'Обсидиан', titan: 'Титан', cobalt: 'Кобальт' });
  assert.equal(PRODUCTS['0x1pro'].defaultColor, 'obsidian');
  assert.deepEqual(getPrice('0x1pro', '24/1024', 'cobalt'), { usd: 1199, eur: 1359 });
});

test('цены и цвета 0X1', () => {
  assert.deepEqual(
    PRODUCTS['0x1'].configs.map((c) => [c.id, c.usd, c.eur]),
    [['8/256', 499, 589], ['12/256', 549, 639], ['12/512', 629, 719]],
  );
  assert.deepEqual(PRODUCTS['0x1'].colors, { violet: 'Фиалка', polar: 'Полярная Ночь', concrete: 'Бетон' });
  assert.equal(PRODUCTS['0x1'].defaultColor, 'violet');
  assert.deepEqual(getPrice('0x1', '12/512', 'concrete'), { usd: 629, eur: 719 });
});

test('цены и цвета 0X1Q', () => {
  assert.deepEqual(
    PRODUCTS['0x1q'].configs.map((c) => [c.id, c.usd, c.eur]),
    [['16/256', 719, 829], ['20/512', 849, 969]],
  );
  assert.deepEqual(PRODUCTS['0x1q'].colors, { wave: 'Морская Волна', moon: 'Лунный Камень', graphite: 'Графит' });
  assert.equal(PRODUCTS['0x1q'].defaultColor, 'wave');
  assert.deepEqual(getPrice('0x1q', '20/512', 'graphite'), { usd: 849, eur: 969 });
});

test('0X Moth: от $699, шесть цветов, между 0X2 и 0X2Q, продаётся в Европе', () => {
  assert.deepEqual(
    PRODUCTS.moth.configs.map((c) => [c.id, c.usd, c.eur]),
    [['12/256', 699, 799], ['12/512', 799, 909]],
  );
  assert.deepEqual(PRODUCTS.moth.colors, { yellow: 'Жёлтый', red: 'Красный', pink: 'Розовый', apple: 'Яблочный', blue: 'Синий', cloud: 'Облачный' });
  assert.equal(PRODUCTS.moth.defaultColor, 'yellow');
  assert.equal(PRODUCTS.moth.eu, true);
  assert.deepEqual(Object.keys(PRODUCTS.moth.swatches), Object.keys(PRODUCTS.moth.colors));
  assert.ok(PRODUCTS['0x2'].configs[0].usd < 699 && 699 < PRODUCTS['0x2q'].configs[0].usd);
});

test('сравнение: у Moth — Argon 1, MSC, раскладушка и внешний экран', async () => {
  const { COMPARE, COMPARE_MODELS } = await import('../../js/data/products.js');
  const i = 2 + COMPARE_MODELS.indexOf('moth');
  const get = (label) => COMPARE.find((r) => r[1] === label);
  assert.match(get('Процессор')[i], /^Argon 1/);
  assert.match(get('Чип безопасности')[i], /^MSC/);
  assert.match(get('Модем')[i], /^NC3/);
  assert.match(get('Форма')[i], /Раскладушка/);
  assert.match(get('Внешний экран')[i], /«Крыло»/);
  assert.match(get('Система')[i], /OY OS 4/);
  // у Moth 2 — Argon 2 Semi, тот же MSC и тоже «Крыло»
  const j = 2 + COMPARE_MODELS.indexOf('moth2');
  assert.match(get('Процессор')[j], /^Argon 2 Semi/);
  assert.match(get('Чип безопасности')[j], /^MSC/);
  assert.match(get('Внешний экран')[j], /«Крыло»/);
  // у Butterfly — книжка и внешний экран на всю крышку
  const b = 2 + COMPARE_MODELS.indexOf('butterfly');
  assert.match(get('Форма')[b], /^Книжка/);
  assert.match(get('Внешний экран')[b], /^5,6"/);
  // у 0X5 Pro второй экран — E Ink на спинке, но сам он моноблок
  const pr = 2 + COMPARE_MODELS.indexOf('0x5pro');
  assert.match(get('Внешний экран')[pr], /^Цветной E Ink 4,6″/);
  // у 0X5 Butterfly — вторая книжка, снаружи 6,1″ без «пилюли»
  const b5 = 2 + COMPARE_MODELS.indexOf('0x5butterfly');
  assert.match(get('Форма')[b5], /^Книжка, второе поколение/);
  assert.match(get('Внешний экран')[b5], /^6,1"/);
  // у 0X6 Ultra — третья книжка: снаружи 6,4″, а на спинке ещё и E Ink
  const u6 = 2 + COMPARE_MODELS.indexOf('0x6ultra');
  assert.match(get('Форма')[u6], /^Книжка, третье поколение/);
  assert.match(get('Внешний экран')[u6], /^6,4".*E Ink/);
  // у остальных — моноблок и без внешнего экрана
  COMPARE_MODELS.forEach((id, k) => {
    if (id === 'moth' || id === 'moth2' || id === 'butterfly' || id === '0x5butterfly' || id === '0x6ultra' || id === '0x5halo') return;
    assert.equal(get('Форма')[2 + k], 'Моноблок', id);
    if (id !== '0x5pro' && id !== '0x6q') assert.equal(get('Внешний экран')[2 + k], '—', id);
  });
});

test('0X Nova: был от $999 / €1149, один цвет «Сверхновая»; снят в марте 2034-го, теперь преемник — 0X6 Ultra', async () => {
  const { COMPARE, COMPARE_MODELS, SHORT_NAMES } = await import('../../js/data/products.js');
  const nova = PRODUCTS.nova;
  assert.deepEqual(nova.configs.map((c) => [c.id, c.usd, c.eur]), [['16/512', 999, 1149], ['16/1024', 1149, 1319]]);
  assert.deepEqual(nova.colors, { supernova: 'Сверхновая' });
  assert.equal(nova.defaultColor, 'supernova');
  assert.equal(nova.eu, true);
  assert.ok(nova.discontinued && nova.successor === '0x6ultra');
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('nova') + 1], '0x5pro');
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('0x5pro') + 1], '0x7l1');
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('0x7l1') + 1], 'butterfly');
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('butterfly') + 1], '0x6ultra');
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('0x6ultra') + 1], '0x5butterfly');
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('0x5butterfly') + 1], '0x5halo');
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('0x5halo') + 1], 'pro');
  assert.equal(SHORT_NAMES.nova, 'Nova');
  const i = 2 + COMPARE_MODELS.indexOf('nova');
  const get = (label) => COMPARE.find((r) => r[1] === label);
  assert.match(get('Процессор')[i], /^Argon 1 Nova/);
  assert.match(get('Чип безопасности')[i], /^Citadel 4 Plus/);
  assert.match(get('Всего')[i], /пять сзади/);
  assert.match(get('3,5 мм · USB-C')[i], /^Нет/);
  assert.match(get('Система')[i], /игры заблокированы/);
  // монохромная — только у Nova; стилус — у Nova, 0X5 Pro, Butterfly и 0X6 Ultra; датчики камеры — ещё и у 0X5 Butterfly и 0X5 Halo
  const bf = 2 + COMPARE_MODELS.indexOf('butterfly');
  const pr = 2 + COMPARE_MODELS.indexOf('0x5pro');
  const b5 = 2 + COMPARE_MODELS.indexOf('0x5butterfly');
  const h5 = 2 + COMPARE_MODELS.indexOf('0x5halo');
  const u6 = 2 + COMPARE_MODELS.indexOf('0x6ultra');
  const x7 = 2 + COMPARE_MODELS.indexOf('0x7');
  for (const [name, who] of [['Монохромная', [i]], ['Стилус', [i, pr, bf, u6]], ['Датчики камеры', [i, pr, bf, b5, h5, u6, x7, 2 + COMPARE_MODELS.indexOf('0x7plus')]]]) {
    get(name).slice(2, 2 + COMPARE_MODELS.length).forEach((v, k) => assert.equal(v !== '—', who.includes(k + 2), `${name}: ${COMPARE_MODELS[k]}`));
  }
});

test('правило: плашка «Новинка» — только на одном, последнем вышедшем смартфоне (0X7 Plus)', () => {
  const newest = Object.values(PRODUCTS).filter((p) => p.tag === 'Новинка').map((p) => p.id);
  assert.equal(newest.length, 1, 'плашка «Новинка» должна быть ровно на одном смартфоне');
  assert.deepEqual(newest, ['0x7plus']);
});

test('0X3 Essential: реверанс 0X0 — четыре kill switch и фонарь на 5000 м, Cesium 1, пять цветов без красного, был от $399 / €469; снят весной 2033-го; линейку продолжает 0X7 Essential', async () => {
  const { COMPARE, COMPARE_MODELS, SHORT_NAMES } = await import('../../js/data/products.js');
  const p = PRODUCTS['0x3e'];
  assert.deepEqual(p.configs.map((c) => [c.id, c.usd, c.eur]), [['8/128', 399, 469], ['8/256', 449, 519], ['12/256', 499, 579]]);
  assert.deepEqual(p.colors, { radium: 'Радиевый', mustard: 'Горчичный', rocky: 'Скалистый', iberian: 'Иберийский', penguin: 'Пингвиний' });
  assert.ok(!Object.values(p.colors).some((c) => /красн/i.test(c)), 'легендарного красного больше нет');
  assert.ok(p.eu && p.cn);
  assert.ok(p.discontinued && p.successor === '0x7e' && p.tag === 'Снят с продажи');
  assert.equal(SHORT_NAMES['0x3e'], '0X3 Essential');
  const i = 2 + COMPARE_MODELS.indexOf('0x3e');
  const get = (label) => COMPARE.find((r) => r[1] === label)[i];
  assert.match(get('Процессор'), /^Cesium 1/);
  assert.match(get('Чип безопасности'), /^Palladium 1.*кристалле Cesium 1/);
  assert.match(get('Аппаратное отключение'), /^4 kill switch/);
  assert.match(get('Сигнальный фонарь'), /5000 м/);
  assert.match(get('Шторка камер'), /^—/);
  assert.match(get('Всего'), /две сзади/);
  assert.match(get('Система'), /^OY OS 4\.5/);
  assert.equal(get('Цвета'), Object.values(p.colors).join(', '));
});

test('0X Moth 2: от $749 / €849, двенадцать цветов, Китай с первого дня, обещаний «без Google» нет', async () => {
  const { COMPARE, COMPARE_MODELS } = await import('../../js/data/products.js');
  const m = PRODUCTS.moth2;
  assert.deepEqual(m.configs.map((c) => [c.id, c.usd, c.eur]), [['12/256', 749, 849], ['12/512', 849, 959]]);
  assert.equal(Object.keys(m.colors).length, 12);
  for (const id of Object.keys(PRODUCTS.moth.colors)) assert.ok(m.colors[id], id);
  assert.ok(m.eu && m.cn);
  const i = 2 + COMPARE_MODELS.indexOf('moth2');
  const get = (label) => COMPARE.find((r) => r[1] === label)[i];
  assert.equal(get('Защита'), 'IP67');
  assert.match(get('Частота'), /144/);
  assert.match(get('Аккумулятор'), /^5100/);
  assert.match(get('Охлаждение'), /Испарительная/);
  const html = readFileSync(new URL('../../moth2/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /Без Google|без обязательного аккаунта/);
  assert.match(html, /data-product="moth2"/);
});

test('юаней больше нет: в Китае цены назначает XZF; eXtream Y1 продан XZF и пропал из данных', async () => {
  const { COMPARE, COMPARE_MODELS, SHORT_NAMES, ON_SALE } = await import('../../js/data/products.js');
  for (const p of Object.values(PRODUCTS)) for (const c of p.configs) assert.equal(c.cny, undefined, `${p.id} ${c.id}`);
  assert.deepEqual(Object.keys(getPrice('moth', '12/512', 'red')), ['usd', 'eur']);
  assert.ok(!COMPARE.some((r) => r.some((v) => String(v).includes('¥'))), '¥ в сравнении');
  assert.ok(!COMPARE.some((r) => r[0] === 'Цена' && r[1] === 'Китай'));
  assert.equal(PRODUCTS.y1, undefined);
  assert.ok(!COMPARE_MODELS.includes('y1') && !ON_SALE.includes('y1') && !SHORT_NAMES.y1);
  assert.ok(!Object.values(PRODUCTS).some((p) => p.brand || /extream/i.test(p.href)));
  // строки, которые были только у Y1, ушли вместе с ним
  for (const name of ['Вентиляторы', 'Курки']) assert.ok(!COMPARE.some((r) => r[1] === name), name);
  for (const r of COMPARE) assert.equal(r.length, 2 + COMPARE_MODELS.length + (r.length > 2 + COMPARE_MODELS.length ? 1 : 0), r[1]);
});

test('0X Butterfly: четыре версии памяти до 2 ТБ, пять цветов во главе с «Сигнальным Красным», Евросоюз да, Китай нет; снят в августе 2034-го, теперь преемник — 0X6 Ultra', () => {
  const p = PRODUCTS.butterfly;
  assert.ok(p.discontinued && p.successor === '0x6ultra');
  assert.deepEqual(p.configs.map((c) => [c.id, c.usd, c.eur]), [['12/256', 1599, 1799], ['16/512', 1799, 1999], ['16/1024', 1999, 2199], ['24/2048', 2399, 2599]]);
  assert.deepEqual(Object.keys(p.colors), ['signal', 'morpho', 'swallowtail', 'cabbage', 'admiral']);
  // главный цвет OY — лицо модели
  assert.equal(p.defaultColor, 'signal');
  assert.equal(p.colors.signal, PRODUCTS['0x0'].colors.red);
  assert.equal(p.eu, true);
  assert.ok(!p.cn, 'в Китае телефоны OY продаёт XZF');
});

test('0X4Q: дешевле 0X2Q, три версии памяти, четыре парижских цвета, Европа да, Китай нет', async () => {
  const { COMPARE, COMPARE_MODELS, SHORT_NAMES } = await import('../../js/data/products.js');
  const p = PRODUCTS['0x4q'];
  assert.deepEqual(p.configs.map((c) => [c.id, c.usd, c.eur]), [['12/256', 649, 749], ['12/512', 729, 829], ['16/1024', 849, 969]]);
  assert.ok(p.configs[0].usd < PRODUCTS['0x2q'].configs[0].usd, 'дешевле 0X2Q');
  assert.deepEqual(p.colors, { tuile: 'Черепица', seine: 'Сена', calcaire: 'Известняк', ardoise: 'Сланец' });
  assert.equal(p.defaultColor, 'tuile');
  assert.deepEqual(Object.keys(p.swatches), Object.keys(p.colors));
  assert.ok(p.eu && !p.cn);
  assert.equal(SHORT_NAMES['0x4q'], '0X4Q');
  // по цене — между 0X2 и Moth
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('0x7') + 1], '0x4q');
  const i = 2 + COMPARE_MODELS.indexOf('0x4q');
  const get = (label) => COMPARE.find((r) => r[1] === label)[i];
  assert.match(get('Процессор'), /GP20 Slim.*Snapdragon 8 Gen 5/);
  assert.match(get('Чип безопасности'), /^Tesseract 5/);
  assert.match(get('Модем'), /^NC4/);
  assert.match(get('Система'), /^CamelOS 2\.5/);
  assert.match(get('Сменные модули'), /«Шторка», «Ночь», «Тепло 2», «Луч 2»/);
  assert.match(get('Загрузчик'), /Открывается/);
  assert.equal(get('Форма'), 'Моноблок');
});

test('0X4: самый тонкий OY — 5,75 мм и 170 г, полный GP20, Citadel 6 Slim, две камеры, четыре цвета; снят весной 2033-го; преемник был 0X5, теперь — 0X6', async () => {
  const { COMPARE, COMPARE_MODELS, SHORT_NAMES } = await import('../../js/data/products.js');
  const p = PRODUCTS['0x4'];
  assert.deepEqual(p.configs.map((c) => [c.id, c.usd, c.eur]), [['12/256', 799, 899], ['12/512', 899, 999], ['16/1024', 1049, 1169]]);
  assert.deepEqual(p.colors, { grifel: 'Грифель', list: 'Лист', folga: 'Фольга', nast: 'Наст' });
  assert.equal(p.defaultColor, 'grifel');
  assert.deepEqual(Object.keys(p.swatches), Object.keys(p.colors));
  assert.ok(p.eu && !p.cn);
  assert.ok(p.discontinued && p.successor === '0x7');
  assert.equal(SHORT_NAMES['0x4'], '0X4');
  // по цене — между Moth 2 и снятым 0X2Q
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('moth2') + 1], '0x4');
  const i = 2 + COMPARE_MODELS.indexOf('0x4');
  const get = (label) => COMPARE.find((r) => r[1] === label)[i];
  assert.match(get('Толщина · вес'), /^5,75 мм.*170 г/);
  assert.match(COMPARE[0][i], /^Снят с продажи \(был от \$799\)/);
  assert.match(get('Выход'), /снят с продажи весной 2033/);
  assert.match(get('Аккумулятор'), /^4000 мАч/);
  assert.match(get('Процессор'), /^Fyr GP20 — полный/);
  assert.match(get('Чип безопасности'), /^Citadel 6 Slim/);
  assert.match(get('Всего'), /две сзади/);
  assert.match(get('Основная'), /^200 МП.*4× оптического качества/);
  assert.match(get('Сверхширокоугольная'), /макро/);
  assert.match(get('Аппаратное отключение'), /«Рубильник»/);
  assert.equal(get('Форма'), 'Моноблок');
  // тоньше любого моноблока OY
  const thick = COMPARE.find((r) => r[1] === 'Толщина · вес');
  const form = COMPARE.find((r) => r[1] === 'Форма');
  COMPARE_MODELS.forEach((id, k) => {
    if (id === '0x4' || id === '0x7l1' || /Раскладушка|Книжка|Складывается/.test(form[2 + k])) return;
    assert.ok(parseFloat(thick[2 + k].replace(',', '.')) > 5.75, id);
  });
});

test('0X5: два сердца — OY Vitals на двух GP30 Duo, FIG Four, Tesseract 5, три камеры сзади, 6,1 мм; ОЗУ «Мир» + «Дом»; снят в апреле 2036-го, преемник — 0X6', async () => {
  const { COMPARE, COMPARE_MODELS, SHORT_NAMES } = await import('../../js/data/products.js');
  const p = PRODUCTS['0x5'];
  assert.equal(p.tag, 'Снят с продажи');
  assert.ok(p.discontinued && p.successor === '0x7' && p.eu && !p.cn);
  assert.deepEqual(p.configs.map((c) => [c.id, c.usd, c.eur]), [['16/256', 849, 949], ['16/512', 949, 1049], ['24/1024', 1149, 1249]]);
  assert.deepEqual(p.colors, { puls: 'Пульс', night: 'Ночная смена', phosphor: 'Фосфор', coat: 'Халат' });
  assert.equal(p.defaultColor, 'puls');
  assert.deepEqual(Object.keys(p.swatches), Object.keys(p.colors));
  assert.equal(SHORT_NAMES['0x5'], '0X5');
  // по цене — между снятыми 0X4/0X2Q ($799) и 0X2 Pro ($889)
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('0x5') - 1], '0x2q');
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('0x5') + 1], '0x2pro');
  const i = 2 + COMPARE_MODELS.indexOf('0x5');
  const get = (label) => COMPARE.find((r) => r[1] === label)[i];
  assert.equal(COMPARE[0][i], 'Снят с продажи (был от $849)');
  assert.match(COMPARE[1][i], /^Снят с продажи \(был от €949\)/);
  assert.match(get('Выход'), /снят с продажи в апреле 2036/);
  assert.match(get('Толщина · вес'), /^6,1 мм.*179 г/);
  assert.match(get('Процессор'), /^OY Vitals: два процессора Fyr GP30 Duo.*FIG Four/);
  assert.match(get('Чип безопасности'), /^Tesseract 5/);
  assert.match(get('Всего'), /три сзади/);
  assert.match(get('Телевик'), /перископ.*5×/);
  assert.match(get('Модем'), /только на «Мире»/);
  assert.match(get('Аппаратное отключение'), /«Только Дом»/);
  for (const r of COMPARE) assert.ok(r[i] && r[i].length, `пусто: ${r[1]}`);
});

test('0X5 Essential: из одного куска — цельный алюминий, «Резонанс» 6,78 МГц сквозь металл, Cesium 5 и Palladium 5, две камеры, был от $509; снят в сентябре 2036-го, преемник — 0X7 Essential', async () => {
  const { COMPARE, COMPARE_MODELS, SHORT_NAMES, ON_SALE } = await import('../../js/data/products.js');
  const p = PRODUCTS['0x5e'];
  assert.equal(p.tag, 'Снят с продажи');
  assert.ok(p.discontinued && p.successor === '0x7e' && p.eu && !p.cn);
  assert.deepEqual(p.configs.map((c) => [c.id, c.usd, c.eur]), [['8/128', 509, 599], ['8/256', 559, 649], ['12/256', 609, 709]]);
  assert.equal(0x1FD, 509);
  assert.deepEqual(p.colors, { blank: 'Заготовка', anod: 'Анод', chips: 'Стружка', signal: 'Сигнальный', lacquer: 'Чёрный лак' });
  assert.equal(p.defaultColor, 'blank');
  assert.deepEqual(Object.keys(p.swatches), Object.keys(p.colors));
  assert.equal(SHORT_NAMES['0x5e'], '0X5 Essential');
  // по цене — между снятым 0X1 ($499) и преемником 0X6 Essential
  assert.ok(!ON_SALE.includes('0x5e'));
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('0x5e') - 1], '0x1');
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('0x5e') + 1], '0x6e');
  const i = 2 + COMPARE_MODELS.indexOf('0x5e');
  const get = (label) => COMPARE.find((r) => r[1] === label)[i];
  assert.equal(COMPARE[0][i], 'Снят с продажи (был от $509)');
  assert.match(get('Процессор'), /^Cesium 5/);
  assert.match(get('Чип безопасности'), /^Palladium 5.*«Пломба»/);
  assert.match(get('Беспроводная зарядка'), /6,78 МГц.*сквозь цельный алюминий/);
  assert.match(get('Материалы'), /^Цельный кусок алюминия/);
  assert.match(get('Всего'), /две сзади/);
  assert.match(get('Телевик'), /2×/);
  assert.match(get('Биометрия'), /^Отпечаток в кнопке питания/);
  assert.match(get('3,5 мм · USB-C'), /^Есть/);
  assert.match(get('Сигнальный фонарь'), /5000 м/);
  assert.equal(get('Цвета'), Object.values(p.colors).join(', '));
  for (const r of COMPARE) assert.ok(r[i] && r[i].length, `пусто: ${r[1]}`);
});

test('0X5 Pro: смотрит в оба — CPix 3 на магнитах и пьезо, сетчатка, шайба выезжает на 20 мм, E Ink на спинке, гибкий GP30 Pro, Love Gen 5, 0Pen 2; был от $1149, снят в декабре 2036-го', async () => {
  const { COMPARE, COMPARE_MODELS, SHORT_NAMES, ON_SALE } = await import('../../js/data/products.js');
  const p = PRODUCTS['0x5pro'];
  assert.equal(p.tag, 'Снят с продажи');
  assert.ok(p.discontinued && p.successor === '0x6ultra' && p.eu && !p.cn);
  assert.deepEqual(p.configs.map((c) => [c.id, c.usd, c.eur]), [['16/512', 1149, 1299], ['24/1024', 1299, 1449], ['32/2048', 1599, 1799]]);
  assert.deepEqual([0x47D, 0x513, 0x63F], [1149, 1299, 1599]);
  assert.deepEqual(p.colors, { iris: 'Радужка', ink: 'Чернила', paper: 'Бумага', retina: 'Сетчатка', amber: 'Янтарь' });
  assert.equal(p.defaultColor, 'iris');
  assert.deepEqual(Object.keys(p.swatches), Object.keys(p.colors));
  assert.equal(SHORT_NAMES['0x5pro'], '0X5 Pro');
  assert.ok(!ON_SALE.includes('0x5pro') && !ON_SALE.includes('0x2pro') && !ON_SALE.includes('nova'));
  // по цене — между снятой Nova ($999) и Butterfly ($1599)
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('0x5pro') - 1], 'nova');
  const i = 2 + COMPARE_MODELS.indexOf('0x5pro');
  const get = (label) => COMPARE.find((r) => r[1] === label)[i];
  assert.equal(COMPARE[0][i], 'Снят с продажи (был от $1149)');
  assert.match(get('Процессор'), /^Fyr GP30 Pro — один гибкий кристалл 25 мкм/);
  assert.match(get('Чип безопасности'), /^Love Gen 5/);
  assert.match(get('Шторка камер'), /CPix 3 на магнитах и пьезоэлементах/);
  assert.match(get('Телевик'), /3–20×.*20 мм/);
  assert.match(get('Внешний экран'), /E Ink/);
  assert.match(get('Стилус'), /0Pen 2 в комплекте/);
  assert.match(get('Частота'), /^0,1–180 Гц$/);
  assert.match(get('Биометрия'), /^Сканер сетчатки/);
  assert.match(get('Охлаждение'), /^Трёхслойная/);
  assert.equal(get('Цвета'), Object.values(p.colors).join(', '));
  for (const r of COMPARE) assert.ok(r[i] && r[i].length, `пусто: ${r[1]}`);
});

test('0X5 Butterfly: новая игра+ — GP30 Ultra, FIG FourNV с NVIDIA, CamelOS 3.1 с .exe, «Имаго», два сканера сетчатки, «Затмение», Love Gen 5 Semi; был от $1999, снят в декабре 2036-го', async () => {
  const { COMPARE, COMPARE_MODELS, SHORT_NAMES, ON_SALE } = await import('../../js/data/products.js');
  const p = PRODUCTS['0x5butterfly'];
  assert.equal(p.tag, 'Снят с продажи');
  assert.ok(p.discontinued && p.successor === '0x6ultra' && p.eu && !p.cn);
  assert.deepEqual(p.configs.map((c) => [c.id, c.usd, c.eur]), [['16/512', 1999, 2199], ['24/1024', 2199, 2399], ['32/2048', 2599, 2799]]);
  assert.deepEqual([0x7CF, 0x897, 0xA27], [1999, 2199, 2599]);
  assert.deepEqual(p.colors, { peacock: 'Павлиний глаз', blue: 'Голубянка', brimstone: 'Лимонница', mourning: 'Траурница', pearl: 'Перламутровка' });
  assert.equal(p.defaultColor, 'peacock');
  assert.deepEqual(Object.keys(p.swatches), Object.keys(p.colors));
  assert.equal(SHORT_NAMES['0x5butterfly'], '0X5 Butterfly');
  assert.ok(!ON_SALE.includes('0x5butterfly') && !ON_SALE.includes('butterfly'));
  // по цене — после 0X6 Ultra ($1799), который его сменил и стоит дешевле
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('0x5butterfly') - 1], '0x6ultra');
  const i = 2 + COMPARE_MODELS.indexOf('0x5butterfly');
  const get = (label) => COMPARE.find((r) => r[1] === label)[i];
  assert.equal(COMPARE[0][i], 'Снят с продажи (был от $1999)');
  assert.match(get('Процессор'), /^Fyr GP30 Ultra.*FIG FourNV вместе с NVIDIA: RTX и DLSS/);
  assert.match(get('Чип безопасности'), /^Love Gen 5 Semi/);
  assert.match(get('Шторка камер'), /^«Затмение»: электрохромный/);
  assert.match(get('Фронтальные'), /50 МП снаружи и 50 МП внутри/);
  assert.match(get('Всего'), /третья фронталка ушла/);
  assert.match(get('Биометрия'), /^Два сканера сетчатки/);
  assert.match(get('Система'), /^CamelOS 3\.1.*\.exe/);
  assert.match(get('Выход'), /^Август 2034/);
  assert.equal(get('Цвета'), Object.values(p.colors).join(', '));
  for (const r of COMPARE) assert.ok(r[i] && r[i].length, `пусто: ${r[1]}`);
  // у первого Butterfly — «был от»
  const bf = 2 + COMPARE_MODELS.indexOf('butterfly');
  assert.equal(COMPARE[0][bf], 'Снят с продажи (был от $1599)');
});

test('0X5 Halo: со всех сторон — складывается наружу, экран на сгибе и гранях, металл только снизу, GP35 Ultra, CamelOS 3.5, без фронтальной камеры; от $3999', async () => {
  const { COMPARE, COMPARE_MODELS, SHORT_NAMES, ON_SALE } = await import('../../js/data/products.js');
  const p = PRODUCTS['0x5halo'];
  assert.ok(!p.tag, '«Новинка» перешла к 0X6 Texas');
  assert.ok(!p.discontinued && p.eu && !p.cn && !p.successor);
  assert.deepEqual(p.configs.map((c) => [c.id, c.usd, c.eur]), [['16/512', 3999, 4399], ['24/1024', 4299, 4699], ['32/2048', 4799, 5199]]);
  assert.deepEqual([0xF9F, 0x10CB, 0x12BF], [3999, 4299, 4799]);
  assert.deepEqual(p.colors, { noon: 'Полдень', dusk: 'Сумерки', corona: 'Корона', newmoon: 'Новолуние' });
  assert.equal(p.defaultColor, 'noon');
  assert.deepEqual(Object.keys(p.swatches), Object.keys(p.colors));
  assert.equal(SHORT_NAMES['0x5halo'], '0X5 Halo');
  // новая линия: ничего не сняла; 0X5 Butterfly продавался рядом до декабря 2036-го. Halo — самый дорогой OY в продаже
  assert.ok(ON_SALE.includes('0x5halo') && !ON_SALE.includes('0x5butterfly'));
  assert.ok(!Object.values(PRODUCTS).some((x) => x.successor === '0x5halo'));
  assert.ok(ON_SALE.every((id) => PRODUCTS[id].configs[0].usd <= p.configs[0].usd));
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('0x5halo') - 1], '0x5butterfly');
  const i = 2 + COMPARE_MODELS.indexOf('0x5halo');
  const get = (label) => COMPARE.find((r) => r[1] === label)[i];
  assert.equal(COMPARE[0][i], 'от $3999');
  assert.match(get('Процессор'), /^Fyr GP35 Ultra — впервые.*FIG FourNV вместе с NVIDIA/);
  assert.match(get('Чип безопасности'), /^Love Gen 5:/);
  assert.match(get('Форма'), /^Складывается наружу/);
  assert.match(get('Материалы'), /металл только снизу: полированный титан/);
  assert.match(get('Фронтальные'), /^Нет/);
  assert.match(get('3,5 мм · USB-C'), /^Есть · есть/);
  assert.match(get('Биометрия'), /^Ультразвуковой отпечаток «Сквозь»/);
  assert.match(get('Система'), /^CamelOS 3\.5/);
  assert.match(get('Защита'), /^IP54 — честно/);
  assert.match(get('Выход'), /^Март 2035/);
  assert.equal(get('Цвета'), Object.values(p.colors).join(', '));
  for (const r of COMPARE) assert.ok(r[i] && r[i].length, `пусто: ${r[1]}`);
});

test('0X6 Texas: первые очки OY — не телефон, в продаже, но не в сравнении телефонов; два объёма памяти от $1499, пять цветов', async () => {
  const { COMPARE_MODELS, ON_SALE, GLASSES } = await import('../../js/data/products.js');
  const p = PRODUCTS['0x6texas'];
  assert.deepEqual(GLASSES, ['0x6texas']);
  assert.equal(p.kind, 'glasses');
  assert.equal(p.tag, undefined, '«Новинка» перешла к 0X6');
  assert.equal(p.href, '/0x6texas/');
  assert.ok(!p.discontinued && p.eu && !p.cn && !p.successor);
  assert.ok(!ON_SALE.includes('0x6texas') && !COMPARE_MODELS.includes('0x6texas'), 'очки не телефон');
  assert.deepEqual(p.configs.map((c) => [c.id, c.usd, c.eur]), [['12/256', 1499, 1699], ['16/512', 1699, 1899]]);
  assert.deepEqual([0x5DB, 0x6A3], [1499, 1699]);
  assert.deepEqual(p.colors, { dune: 'Бархан', canyon: 'Каньон', sage: 'Шалфей', cotton: 'Хлопок', midnight: 'Полночь' });
  assert.equal(p.defaultColor, 'dune');
  assert.deepEqual(Object.keys(p.swatches), Object.keys(p.colors));
  // ничего не снято ради очков
  assert.ok(!Object.values(PRODUCTS).some((x) => x.successor === '0x6texas'));
});

test('0X6: под настроение — спинка «Хамелеон» на 12 тонов, одно сердце Fyr GP35, Tesseract 6, фронтальная 50 МП с автофокусом, 5000 мАч; от $799, 0X5 снят ради него', async () => {
  const { COMPARE, COMPARE_MODELS, SHORT_NAMES, ON_SALE } = await import('../../js/data/products.js');
  const p = PRODUCTS['0x6'];
  // «Новинка» перешла к 0X6 Essential, а потом к 0X6 Plus
  assert.equal(p.tag, 'Снят с продажи');
  assert.equal(p.href, '/0x6/');
  assert.ok(p.discontinued && p.eu && !p.cn && p.successor === '0x7');
  assert.deepEqual(p.configs.map((c) => [c.id, c.usd, c.eur]), [['12/256', 799, 899], ['16/512', 899, 999], ['16/1024', 1049, 1149]]);
  assert.deepEqual([0x31F, 0x383, 0x419], [799, 899, 1049]);
  assert.deepEqual(p.colors, { lime: 'Лайм', gum: 'Жвачка', azure: 'Лазурь', asphalt: 'Асфальт', chalk: 'Мел' });
  assert.equal(p.defaultColor, 'lime');
  assert.deepEqual(Object.keys(p.swatches), Object.keys(p.colors));
  assert.equal(SHORT_NAMES['0x6'], '0X6');
  assert.ok(!ON_SALE.includes('0x6'));
  // дешевле 0X5, который он сменил
  assert.ok(p.configs[0].usd < PRODUCTS['0x5'].configs[0].usd);
  assert.deepEqual(Object.values(PRODUCTS).filter((x) => x.successor === '0x7').map((x) => x.id), ['0x2', '0x4', '0x5', '0x6', '0x1']);
  // по цене — между снятым 0X4 ($799) и снятым 0X2Q
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('0x6') - 1], '0x4');
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('0x6') + 1], '0x2q');
  const i = 2 + COMPARE_MODELS.indexOf('0x6');
  const get = (label) => COMPARE.find((r) => r[1] === label)[i];
  assert.equal(COMPARE[0][i], 'Снят с продажи (был от $799)');
  assert.equal(COMPARE[1][i], 'Снят с продажи (был от €899)');
  assert.match(get('Толщина · вес'), /^6,9 мм.*169 г/);
  assert.match(get('Процессор'), /^Fyr GP35 — базовый чип шестого поколения.*FIG Five/);
  assert.match(get('Чип безопасности'), /^Tesseract 6/);
  assert.match(get('Всего'), /две сзади, одна спереди/);
  assert.match(get('Фронтальные'), /^50 МП с автофокусом/);
  assert.match(get('Материалы'), /«Хамелеон»: 12 тонов/);
  assert.match(get('Беспроводная зарядка'), /обратная 10 Вт.*0X6 Texas/);
  assert.match(get('Аккумулятор'), /^5000 мАч/);
  assert.match(get('Система'), /CamelOS 4 Horizon/);
  assert.equal(get('Форма'), 'Моноблок');
  assert.equal(get('Цвета'), 'Лайм, Жвачка, Лазурь, Асфальт, Мел');
  assert.match(get('Выход'), /^Апрель 2036/);
  for (const r of COMPARE) assert.ok(r[i] && r[i].length, `пусто: ${r[1]}`);
});

test('0X6 Essential: тот же кусок — корпус 0X5 Essential, камеры вертикально и «Объём», Cesium 6 и Palladium 6, «Резонанс» 25 Вт, цвета побежалости; был от $549, снят весной 2038-го ради 0X7 Essential', async () => {
  const { COMPARE, COMPARE_MODELS, SHORT_NAMES, ON_SALE } = await import('../../js/data/products.js');
  const p = PRODUCTS['0x6e'];
  // «Новинка» перешла к 0X6 Plus
  assert.equal(p.tag, 'Снят с продажи');
  assert.equal(p.href, '/0x6e/');
  assert.ok(p.discontinued && p.eu && !p.cn && p.successor === '0x7e');
  assert.deepEqual(p.configs.map((c) => [c.id, c.usd, c.eur]), [['8/256', 549, 649], ['12/256', 599, 699], ['12/512', 639, 749]]);
  assert.deepEqual([0x225, 0x257, 0x27F], [549, 599, 639]);
  assert.deepEqual(p.colors, { blue: 'Синь', straw: 'Солома', bronze: 'Бронза', purple: 'Пурпур', scale: 'Окалина' });
  assert.equal(p.defaultColor, 'blue');
  assert.deepEqual(Object.keys(p.swatches), Object.keys(p.colors));
  assert.equal(SHORT_NAMES['0x6e'], '0X6 Essential');
  // самый доступный OY в продаже, сразу за 0X5 Essential в сравнении
  assert.ok(!ON_SALE.includes('0x6e'));
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('0x6e') - 1], '0x5e');
  assert.deepEqual(Object.values(PRODUCTS).filter((x) => x.successor === '0x7e').map((x) => x.id), ['0x1e', '0x2e', '0x3e', '0x5e', '0x6e', '0x0']);
  const i = 2 + COMPARE_MODELS.indexOf('0x6e');
  const i5 = 2 + COMPARE_MODELS.indexOf('0x5e');
  const get = (label, k = i) => COMPARE.find((r) => r[1] === label)[k];
  assert.equal(COMPARE[0][i], 'Снят с продажи (был от $549)');
  assert.equal(COMPARE[1][i], 'Снят с продажи (был от €649)');
  assert.match(get('Процессор'), /^Cesium 6.*2 нм/);
  assert.match(get('Чип безопасности'), /^Palladium 6.*«Пломба»/);
  assert.match(get('Телевик'), /вертикально.*«Объём»/);
  assert.match(get('Беспроводная зарядка'), /6,78 МГц, 25 Вт.*сквозь цельный алюминий/);
  assert.match(get('Аккумулятор'), /^5300 мАч/);
  assert.match(get('Система'), /CamelOS 4 Horizon/);
  assert.match(get('Выход'), /^Сентябрь 2036/);
  // корпус тот же: материалы, форма, разъёмы и фонарь совпадают с 0X5 Essential
  for (const label of ['Материалы', 'Форма', '3,5 мм · USB-C', 'Сигнальный фонарь']) assert.equal(get(label), get(label, i5), label);
  assert.equal(get('Цвета'), Object.values(p.colors).join(', '));
  for (const r of COMPARE) assert.ok(r[i] && r[i].length, `пусто: ${r[1]}`);
});

test('0X6 Plus: тот же 0X6, только экран 7″ и перископ 5× «Монокль»; три цвета из пяти, от $949, никого не сменил', async () => {
  const { COMPARE, COMPARE_MODELS, SHORT_NAMES, ON_SALE } = await import('../../js/data/products.js');
  const p = PRODUCTS['0x6plus'];
  // «Новинка» перешла к 0X6 Ultra
  assert.equal(p.tag, undefined);
  assert.equal(p.href, '/0x6plus/');
  assert.ok(!p.discontinued && p.eu && !p.cn && !p.successor);
  assert.deepEqual(p.configs.map((c) => [c.id, c.usd, c.eur]), [['12/256', 949, 1049], ['16/512', 1049, 1149], ['16/1024', 1199, 1299]]);
  assert.deepEqual([0x3B5, 0x419, 0x4AF], [949, 1049, 1199]);
  assert.deepEqual(p.colors, { azure: 'Лазурь', asphalt: 'Асфальт', chalk: 'Мел' });
  assert.equal(p.defaultColor, 'azure');
  // цветов меньше, чем у 0X6, и все — из его палитры
  for (const [k, v] of Object.entries(p.colors)) { assert.equal(PRODUCTS['0x6'].colors[k], v); assert.equal(PRODUCTS['0x6'].swatches[k], p.swatches[k]); }
  assert.ok(Object.keys(p.colors).length < Object.keys(PRODUCTS['0x6'].colors).length);
  // та же память, на $150 дороже 0X6
  p.configs.forEach((c, k) => { assert.equal(c.id, PRODUCTS['0x6'].configs[k].id); assert.equal(c.usd - PRODUCTS['0x6'].configs[k].usd, 150); });
  assert.equal(SHORT_NAMES['0x6plus'], '0X6 Plus');
  assert.ok(!ON_SALE.includes('0x6') && ON_SALE.includes('0x6plus'));
  assert.deepEqual(Object.values(PRODUCTS).filter((x) => x.successor === '0x6plus'), []);
  // по цене — между снятыми 0X1 Pro ($899) и Nova ($999)
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('0x6plus') - 1], '0x7plus');
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('0x6plus') + 1], 'nova');
  const i = 2 + COMPARE_MODELS.indexOf('0x6plus'), i6 = 2 + COMPARE_MODELS.indexOf('0x6');
  const get = (label) => COMPARE.find((r) => r[1] === label)[i];
  assert.equal(COMPARE[0][i], 'от $949');
  assert.match(get('Диагональ'), /^7,0"/);
  assert.match(get('Телевик'), /перископ 50 МП, 5×/);
  assert.equal(get('Всего'), '4: три сзади, одна спереди');
  assert.equal(get('Аккумулятор'), '5600 мАч, Si-C');
  assert.equal(get('Цвета'), 'Лазурь, Асфальт, Мел');
  assert.match(get('Выход'), /^Октябрь 2036/);
  // остальное — как у 0X6
  for (const label of ['Чип безопасности', 'Процессор', 'Аппаратное отключение', 'Фронтальные', 'Система', 'Обновления · гарантия']) assert.equal(get(label), COMPARE.find((r) => r[1] === label)[i6], label);
  for (const r of COMPARE) assert.ok(r[i] && r[i].length, `пусто: ${r[1]}`);
});

test('0X6 Ultra: один за троих — книжка с шайбой, E Ink и пером, Fyr GP40 UltraD на x86-64 вместе с AMD, FIG SixNV вместе с NVIDIA; «Новинка» от $1799, сменил Moth 2, 0X5 Pro и 0X5 Butterfly', async () => {
  const { COMPARE, COMPARE_MODELS, SHORT_NAMES, ON_SALE } = await import('../../js/data/products.js');
  const p = PRODUCTS['0x6ultra'];
  assert.equal(p.tag, undefined);
  assert.equal(p.href, '/0x6ultra/');
  assert.ok(!p.discontinued && p.eu && !p.cn && !p.successor);
  assert.deepEqual(p.configs.map((c) => [c.id, c.usd, c.eur]), [['16/512', 1799, 1999], ['24/1024', 1999, 2199], ['32/2048', 2399, 2599]]);
  assert.deepEqual([0x707, 0x7CF, 0x95F], [1799, 1999, 2399]);
  assert.deepEqual(p.colors, { ultramarine: 'Ультрамарин', orange: 'Мандариновый', iris: 'Радужка', peacock: 'Павлиний глаз', graphite: 'Графит' });
  assert.equal(p.defaultColor, 'ultramarine');
  assert.deepEqual(Object.keys(p.swatches), Object.keys(p.colors));
  // по краске от каждого из троих: мандариновый — от Moth 2, «Радужка» — от 0X5 Pro, «Павлиний глаз» — от 0X5 Butterfly
  assert.equal(PRODUCTS.moth2.colors.orange, p.colors.orange);
  assert.equal(PRODUCTS['0x5pro'].colors.iris, p.colors.iris);
  assert.equal(PRODUCTS['0x5butterfly'].colors.peacock, p.colors.peacock);
  assert.equal(SHORT_NAMES['0x6ultra'], '0X6 Ultra');
  assert.ok(ON_SALE.includes('0x6ultra'));
  assert.deepEqual(Object.values(PRODUCTS).filter((x) => ['moth2', '0x5pro', '0x5butterfly'].includes(x.id)).map((x) => x.successor), ['0x6ultra', '0x6ultra', '0x6ultra']);
  // дешевле 0X5 Butterfly, которого сменил
  assert.ok(p.configs[0].usd < PRODUCTS['0x5butterfly'].configs[0].usd);
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('0x6ultra') - 1], 'butterfly');
  const i = 2 + COMPARE_MODELS.indexOf('0x6ultra');
  const get = (label) => COMPARE.find((r) => r[1] === label)[i];
  assert.equal(COMPARE[0][i], 'от $1799');
  assert.match(get('Процессор'), /^Fyr GP40 UltraD — первый x86-64 у OY, вместе с AMD.*FIG SixNV вместе с NVIDIA/);
  assert.match(get('Чип безопасности'), /^Love Gen 6/);
  assert.match(get('Форма'), /«Имаго 2»/);
  assert.match(get('Телевик'), /«Тубус 2».*3–20×/);
  assert.match(get('Внешний экран'), /E Ink/);
  assert.match(get('Стилус'), /0Pen 3 в комплекте/);
  assert.match(get('Шторка камер'), /^«Затмение»/);
  assert.match(get('Охлаждение'), /«Вихрь»/);
  assert.match(get('3,5 мм · USB-C'), /«Стол»/);
  assert.equal(get('Аккумулятор'), '6400 мАч: две ячейки по половинам, Si-C');
  assert.match(get('Толщина · вес'), /238 г$/);
  assert.match(get('Выход'), /^Декабрь 2036/);
  assert.equal(get('Цвета'), Object.values(p.colors).join(', '));
  for (const r of COMPARE) assert.ok(r[i] && r[i].length, `пусто: ${r[1]}`);
});

test('0X010: к десятилетию OY — снаружи 0X0 2027 года, внутри Fyr GP40 и Tesseract 7; в продаже с конца 2037-го, те же цвета и цены, что у 0X0', async () => {
  const { COMPARE, COMPARE_MODELS, SHORT_NAMES, ON_SALE } = await import('../../js/data/products.js');
  const p = PRODUCTS['0x010'];
  const z = PRODUCTS['0x0'];
  assert.equal(p.href, '/0x010/');
  assert.equal(p.tag, undefined); // плашка «Скоро» снята
  assert.ok(!p.soon && !p.discontinued && p.eu && !p.cn && !p.successor);
  assert.deepEqual(p.colors, z.colors);
  assert.equal(p.defaultColor, z.defaultColor);
  assert.deepEqual(p.configs.map((c) => [c.id, c.usd, c.eur]), [['12/256', 449, 539], ['16/512', 489, 579], ['16/1024', 519, 609]]);
  assert.deepEqual(p.configs.map((c) => [c.usd, c.eur]), z.configs.map((c) => [c.usd, c.eur]));
  assert.equal(SHORT_NAMES['0x010'], '0X010');
  assert.equal(ON_SALE[1], '0x010');
  // в сравнении — сразу за 0X0
  assert.equal(COMPARE_MODELS[COMPARE_MODELS.indexOf('0x010') - 1], '0x0');
  const i = 2 + COMPARE_MODELS.indexOf('0x010');
  const iz = 2 + COMPARE_MODELS.indexOf('0x0');
  const get = (label, k = i) => COMPARE.find((r) => r[1] === label)[k];
  assert.equal(COMPARE[0][i], 'от $449');
  assert.equal(COMPARE[1][i], 'от €539 · в продаже');
  assert.match(get('Процессор'), /^Fyr GP40/);
  assert.match(get('Чип безопасности'), /^Tesseract 7.*«Третья подпись»/);
  assert.match(get('Аппаратное отключение'), /^3 kill switch/);
  assert.match(get('Шторка камер'), /«2027 · 2037»/);
  assert.match(get('Сигнальный фонарь'), /10 000 м.*SOS/);
  assert.match(get('Аккумулятор'), /^8000 мАч/);
  assert.match(get('Обновления · гарантия'), /^10 лет/);
  assert.match(get('Выход'), /^Конец 2037 — к десятилетию OY/);
  // корпус тот же, что у 0X0
  assert.match(get('Толщина · вес'), /^9 мм · 203 г/);
  assert.ok(get('Толщина · вес', iz).startsWith('9 мм · 203 г'));
  assert.equal(get('Цвета'), Object.values(p.colors).join(', '));
  for (const r of COMPARE) assert.ok(r[i] && r[i].length, `пусто: ${r[1]}`);
});

test('0X7 Essential: просто телефон — первый телефон 2038 года от $319, алюминиевая рама + композит, Cesium 7, Palladium 7, 4 спокойных цвета + «Макет»', async () => {
  const { COMPARE, COMPARE_MODELS, SHORT_NAMES, ON_SALE } = await import('../../js/data/products.js');
  const p = PRODUCTS['0x7e'];
  assert.equal(p.tag, undefined);
  assert.equal(p.href, '/0x7e/');
  assert.ok(!p.discontinued && p.eu && !p.cn && !p.successor);
  assert.deepEqual(p.configs.map((c) => [c.id, c.usd, c.eur]), [['8/128', 319, 369], ['8/256', 359, 419], ['12/256', 399, 459]]);
  assert.deepEqual([0x13F, 0x167, 0x18F], [319, 359, 399]);
  assert.deepEqual(p.colors, { chalk: 'Мел', slate: 'Графит', pine: 'Хвоя', clay: 'Глина', proto: 'Макет' });
  assert.equal(p.defaultColor, 'chalk');
  assert.deepEqual(Object.keys(p.swatches), Object.keys(p.colors));
  assert.equal(SHORT_NAMES['0x7e'], '0X7 Essential');
  assert.equal(ON_SALE[0], '0x7e');
  assert.equal(COMPARE_MODELS[0], '0x7e');
  assert.ok(p.configs.at(-1).usd < PRODUCTS['0x010'].configs[0].usd);
  assert.deepEqual(Object.values(PRODUCTS).filter((x) => x.successor === '0x7e').map((x) => x.id), ['0x1e', '0x2e', '0x3e', '0x5e', '0x6e', '0x0']);
  const i = 2 + COMPARE_MODELS.indexOf('0x7e');
  const get = (label) => COMPARE.find((r) => r[1] === label)[i];
  assert.equal(COMPARE[0][i], 'от $319');
  assert.equal(COMPARE[1][i], 'от €369 · в продаже');
  assert.match(get('Процессор'), /^Cesium 7/);
  assert.match(get('Чип безопасности'), /^Palladium 7.*«Пломба»/);
  assert.match(get('Беспроводная зарядка'), /^Qi2\.2 15 Вт/);
  assert.match(get('Аккумулятор'), /^5600 мАч/);
  assert.match(get('Толщина · вес'), /^7,4 мм.*172 г$/);
  assert.match(get('Выход'), /^Весна 2038/);
  assert.equal(get('Цвета'), Object.values(p.colors).join(', '));
  for (const r of COMPARE) assert.ok(r[i] && r[i].length, `пусто: ${r[1]}`);
});


test('0X7: 30-й смартфон OY — весна 2038, от $639, Fyr GP50, CPix Lite, «Спектр» в X, два рубильника, сменил 0X6', async () => {
  const { COMPARE, COMPARE_MODELS, SHORT_NAMES, ON_SALE } = await import('../../js/data/products.js');
  const p = PRODUCTS['0x7'];
  assert.equal(COMPARE_MODELS.length, 32);
  assert.equal(p.tag, undefined);
  assert.equal(p.href, '/0x7/');
  assert.ok(!p.discontinued && p.eu && !p.cn && !p.successor);
  assert.deepEqual(p.configs.map((c) => [c.id, c.usd, c.eur]), [['12/256', 639, 729], ['16/512', 739, 829], ['16/1024', 869, 969]]);
  assert.deepEqual([0x27F, 0x2E3, 0x365], [639, 739, 869]);
  assert.equal(SHORT_NAMES['0x7'], '0X7');
  assert.ok(ON_SALE.includes('0x7'));
  const i = 2 + COMPARE_MODELS.indexOf('0x7');
  const get = (label) => COMPARE.find((r) => r[1] === label)[i];
  assert.equal(COMPARE[0][i], 'от $639');
  assert.equal(COMPARE[1][i], 'от €729 · в продаже');
  assert.match(get('Процессор'), /^Fyr GP50/);
  assert.match(get('Чип безопасности'), /^Tesseract 7.*«Веко»/);
  assert.match(get('Аппаратное отключение'), /^Два трёхпозиционных «Рубильника»/);
  assert.match(get('Фронтальные'), /CPix Lite/);
  assert.match(get('Датчики камеры'), /«Спектр».*тепловизор.*дальномер/);
  assert.match(get('Выход'), /^Весна 2038 — 30-й смартфон OY/);
  for (const r of COMPARE) assert.ok(r[i] && r[i].length, 'пусто: ' + r[1]);
});


test('0X7L1: 31-й смартфон OY — лето 2038, 3,333 мм, 99 г, 0 задних камер и 0 портов, 5 цветов включая ярко-красный «Лазер»', async () => {
  const { COMPARE, COMPARE_MODELS, SHORT_NAMES, ON_SALE } = await import('../../js/data/products.js');
  const p = PRODUCTS['0x7l1'];
  assert.equal(p.tag, undefined);
  assert.equal(p.href, '/0x7l1/');
  assert.ok(!p.discontinued && p.eu && !p.cn && !p.successor);
  assert.deepEqual(p.configs.map((c) => [c.id, c.usd, c.eur]), [['16/512', 1299, 1449], ['16/1024', 1449, 1599], ['24/2048', 1699, 1879]]);
  assert.deepEqual(p.colors, { mercury: 'Ртуть', laser: 'Лазер', graphene: 'Графен', quartz: 'Кварц', nitrogen: 'Азот' });
  assert.equal(SHORT_NAMES['0x7l1'], '0X7L1');
  assert.ok(ON_SALE.includes('0x7l1'));
  const i = 2 + COMPARE_MODELS.indexOf('0x7l1');
  const get = (label) => COMPARE.find((r) => r[1] === label)[i];
  assert.match(get('Толщина · вес'), /^3,333 мм.*99 г$/);
  assert.match(get('Защита'), /^IP69K/);
  assert.match(get('Процессор'), /^Fyr GP50 Blade/);
  assert.match(get('Выход'), /^Лето 2038 — 31-й смартфон OY/);
  for (const r of COMPARE) assert.ok(r[i] && r[i].length, 'пусто: ' + r[1]);
});
