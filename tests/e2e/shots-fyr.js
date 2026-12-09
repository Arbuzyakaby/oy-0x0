// Fyr: страница /fyr/ про Fyr Osmium X0.
// Проверки: главы на десктопе и телефоне, «Сейф» открывается кодом 146, превью ссылки.
// Запуск: Playwright MCP → browser_run_code_unsafe { filename: "tests/e2e/shots-fyr.js" }
async (page) => {
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  const shots = [];
  const checks = {};
  const HOST = 'http://127.0.0.1:5317';
  const shot = async (path, wait = 900) => {
    await page.waitForTimeout(wait);
    await page.screenshot({ path });
    shots.push(path);
  };

  /* ---------- /fyr/ ---------- */

  const CHAPTERS = ['intercept', 'eight', 'choice', 'case', 'tritium', 'gfc', 'quiet', 'missing', 'specs', 'price'];
  const open = async (w, h) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('about:blank');
    await page.goto(`${HOST}/fyr/?debug`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__fyr && document.getElementById('loader').classList.contains('is-done'), null, { timeout: 45000 });
    await page.waitForTimeout(2200);
  };
  const to = async (id, f = 0.12) => {
    await page.evaluate(([i, k]) => { const s = window.__fyr.sts[i]; window.scrollTo(0, s.start + (s.end - s.start) * k); }, [id, f]);
    await page.waitForTimeout(1500);
  };

  // превью ссылки
  await open(1200, 630);
  await page.addStyleTag({ content: '.fy-header,.fy-hero__buy .btn--ghost,.fy-note{display:none!important}.fy--hero{padding-top:40px}html{scrollbar-width:none}' });
  await shot('.playwright-mcp/og-fyr.png', 1500);

  await open(1440, 900);
  for (const id of CHAPTERS) {
    if (id === 'eight' || id === 'case') {
      for (const f of [0.3, 0.95]) { await to(id, f); await shot(`.playwright-mcp/fyr-${id}-${Math.round(f * 100)}.png`); }
      continue;
    }
    await to(id, id === 'missing' ? 0.3 : 0.12);
    if (id === 'tritium') {
      await page.click('[data-dark] [data-value="dark"]');
      await shot('.playwright-mcp/fyr-tritium-dark.png', 1500);
      await page.click('[data-dark] [data-value="light"]');
    }
    await shot(`.playwright-mcp/fyr-${id}.png`);
  }
  await to('case', 0.95);
  checks.radio = await page.textContent('[data-radio-readout]');

  // «Сейф»: 1 → 4 → 6
  await to('gfc', 0.12);
  await page.focus('[data-dial]');
  for (const n of [1, 3, 2]) {
    for (let i = 0; i < n; i++) await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
  }
  await shot('.playwright-mcp/fyr-gfc-open.png', 1200);
  checks.safe = await page.evaluate(() => ({ state: window.__fyr.safe.state, status: document.querySelector('[data-safe-status]').textContent }));
  await page.click('[data-redact]');
  checks.redact = await page.evaluate(() => document.querySelector('[data-redact]').classList.contains('is-open'));

  await to('price', 0.3);
  await page.hover('.prices li:nth-child(1) .fy-hex');
  await shot('.playwright-mcp/fyr-price-tip.png', 600);
  checks.tip = await page.evaluate(() => getComputedStyle(document.querySelector('.prices li:nth-child(1) .fy-hex__tip')).opacity);

  await to('specs', 0.12);
  await page.click('[data-color-switch] [data-value="stral"]');
  await shot('.playwright-mcp/fyr-specs-stral.png', 1500);

  // телефон
  await open(390, 844);
  for (const id of CHAPTERS) {
    await to(id, id === 'eight' || id === 'case' ? 0.6 : 0.12);
    await shot(`.playwright-mcp/fyr-m-${id}.png`);
  }
  checks.fyrNoHScroll = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

  // без JS — все главы видны
  const ctx = await page.context().browser().newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 900 } });
  const p2 = await ctx.newPage();
  await p2.goto(`${HOST}/fyr/`);
  checks.noJsVisible = await p2.evaluate((ids) => ids.every((i) => document.getElementById(i).getBoundingClientRect().height > 200), CHAPTERS);
  await ctx.close();

  return { errs, checks, shots: shots.length };
}
