// Замер скорости: одни и те же страницы двух версий сайта в одинаковых условиях.
//   node tools/bench.mjs <имя=адрес> [<имя=адрес> …] [--runs 3] [--out bench.json] [--pages /,/0x5/]
// Например: node tools/bench.mjs before=http://127.0.0.1:5318 after=http://127.0.0.1:5319
//
// Профили:
//   desktop — без ограничений сети и процессора (локальный сервер);
//   mobile  — как «мобильный» профиль Lighthouse: RTT 150 мс, 1,6 Мбит/с вниз,
//             750 Кбит/с вверх, процессор в 4 раза медленнее, экран 390×844.
// Каждый заход — в новом контексте браузера, то есть с пустым кешем.
// Метрики: FCP, LCP, CLS, TBT (сумма «длинных» задач сверх 50 мс), DOMContentLoaded,
// load, «всё загрузилось» (сеть молчит 1 с), байты по сети и по типам, запросы,
// время JS и память из Performance.getMetrics. Плюс «тёплый» переход: главная → страница
// в одном контексте — сколько байт качается для второй страницы.
import { chromium } from 'playwright-core';
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const RUNS = Number(opt('--runs', 3));
const OUT = opt('--out', 'bench.json');
const PAGES = opt('--pages', '/,/0x5/,/0x5halo/,/0x5butterfly/,/fyr/h1/,/0x5/specs/,/compare/,/accessories/').split(',');
const PROFILES = opt('--profiles', 'desktop,mobile').split(',');
// сколько сеть должна молчать, чтобы считать страницу загруженной. На медленном
// телефоне старая версия молчала дольше секунды, разбирая библиотеки с CDN, — и
// модель начинала качаться уже после «тишины». Для честного сравнения — 3 с.
const QUIET = Number(opt('--quiet', 1000));
const WARM = !args.includes('--no-warm');
const SITES = args.filter((a) => /^\w[\w-]*=https?:/.test(a)).map((a) => { const i = a.indexOf('='); return [a.slice(0, i), a.slice(i + 1)]; });

const PROFILE = {
  desktop: { viewport: { width: 1440, height: 900 }, net: null, cpu: 1, mobile: false },
  mobile: { viewport: { width: 390, height: 844 }, net: { latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 }, cpu: 4, mobile: true },
};

const pw = join(process.env.LOCALAPPDATA || '', 'ms-playwright');
const dir = readdirSync(pw).filter((d) => /^chromium-\d+$/.test(d)).sort().pop();
const browser = await chromium.launch({ executablePath: join(pw, dir, 'chrome-win64', 'chrome.exe'), args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });

const kind = (url, type) => {
  const u = url.split('?')[0];
  if (/\.glb$/.test(u)) return 'glb';
  if (type === 'Script' || /\.m?js$/.test(u)) return 'js';
  if (type === 'Stylesheet' || /\.css$/.test(u)) return 'css';
  if (type === 'Font' || /\.woff2?$/.test(u)) return 'font';
  if (type === 'Image' || /\.(webp|png|jpe?g|svg|avif)$/.test(u)) return 'img';
  if (type === 'Document') return 'html';
  return 'other';
};

// Только сам сайт: чужие запросы (антивирус встраивает в страницы свой скрипт,
// у «до» — ещё и jsDelivr) учитываются, а скрипт антивируса отрезается — он
// одинаково портил бы обе версии.
const LOCAL = /^https?:\/\/(127\.0\.0\.1|localhost)[:/]/;

async function open(ctx, prof) {
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  // через CDP, а не page.route: route в Playwright отключает HTTP-кеш
  await cdp.send('Network.setBlockedURLs', { urls: ['*kaspersky-labs.com*'] });
  await cdp.send('Performance.enable');
  if (prof.net) await cdp.send('Network.emulateNetworkConditions', { offline: false, ...prof.net });
  if (prof.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: prof.cpu });
  const req = new Map();
  const net = { bytes: 0, count: 0, by: {}, cdn: 0, lastAt: 0 };
  cdp.on('Network.requestWillBeSent', (e) => { req.set(e.requestId, { url: e.request.url, type: e.type }); net.lastAt = Date.now(); });
  cdp.on('Network.responseReceived', (e) => { const r = req.get(e.requestId); if (r) r.type = e.type; });
  cdp.on('Network.loadingFinished', (e) => {
    const r = req.get(e.requestId); if (!r || r.url.startsWith('data:')) return;
    const k = kind(r.url, r.type);
    net.bytes += e.encodedDataLength; net.count++; net.by[k] = (net.by[k] || 0) + e.encodedDataLength;
    if (!LOCAL.test(r.url)) net.cdn += e.encodedDataLength;
    net.lastAt = Date.now();
  });
  await page.addInitScript(() => {
    window.__m = { lcp: 0, cls: 0, tbt: 0, long: 0, fcp: 0 };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__m.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__m.long++; window.__m.tbt += Math.max(0, e.duration - 50); } }).observe({ type: 'longtask', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') window.__m.fcp = e.startTime; }).observe({ type: 'paint', buffered: true });
  });
  return { page, cdp, net };
}

async function measure(ctx, prof, url) {
  const { page, cdp, net } = await open(ctx, prof);
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  const loadWall = Date.now() - t0;
  // «всё загрузилось»: сеть молчит QUIET мс (модели приходят после load)
  for (let i = 0; i < 600 && Date.now() - net.lastAt < QUIET; i++) await page.waitForTimeout(100);
  const idle = net.lastAt - t0;
  await page.waitForTimeout(500);
  const m = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    return { ...window.__m, dcl: nav.domContentLoadedEventEnd, load: nav.loadEventEnd, ttfb: nav.responseStart };
  });
  const pm = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
  await page.close();
  return {
    fcp: m.fcp, lcp: m.lcp, cls: +m.cls.toFixed(4), tbt: Math.round(m.tbt), longTasks: m.long, dcl: Math.round(m.dcl), load: Math.round(m.load), loadWall, idle,
    bytes: net.bytes, requests: net.count, by: net.by, cdnBytes: net.cdn,
    scriptMs: Math.round(pm.ScriptDuration * 1000), taskMs: Math.round(pm.TaskDuration * 1000), layoutMs: Math.round(pm.LayoutDuration * 1000), heapMB: +(pm.JSHeapUsedSize / 1048576).toFixed(1),
  };
}

const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
function summarize(runs) {
  const out = {};
  for (const k of Object.keys(runs[0])) {
    if (k === 'by') { out.by = {}; for (const t of new Set(runs.flatMap((r) => Object.keys(r.by)))) out.by[t] = median(runs.map((r) => r.by[t] || 0)); }
    else out[k] = median(runs.map((r) => r[k]));
  }
  return out;
}

const result = { date: new Date().toISOString(), runs: RUNS, profiles: PROFILE, sites: Object.fromEntries(SITES), data: {} };
for (const profName of PROFILES) {
  const prof = PROFILE[profName];
  for (const path of PAGES) {
    for (const [name, base] of SITES) {
      const runs = [];
      for (let i = 0; i < RUNS; i++) {
        const ctx = await browser.newContext({ viewport: prof.viewport, isMobile: prof.mobile, hasTouch: prof.mobile, deviceScaleFactor: prof.mobile ? 3 : 1 });
        try { runs.push(await measure(ctx, prof, base + path)); } catch (e) { console.error(name, path, e.message); }
        await ctx.close();
      }
      if (!runs.length) continue;
      const s = summarize(runs);
      (result.data[profName] ??= {})[path] ??= {};
      result.data[profName][path][name] = { median: s, runs };
      console.log(`${profName.padEnd(7)} ${path.padEnd(16)} ${name.padEnd(7)} FCP ${Math.round(s.fcp)} LCP ${Math.round(s.lcp)} TBT ${s.tbt} load ${s.load} idle ${s.idle} ${Math.round(s.bytes / 1024)} КБ ${s.requests} запр.`);
      writeFileSync(OUT, JSON.stringify(result, null, 1));
    }
  }
  // тёплый переход: главная, затем страница — в одном контексте, с кешем
  for (const path of WARM ? PAGES.filter((p) => p !== '/') : []) {
    for (const [name, base] of SITES) {
      const runs = [];
      for (let i = 0; i < RUNS; i++) {
        const ctx = await browser.newContext({ viewport: prof.viewport, isMobile: prof.mobile, hasTouch: prof.mobile, deviceScaleFactor: prof.mobile ? 3 : 1 });
        try { await measure(ctx, prof, base + '/'); runs.push(await measure(ctx, prof, base + path)); } catch (e) { console.error('warm', name, path, e.message); }
        await ctx.close();
      }
      if (!runs.length) continue;
      const s = summarize(runs);
      ((result.warm ??= {})[profName] ??= {})[path] ??= {};
      result.warm[profName][path][name] = { median: s };
      console.log(`${profName.padEnd(7)} warm ${path.padEnd(11)} ${name.padEnd(7)} LCP ${Math.round(s.lcp)} idle ${s.idle} ${Math.round(s.bytes / 1024)} КБ ${s.requests} запр.`);
      writeFileSync(OUT, JSON.stringify(result, null, 1));
    }
  }
}
await browser.close();
console.log('→', OUT);
