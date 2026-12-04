/* =========================================================================
   OY 0X6 Ultra — описание 3D-модели: «Один за троих». Третья книжка OY:
   две половины по 4,4 мм на петле «Имаго 2» (гладкий бочонок, как у
   0X5 Butterfly). Левая половина (Left) складывается на правую, корешок
   (Hinge) поворачивается на половину угла. На спинке правой половины — от
   0X5 Pro: шайба «Тубус 2» (ободок неподвижен, колена Tube1/Tube2
   растягиваются, голова Head уезжает от спинки на 18 мм) и цветной E Ink
   3,1″ под ней. Над объективами — электрохромное «Затмение» (EyeTint).
   В нижней грани — 0Pen 3 (Pen). Два «Рубильника», «Маяк» в торце петли.
   Экраны светлые, «бумажные» — как страница: внутренний (ScreenL + ScreenR
   с общей развёрткой), внешний (Cover) и E Ink — три canvas.

   Состояние: fold 0 — раскрыт, 1 — сложен; ext 0…1 — шайба; tint 0…1 —
   «Затмение»; pen 0…1 — насколько вынут 0Pen 3; rub, rub2 — 0…2; torch;
   screen, cover — яркость экранов. Сложенный телефон модель сама сдвигает
   к центру кадра. Процедурная резервная модель с теми же именами нод.
   ========================================================================= */

import * as THREE from 'three';
import { MM, roundRect, slab, boxG, cylZ, makeBeam } from './oy0x0.js';

// body — спинка, frame — рамка, ободок шайбы и петля; ui — акцент экранов;
// paper/inkFg/inkAcc — бумага E Ink под матовым стеклом, чернила и цветная капля
export const U_COLORS = {
  // «Ультрамарин» — лицо модели: краска «из-за моря», когда-то её тёрли из лазурита
  ultramarine: { label: 'Ультрамарин', body: 0x24399C, frame: 0xB7BFD6, ui: '#2C46C8', css: '#2A44B8', paper: '#E4E1D8', inkFg: '#17181D', inkAcc: '#3550C8' },
  orange: { label: 'Мандариновый', body: 0xF28C28, frame: 0xE9DCCB, ui: '#D9681A', css: '#F28C28', paper: '#E6DFD2', inkFg: '#1E1710', inkAcc: '#D9741E' },
  iris: { label: 'Радужка', body: 0x1E4650, frame: 0x5E6A6E, ui: '#22737F', css: '#1E4650', paper: '#DCDFD8', inkFg: '#0D1B1E', inkAcc: '#2E8A96' },
  peacock: { label: 'Павлиний глаз', body: 0x4A1430, frame: 0x6B2A44, ui: '#9C2E62', css: '#6A2046', paper: '#E3DCD8', inkFg: '#1F0A14', inkAcc: '#A23A6C' },
  graphite: { label: 'Графит', body: 0x2E3033, frame: 0x8A8E93, ui: '#3E434C', css: '#3A3C40', paper: '#DFDED9', inkFg: '#141517', inkAcc: '#5A6070' },
};
export const SCREEN_MODES = ['off', 'title', 'lock', 'desk', 'exe', 'camera', 'pen', 'retina', 'switch'];
export const COVER_MODES = ['title', 'lock', 'camera', 'retina', 'switch'];
export const INK_MODES = ['clock', 'title', 'note', 'rec', 'desk', 'love'];

// Геометрия, мм — как в blender/build_oy0x6ultra.py
const HALF_W = 75, H = 130, HH = 65, HD = 2.2, GAP = 0.3;
const PIVOT_Y = -HD - 0.4;
const HINGE_R = HD - PIVOT_Y;                 // 4,8 мм: сложенный — 9,6 мм
const HINGE_TORCH_R = HINGE_R - 1.2;
const XC = GAP + HALF_W / 2;
const RUB_STEP = 0.003;                       // м
const SCR = { w: 2 * (GAP + HALF_W - 1.6), h: H - 3.2 };
const COVER = { w: HALF_W - 1.9, h: H - 1.9 };
const PZ = HH - 27;
const BEZEL_H = 1.0;
const EXT_MM = 18;
const EINK = { w: HALF_W - 12, h: 46, top: PZ - 20 - 5 };
const PEN_OUT = 100;                          // мм — 0Pen 3 выдвигается почти целиком
const FOLDED_SHIFT = { x: (GAP + HALF_W - HINGE_R) / 2 * MM, z: 2.5 * MM };

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const pad2 = (n) => String(n).padStart(2, '0');
const SANS = (px, wt = 600) => `${wt} ${px}px "Onest", system-ui, sans-serif`;
const MONO = (px, wt = 500) => `${wt} ${px}px "JetBrains Mono", ui-monospace, monospace`;
const SERIF = (px, wt = 400, it = false) => `${it ? 'italic ' : ''}${wt} ${px}px "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif`;
const PAPER = '#F7F4EC';
const INK = '#1B1D24';
const MUTED = 'rgba(27,29,36,.55)';
const DAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

/* ---------- Гравюра: залив, холмы и маяк Fyr на горизонте ---------- */

// Видоискатель «Тубуса 2»: мир нарисован тонкими линиями, как гравюра в книге.
// zoom 1…20 — центр зума на маяке; на 20× читается табличка над дверью.
export function drawView(g, w, h, { zoom = 1, accent = '#2C46C8', paper = '#F4F1E8', tint = 0 } = {}) {
  g.save();
  g.fillStyle = paper;
  g.fillRect(0, 0, w, h);
  const fx = w * 0.68, fy = h * 0.56;
  g.translate(fx, fy);
  g.scale(zoom, zoom);
  g.translate(-fx, -fy);
  const lw = (px) => Math.max(px / zoom, 0.25);
  const hor = h * 0.585;
  // небо: штриховка горизонтальными линиями, гуще к горизонту
  g.strokeStyle = 'rgba(44,70,200,.22)';
  for (let y = h * 0.05; y < hor - 4; y += h * 0.018) {
    const k = (y - h * 0.05) / (hor - h * 0.05);
    g.lineWidth = lw(0.6 + k * 1.4);
    g.beginPath();
    g.moveTo(-w, y);
    g.lineTo(w * 2, y);
    g.stroke();
  }
  // солнце — пустой круг
  g.strokeStyle = 'rgba(27,29,36,.5)';
  g.lineWidth = lw(1.4);
  g.beginPath();
  g.arc(w * 0.24, h * 0.3, h * 0.07, 0, Math.PI * 2);
  g.fillStyle = paper;
  g.fill();
  g.stroke();
  // море
  g.fillStyle = 'rgba(44,70,200,.08)';
  g.fillRect(-w, hor, w * 3, h);
  g.strokeStyle = 'rgba(27,29,36,.32)';
  for (let i = 0; i < 26; i++) {
    const y = hor + 3 + i * i * h * 0.0011;
    g.lineWidth = lw(0.5 + i * 0.05);
    g.beginPath();
    for (let x = -w; x < w * 2; x += w * 0.02) {
      const yy = y + Math.sin(x * 0.02 + i * 1.7) * (0.6 + i * 0.12);
      if (x === -w) g.moveTo(x, yy); else g.lineTo(x, yy);
    }
    g.stroke();
  }
  // мыс с маяком
  g.fillStyle = paper;
  g.strokeStyle = INK;
  g.lineWidth = lw(1.6);
  g.beginPath();
  g.moveTo(w * 0.58, hor + 1);
  g.bezierCurveTo(w * 0.62, hor - h * 0.012, w * 0.66, hor - h * 0.022, w * 0.7, hor - h * 0.02);
  g.bezierCurveTo(w * 0.74, hor - h * 0.018, w * 0.79, hor - h * 0.006, w * 0.84, hor + 1);
  g.closePath();
  g.fill();
  g.stroke();
  for (let i = 0; i < 14; i++) {
    const x = w * (0.62 + i * 0.015);
    g.lineWidth = lw(0.5);
    g.beginPath();
    g.moveTo(x, hor - h * 0.004);
    g.lineTo(x + w * 0.006, hor - h * 0.014 + Math.sin(i) * h * 0.002);
    g.stroke();
  }
  // маяк: башня с полосами, галерея, фонарь, окно и табличка
  const bx = fx, base = hor - h * 0.019, tw = h * 0.007, th = h * 0.052;
  g.lineWidth = lw(1.1);
  g.beginPath();
  g.moveTo(bx - tw, base);
  g.lineTo(bx - tw * 0.72, base - th);
  g.lineTo(bx + tw * 0.72, base - th);
  g.lineTo(bx + tw, base);
  g.closePath();
  g.fillStyle = '#FFFFFF';
  g.fill();
  g.stroke();
  g.fillStyle = accent;
  for (const k of [0.22, 0.58]) {
    const y0 = base - th * k, y1 = base - th * (k + 0.16);
    const xa = tw - (tw * 0.28) * k, xb = tw - (tw * 0.28) * (k + 0.16);
    g.beginPath();
    g.moveTo(bx - xa, y0); g.lineTo(bx - xb, y1); g.lineTo(bx + xb, y1); g.lineTo(bx + xa, y0);
    g.closePath();
    g.fill();
  }
  g.strokeStyle = INK;
  g.lineWidth = lw(0.9);
  g.strokeRect(bx - tw * 1.05, base - th - h * 0.0025, tw * 2.1, h * 0.0025);
  g.fillStyle = '#FFF6D6';
  g.fillRect(bx - tw * 0.55, base - th - h * 0.0105, tw * 1.1, h * 0.008);
  g.strokeRect(bx - tw * 0.55, base - th - h * 0.0105, tw * 1.1, h * 0.008);
  g.beginPath();
  g.moveTo(bx - tw * 0.7, base - th - h * 0.0105);
  g.lineTo(bx, base - th - h * 0.016);
  g.lineTo(bx + tw * 0.7, base - th - h * 0.0105);
  g.closePath();
  g.fillStyle = INK;
  g.fill();
  // свет фонаря — тонкие лучи
  g.strokeStyle = 'rgba(232,180,60,.55)';
  g.lineWidth = lw(0.6);
  for (const a of [-0.18, -0.06, 0.06, 0.18]) {
    g.beginPath();
    g.moveTo(bx, base - th - h * 0.0065);
    g.lineTo(bx + Math.cos(a) * h * 0.06 * (a < 0 ? -1 : 1), base - th - h * 0.0065 + Math.sin(a) * h * 0.02);
    g.stroke();
  }
  // дверь и табличка — видно только на 20×
  g.fillStyle = INK;
  g.fillRect(bx - tw * 0.18, base - th * 0.1, tw * 0.36, th * 0.1);
  g.fillStyle = '#FFFFFF';
  g.fillRect(bx - tw * 0.5, base - th * 0.165, tw, th * 0.045);
  g.strokeStyle = INK;
  g.lineWidth = lw(0.25);
  g.strokeRect(bx - tw * 0.5, base - th * 0.165, tw, th * 0.045);
  g.fillStyle = INK;
  g.font = SERIF(th * 0.028, 600);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('FYR · 1838', bx, base - th * 0.1425);
  // окно смотрителя
  g.fillStyle = '#FFF6D6';
  g.fillRect(bx - tw * 0.12, base - th * 0.48, tw * 0.24, th * 0.06);
  // чайки
  g.strokeStyle = 'rgba(27,29,36,.6)';
  g.lineWidth = lw(1);
  for (const [x, y, s] of [[0.42, 0.22, 1], [0.47, 0.25, 0.8], [0.8, 0.36, 0.6]]) {
    g.beginPath();
    g.moveTo(w * x - s * 9, h * y);
    g.quadraticCurveTo(w * x - s * 4, h * y - s * 6, w * x, h * y);
    g.quadraticCurveTo(w * x + s * 4, h * y - s * 6, w * x + s * 9, h * y);
    g.stroke();
  }
  g.restore();
  if (tint > 0.01) {
    g.fillStyle = `rgba(10,15,30,${(0.92 * tint).toFixed(3)})`;
    g.fillRect(0, 0, w, h);
  }
}

/* ---------- Экраны ---------- */

function status(g, w, h, st, { x0 = 0, x1 = w, ink = MUTED } = {}) {
  const d = new Date(st.now ? Date.now() : Date.now());
  g.font = MONO(h * 0.019, 500);
  g.fillStyle = ink;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillText(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`, x0 + w * 0.035, h * 0.035);
  g.textAlign = 'right';
  const air = st.rub2 >= 1 ? 'ЭФИР ОТКЛ.' : '5G · 86 %';
  g.fillText(air, x1 - w * 0.035, h * 0.035);
}

function paper(g, w, h, fold = true) {
  g.fillStyle = PAPER;
  g.fillRect(0, 0, w, h);
  if (!fold) return;
  const gr = g.createLinearGradient(w / 2 - w * 0.06, 0, w / 2 + w * 0.06, 0);
  gr.addColorStop(0, 'rgba(27,29,36,0)');
  gr.addColorStop(0.5, 'rgba(27,29,36,.07)');
  gr.addColorStop(1, 'rgba(27,29,36,0)');
  g.fillStyle = gr;
  g.fillRect(w / 2 - w * 0.06, 0, w * 0.12, h);
}

function folio(g, w, h, l, r) {
  g.font = MONO(h * 0.016, 500);
  g.fillStyle = MUTED;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillText(l, w * 0.05, h * 0.955);
  g.textAlign = 'right';
  g.fillText(r, w * 0.95, h * 0.955);
}

function drawEye(g, cx, cy, r, { scan = 0, ok = false, accent }) {
  g.save();
  g.strokeStyle = INK;
  g.lineWidth = r * 0.04;
  g.beginPath();
  g.moveTo(cx - r * 1.6, cy);
  g.quadraticCurveTo(cx, cy - r * 1.25, cx + r * 1.6, cy);
  g.quadraticCurveTo(cx, cy + r * 1.25, cx - r * 1.6, cy);
  g.stroke();
  g.beginPath();
  g.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
  g.strokeStyle = accent;
  g.lineWidth = r * 0.05;
  g.stroke();
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r * 0.28, cy + Math.sin(a) * r * 0.28);
    g.lineTo(cx + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6);
    g.lineWidth = r * 0.012;
    g.strokeStyle = 'rgba(44,70,200,.5)';
    g.stroke();
  }
  g.beginPath();
  g.arc(cx, cy, r * 0.26, 0, Math.PI * 2);
  g.fillStyle = INK;
  g.fill();
  if (scan > 0 && !ok) {
    const y = cy - r * 0.9 + scan * r * 1.8;
    g.strokeStyle = accent;
    g.lineWidth = r * 0.03;
    g.beginPath();
    g.moveTo(cx - r * 1.2, y);
    g.lineTo(cx + r * 1.2, y);
    g.stroke();
  }
  if (ok) {
    g.strokeStyle = accent;
    g.lineWidth = r * 0.08;
    g.beginPath();
    g.arc(cx, cy, r * 1.05, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}

// Окно CamelOS 4 Horizon в светлой теме «Стол»
function win(g, x, y, ww, hh, title, accent, { active = false } = {}) {
  g.save();
  g.shadowColor = 'rgba(27,29,36,.14)';
  g.shadowBlur = hh * 0.08;
  g.shadowOffsetY = hh * 0.02;
  roundRect(g, x, y, ww, hh, Math.min(ww, hh) * 0.04);
  g.fillStyle = '#FFFFFF';
  g.fill();
  g.restore();
  g.save();
  roundRect(g, x, y, ww, hh, Math.min(ww, hh) * 0.04);
  g.clip();
  g.fillStyle = active ? accent : '#ECE9E1';
  g.fillRect(x, y, ww, hh * 0.1);
  g.fillStyle = active ? '#FFFFFF' : INK;
  g.font = SANS(hh * 0.05, 600);
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(title, x + ww * 0.05, y + hh * 0.05);
  g.restore();
}

function drawSheet(g, x, y, ww, hh, accent) {
  g.strokeStyle = 'rgba(27,29,36,.12)';
  g.lineWidth = 1.5;
  const rows = 9, cols = 5;
  for (let r = 0; r <= rows; r++) { g.beginPath(); g.moveTo(x, y + (hh * r) / rows); g.lineTo(x + ww, y + (hh * r) / rows); g.stroke(); }
  for (let c = 0; c <= cols; c++) { g.beginPath(); g.moveTo(x + (ww * c) / cols, y); g.lineTo(x + (ww * c) / cols, y + hh); g.stroke(); }
  g.fillStyle = accent;
  for (let c = 1; c < cols; c++) {
    const v = [0.4, 0.62, 0.5, 0.86][c - 1];
    g.globalAlpha = 0.85;
    g.fillRect(x + (ww * c) / cols + ww * 0.03, y + hh * (1 - v * 0.5) - 2, ww / cols - ww * 0.06, (hh * v * 0.5));
    g.globalAlpha = 1;
  }
}

function drawPlan(g, x, y, ww, hh, accent) {
  g.strokeStyle = accent;
  g.lineWidth = 2;
  g.strokeRect(x + ww * 0.08, y + hh * 0.1, ww * 0.84, hh * 0.8);
  g.beginPath();
  g.moveTo(x + ww * 0.5, y + hh * 0.1); g.lineTo(x + ww * 0.5, y + hh * 0.55);
  g.moveTo(x + ww * 0.08, y + hh * 0.55); g.lineTo(x + ww * 0.92, y + hh * 0.55);
  g.moveTo(x + ww * 0.3, y + hh * 0.55); g.lineTo(x + ww * 0.3, y + hh * 0.9);
  g.stroke();
  g.setLineDash([6, 6]);
  g.beginPath();
  g.arc(x + ww * 0.5, y + hh * 0.55, hh * 0.18, Math.PI, Math.PI * 1.5);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = MUTED;
  g.font = MONO(hh * 0.05, 500);
  g.textAlign = 'center';
  g.fillText('6 400 × 4 200', x + ww * 0.5, y + hh * 0.97);
}

export function drawInner(canvas, mode, st = {}) {
  const g = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const acc = st.ui || '#2C46C8';
  g.save();
  g.textBaseline = 'alphabetic';
  if (mode === 'off') { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.restore(); return; }
  paper(g, w, h, mode !== 'camera' && mode !== 'desk');
  const L = w / 2;
  const d = new Date();

  if (mode === 'title') {
    g.fillStyle = INK;
    g.textAlign = 'left';
    g.font = SERIF(h * 0.16, 400, true);
    g.fillText('Один', w * 0.07, h * 0.44);
    g.font = SERIF(h * 0.16, 400);
    g.fillText('за троих.', w * 0.07, h * 0.6);
    g.font = MONO(h * 0.02, 500);
    g.fillStyle = MUTED;
    g.fillText('OY 0X6 ULTRA · ДЕКАБРЬ 2036', w * 0.07, h * 0.22);
    const names = ['Moth 2', '0X5 Pro', '0X5 Butterfly'];
    g.font = SERIF(h * 0.055, 400);
    names.forEach((n, i) => {
      const y = h * (0.34 + i * 0.1);
      g.fillStyle = 'rgba(27,29,36,.45)';
      g.fillText(n, L + w * 0.06, y);
      const tw = g.measureText(n).width;
      g.strokeStyle = acc;
      g.lineWidth = h * 0.004;
      g.beginPath();
      g.moveTo(L + w * 0.06, y - h * 0.018);
      g.lineTo(L + w * 0.06 + tw, y - h * 0.018);
      g.stroke();
    });
    g.fillStyle = acc;
    g.font = SERIF(h * 0.075, 600, true);
    g.fillText('0X6 Ultra', L + w * 0.06, h * 0.7);
    folio(g, w, h, '2', '3');
  } else if (mode === 'lock') {
    status(g, w, h, st);
    g.fillStyle = INK;
    g.textAlign = 'center';
    g.font = SERIF(h * 0.3, 400);
    g.fillText(pad2(d.getHours()), L / 2 + w * 0.02, h * 0.56);
    g.fillText(pad2(d.getMinutes()), L + L / 2 - w * 0.02, h * 0.56);
    g.font = SERIF(h * 0.045, 400, true);
    g.fillStyle = MUTED;
    g.fillText(`${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`, L, h * 0.7);
    g.font = MONO(h * 0.02, 500);
    g.fillStyle = acc;
    g.fillText(st.angle ? `«Имаго 2» держит ${Math.round(st.angle)}°` : 'Смотрите на экран — Love Gen 6 узнает', L, h * 0.8);
    folio(g, w, h, '4', '5');
  } else if (mode === 'desk') {
    g.fillStyle = '#EEF0F6';
    g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, h * 0.4, 0, h);
    gr.addColorStop(0, 'rgba(44,70,200,0)');
    gr.addColorStop(1, 'rgba(44,70,200,.22)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.fillRect(0, 0, w, h * 0.06);
    g.fillStyle = INK;
    g.font = SANS(h * 0.022, 600);
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText('Стол', w * 0.03, h * 0.03);
    g.font = MONO(h * 0.018, 500);
    g.fillStyle = MUTED;
    g.fillText(st.docked ? 'x86-64 · 24 ядра · «Вихрь» 31 дБ' : 'x86-64 · 8 ядер · в руке тихо', w * 0.12, h * 0.03);
    g.textAlign = 'right';
    g.fillText(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`, w * 0.97, h * 0.03);
    win(g, w * 0.04, h * 0.12, w * 0.44, h * 0.62, 'Смета_2036.xlsx', acc, { active: true });
    drawSheet(g, w * 0.07, h * 0.22, w * 0.38, h * 0.46, acc);
    win(g, w * 0.52, h * 0.16, w * 0.44, h * 0.6, 'План дома.dwg', acc);
    drawPlan(g, w * 0.55, h * 0.25, w * 0.38, h * 0.46, acc);
    roundRect(g, w * 0.3, h * 0.86, w * 0.4, h * 0.09, h * 0.03);
    g.fillStyle = 'rgba(255,255,255,.8)';
    g.fill();
    for (let i = 0; i < 6; i++) {
      roundRect(g, w * (0.32 + i * 0.063), h * 0.875, h * 0.06, h * 0.06, h * 0.015);
      g.fillStyle = i === 0 ? acc : ['#E9E5DA', '#D9DEEE', '#E3EBDD', '#F0E1D2', '#E0DCEB'][i - 1];
      g.fill();
    }
  } else if (mode === 'exe') {
    g.fillStyle = '#EEF0F6';
    g.fillRect(0, 0, w, h);
    status(g, w, h, st);
    const name = st.exe || 'program.exe';
    win(g, w * 0.08, h * 0.1, w * 0.84, h * 0.78, `${name} · Мираж 4`, acc, { active: true });
    g.fillStyle = INK;
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.font = SERIF(h * 0.07, 400, true);
    g.fillText(st.exeTitle || name, w * 0.12, h * 0.33);
    g.font = SANS(h * 0.03, 500);
    g.fillStyle = MUTED;
    g.fillText(st.exeNote || 'Запущено как есть: x86-64, без перевода и эмуляции', w * 0.12, h * 0.41);
    const bars = [['Мираж 3, перевод кода', st.t3 || 4.2, 'rgba(27,29,36,.25)'], ['Мираж 4, нативно', st.t4 || 0.5, acc]];
    bars.forEach(([lab, t, c], i) => {
      const y = h * (0.52 + i * 0.13);
      g.font = MONO(h * 0.022, 500);
      g.fillStyle = INK;
      g.fillText(`${lab} · ${String(t).replace('.', ',')} с`, w * 0.12, y);
      g.fillStyle = c;
      g.fillRect(w * 0.12, y + h * 0.02, (w * 0.7) * Math.min(1, t / 4.5), h * 0.035);
    });
  } else if (mode === 'camera') {
    drawView(g, w, h, { zoom: st.zoom || 1, accent: acc, tint: st.tint || 0 });
    g.strokeStyle = 'rgba(255,255,255,.9)';
    g.lineWidth = 3;
    g.strokeRect(w * 0.3, h * 0.3, w * 0.4, h * 0.4);
    g.fillStyle = 'rgba(247,244,236,.9)';
    roundRect(g, L - w * 0.07, h * 0.86, w * 0.14, h * 0.07, h * 0.035);
    g.fill();
    g.fillStyle = INK;
    g.font = MONO(h * 0.03, 600);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const z = st.zoom || 1;
    g.fillText(`${(Math.round(z * 10) / 10).toString().replace('.', ',')}×`, L, h * 0.895);
    g.font = MONO(h * 0.018, 500);
    g.fillStyle = '#FFFFFF';
    g.fillText(z >= 3 ? `«Тубус 2» · шайба +${Math.round(Math.min(1, (z - 3) / 17) * 18)} мм` : 'основная · 200 Мп · 1″', L, h * 0.83);
  } else if (mode === 'pen') {
    status(g, w, h, st);
    g.strokeStyle = 'rgba(44,70,200,.16)';
    g.lineWidth = 2;
    for (let y = h * 0.16; y < h * 0.92; y += h * 0.05) {
      g.beginPath(); g.moveTo(w * 0.05, y); g.lineTo(L - w * 0.03, y); g.moveTo(L + w * 0.03, y); g.lineTo(w * 0.95, y); g.stroke();
    }
    g.fillStyle = INK;
    g.textAlign = 'left';
    g.font = SERIF(h * 0.05, 400, true);
    g.fillText('Заметки', w * 0.06, h * 0.13);
    g.font = SANS(h * 0.026, 500);
    g.fillStyle = MUTED;
    ['0Pen 3 · 8192 уровня', 'задержка 2 мс', 'поворот — зум «Тубуса»', 'на спинку — одной кнопкой'].forEach((t, i) => g.fillText(t, w * 0.06, h * (0.255 + i * 0.1)));
    if (st.penImage) {
      try { g.drawImage(st.penImage, L + w * 0.04, h * 0.12, L - w * 0.08, h * 0.78); } catch { /* холст не готов */ }
    } else {
      g.font = SERIF(h * 0.04, 400, true);
      g.fillStyle = 'rgba(27,29,36,.35)';
      g.fillText('напишите что-нибудь…', L + w * 0.06, h * 0.5);
    }
  } else if (mode === 'retina') {
    status(g, w, h, st);
    const t = ((st.now || performance.now()) / 1400) % 1;
    drawEye(g, L / 2, h * 0.47, h * 0.14, { scan: t, ok: st.ok, accent: acc });
    drawEye(g, L + L / 2, h * 0.47, h * 0.14, { scan: (t + 0.5) % 1, ok: st.ok, accent: acc });
    g.fillStyle = INK;
    g.textAlign = 'center';
    g.font = SERIF(h * 0.045, 400, true);
    g.fillText(st.ok ? 'Узнали. Обоими глазами.' : 'Смотрите в экран', w / 2, h * 0.8);
    g.font = MONO(h * 0.019, 500);
    g.fillStyle = MUTED;
    g.fillText('два сканера сетчатки 940 нм · под пикселями CPix 3 · Love Gen 6', w / 2, h * 0.86);
  } else if (mode === 'switch') {
    status(g, w, h, st);
    const rows = [['Левый «Рубильник»', st.rub2 >= 2 ? '«Тишина»: камеры, микрофоны и сетчатка обесточены' : st.rub2 >= 1 ? '«Эфир»: связь обесточена' : 'всё включено'], ['Правый «Рубильник»', st.rub >= 2 ? '«Затмение» непроглядное, шайба в корпусе' : st.rub >= 1 ? '«Затмение» 50 %' : 'камеры открыты']];
    g.textAlign = 'left';
    rows.forEach(([a, b], i) => {
      const x = i ? L + w * 0.05 : w * 0.05;
      g.fillStyle = INK;
      g.font = SERIF(h * 0.05, 400, true);
      g.fillText(a, x, h * 0.4);
      g.font = SANS(h * 0.028, 500);
      g.fillStyle = MUTED;
      const words = b.split(' ');
      let line = '', y = h * 0.5;
      for (const wd of words) {
        if (g.measureText(line + wd).width > L - w * 0.1) { g.fillText(line, x, y); line = ''; y += h * 0.045; }
        line += wd + ' ';
      }
      g.fillText(line, x, y);
    });
  }
  g.restore();
}

export function drawCover(canvas, mode, st = {}) {
  const g = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const acc = st.ui || '#2C46C8';
  const d = new Date();
  g.save();
  g.fillStyle = PAPER;
  g.fillRect(0, 0, w, h);
  if (mode === 'camera') {
    drawView(g, w, h, { zoom: st.zoom || 1, accent: acc, tint: st.tint || 0 });
    g.fillStyle = 'rgba(247,244,236,.9)';
    roundRect(g, w * 0.36, h * 0.86, w * 0.28, h * 0.05, h * 0.025);
    g.fill();
    g.fillStyle = INK;
    g.font = MONO(h * 0.026, 600);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`${(Math.round((st.zoom || 1) * 10) / 10).toString().replace('.', ',')}×`, w / 2, h * 0.885);
  } else if (mode === 'retina') {
    drawEye(g, w / 2, h * 0.42, w * 0.2, { scan: ((st.now || performance.now()) / 1400) % 1, ok: st.ok, accent: acc });
    g.fillStyle = INK;
    g.textAlign = 'center';
    g.font = SERIF(h * 0.034, 400, true);
    g.fillText(st.ok ? 'Узнали.' : 'Посмотрите сюда', w / 2, h * 0.62);
  } else if (mode === 'title') {
    g.fillStyle = MUTED;
    g.font = MONO(h * 0.018, 500);
    g.textAlign = 'left';
    g.fillText('OY', w * 0.1, h * 0.1);
    g.fillStyle = INK;
    g.font = SERIF(h * 0.12, 400);
    g.fillText('0X6', w * 0.1, h * 0.42);
    g.font = SERIF(h * 0.12, 400, true);
    g.fillStyle = acc;
    g.fillText('Ultra', w * 0.1, h * 0.55);
    g.strokeStyle = INK;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(w * 0.1, h * 0.62);
    g.lineTo(w * 0.9, h * 0.62);
    g.stroke();
    g.font = SERIF(h * 0.028, 400, true);
    g.fillStyle = MUTED;
    g.fillText('Один за троих', w * 0.1, h * 0.67);
  } else {
    g.fillStyle = MUTED;
    g.font = MONO(h * 0.018, 500);
    g.textAlign = 'center';
    g.fillText(st.rub2 >= 1 ? 'ЭФИР ОТКЛ.' : '5G · 86 %', w / 2, h * 0.06);
    g.fillStyle = INK;
    g.font = SERIF(h * 0.2, 400);
    g.fillText(pad2(d.getHours()), w / 2, h * 0.36);
    g.fillText(pad2(d.getMinutes()), w / 2, h * 0.55);
    g.font = SERIF(h * 0.03, 400, true);
    g.fillStyle = MUTED;
    g.fillText(`${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`, w / 2, h * 0.63);
    g.fillStyle = acc;
    g.font = SANS(h * 0.022, 500);
    g.fillText('Раскройте — продолжим на 8,1″', w / 2, h * 0.9);
  }
  g.restore();
}

// E Ink: бумага под матовым стеклом, чернила и одна цветная краска
export function drawInk(canvas, mode, st = {}) {
  const g = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const fg = st.inkFg || '#17181D', ac = st.inkAcc || '#3550C8';
  const d = new Date();
  g.save();
  g.fillStyle = st.paper || '#E4E1D8';
  g.fillRect(0, 0, w, h);
  // зерно бумаги
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(0,0,0,${(Math.random() * 0.05).toFixed(3)})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
  }
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillStyle = fg;
  // E Ink узкий: строка, которая не влезает, уменьшает шрифт, а не уходит за край
  const line = (t, x, y, max = w * 0.88) => {
    let px = parseFloat(/([\d.]+)px/.exec(g.font)?.[1] || '12');
    const min = px * 0.55;
    while (g.measureText(t).width > max && px > min) {
      px *= 0.94;
      g.font = g.font.replace(/[\d.]+px/, `${px.toFixed(1)}px`);
    }
    g.fillText(t, x, y);
  };
  if (mode === 'clock') {
    g.font = SERIF(h * 0.42, 400);
    line(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`, w / 2, h * 0.55);
    g.font = SERIF(h * 0.09, 400, true);
    line(`${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`, w / 2, h * 0.74);
    g.fillStyle = ac;
    g.font = MONO(h * 0.055, 500);
    line('E INK · КАРТИНКА БЕЗ ЭНЕРГИИ', w / 2, h * 0.9);
  } else if (mode === 'title') {
    g.font = MONO(h * 0.06, 500);
    line('ПОСВЯЩАЕТСЯ', w / 2, h * 0.2);
    g.font = SERIF(h * 0.12, 400, true);
    line('Moth 2,', w / 2, h * 0.4);
    line('0X5 Pro', w / 2, h * 0.56);
    line('и 0X5 Butterfly', w / 2, h * 0.72);
    g.fillStyle = ac;
    g.fillRect(w * 0.42, h * 0.82, w * 0.16, h * 0.012);
  } else if (mode === 'note') {
    if (st.image) {
      try { g.drawImage(st.image, w * 0.04, h * 0.04, w * 0.92, h * 0.92); } catch { /* пусто */ }
    } else {
      g.font = SERIF(h * 0.1, 400, true);
      line('Пусто. Напишите 0Pen 3', w / 2, h * 0.55);
    }
  } else if (mode === 'rec') {
    g.fillStyle = '#C8102E';
    g.beginPath();
    g.arc(w * 0.3, h * 0.42, h * 0.1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = fg;
    g.textAlign = 'left';
    g.font = SANS(h * 0.2, 700);
    line('REC', w * 0.43, h * 0.5, w * 0.52);
    g.textAlign = 'center';
    g.font = SERIF(h * 0.085, 400, true);
    line('вас снимают — видно и сзади', w / 2, h * 0.72);
    g.font = MONO(h * 0.06, 500);
    g.fillStyle = ac;
    line(st.recText || '«Тубус 2» · 4K', w / 2, h * 0.88);
  } else if (mode === 'desk') {
    g.font = MONO(h * 0.06, 500);
    line('НА СТОЛЕ', w / 2, h * 0.2);
    g.font = SERIF(h * 0.3, 400);
    line('24', w / 2, h * 0.55);
    g.font = SERIF(h * 0.09, 400, true);
    line('ядра x86-64 · два монитора', w / 2, h * 0.7);
    g.fillStyle = ac;
    g.font = MONO(h * 0.055, 500);
    line('«ВИХРЬ» КРУТИТСЯ · 31 ДБ', w / 2, h * 0.86);
  } else if (mode === 'love') {
    g.font = SERIF(h * 0.16, 400, true);
    line('Love Gen 6', w / 2, h * 0.45);
    const [l1, l2] = st.loveText ? [st.loveText, ''] : ['ключи, сетчатка и «Кошелёк»', '— под замком'];
    g.font = SANS(h * 0.07, 500);
    line(l1, w / 2, h * 0.6);
    if (l2) { g.font = SANS(h * 0.07, 500); line(l2, w / 2, h * 0.7); }
    g.fillStyle = ac;
    g.fillRect(w * 0.44, h * 0.79, w * 0.12, h * 0.012);
  }
  g.restore();
}

/* ---------- Резервная процедурная модель ---------- */

function buildFallback() {
  const c0 = U_COLORS.ultramarine;
  const std = (name, color, o = {}) => new THREE.MeshPhysicalMaterial({ name, color, roughness: 0.45, ...o });
  const mats = {
    Body: std('Body', c0.body),
    Frame: std('Frame', c0.frame, { metalness: 0.9, roughness: 0.3 }),
    Hinge: std('Hinge', c0.frame, { metalness: 0.9, roughness: 0.2 }),
    Bezel: std('Bezel', c0.frame, { metalness: 0.9, roughness: 0.22 }),
    Tube: std('Tube', 0xC3C7CD, { metalness: 1, roughness: 0.16 }),
    Head: std('Head', 0x0C0D10, { roughness: 0.1, clearcoat: 1 }),
    Lens: std('Lens', 0x020306, { roughness: 0.05, clearcoat: 1 }),
    Tint: std('Tint', 0x0A1020, { transparent: true, opacity: 0, depthWrite: false }),
    EInk: std('EInk', 0xDCD8CE, { roughness: 0.85 }),
    Screen: std('Screen', 0x020203),
    CoverScreen: std('CoverScreen', 0x020203),
    Rubilnik: std('Rubilnik', 0xEEF0F6, { metalness: 0.2, roughness: 0.35 }),
    Pen: std('Pen', 0x1C1E24, { metalness: 0.6, roughness: 0.3 }),
    TorchGlow: std('TorchGlow', 0xEDEDED, { emissive: 0xFFFFFF, emissiveIntensity: 0.4 }),
  };
  const root = new THREE.Group();
  root.name = 'OY0X6Ultra';
  const add = (geo, mat, x = 0, y = 0, z = 0, name, parent = root) => {
    const m = new THREE.Mesh(geo, mats[mat]);
    m.position.set(x * MM, y * MM, z * MM);
    if (name) m.name = name;
    parent.add(m);
    return m;
  };
  const plane = (w, h, u0, u1, name, mat, parent, x, y, z, back = false) => {
    const geo = new THREE.PlaneGeometry(w * MM, h * MM);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), 1 - uv.getY(i));
    const m = add(geo, mat, x, y, z, name, parent);
    if (back) m.rotation.y = Math.PI;
    return m;
  };
  const pz = -PIVOT_Y;
  add(slab(HALF_W, H, 9, 4.4, 0.4, 10), 'Frame', XC, 0, 0, 'FrameR');
  add(slab(HALF_W - 1.4, H - 1.4, 8.4, 0.3, 0.1, 10), 'Body', XC, 0, -2.25, 'BodyR');
  plane(SCR.w / 2, SCR.h, 0.5, 1, 'ScreenR', 'Screen', root, SCR.w / 4, 0, 2.35);
  plane(EINK.w, EINK.h, 0, 1, 'EInk', 'EInk', root, XC, EINK.top - EINK.h / 2, -2.45, true);
  const left = new THREE.Group();
  left.name = 'Left';
  left.position.z = pz * MM;
  root.add(left);
  add(slab(HALF_W, H, 9, 4.4, 0.4, 10), 'Frame', -XC, 0, -pz, 'FrameL', left);
  plane(SCR.w / 2, SCR.h, 0, 0.5, 'ScreenL', 'Screen', left, -SCR.w / 4, 0, 2.35 - pz);
  plane(COVER.w, COVER.h, 0, 1, 'Cover', 'CoverScreen', left, -XC, 0, -2.4 - pz, true);
  const hinge = new THREE.Group();
  hinge.name = 'Hinge';
  hinge.position.z = pz * MM;
  root.add(hinge);
  const spine = add(new THREE.CylinderGeometry(HINGE_R * MM, HINGE_R * MM, (H - 0.4) * MM, 32, 1, true, -1.5, 3), 'Hinge', 0, 0, 0, 'HingeCover', hinge);
  spine.rotation.y = Math.PI;
  // шайба: ободок, колена (длина 1 мм вдоль −Z), голова с объективами и «Затмением»
  add(cylZ(20, 1.2), 'Bezel', XC, PZ, -2.6);
  const tube = (r, name) => {
    const geo = new THREE.CylinderGeometry(r * MM, r * MM, MM, 64, 1, true);
    geo.rotateX(Math.PI / 2);
    geo.translate(0, 0, -0.5 * MM);
    const m = add(geo, 'Tube', XC, PZ, -2.3, name);
    m.scale.z = BEZEL_H + 0.5;
    return m;
  };
  tube(18.4, 'Tube1');
  tube(17.6, 'Tube2');
  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(XC * MM, PZ * MM, (-2.3 - BEZEL_H) * MM);
  root.add(head);
  add(cylZ(17.8, 1.2), 'Head', 0, 0, -0.6, null, head);
  for (const [x, y, r] of [[0, 6.2, 5.7], [7.6, -6.4, 4.3], [-8, -6.8, 3.1]]) add(cylZ(r, 0.6), 'Lens', x, y, -1.3, null, head);
  add(cylZ(16.3, 0.05), 'Tint', 0, 0, -1.7, 'EyeTint', head);
  const pen = new THREE.Group();
  pen.name = 'Pen';
  pen.position.set((GAP + HALF_W - 9) * MM, -HH * MM, 0);
  root.add(pen);
  const pg = new THREE.CylinderGeometry(1.55 * MM, 1.55 * MM, 106 * MM, 24);
  pg.translate(0, 53 * MM, 0);
  pen.add(new THREE.Mesh(pg, mats.Pen));
  for (const [name, x, parent, zz] of [['Rubilnik', GAP + 20, root, 0], ['Rubilnik2', -(GAP + 20), left, -pz]]) {
    const rub = new THREE.Group();
    rub.name = name;
    rub.position.set(x * MM, HH * MM, zz * MM);
    parent.add(rub);
    add(boxG(5, 1.4, 2.3), 'Rubilnik', 0, 0.6, 0, null, rub);
  }
  return root;
}

/* ---------- Описание модели для сцены ---------- */

export function createOY0X6Ultra({ phone, scale, isRunning }) {
  const { beam, glow, beamMat } = makeBeam();
  phone.add(beam, glow);

  const mkTex = (cv) => {
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
    tex.anisotropy = 8;
    return tex;
  };
  const makeScreen = (w, h, name) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const tex = mkTex(c);
    const mat = new THREE.MeshStandardMaterial({ name, color: 0x000000, roughness: 0.2, metalness: 0, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1 });
    mat.toneMapped = false;
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -2;
    mat.polygonOffsetUnits = -8;
    return { c, tex, mat };
  };
  const inner = makeScreen(1600, Math.round(1600 * SCR.h / SCR.w), 'Screen');
  const cover = makeScreen(720, Math.round(720 * COVER.h / COVER.w), 'CoverScreen');

  // E Ink не светится: матовый материал с картой цвета; смена — через полную перерисовку
  const inkCanvas = document.createElement('canvas');
  inkCanvas.width = 504;
  inkCanvas.height = Math.round(504 * EINK.h / EINK.w);
  const inkShow = document.createElement('canvas');
  inkShow.width = inkCanvas.width;
  inkShow.height = inkCanvas.height;
  const inkTex = mkTex(inkShow);
  const inkMat = new THREE.MeshStandardMaterial({ name: 'EInk', color: 0xffffff, map: inkTex, roughness: 0.86, metalness: 0, envMapIntensity: 0.35 });
  inkMat.polygonOffset = true;
  inkMat.polygonOffsetFactor = -2;
  inkMat.polygonOffsetUnits = -6;

  const c0 = U_COLORS.ultramarine;
  const bodyMat = new THREE.MeshPhysicalMaterial({ name: 'Body', color: c0.body, metalness: 0, roughness: 0.5, clearcoat: 0.1, clearcoatRoughness: 0.34, envMapIntensity: 0.6 });
  const frameMat = new THREE.MeshStandardMaterial({ name: 'Frame', color: c0.frame, metalness: 1, roughness: 0.28, envMapIntensity: 1.15 });
  const hingeMat = new THREE.MeshStandardMaterial({ name: 'Hinge', color: c0.frame, metalness: 1, roughness: 0.18, envMapIntensity: 1.3 });
  const logoMat = new THREE.MeshStandardMaterial({ name: 'Logo', color: c0.frame, metalness: 1, roughness: 0.16, envMapIntensity: 1.4 });
  const tintMat = new THREE.MeshPhysicalMaterial({ name: 'Tint', color: 0x0A1020, metalness: 0.1, roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0, depthWrite: false, envMapIntensity: 1.3 });

  let color = 'ultramarine';
  const tgt = { body: new THREE.Color(), frame: new THREE.Color() };
  const cur = { body: new THREE.Color(), frame: new THREE.Color() };
  const white = new THREE.Color(0xffffff);
  function setTargets(name) {
    tgt.body.setHex(U_COLORS[name].body);
    tgt.frame.setHex(U_COLORS[name].frame);
  }
  setTargets(color);
  for (const k in cur) cur[k].copy(tgt[k]);

  const screen = { mode: 'title', cover: 'title', zoom: 1, tint: 0, rub: 0, rub2: 0 };
  let lastDraw = 0;
  function redraw(now = performance.now()) {
    const st = { ...screen, now, ui: U_COLORS[color].ui };
    drawInner(inner.c, screen.mode, st);
    drawCover(cover.c, screen.cover, st);
    inner.tex.needsUpdate = true;
    cover.tex.needsUpdate = true;
    lastDraw = now;
  }
  redraw();

  const ink = { mode: 'clock', extra: {}, key: '' };
  function paintInk() {
    const c = U_COLORS[color];
    drawInk(inkCanvas, ink.mode, { ...ink.extra, paper: c.paper, inkFg: c.inkFg, inkAcc: c.inkAcc });
  }
  function showInk(phase) {
    const g = inkShow.getContext('2d');
    if (phase === 'black') { g.fillStyle = '#16171A'; g.fillRect(0, 0, inkShow.width, inkShow.height); }
    else if (phase === 'white') { g.fillStyle = '#ECE9E1'; g.fillRect(0, 0, inkShow.width, inkShow.height); }
    else g.drawImage(inkCanvas, 0, 0);
    inkTex.needsUpdate = true;
  }
  paintInk();
  showInk('image');
  let inkTimers = [];
  function refreshInk(full = true) {
    paintInk();
    inkTimers.forEach(clearTimeout);
    inkTimers = [];
    if (!full) { showInk('image'); return; }
    showInk('black');
    inkTimers.push(setTimeout(() => showInk('white'), 110));
    inkTimers.push(setTimeout(() => showInk('image'), 230));
  }

  const parts = { root: null, left: null, hinge: null, tube1: null, tube2: null, head: null, pen: null, rub: null, rub2: null, base: {}, torchMat: null };
  const torchTarget = new THREE.Color(0xffffff);
  const torchCur = new THREE.Color(0xffffff);

  function setup(root) {
    parts.root = root;
    const byName = {};
    root.traverse((o) => {
      if (!o.isMesh) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) if (m?.name && !byName[m.name]) byName[m.name] = m;
      const swap = (m) => {
        switch (m?.name) {
          case 'Body': return bodyMat;
          case 'Frame': case 'PowerKey': case 'Bezel': case 'Knurl': return frameMat;
          case 'Hinge': return hingeMat;
          case 'Logo': return logoMat;
          case 'Screen': return inner.mat;
          case 'CoverScreen': return cover.mat;
          case 'EInk': return inkMat;
          case 'Tint': return tintMat;
          default: return m;
        }
      };
      o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
      if (o.material === tintMat) o.renderOrder = 4;
    });
    if (byName.Lens) { const m = byName.Lens; m.envMapIntensity = 0.5; m.roughness = 0.04; if ('clearcoat' in m) m.clearcoat = 1; }
    if (byName.LensCoat) { const m = byName.LensCoat; m.color.set(0x14205A); m.metalness = 0.5; m.roughness = 0.06; m.envMapIntensity = 0.9; }
    if (byName.LensChrome) { const m = byName.LensChrome; m.metalness = 1; m.roughness = 0.2; m.envMapIntensity = 1.4; }
    if (byName.Tube) { const m = byName.Tube; m.metalness = 1; m.roughness = 0.14; m.envMapIntensity = 1.5; }
    if (byName.Head) { const m = byName.Head; m.roughness = 0.08; m.envMapIntensity = 1.2; }
    if (byName.CPix) { const m = byName.CPix; m.color.set(0x000000); m.transparent = true; m.opacity = 0.08; m.depthWrite = false; }
    if (byName.PenRing) { const m = byName.PenRing; m.emissive = new THREE.Color(0x3653E0); m.emissiveIntensity = 0.5; }
    parts.torchMat = byName.TorchGlow || null;
    if (parts.torchMat) { parts.torchMat.emissive = new THREE.Color(0xffffff); parts.torchMat.emissiveIntensity = 0.3; parts.torchMat.toneMapped = false; }
    parts.left = root.getObjectByName('Left');
    parts.hinge = root.getObjectByName('Hinge');
    parts.tube1 = root.getObjectByName('Tube1');
    parts.tube2 = root.getObjectByName('Tube2');
    parts.head = root.getObjectByName('Head');
    parts.pen = root.getObjectByName('Pen');
    parts.rub = root.getObjectByName('Rubilnik');
    parts.rub2 = root.getObjectByName('Rubilnik2');
    parts.base = {
      head: parts.head?.position.z ?? 0,
      pen: parts.pen?.position.y ?? 0,
      rub: parts.rub?.position.x ?? 0,
      rub2: parts.rub2?.position.x ?? 0,
    };
    stepColors(1);
  }

  function stepColors(k) {
    for (const key in cur) cur[key].lerp(tgt[key], k);
    torchCur.lerp(torchTarget, k);
    bodyMat.color.copy(cur.body);
    frameMat.color.copy(cur.frame);
    hingeMat.color.copy(cur.frame);
    logoMat.color.copy(cur.frame).lerp(white, 0.15);
  }

  const torchPos = new THREE.Vector3();
  function update(st, dt, { reduced }) {
    const now = performance.now();
    stepColors(reduced ? 1 : 1 - Math.exp(-dt * 6));

    const fold = clamp01(st.fold);
    const a = fold * Math.PI;
    if (parts.left) parts.left.rotation.y = a;
    if (parts.hinge) parts.hinge.rotation.y = a / 2;
    if (parts.root) parts.root.position.set(-FOLDED_SHIFT.x * fold, 0, -FOLDED_SHIFT.z * fold);

    const e = clamp01(st.ext);
    if (parts.head) parts.head.position.z = parts.base.head - EXT_MM * e * MM;
    if (parts.tube1) parts.tube1.scale.z = BEZEL_H + 0.5 + EXT_MM * 0.5 * e;
    if (parts.tube2) parts.tube2.scale.z = BEZEL_H + 0.5 + EXT_MM * e;
    if (parts.pen) parts.pen.position.y = parts.base.pen - PEN_OUT * clamp01(st.pen) * MM;

    const tint = clamp01(st.tint);
    tintMat.opacity = 0.97 * tint;
    tintMat.visible = tint > 0.005;

    if (parts.rub) parts.rub.position.x = parts.base.rub - Math.max(0, Math.min(2, st.rub)) * RUB_STEP;
    if (parts.rub2) parts.rub2.position.x = parts.base.rub2 + Math.max(0, Math.min(2, st.rub2)) * RUB_STEP;

    const ha = a / 2;
    torchPos.set(-Math.sin(ha) * HINGE_TORCH_R * MM, HH * MM, -(PIVOT_Y + Math.cos(ha) * HINGE_TORCH_R) * MM);
    if (parts.root) torchPos.add(parts.root.position);
    torchPos.multiplyScalar(scale);
    beam.position.copy(torchPos).setY(torchPos.y + 0.004);
    glow.position.copy(torchPos).setY(torchPos.y + 0.01);
    const torch = clamp01(st.torch);
    if (parts.torchMat) {
      parts.torchMat.color.copy(torchCur).multiplyScalar(0.93);
      parts.torchMat.emissive.copy(torchCur);
      parts.torchMat.emissiveIntensity = 0.25 + torch * (1.2 + 7.8 * torchCur.g * torchCur.g);
    }
    beamMat.uniforms.uIntensity.value = torch;
    beamMat.uniforms.uColor.value.copy(torchCur);
    beam.visible = torch > 0.002;
    glow.material.opacity = torch;
    glow.material.color.copy(torchCur);
    glow.visible = torch > 0.002;

    inner.mat.emissiveIntensity = clamp01(st.screen) * 0.96;
    cover.mat.emissiveIntensity = clamp01(st.cover) * 0.96;
    const live = screen.mode === 'retina' || screen.cover === 'retina';
    if ((st.screen > 0.02 || st.cover > 0.02) && now - lastDraw > (live ? (reduced ? 1000 : 60) : 1000)) redraw(now);
  }

  return {
    url: '/models/oy0x6ultra.glb',
    state: { fold: 1, ext: 0, tint: 0, pen: 0, rub: 0, rub2: 0, torch: 0, screen: 1, cover: 1 },
    parts,
    setup,
    buildFallback,
    update,
    snap() { stepColors(1); },
    api: {
      setBodyColor(name, instant = false) {
        if (!U_COLORS[name] || name === color) return;
        color = name;
        setTargets(name);
        redraw();
        refreshInk(!instant);
        if (instant || !isRunning()) stepColors(1);
      },
      setTorchColor(name, instant = false) {
        torchTarget.setHex(name === 'red' ? 0xFF2A2A : 0xFFFFFF);
        if (instant || !isRunning()) torchCur.copy(torchTarget);
      },
      // extra.cover — режим внешнего экрана; без него — по смыслу внутреннего
      setScreen(mode, extra = {}) {
        screen.mode = SCREEN_MODES.includes(mode) ? mode : 'lock';
        const c = extra.cover || (mode === 'camera' ? 'camera' : mode === 'retina' ? 'retina' : mode === 'title' ? 'title' : 'lock');
        Object.assign(screen, extra, { cover: COVER_MODES.includes(c) ? c : 'lock' });
        redraw();
      },
      // full: полная перерисовка E Ink (чёрный — белый — картинка); для штрихов пера — без неё
      setInk(mode, extra = {}, full = true) {
        const m = INK_MODES.includes(mode) ? mode : 'clock';
        const key = m + JSON.stringify(extra, (k, v) => (v instanceof HTMLCanvasElement ? `cv${v.dataset.rev || ''}` : v));
        if (key === ink.key && m !== 'note') return;
        ink.key = key;
        ink.mode = m;
        ink.extra = extra;
        refreshInk(full);
      },
      redrawScreen() { redraw(); },
    },
  };
}
