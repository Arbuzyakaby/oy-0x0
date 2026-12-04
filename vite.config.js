// Сборка сайта. Исходники остаются такими же, какими были без сборщика:
// страницы — обычные index.html, скрипты — ES-модули, стили — CSS.
// Vite только склеивает и сжимает их, ставит хеши в имена файлов, а three,
// gsap и lenis берёт из node_modules вместо CDN.
//
//   npm run dev     — разработка, http://localhost:5317
//   npm run build   — сборка в dist/ (её выкладывает GitHub Actions)
//   npm run preview — посмотреть собранное, http://localhost:5317
import { defineConfig } from 'vite';
import { transform as cssTransform } from 'lightningcss';
import { readdirSync, readFileSync, statSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative, sep, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compressGLB } from './tools/glb.mjs';
import { partials } from './tools/partials.mjs';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
// папки, где лежат не страницы сайта
const NOT_SITE = new Set(['node_modules', 'dist', 'public', 'docs', 'preview', 'tests', 'tools', 'blender', 'models', 'css', 'js', 'promo']);

function findPages(dir = ROOT) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (n.startsWith('.') || (dir === ROOT && NOT_SITE.has(n))) return [];
    if (statSync(p).isDirectory()) return findPages(p);
    return n.endsWith('.html') ? [p] : [];
  });
}
const pages = findPages();
const input = Object.fromEntries(pages.map((p) => [relative(ROOT, p).split(sep).join('/').replace(/\.html$/, ''), p]));

const sha = (buf) => createHash('sha1').update(buf).digest('hex').slice(0, 10);

/**
 * Модели: при сборке каждый models/*.glb сжимается (tools/glb.mjs) и уходит в
 * dist/models/<имя>.<хеш>.glb, а строки '/models/<имя>.glb' в скриптах
 * подменяются на путь с хешем — такой файл можно кешировать навсегда.
 * Сжатое лежит в node_modules/.cache/oy-glb: пересжимается только изменённое.
 * В разработке модели отдаются как есть, без сжатия.
 */
function models() {
  const map = new Map();
  const cache = join(ROOT, 'node_modules', '.cache', 'oy-glb');
  return {
    name: 'oy-models',
    apply: 'build',
    async buildStart() {
      mkdirSync(cache, { recursive: true });
      const dir = join(ROOT, 'models');
      for (const n of readdirSync(dir).filter((f) => f.endsWith('.glb'))) {
        const src = readFileSync(join(dir, n));
        const cached = join(cache, `${n}.${sha(src)}.glb`);
        let out;
        if (existsSync(cached)) out = readFileSync(cached);
        else {
          out = Buffer.from(await compressGLB(src));
          writeFileSync(cached, out);
        }
        const fileName = `models/${n.replace(/\.glb$/, '')}.${sha(out)}.glb`;
        this.emitFile({ type: 'asset', fileName, source: out });
        map.set(`/models/${n}`, '/' + fileName);
      }
    },
    transform(code, id) {
      if (!id.endsWith('.js') || !code.includes('/models/')) return null;
      return code.replace(/\/models\/[\w-]+\.glb/g, (m) => map.get(m) ?? m);
    },
  };
}

/**
 * Стили. Каскад зависит от порядка файлов: fonts → core → стиль страницы → fyr.
 * Если отдать <link> Vite, он раскладывает CSS по чанкам вслед за JS, и общий
 * core.css оказывается после стиля страницы — тот перебивается. Поэтому CSS
 * собираем сами: каждый css/*.css сжимается lightningcss, получает хеш в имени
 * и остаётся отдельным файлом (core.css кешируется один раз на весь сайт),
 * а <link> в странице стоят ровно в том порядке, что в исходнике.
 */
// те же браузеры, что у build.target es2022; без targets lightningcss оставил бы
// из пары backdrop-filter / -webkit-backdrop-filter только префиксную
const CSS_TARGETS = { chrome: 94 << 16, edge: 94 << 16, firefox: 93 << 16, safari: (16 << 16) | (4 << 8), ios_saf: (16 << 16) | (4 << 8) };

function styles() {
  const map = new Map();
  return {
    name: 'oy-styles',
    apply: 'build',
    buildStart() {
      const dir = join(ROOT, 'css');
      for (const n of readdirSync(dir).filter((f) => f.endsWith('.css'))) {
        const { code } = cssTransform({ filename: n, code: readFileSync(join(dir, n)), minify: true, targets: CSS_TARGETS });
        const fileName = `assets/${n.replace(/\.css$/, '')}-${sha(code).slice(0, 8)}.css`;
        this.emitFile({ type: 'asset', fileName, source: code });
        map.set(`/css/${n}`, '/' + fileName);
      }
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace(/<link rel="stylesheet" href="(\/css\/[\w-]+\.css)">/g, (m, href) =>
          map.has(href) ? `<link rel="stylesheet" href="${map.get(href)}" vite-ignore>` : m);
      },
    },
  };
}

/**
 * Главная не грузит 3D, но почти всегда следующая страница — телефон с 3D.
 * Имена чанков three и motion (с хешем) кладём в <meta name="oy-prefetch">,
 * а js/pages/home.js, когда браузер простаивает, тихо скачивает их в кеш —
 * если человек не просил экономить трафик.
 */
function prefetchLibs() {
  return {
    name: 'oy-prefetch-libs',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle || relative(ROOT, ctx.filename) !== 'index.html') return html;
        const libs = Object.values(ctx.bundle).filter((c) => c.type === 'chunk' && /^(three|motion)$/.test(c.name)).map((c) => '/' + c.fileName);
        if (!libs.length) return html;
        return html.replace('</head>', `  <meta name="oy-prefetch" content="${libs.join(' ')}">
</head>`);
      },
    },
  };
}

export default defineConfig({
  root: ROOT,
  publicDir: 'public',
  appType: 'mpa',
  plugins: [partials(), styles(), models(), prefetchLibs()],
  server: { port: 5317, host: '127.0.0.1', strictPort: true, watch: { ignored: ['**/.baseline/**', '**/preview/**', '**/docs/**', '**/.playwright-mcp/**'] } },
  preview: { port: 5317, host: '127.0.0.1', strictPort: true },
  optimizeDeps: { entries: pages.map((p) => relative(ROOT, p).split(sep).join('/')) },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    reportCompressedSize: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input,
      output: {
        // три библиотеки — отдельными стабильными файлами: они меняются реже
        // страниц и кешируются браузером между всеми страницами сайта
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'three';
          if (id.includes('node_modules/gsap/') || id.includes('node_modules/lenis/')) return 'motion';
          return undefined;
        },
      },
    },
  },
});

export { pages };
