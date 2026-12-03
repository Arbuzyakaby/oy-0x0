// Статический сервер, похожий на GitHub Pages: gzip, /папка/ → index.html,
// неизвестное → 404.html, Cache-Control: max-age=600. Нужен, чтобы смотреть
// собранный dist/ и честно сравнивать скорость старой и новой версии.
//   node tools/serve.mjs [папка=dist] [порт=5319]
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { join, extname, resolve, sep } from 'node:path';

const ROOT = resolve(process.argv[2] || 'dist');
const PORT = Number(process.argv[3] || 5319);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};
// GitHub Pages сжимает текст и GLB (application/octet-stream у него тоже идёт в gzip)
const ZIP = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.glb', '.txt']);
const cache = new Map();

async function find(path) {
  let p = join(ROOT, decodeURIComponent(path));
  if (!p.startsWith(ROOT + sep) && p !== ROOT) return null;
  try {
    const s = await stat(p);
    if (s.isDirectory()) p = join(p, 'index.html');
    await stat(p);
    return p;
  } catch { return null; }
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  let file = await find(url.pathname);
  let status = 200;
  if (!file) {
    // /0x5 → /0x5/ как у Pages
    if (!url.pathname.endsWith('/') && await find(url.pathname + '/')) {
      res.writeHead(301, { Location: url.pathname + '/' + url.search }).end();
      return;
    }
    file = join(ROOT, '404.html');
    status = 404;
  }
  const ext = extname(file);
  let body;
  try { body = await readFile(file); } catch { res.writeHead(404).end(); return; }
  const headers = { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'max-age=600' };
  if (ZIP.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    const key = createHash('sha1').update(body).digest('hex'); // после пересборки — новое содержимое, новый ключ
    if (!cache.has(key)) cache.set(key, gzipSync(body, { level: 6 }));
    body = cache.get(key);
    headers['Content-Encoding'] = 'gzip';
    headers.Vary = 'Accept-Encoding';
  }
  headers['Content-Length'] = body.length;
  res.writeHead(status, headers).end(req.method === 'HEAD' ? undefined : body);
}).listen(PORT, '127.0.0.1', () => console.log(`${ROOT} → http://127.0.0.1:${PORT}`));
