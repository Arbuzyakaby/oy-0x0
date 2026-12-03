// Скриншоты «до | после» одной картинкой: node tools/pair.mjs <до> <после> <папка> <ширина> <высота> <путь…>
// Снимает первый экран и экран ниже, склеивает две версии рядом.
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
const [A, B, out, w, h, ...paths] = process.argv.slice(2);
const pw = join(process.env.LOCALAPPDATA, 'ms-playwright');
const dir = readdirSync(pw).filter((d) => /^chromium-\d+$/.test(d)).sort().pop();
const browser = await chromium.launch({ executablePath: join(pw, dir, 'chrome-win64', 'chrome.exe'), args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const mobile = +w < 600;
async function shot(base, p, y) {
  const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(base + p, { waitUntil: 'load' });
  await page.waitForTimeout(1800);
  if (y) { await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y); await page.waitForTimeout(900); }
  const buf = await page.screenshot();
  await ctx.close();
  return { buf, errs };
}
for (const p of paths) {
  for (const y of [0, +h * 1.6]) {
    const [a, b] = [await shot(A, p, y), await shot(B, p, y)];
    const sc = Math.min(1, 640 / +w);
    const ra = await sharp(a.buf).resize({ width: Math.round(+w * sc) }).toBuffer();
    const rb = await sharp(b.buf).resize({ width: Math.round(+w * sc) }).toBuffer();
    const W = Math.round(+w * sc), H = Math.round(+h * sc);
    const name = (p.replace(/\//g, '_') || '_') + `-${w}-${y ? 'down' : 'top'}.jpg`;
    await sharp({ create: { width: W * 2 + 8, height: H, channels: 3, background: '#f00' } })
      .composite([{ input: ra, left: 0, top: 0 }, { input: rb, left: W + 8, top: 0 }]).jpeg({ quality: 70 }).toFile(join(out, name));
    console.log(name, a.errs.length || b.errs.length ? `ОШИБКИ до: ${a.errs.join(' | ').slice(0, 200)} после: ${b.errs.join(' | ').slice(0, 200)}` : 'ok');
  }
}
await browser.close();
