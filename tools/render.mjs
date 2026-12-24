// Картинки для карточек главной: каждая модель снимается той же 3D-сценой,
// что и на сайте, и сохраняется в public/img/home/<id>.webp и <id>-1x.webp.
// 1. npm run dev   2. node tools/render.mjs [id …]
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = 'http://127.0.0.1:5317/tools/render/';
const OUT = new URL('../public/img/home/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const ALL = ['0x8', '0x8-front', '0x8-layers', '0x8-camera', '0x8-selfie', '0x7l1', '0x7l1-layers', '0x7plus-front', '0x7plus', '0x7', '0x7e', '0x010', '0x6q', '0x6ultra', '0x6plus', '0x6e', '0x5e', '0x4q', 'moth2', '0x6', '0x5pro', '0x5butterfly', '0x5halo', '0x6texas', 'h1', 'osmium', 'kbook'];
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ALL;

// Chromium из кеша Playwright; на Windows — с видеокартой через ANGLE
const pw = join(process.env.LOCALAPPDATA || '', 'ms-playwright');
const dir = existsSync(pw) && readdirSync(pw).filter((d) => /^chromium-\d+$/.test(d)).sort().pop();
const executablePath = dir ? join(pw, dir, 'chrome-win64', 'chrome.exe') : undefined;
const browser = await chromium.launch({ executablePath, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 900, height: 720 } });
page.on('pageerror', (e) => console.error('  ошибка:', e.message));
for (const id of ids) {
  await page.goto(BASE + '?id=' + id);
  await page.waitForFunction(() => window.__done, null, { timeout: 60000 });
  const info = await page.evaluate(() => ({ ...window.__done, gl: (() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; })() }));
  const png = await page.locator('canvas').screenshot({ omitBackground: true });
  // обрезаем прозрачные поля; <id>.webp — для экранов 2×, <id>-1x.webp — вдвое меньше
  const full = await sharp(png).trim({ threshold: 1 }).toBuffer({ resolveWithObject: true });
  const t = full.info;
  const webp = { quality: 82, alphaQuality: 90, effort: 6 };
  await sharp(full.data).webp(webp).toFile(fileURLToPath(new URL(`${id}.webp`, OUT)));
  await sharp(full.data).resize({ width: Math.round(t.width / 2) }).webp(webp).toFile(fileURLToPath(new URL(`${id}-1x.webp`, OUT)));
  console.log(id, `${t.width}×${t.height}`, info);
}
await browser.close();
