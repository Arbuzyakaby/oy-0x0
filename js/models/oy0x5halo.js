/* =========================================================================
   OY 0X5 Halo — описание 3D-модели: «Со всех сторон».
   Складной наружу: экран — лента, которая идёт по лицу левой половины,
   огибает корешок и продолжается по лицу правой. Сложенный телефон снаружи —
   сплошной экран: спереди, сзади и на корешке. Раскрытый — планшет 8,2″,
   а сзади у него «Изнанка»: ещё два экрана. Верхние и свободные грани — тоже
   экран. Металл только снизу: полированный титан с портами.

   Изнанка тоже сплошная: экран идёт и по обратной стороне петли. При
   складывании этот участок укорачивается (его длина S − Tθ), и лишний экран
   сматывается в рулон внутри правой половины — полосы на спине нет.

   Половины (Left и Right) — жёсткие, из GLB (blender/build_oy0x5halo.py).
   Всё, что гнётся, модель строит сама и пересчитывает при каждом угле:
   лента лица (FaceRibbon) и сердечник корешка под ней (SpineCore).

   Геометрия: правая половина неподвижна, лицо в плоскости z = 0, изнанка —
   z = −T. Петля огибает лентой дугу длиной S = πT: при угле θ дуга имеет
   радиус S/θ, при сложенном телефоне (θ = π) — ровно T, и изнанки половин
   смыкаются. Левая половина продолжает дугу по касательной.

   Состояние: fold 0 — раскрыт, 1 — сложен; cpix 0…1 — окно над камерами;
   torch 0…1 — фонарь «Маяк» в верхней грани; screen 0…1.
   ========================================================================= */

import * as THREE from 'three';
import { MM, roundRect, makeBeam } from './oy0x0.js';
import { drawBay } from './oy0x5pro.js';

// ti — полированный титан нижней грани; ring/ring2 — «ореол» на обоях; ui — акцент CamelOS 3.5
export const HALO_COLORS = {
  noon: { label: 'Полдень', ti: 0xC9C4B8, ring: '#FFE2A8', ring2: '#FFF7E6', ui: '#FFD68A', css: '#C9C4B8' },
  dusk: { label: 'Сумерки', ti: 0x3B5596, ring: '#7D8BFF', ring2: '#C3A6FF', ui: '#9AA6FF', css: '#3B5596' },
  corona: { label: 'Корона', ti: 0xD4AE5E, ring: '#FFB23E', ring2: '#FF5C2E', ui: '#FFB23E', css: '#D4AE5E' },
  newmoon: { label: 'Новолуние', ti: 0x2A2B2F, ring: '#DCE3EE', ring2: '#5F6B7D', ui: '#DCE3EE', css: '#2A2B2F' },
};
export const SCREEN_MODES = ['off', 'lock', 'wall', 'grip', 'camera', 'touch', 'edges', 'crack', 'chip', 'notify'];
export const BACK_MODES = ['off', 'wall', 'viewfinder', 'mirror'];

// Габариты, мм — как в blender/build_oy0x5halo.py
const T = 5.2;                  // толщина половины
const S = Math.PI * T;          // длина ленты на петле: 16,34 мм
const HW = 63;                  // половина от петли до свободного края
const H = 152, HH = H / 2;
const RE = 2.2;                 // радиус свободного края
const RT = 1.0;                 // скругление верхней грани
const TI = 0.9;                 // титановый поясок снизу
const HF = HW - RE;             // плоская часть лица половины
const LR = 2 * HF + S;          // длина ленты лица
const YB = -HH + TI, YT = HH - RT, VH = YT - YB;
const LIFT = 0.04;              // экран над стеклом
// Камеры под CPix 3 — на лице левой половины, у свободного края, сверху
const CAM = { w: 13, top: 6, bottom: 55, width: 16 };
const TORCH_X = S / 2 + HF - 9; // фонарь «Маяк» — в верхней грани правой половины

export const HALO_DIMS = { T, S, HW, H, HF, LR, VH, YB, YT, CAM };

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const SANS = (px, wt = 600) => `${wt} ${px}px "Onest", system-ui, sans-serif`;
const MONO = (px, wt = 600) => `${wt} ${px}px "JetBrains Mono", ui-monospace, monospace`;
const pad2 = (n) => String(n).padStart(2, '0');

/* ---------- Геометрия петли ---------- */

// Точка дуги петли на расстоянии s от края правой половины (плоскость XZ, мм) и нормаль экрана
function arcPoint(s, th) {
  if (th < 1e-4) return { x: S / 2 - s, z: 0, nx: 0, nz: 1 };
  const r = S / th, f = s / r;
  return { x: S / 2 - r * Math.sin(f), z: -r + r * Math.cos(f), nx: -Math.sin(f), nz: Math.cos(f) };
}
// Поворот и сдвиг левой половины: продолжает дугу по касательной
export function leftPose(th) {
  const e = arcPoint(S, th);
  const a = -th;
  const ca = Math.cos(a), sa = Math.sin(a);
  const p0x = -S / 2;
  return { ry: a, x: e.x - p0x * ca, z: e.z + p0x * sa };
}
function toLeft(lx, lz, lp) {
  const ca = Math.cos(lp.ry), sa = Math.sin(lp.ry);
  return { x: lx * ca + lz * sa + lp.x, z: -lx * sa + lz * ca + lp.z };
}
// Точка ленты лица: w от свободного края левой половины (0) до свободного края правой (LR)
function ribbonPoint(w, th, lp) {
  if (w >= HF + S) return { x: S / 2 + (w - HF - S), z: 0, nx: 0, nz: 1 };
  if (w >= HF) return arcPoint(HF + S - w, th);
  const p = toLeft(-S / 2 - (HF - w), 0, lp);
  return { x: p.x, z: p.z, nx: -Math.sin(th), nz: Math.cos(th) };
}
// Центр сложенного/раскрытого телефона — модель сама держит его в середине кадра
function centerOf(fold) {
  const k = clamp01(fold);
  return { x: ((S - T + HW) / 2) * k, z: -T / 2 - (T / 2) * k };
}

/* ---------- Рисунки экрана ---------- */

// Обои: «ореол» — кольцо света вокруг корешка. Сложенный телефон показывает его половинки
// спереди и сзади, и кольцо обходит корпус кругом.
export function drawWallpaper(g, w, h, color = 'noon', { t = 0, dim = 1 } = {}) {
  const c = HALO_COLORS[color] || HALO_COLORS.noon;
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  const cx = w * ((HF + S / 2) / LR), cy = h * 0.47;
  const rx = w * 0.36, ry = h * 0.33;
  g.save();
  g.translate(cx, cy);
  g.scale(1, ry / rx);
  const glow = g.createRadialGradient(0, 0, rx * 0.72, 0, 0, rx * 1.25);
  glow.addColorStop(0, 'rgba(0,0,0,0)');
  glow.addColorStop(0.33, c.ring + Math.round(70 * dim).toString(16).padStart(2, '0'));
  glow.addColorStop(0.45, c.ring2 + Math.round(40 * dim).toString(16).padStart(2, '0'));
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = glow;
  g.beginPath(); g.arc(0, 0, rx * 1.3, 0, Math.PI * 2); g.fill();
  // само кольцо: тонкое, с медленным бликом, который бежит по кругу
  g.lineWidth = rx * 0.018;
  for (let i = 0; i < 72; i++) {
    const a0 = (i / 72) * Math.PI * 2, a1 = a0 + Math.PI * 2 / 72 + 0.01;
    const k = 0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.cos(a0 - t * 0.5), 3);
    g.strokeStyle = i % 2 ? c.ring : c.ring2;
    g.globalAlpha = k * dim;
    g.beginPath(); g.arc(0, 0, rx, a0, a1); g.stroke();
  }
  g.restore();
  g.globalAlpha = 1;
}

function segX(w) { return { back: [0, w * HF / LR], spine: [w * HF / LR, w * (HF + S) / LR], front: [w * (HF + S) / LR, w] }; }

function clock(g, x, y, size, ui, now) {
  const d = new Date(now ? Date.now() : Date.now());
  g.fillStyle = '#F4F6FA';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.font = SANS(size, 300);
  g.fillText(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`, x, y);
  g.font = MONO(size * 0.16, 500);
  g.fillStyle = ui;
  g.fillText(d.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase(), x, y + size * 0.36);
}

// Вертикальная надпись по корешку: уведомления и время текут по сгибу
function spineText(g, x0, x1, h, text, ui, t) {
  g.save();
  const cx = (x0 + x1) / 2;
  g.translate(cx, h / 2);
  g.rotate(-Math.PI / 2);
  g.font = MONO((x1 - x0) * 0.34, 600);
  g.fillStyle = ui;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  const tw = g.measureText(text).width + h * 0.25;
  const off = -((t * 40) % tw);
  for (let x = off - h; x < h; x += tw) g.fillText(text, x, 0);
  g.restore();
}

function drawCpixWindow(g, w, h, k) {
  if (k <= 0.001) return;
  const px = w / LR, py = h / VH;
  const x0 = (CAM.w - CAM.width / 2) * px, x1 = (CAM.w + CAM.width / 2) * px;
  const y0 = CAM.top * py, y1 = CAM.bottom * py;
  // блок пикселей уезжает под соседей ступеньками, сверху вниз
  const rows = 8;
  const rh = (y1 - y0) / rows;
  for (let i = 0; i < rows; i++) {
    const kk = clamp01(k * 1.6 - (i / rows) * 0.6);
    if (kk <= 0) continue;
    g.fillStyle = '#000';
    g.beginPath();
    roundRect(g, x0, y0 + i * rh, (x1 - x0) * kk, rh + 0.5, i === 0 || i === rows - 1 ? 8 * kk : 0);
    g.fill();
  }
  if (k > 0.6) {
    g.strokeStyle = `rgba(255,255,255,${(k - 0.6) * 1.1})`;
    g.lineWidth = 3;
    g.beginPath(); roundRect(g, x0, y0, x1 - x0, y1 - y0, (x1 - x0) / 2); g.stroke();
  }
}

function drawYou(g, x0, x1, h, ui) {
  const w = x1 - x0;
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#2A2F3A');
  bg.addColorStop(1, '#0E1015');
  g.fillStyle = bg;
  g.fillRect(x0, 0, w, h);
  g.fillStyle = '#5B6474';
  g.beginPath(); g.ellipse(x0 + w / 2, h * 0.42, w * 0.2, w * 0.25, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(x0 + w / 2, h * 0.9, w * 0.42, h * 0.24, 0, Math.PI, 0); g.fill();
  g.strokeStyle = ui; g.lineWidth = 3;
  g.beginPath(); g.arc(x0 + w / 2, h * 0.42, w * 0.34, 0, Math.PI * 2); g.stroke();
}

/* Экран лица: одна развёртка на всю ленту — [лицо левой половины | корешок | лицо правой].
   Сложенный телефон: правая половина — сторона к вам, левая — спина с камерами. */
export function drawFace(canvas, mode, st = {}) {
  const g = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const t = (st.now || performance.now()) / 1000;
  const c = HALO_COLORS[st.color] || HALO_COLORS.noon;
  const ui = c.ui;
  const seg = segX(w);
  g.textAlign = 'center';
  if (mode === 'off') { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); return; }
  drawWallpaper(g, w, h, st.color, { t, dim: mode === 'lock' || mode === 'wall' ? 1 : 0.55 });

  const [fx0, fx1] = seg.front, [bx0, bx1] = seg.back, [sx0, sx1] = seg.spine;
  const fw = fx1 - fx0;
  if (mode === 'lock' || mode === 'grip' || mode === 'notify') {
    clock(g, (fx0 + fx1) / 2, h * 0.3, fw * 0.3, ui, true);
    spineText(g, sx0, sx1, h, st.ticker || 'ОРЕОЛ · CAMELOS 3.5 · ', ui, t);
    if (mode === 'notify' && st.note) {
      g.fillStyle = 'rgba(20,22,28,.86)';
      g.beginPath(); roundRect(g, fx0 + fw * 0.08, h * 0.44, fw * 0.84, h * 0.13, 26); g.fill();
      g.fillStyle = ui; g.font = MONO(fw * 0.035, 600); g.textAlign = 'left';
      g.fillText('СООБЩЕНИЕ', fx0 + fw * 0.13, h * 0.478);
      g.fillStyle = '#F4F6FA'; g.font = SANS(fw * 0.05, 500);
      g.fillText(String(st.note).slice(0, 28), fx0 + fw * 0.13, h * 0.535);
      g.textAlign = 'center';
    }
  } else if (mode === 'camera') {
    // видоискатель — на той стороне, которая смотрит на вас
    const vf = st.vf || 'front';
    if (vf === 'front') {
      g.save(); g.beginPath(); g.rect(fx0, 0, fw, h); g.clip(); g.translate(fx0, 0);
      drawBay(g, fw, h, { t, zoom: 1.3, accent: ui });
      g.restore();
      g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(0, 0, fx0, h);
    } else if (vf === 'back') { g.save(); g.beginPath(); g.rect(bx0, 0, bx1 - bx0, h); g.clip(); drawYou(g, bx0, bx1, h, ui); g.restore(); }
    else if (vf === 'face') { drawYou(g, 0, w, h, ui); }
    g.fillStyle = 'rgba(0,0,0,.5)';
    g.font = MONO(fw * 0.04, 600);
    if (vf === 'front') {
      g.fillStyle = '#fff'; g.beginPath(); g.arc((fx0 + fx1) / 2, h * 0.9, fw * 0.07, 0, Math.PI * 2); g.fill();
      g.fillStyle = ui; g.fillText('1″ · 24 мм', (fx0 + fx1) / 2, h * 0.08);
    }
  } else if (mode === 'touch') {
    clock(g, (fx0 + fx1) / 2, h * 0.3, fw * 0.3, ui, true);
    spineText(g, sx0, sx1, h, 'ОТПЕЧАТОК · ', ui, t);
    if (st.touch) {
      const x = st.touch.u * w, y = st.touch.v * h, k = clamp01(st.touch.k ?? 1);
      for (let i = 0; i < 9; i++) {
        g.strokeStyle = `rgba(255,255,255,${0.75 * k * (1 - i / 10)})`;
        g.lineWidth = 3;
        g.beginPath(); g.ellipse(x, y, (10 + i * 9) * (0.6 + 0.4 * k), (14 + i * 11) * (0.6 + 0.4 * k), 0, 0, Math.PI * 2); g.stroke();
      }
      if (st.touch.ok) { g.fillStyle = ui; g.font = MONO(fw * 0.05, 700); g.fillText('ОТКРЫТО', x, y - 150); }
    }
  } else if (mode === 'edges') {
    spineText(g, sx0, sx1, h, st.ticker || '', ui, t);
    clock(g, (fx0 + fx1) / 2, h * 0.3, fw * 0.24, ui, true);
  } else if (mode === 'crack') {
    clock(g, (fx0 + fx1) / 2, h * 0.3, fw * 0.3, ui, true);
    if (st.crack) {
      const { lines = [], zone = null } = st.crack;
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2;
      for (const l of lines) { g.beginPath(); l.forEach(([u, v], i) => (i ? g.lineTo(fx0 + u * fw, v * h) : g.moveTo(fx0 + u * fw, v * h))); g.stroke(); }
      if (zone) {
        g.fillStyle = '#000';
        g.beginPath(); g.ellipse(fx0 + zone.u * fw, zone.v * h, zone.r * fw, zone.r * fw * 1.1, 0, 0, Math.PI * 2); g.fill();
        g.setLineDash([10, 8]); g.strokeStyle = ui; g.lineWidth = 3; g.stroke(); g.setLineDash([]);
      }
    }
  } else if (mode === 'chip') {
    const cx = (fx0 + fx1) / 2, cy = h * 0.46, R = fw * 0.36;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2 - Math.PI / 2;
      const big = i < 8, mid = i >= 8 && i < 20;
      const lit = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2 + i * 0.6));
      g.fillStyle = big ? ui : mid ? '#B9C2D4' : '#5D6676';
      g.globalAlpha = lit;
      g.beginPath(); g.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, big ? 13 : mid ? 10 : 7, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#F4F6FA'; g.font = SANS(fw * 0.09, 300); g.fillText('GP35', cx, cy + fw * 0.03);
    g.fillStyle = ui; g.font = MONO(fw * 0.04, 600); g.fillText('ULTRA · 32', cx, cy + fw * 0.1);
  }

  // половина, которая смотрит от вас, гаснет («Хват и стороны»)
  if (st.dimBack > 0) { g.fillStyle = `rgba(0,0,0,${0.97 * st.dimBack})`; g.fillRect(bx0, 0, bx1 - bx0, h); }
  if (st.dimFront > 0) { g.fillStyle = `rgba(0,0,0,${0.97 * st.dimFront})`; g.fillRect(fx0, 0, fx1 - fx0, h); }
  // маска страницы: мёртвые зоны и ладонь — в той же развёртке
  if (st.mask) g.drawImage(st.mask, 0, 0, w, h);
  drawCpixWindow(g, w, h, st.cpix || 0);
}

// Изнанка: два экрана на спинках половин (видны, когда телефон раскрыт)
export function drawBack(canvas, mode, st = {}) {
  const g = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const t = (st.now || performance.now()) / 1000;
  const c = HALO_COLORS[st.color] || HALO_COLORS.noon;
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  if (mode === 'off') return;
  if (mode === 'wall') {
    drawWallpaper(g, w, h, st.color, { t, dim: 0.8 });
  } else if (mode === 'viewfinder') {
    // раскрыт и развёрнут камерами к миру: вся изнанка — видоискатель
    drawBay(g, w, h, { t, zoom: 1.05, accent: c.ui });
    g.fillStyle = '#fff'; g.beginPath(); g.arc(w * 0.78, h * 0.88, w * 0.035, 0, Math.PI * 2); g.fill();
  } else if (mode === 'mirror') {
    // тот, кого снимают, видит себя на изнанке
    drawYou(g, 0, w, h, c.ui);
  }
}

// Грани: бегущая строка по верхним и свободным граням
export function drawEdge(canvas, st = {}) {
  const g = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const t = (st.now || performance.now()) / 1000;
  const c = HALO_COLORS[st.color] || HALO_COLORS.noon;
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  const grd = g.createLinearGradient(0, 0, w, 0);
  grd.addColorStop(0, c.ring + '00');
  grd.addColorStop(0.5, c.ring + '55');
  grd.addColorStop(1, c.ring + '00');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  const text = st.ticker || 'CAMELOS 3.5 · ОРЕОЛ · ';
  g.font = MONO(h * 0.56, 600);
  g.fillStyle = c.ui;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  const tw = g.measureText(text).width + h;
  const off = -((t * 60) % tw);
  for (let x = off; x < w; x += tw) g.fillText(text, x, h / 2);
  if (st.dim) { g.fillStyle = `rgba(0,0,0,${st.dim})`; g.fillRect(0, 0, w, h); }
}

/* ---------- Сетки, которые модель строит сама ---------- */

function makeRibbon(cols) {
  const n = cols.length;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 2 * 3), nor = new Float32Array(n * 2 * 3), uv = new Float32Array(n * 2 * 2);
  for (let i = 0; i < n; i++) {
    const u = cols[i] / LR;
    uv.set([u, 0, u, 1], i * 4);
  }
  const idx = [];
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    idx.push(a, b, c, c, b, d);
  }
  geo.setIndex(idx);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
const ARC_SEG = 32;
const RIBBON_COLS = [0, HF * 0.5, ...Array.from({ length: ARC_SEG + 1 }, (_, i) => HF + (S * i) / ARC_SEG), HF + S + HF * 0.5, LR];
function updateRibbon(geo, th, lp) {
  const pos = geo.attributes.position.array, nor = geo.attributes.normal.array;
  RIBBON_COLS.forEach((w, i) => {
    const p = ribbonPoint(w, th, lp);
    const x = (p.x + p.nx * LIFT) * MM, z = (p.z + p.nz * LIFT) * MM;
    pos.set([x, YT * MM, z, x, YB * MM, z], i * 6);
    nor.set([p.nx, 0, p.nz, p.nx, 0, p.nz], i * 6);
  });
  geo.attributes.position.needsUpdate = true;
  geo.attributes.normal.needsUpdate = true;
  geo.computeBoundingSphere();
}

// Сердечник петли: кольцевой сектор между лентой и изнанкой, от yA до yB.
// Группы: 0 — под лентой, 1 — изнанка петли, 2 — торцы.
// Изнанка петли — тоже экран: продолжение изнанки правой половины. Её длина при угле θ —
// S − Tθ: при складывании она укорачивается до нуля, и лишний экран сматывается в рулон
// внутри правой половины. Раскрытый телефон сзади — сплошной экран, без полосы.
function makeCore() {
  const n = ARC_SEG + 1;
  const geo = new THREE.BufferGeometry();
  const verts = n * 8;
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
  // развёртка изнанки петли — в общей развёртке изнанки, между половинами [правая | петля | левая]
  const uv = new Float32Array(verts * 2);
  const vTop = (YT - (HH - 0.3)) / VH, vBot = (YT - (-HH + TI)) / VH;
  for (let j = 0; j < n; j++) {
    const u = (HF + (S * j) / ARC_SEG) / LR;
    uv.set([u, vTop], (2 * n + j) * 2);
    uv.set([u, vBot], (3 * n + j) * 2);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const o = (k, j) => (k * n + j);
  const outer = [], inner = [], caps = [];
  for (let i = 0; i < n - 1; i++) {
    // наружная (под лентой): ряды 0 (верх) и 1 (низ), нормаль наружу
    outer.push(o(0, i), o(0, i + 1), o(1, i), o(0, i + 1), o(1, i + 1), o(1, i));
    // внутренняя (изнанка петли): ряды 2 и 3, обратный обход
    inner.push(o(2, i), o(3, i), o(2, i + 1), o(2, i + 1), o(3, i), o(3, i + 1));
    // торцы: верх (наружный ряд 4, внутренний 5) — нормаль вверх; низ (6, 7) — вниз
    caps.push(o(4, i), o(5, i), o(4, i + 1), o(4, i + 1), o(5, i), o(5, i + 1));
    caps.push(o(6, i), o(6, i + 1), o(7, i), o(6, i + 1), o(7, i + 1), o(7, i));
  }
  geo.setIndex([...outer, ...inner, ...caps]);
  geo.addGroup(0, outer.length, 0);
  geo.addGroup(outer.length, inner.length, 1);
  geo.addGroup(outer.length + inner.length, caps.length, 2);
  return geo;
}

function updateCore(geo, th, yA, yB) {
  const n = ARC_SEG + 1;
  const pos = geo.attributes.position.array;
  for (let j = 0; j < n; j++) {
    const p = arcPoint((S * j) / ARC_SEG, th);
    const ox = p.x * MM, oz = p.z * MM;
    const ix = (p.x - p.nx * T) * MM, iz = (p.z - p.nz * T) * MM;
    const set = (k, x, y, z) => pos.set([x, y * MM, z], (k * n + j) * 3);
    set(0, ox, yB, oz); set(1, ox, yA, oz);
    set(2, ix, yB, iz); set(3, ix, yA, iz);
    set(4, ox, yB, oz); set(5, ix, yB, iz);
    set(6, ox, yA, oz); set(7, ix, yA, iz);
  }
  geo.attributes.position.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}

// Экран свободной грани: следует за скруглением профиля, развёртка — вдоль высоты
function edgeStrip(side) {
  const pts = [];
  const xf = S / 2 + HW, cx = xf - RE;
  for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 - (i / 8) * Math.PI / 2; pts.push([cx + Math.cos(a) * (RE + LIFT), -RE + Math.sin(a) * (RE + LIFT)]); }
  for (let i = 0; i <= 8; i++) { const a = -(i / 8) * Math.PI / 2; pts.push([cx + Math.cos(a) * (RE + LIFT), -T + RE + Math.sin(a) * (RE + LIFT)]); }
  const geo = new THREE.BufferGeometry();
  const n = pts.length;
  const pos = new Float32Array(n * 2 * 3), uv = new Float32Array(n * 2 * 2);
  pts.forEach(([x, z], i) => {
    const xx = side * x;
    pos.set([xx * MM, YT * MM, z * MM, xx * MM, YB * MM, z * MM], i * 6);
    // у левой половины развёртка зеркальна: строка всё равно читается снизу вверх
    const v = side > 0 ? i / (n - 1) : 1 - i / (n - 1);
    uv.set([1, v, 0, v], i * 4);
  });
  const idx = [];
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    if (side > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, c, b, d);
  }
  geo.setIndex(idx);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}
function topStrip(side) {
  const x0 = S / 2, x1 = S / 2 + HF;
  const g = new THREE.PlaneGeometry((x1 - x0) * MM, (T - 2 * RT) * MM);
  g.rotateX(-Math.PI / 2);
  g.translate(side * ((x0 + x1) / 2) * MM, (HH + LIFT) * MM, -T / 2 * MM);
  return g;
}
function backPlane(side) {
  const x0 = S / 2, x1 = S / 2 + HF;
  const g = new THREE.PlaneGeometry((x1 - x0) * MM, VH * MM);
  g.rotateY(Math.PI);
  g.translate(side * ((x0 + x1) / 2) * MM, ((YT + YB) / 2) * MM, (-T - LIFT) * MM);
  // развёртка изнанки: как видно сзади — [правая | петля | левая]
  const uv = g.attributes.uv, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    const x = p.getX(i) / MM;
    const u = side > 0 ? (S / 2 + HF - x) / LR : (HF + S / 2 - x) / LR;
    uv.setXY(i, u, 1 - uv.getY(i));
  }
  return g;
}

/* ---------- Резервная процедурная модель ---------- */

function halfShape(side) {
  // профиль поперёк половины (x — ширина, y здесь — толщина в z модели)
  const s = new THREE.Shape();
  const xh = S / 2, xf = S / 2 + HW;
  s.moveTo(xh, 0);
  s.lineTo(xf - RE, 0);
  s.absarc(xf - RE, -RE, RE, Math.PI / 2, 0, true);
  s.lineTo(xf, -T + RE);
  s.absarc(xf - RE, -T + RE, RE, 0, -Math.PI / 2, true);
  s.lineTo(xh, -T);
  s.lineTo(xh, 0);
  if (side < 0) {
    const pts = s.getPoints(10).map((p) => new THREE.Vector2(-p.x, p.y)).reverse();
    return new THREE.Shape(pts);
  }
  return s;
}
function halfGeo(side, y0, y1) {
  const g = new THREE.ExtrudeGeometry(halfShape(side), { depth: y1 - y0, bevelEnabled: false, curveSegments: 10 });
  g.rotateX(Math.PI / 2);
  g.translate(0, y1, 0);
  g.scale(MM, MM, MM);
  return g;
}
function buildFallback() {
  const glass = new THREE.MeshPhysicalMaterial({ name: 'Glass', color: 0x050506, roughness: 0.08, clearcoat: 1 });
  const ti = new THREE.MeshStandardMaterial({ name: 'Titanium', color: HALO_COLORS.noon.ti, metalness: 1, roughness: 0.15 });
  const port = new THREE.MeshStandardMaterial({ name: 'Port', color: 0x050505, roughness: 0.6 });
  const root = new THREE.Group();
  root.name = 'OY0X5Halo';
  for (const [name, side] of [['Right', 1], ['Left', -1]]) {
    const g = new THREE.Group();
    g.name = name;
    g.add(new THREE.Mesh(halfGeo(side, -HH + TI, HH), glass));
    g.add(new THREE.Mesh(halfGeo(side, -HH, -HH + TI), ti));
    // порты на нижней грани
    const c = side * (S / 2 + HW / 2);
    const usb = new THREE.Mesh(new THREE.BoxGeometry(8.6 * MM, 0.2 * MM, 2.6 * MM), port);
    usb.position.set((side > 0 ? c : c + 12) * MM, (-HH - 0.05) * MM, -T / 2 * MM);
    g.add(usb);
    root.add(g);
  }
  return root;
}

/* ---------- Описание модели для сцены ---------- */

export function createOY0X5Halo({ phone, scale, isRunning }) {
  const { beam, glow, beamMat } = makeBeam();
  beam.material = beamMat;
  phone.add(beam, glow);

  const mkTex = (cv) => {
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
    tex.anisotropy = 8;
    return tex;
  };
  const emissive = (name, tex, side = THREE.FrontSide) => {
    // OLED под стеклом: чёрный, мягкий блик, отражения приглушены
    const m = new THREE.MeshStandardMaterial({ name, color: 0x000000, roughness: 0.32, metalness: 0, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1, side, envMapIntensity: 0.35 });
    m.toneMapped = false;
    m.polygonOffset = true;
    m.polygonOffsetFactor = -2;
    m.polygonOffsetUnits = -6;
    return m;
  };

  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 1100;
  faceCanvas.height = Math.round(1100 * VH / LR);
  const faceTex = mkTex(faceCanvas);
  const faceMat = emissive('Face', faceTex, THREE.DoubleSide);

  const backCanvas = document.createElement('canvas');
  backCanvas.width = 900;
  backCanvas.height = Math.round(900 * VH / LR);
  const backTex = mkTex(backCanvas);
  const backMat = emissive('Back', backTex);

  const edgeCanvas = document.createElement('canvas');
  edgeCanvas.width = 1024;
  edgeCanvas.height = 40;
  const edgeTex = mkTex(edgeCanvas);
  edgeTex.wrapS = THREE.RepeatWrapping;
  const edgeMat = emissive('Edge', edgeTex, THREE.DoubleSide);

  const glassMat = new THREE.MeshPhysicalMaterial({ name: 'Glass', color: 0x040405, metalness: 0, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.6 });
  const tiMat = new THREE.MeshStandardMaterial({ name: 'Titanium', color: HALO_COLORS.noon.ti, metalness: 1, roughness: 0.12, envMapIntensity: 1.5 });
  const coreTiMat = tiMat;

  let color = 'noon';
  const tgtTi = new THREE.Color(HALO_COLORS.noon.ti), curTi = new THREE.Color(HALO_COLORS.noon.ti);

  const face = { mode: 'lock', color, fold: 1, cpix: 0, mask: null, dimBack: 0, dimFront: 0, ticker: '' };
  const back = { mode: 'off', color };
  const edge = { ticker: '', dim: 0, color };
  let lastDraw = 0;
  function redraw(now = performance.now()) {
    drawFace(faceCanvas, face.mode, { ...face, now });
    faceTex.needsUpdate = true;
    drawBack(backCanvas, back.mode, { ...back, now });
    backTex.needsUpdate = true;
    drawEdge(edgeCanvas, { ...edge, now });
    edgeTex.needsUpdate = true;
    lastDraw = now;
  }

  // гнущиеся части
  const ribbonGeo = makeRibbon(RIBBON_COLS);
  const ribbon = new THREE.Mesh(ribbonGeo, faceMat);
  ribbon.name = 'FaceRibbon';
  ribbon.frustumCulled = false;
  const coreGeo = makeCore();
  const core = new THREE.Mesh(coreGeo, [glassMat, backMat, glassMat]);
  core.name = 'SpineCore';
  core.frustumCulled = false;
  const coreTiGeo = makeCore();
  const coreTi = new THREE.Mesh(coreTiGeo, coreTiMat);
  coreTi.name = 'SpineTitanium';
  coreTi.frustumCulled = false;

  // камеры под CPix 3 на лице левой половины
  const lensGroup = new THREE.Group();
  lensGroup.name = 'Cameras';
  const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x05060A, roughness: 0.04, clearcoat: 1, envMapIntensity: 1.6 });
  const coatMat = new THREE.MeshStandardMaterial({ color: 0x1A1440, metalness: 0.6, roughness: 0.08, envMapIntensity: 1.2 });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x9EA3AA, metalness: 1, roughness: 0.2 });
  const disc = (r, mat, x, y, z, h = 0.3) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * MM, r * MM, h * MM, 48), mat);
    m.rotation.x = Math.PI / 2;
    m.position.set(x * MM, y * MM, z * MM);
    lensGroup.add(m);
    return m;
  };
  const camX = -S / 2 - HF + CAM.w;
  for (const [y, r] of [[YT - 15, 5.8], [YT - 30, 3.9]]) {
    disc(r, ringMat, camX, y, 0, 0.4);
    disc(r - 0.8, lensMat, camX, y, 0.05, 0.4);
    disc((r - 0.8) * 0.55, coatMat, camX, y, 0.1, 0.4);
  }
  const peri = new THREE.Mesh(new THREE.BoxGeometry(7 * MM, 7 * MM, 0.4 * MM), ringMat);
  peri.position.set(camX * MM, (YT - 42) * MM, 0);
  lensGroup.add(peri);
  const periG = new THREE.Mesh(new THREE.BoxGeometry(5.6 * MM, 5.6 * MM, 0.45 * MM), lensMat);
  periG.position.set(camX * MM, (YT - 42) * MM, 0.04 * MM);
  lensGroup.add(periG);
  const flash = disc(1.5, new THREE.MeshStandardMaterial({ color: 0xF2E8C8, emissive: 0xFFF2D0, emissiveIntensity: 0.2 }), camX - 3, YT - 50, 0, 0.4);
  disc(1.1, lensMat, camX + 3, YT - 50, 0, 0.4);
  lensGroup.visible = false;

  // фонарь «Маяк» под CPix в верхней грани правой половины
  const torchMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.0 });
  torchMat.toneMapped = false;
  const torch = new THREE.Mesh(new THREE.BoxGeometry(8 * MM, 0.12 * MM, 2.6 * MM), torchMat);
  torch.position.set(TORCH_X * MM, (HH + LIFT + 0.04) * MM, -T / 2 * MM);
  torch.name = 'Torch';

  const parts = { root: null, left: null, right: null, ribbon, core, lens: lensGroup, beam };
  let lastFold = -1;

  function setup(root) {
    root.traverse((o) => {
      if (!o.isMesh) return;
      const pick = (m) => {
        switch (m?.name) {
          case 'Glass': return glassMat;
          case 'Titanium': return tiMat;
          default: return m;
        }
      };
      o.material = Array.isArray(o.material) ? o.material.map(pick) : pick(o.material);
    });
    parts.root = root;
    parts.left = root.getObjectByName('Left');
    parts.right = root.getObjectByName('Right');
    root.add(ribbon, core, coreTi);
    if (parts.left) {
      parts.left.add(lensGroup);
      parts.left.add(new THREE.Mesh(backPlane(-1), backMat));
      parts.left.add(new THREE.Mesh(edgeStrip(-1), edgeMat));
      parts.left.add(new THREE.Mesh(topStrip(-1), edgeMat));
    }
    if (parts.right) {
      parts.right.add(new THREE.Mesh(backPlane(1), backMat));
      parts.right.add(new THREE.Mesh(edgeStrip(1), edgeMat));
      parts.right.add(new THREE.Mesh(topStrip(1), edgeMat));
      parts.right.add(torch);
    }
    lastFold = -1;
    stepColors(1);
  }

  function applyFold(fold) {
    const th = clamp01(fold) * Math.PI;
    const lp = leftPose(th);
    if (parts.left) {
      parts.left.rotation.set(0, lp.ry, 0);
      parts.left.position.set(lp.x * MM, 0, lp.z * MM);
    }
    updateRibbon(ribbonGeo, th, lp);
    updateCore(coreGeo, th, -HH + TI, HH - 0.3);
    updateCore(coreTiGeo, th, -HH, -HH + TI);
    const c = centerOf(fold);
    if (parts.root) parts.root.position.set(-c.x * MM, 0, -c.z * MM);
  }

  function stepColors(k) {
    curTi.lerp(tgtTi, k);
    tiMat.color.copy(curTi);
  }

  const torchColor = new THREE.Color(0xffffff);
  function update(st, dt, { reduced }) {
    const now = performance.now();
    stepColors(reduced ? 1 : 1 - Math.exp(-dt * 6));
    const f = clamp01(st.fold);
    if (Math.abs(f - lastFold) > 1e-4) { applyFold(f); lastFold = f; face.fold = f; }
    // камеры поднимаются под окном CPix
    const k = clamp01(st.cpix);
    const kStep = Math.abs(k - face.cpix) > 0.02;
    face.cpix = k;
    lensGroup.visible = k > 0.55;
    lensGroup.position.z = (-0.6 + 1.2 * clamp01((k - 0.55) / 0.45)) * MM;   // поднимаются над пикселями на 0,6 мм
    flash.material.emissiveIntensity = 0.2;
    // фонарь: луч вверх из верхней грани правой половины
    const tr = clamp01(st.torch);
    torchMat.emissive.copy(torchColor);
    torchMat.emissiveIntensity = tr * 6;
    torchMat.color.copy(torchColor).multiplyScalar(0.3 + 0.7 * tr);
    const c = centerOf(f);
    const bx = (TORCH_X - c.x) * MM * scale, bz = (-T / 2 - c.z) * MM * scale;
    beam.position.set(bx, (HH * MM) * scale + 0.004, bz);
    glow.position.set(bx, (HH * MM) * scale + 0.01, bz);
    beamMat.uniforms.uIntensity.value = tr;
    beamMat.uniforms.uColor.value.copy(torchColor);
    beam.visible = tr > 0.002;
    glow.material.opacity = tr;
    glow.material.color.copy(torchColor);
    glow.visible = tr > 0.002;

    const sk = clamp01(st.screen);
    faceMat.emissiveIntensity = sk;
    backMat.emissiveIntensity = sk;
    edgeMat.emissiveIntensity = sk;
    if (sk > 0.02 && (kStep || now - lastDraw > (reduced ? 1000 : 66))) redraw(now);
  }

  redraw();
  return {
    url: '/models/oy0x5halo.glb?v=f3d0a6dfe6',
    state: { fold: 1, cpix: 0, torch: 0, screen: 1 },
    parts,
    setup,
    buildFallback,
    update,
    snap() { stepColors(1); },
    api: {
      setBodyColor(name, instant = false) {
        if (!HALO_COLORS[name]) return;
        color = name;
        face.color = back.color = edge.color = name;
        tgtTi.setHex(HALO_COLORS[name].ti);
        if (instant || !isRunning()) stepColors(1);
        redraw();
      },
      setTorchColor(name) { torchColor.setHex(name === 'red' ? 0xFF2A2A : 0xFFFFFF); },
      setScreen(mode, extra = {}) {
        face.mode = SCREEN_MODES.includes(mode) ? mode : 'lock';
        Object.assign(face, extra);
        redraw();
      },
      setBack(mode, extra = {}) {
        back.mode = BACK_MODES.includes(mode) ? mode : 'off';
        Object.assign(back, extra);
        redraw();
      },
      setEdge(extra = {}) { Object.assign(edge, extra); redraw(); },
      setMask(canvas) { face.mask = canvas || null; redraw(); },
      redrawScreen() { redraw(); },
      faceCanvas: () => faceCanvas,
    },
  };
}
