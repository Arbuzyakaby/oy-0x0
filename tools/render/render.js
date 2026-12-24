// Позы и цвета — как на полке старой главной (js/pages/home.js), но крупнее:
// картинка стоит в карточке одна. Готовность — window.__done.
import { createStage } from '../../js/core/stage.js';
import { createOY0X5E } from '../../js/models/oy0x5e.js';
import { createOY0X6E } from '../../js/models/oy0x6e.js';
import { createOY0X7E } from '../../js/models/oy0x7e.js';
import { createOY0X7L1 } from '../../js/models/oy0x7l1.js';
import { createOY0X8 } from '../../js/models/oy0x8.js';
import { createOY0X7Plus } from '../../js/models/oy0x7plus.js';
import { createOY0X7 } from '../../js/models/oy0x7.js';
import { createOY0X4Q, createOY0X6Q } from '../../js/models/oy0x4q.js';
import { createOYMoth2 } from '../../js/models/oymoth.js';
import { createOY0X5 } from '../../js/models/oy0x5.js';
import { createOY0X5Pro } from '../../js/models/oy0x5pro.js';
import { createOY0X5Butterfly } from '../../js/models/oy0x5butterfly.js';
import { createOY0X6Ultra } from '../../js/models/oy0x6ultra.js';
import { createOY0X5Halo } from '../../js/models/oy0x5halo.js';
import { createOY0X6Texas } from '../../js/models/oy0x6texas.js';
import { createOY0X6, createOY0X6Plus } from '../../js/models/oy0x6.js';
import { createOY0X010 } from '../../js/models/oy0x010.js';
import { createFyrH1 } from '../../js/models/fyrh1.js';
import { createFyrOsmium } from '../../js/models/fyrosmium.js';
import { createFyrKBook } from '../../js/models/fyrkbook.js';

const PI = Math.PI;
const phone = (h, ry, extra = {}) => ({ x: 0, y: 0, fx: 0, fy: 0, fz: 0, rx: 0.06, ry, rz: 0, dist: 4.1 * (h / 160), float: 0, screen: 1, ...extra });
const SHOTS = {
  '0x8': [createOY0X8, 'meteor', phone(161, PI - .42)],
  '0x8-front': [createOY0X8, 'meteor', phone(161, -.36)],
  '0x8-layers': [createOY0X8, 'meteor', phone(161, PI - 1.13, { open: 1, dist: 4.65 })],
  '0x8-camera': [createOY0X8, 'meteor', phone(161, PI - .4, { fy: .57, floatLens: 1, dist: 2.03 })],
  '0x8-selfie': [createOY0X8, 'meteor', phone(161, .83, { fy: .69, lift: 1, dist: 1.24 })],
  '0x5e': [createOY0X5E, 'blank', phone(156.4, -PI + 0.5, { seam: 1 })],
  '0x6e': [createOY0X6E, 'blue', phone(156.4, -PI + 0.5, { seam: 1 })],
  '0x7e': [createOY0X7E, 'chalk', phone(155.8, PI - 0.44)],
  '0x7l1': [createOY0X7L1, 'laser', phone(156, .56)],
  '0x7l1-layers': [createOY0X7L1, 'laser', phone(156, 1.02, { explode: .82, rx: .16, dist: 4.4 })],
  '0x7plus-front': [createOY0X7Plus, 'sunset', phone(172.5, -.38)],
  '0x7plus': [createOY0X7Plus, 'titanium', phone(172.5, PI - 0.44)],
  '0x7': [createOY0X7, 'graphite', phone(150.8, PI - 0.44)],
  '0x4q': [createOY0X4Q, 'tuile', phone(150.4, -PI + 0.5)],
  '0x6q': [createOY0X6Q, 'tuile', phone(150.4, -PI + 0.5)],
  '0x010': [createOY0X010, 'red', phone(146, -PI + 0.5)],
  moth2: [createOYMoth2, 'orange', phone(166.7, -PI + 0.5)],
  '0x5': [createOY0X5, 'puls', phone(150.8, -PI + 0.5)],
  '0x6': [createOY0X6, 'lime', phone(150.6, -PI + 0.5)],
  '0x6plus': [createOY0X6Plus, 'azure', phone(163.8, -PI + 0.5)],
  '0x5pro': [createOY0X5Pro, 'iris', phone(164.2, -PI + 0.55, { ext: 1 })],
  '0x5butterfly': [createOY0X5Butterfly, 'peacock', phone(128, -PI + 0.5, { fold: 1 })],
  '0x6ultra': [createOY0X6Ultra, 'ultramarine', phone(130, -PI + 0.5, { fold: 1 })],
  '0x5halo': [createOY0X5Halo, 'noon', phone(152, -0.5, { fold: 1 })],
  // очки — широкие: снимаем в кадре 900 × 500, дужки раскрыты, стёкла чуть тонированы
  '0x6texas': [createOY0X6Texas, 'dune', { x: 0, y: 0, fx: 0, fy: 0, fz: -0.42, rx: 0.16, ry: -0.55, rz: 0.03, dist: 4.2, float: 0, vis: 1, spin: 0, fold: 0, shade: 0.4 }],
  h1: [createFyrH1, 'polarnatt', { x: 0, y: 0, fx: 0, fy: 0, fz: 0, rx: 0.1, ry: PI - 0.5, rz: 0.04, dist: 5.1, float: 0, vis: 1, spin: 0, screen: 1 }, 'lock'],
  osmium: [createFyrOsmium, 'polarnatt', { x: 0, y: 0, fx: 0, fy: 0, fz: 0, rx: 0.5, ry: -0.45, rz: 0.08, dist: 2.1, float: 0, vis: 1, crown: 0, spin: 0, screen: 1 }, 'face'],
  kbook: [createFyrKBook, 'polarnatt', { x: 0, y: -0.02, fx: 0, fy: 0, fz: 0, rx: 0.34, ry: -0.5, rz: 0.02, dist: 8.6, float: 0, vis: 1, spin: 0, lid: 0.82, keys: 0.5, screen: 1 }, 'desk'],
};

const id = new URLSearchParams(location.search).get('id');
const [create, color, pose, screen] = SHOTS[id];
const canvas = document.querySelector('canvas');
if (id === 'kbook') Object.assign(canvas.style, { width: '900px', height: '600px' });
if (id === '0x6texas') Object.assign(canvas.style, { width: '900px', height: '500px' });
const stage = createStage(canvas, create, { fitCanvas: true });
stage.setReduced(true);
stage.setTarget(pose);
stage.setBodyColor(color, true);
const { fallback } = await stage.ready;
if (screen) { stage.setScreen(screen, { accent: '#2F6BFF' }); stage.redrawScreen?.(); }
stage.snap();
for (let i = 0; i < 12; i++) await new Promise((r) => requestAnimationFrame(r));
stage.snap();
await new Promise((r) => requestAnimationFrame(r));
window.__done = { fallback, quality: stage.debug.quality };
window.__ids = Object.keys(SHOTS);
