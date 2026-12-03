// node tools/shots.mjs <base> <outdir> <w> <h> path1 path2 …  — полностраничные скриншоты (JPEG, уменьшенные)
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
const [base, out, w, h, ...paths] = process.argv.slice(2);
const pw = join(process.env.LOCALAPPDATA, 'ms-playwright');
const dir = readdirSync(pw).filter((d) => /^chromium-\d+$/.test(d)).sort().pop();
const browser = await chromium.launch({ executablePath: join(pw, dir, 'chrome-win64', 'chrome.exe'), args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, isMobile: +w < 600, hasTouch: +w < 600 });
for (const p of paths) {
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(base + p, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const H = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H; y += +h * 0.7) { await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y); await page.waitForTimeout(120); }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(600);
  const name = (p.replace(/\//g, '_') || '_') + `-${w}`;
  const buf = await page.screenshot({ fullPage: true });
  const meta = await sharp(buf).metadata();
  const scale = Math.min(1, 700 / meta.width);
  // режем на куски по высоте, чтобы картинку можно было прочитать
  const ch = Math.round(2400 / scale);
  let i = 0;
  for (let top = 0; top < meta.height; top += ch, i++) {
    const hh = Math.min(ch, meta.height - top);
    await sharp(buf).extract({ left: 0, top, width: meta.width, height: hh }).resize({ width: Math.round(meta.width * scale) }).jpeg({ quality: 72 }).toFile(join(out, `${name}-${i}.jpg`));
  }
  console.log(p, meta.width + '×' + meta.height, 'parts', i, errs.length ? 'ERRORS: ' + errs.join(' | ').slice(0, 400) : 'ok');
  await page.close();
}
await browser.close();
