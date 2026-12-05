/* =========================================================================
   OY 0X4Q и OY 0X6Q — описание 3D-моделей линейки Q. Обе 150,4 × 71,2 мм,
   0X4Q — 7,9 мм, 0X6Q — 8,4 мм (аккумулятор больше), гнездо и модули общие.
   У 0X6Q под «Планкой» E Ink «Табличка» (EInk): рисуется на canvas, без
   подсветки, смена картинки — с чёрно-белой вспышкой, как у настоящей бумаги.

   0X4Q: четвёртое поколение линейки Q, 150,4 × 71,2 ×
   7,9 мм. Плоская рамка, матовое стекло сзади, модуль камер «Планка» во всю
   ширину спинки у верхнего края. Шесть модулей лежат в GLB отдельными нодами
   (ModClassic … ModCap), на сцене виден один. Модуль снимается от спинки
   (pull), у «Шторки» шторка сворачивается в кассету (shutter), кнопки «0» и
   «1» утапливаются (key0, key1), фонарь на верхней грани (torch). Экран
   CamelOS 2.5 рисуется на canvas. Процедурная резервная модель.
   ========================================================================= */

import * as THREE from 'three';
import { MM, roundRect, slab, boxG, cylZ, makeBeam } from './oy0x0.js';

// body — спинка, frame — рамка, кнопки и «Планка», ui — акцент CamelOS на экране
export const Q4_COLORS = {
  tuile: { body: 0x9A4128, frame: 0x9A5A3A, ui: '#FF8A5C', label: 'Черепица' },
  seine: { body: 0x4A5C50, frame: 0x45494C, ui: '#8FD0A8', label: 'Сена' },
  calcaire: { body: 0xD3C8B2, frame: 0xBFC2C6, ui: '#E9D9B8', label: 'Известняк' },
  ardoise: { body: 0x222428, frame: 0x34373C, ui: '#9FB3C8', label: 'Сланец' },
};
export const MODULES = ['classic', 'shutter', 'night', 'thermal', 'beam', 'cap'];
const NODE = { classic: 'ModClassic', shutter: 'ModShutter', night: 'ModNight', thermal: 'ModThermal', beam: 'ModBeam', cap: 'ModCap' };
export const SCREEN_MODES = ['off', 'lock', 'camera', 'kill', 'torch', 'sign', 'boot'];
export const TORCH_COLORS = { white: 0xFFFFFF, red: 0xFF2A2A };

// Геометрия, мм — как в blender/build_oy0x4q.py
const W = 71.2, H = 150.4, HH = H / 2;
// E Ink 0X6Q, мм — как в blender/build_oy0x6q.py
const EINK = { w: 2 * (W / 2 - 1.7) - 11, h: 58, cy: HH - 1.7 - 21 - 0.6 - 5.5 - 29 };
const TOP_Y = HH * MM;            // верхняя грань, м
const SCR = { w: W - 3, h: H - 3 };
const PULL = 0.024;               // м: насколько модуль отходит от спинки
const KEY_TRAVEL = 0.00045;       // м: ход кнопки «0» / «1» с фиксацией

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const pad2 = (n) => String(n).padStart(2, '0');
const sans = (px, wt = 700) => `${wt} ${px}px "Onest", system-ui, sans-serif`;
const mono = (px, wt = 600) => `${wt} ${px}px "JetBrains Mono", ui-monospace, monospace`;

/* ---------- Картинка: парижские крыши в сумерках ---------- */

// Одна сцена и для обоев, и для видоискателя, и для демо на странице.
// mode: 'day' — обычная камера, 'night' — монохром с ИК, 'thermal' — тепловизор
export function drawRoofs(g, w, h, { t = 0, mode = 'day', accent = '#FF8A5C' } = {}) {
  const night = mode === 'night', heat = mode === 'thermal';
  const sky = g.createLinearGradient(0, 0, 0, h * 0.7);
  if (heat) { sky.addColorStop(0, '#0B0420'); sky.addColorStop(1, '#2A0B4A'); }
  else if (night) { sky.addColorStop(0, '#05070A'); sky.addColorStop(1, '#1E2A26'); }
  else { sky.addColorStop(0, '#1B2350'); sky.addColorStop(0.5, '#6A4A86'); sky.addColorStop(0.82, '#E8836A'); sky.addColorStop(1, '#FFC98E'); }
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  if (!heat && !night) {
    const sun = g.createRadialGradient(w * 0.7, h * 0.62, 0, w * 0.7, h * 0.62, w * 0.55);
    sun.addColorStop(0, 'rgba(255,236,200,.95)');
    sun.addColorStop(0.15, 'rgba(255,190,140,.45)');
    sun.addColorStop(1, 'rgba(255,160,120,0)');
    g.fillStyle = sun;
    g.fillRect(0, 0, w, h);
  }
  // три ряда крыш: дальний, средний, ближний — с трубами и мансардами
  const rows = [
    { y: 0.58, hgt: 0.07, c: heat ? '#3A1060' : night ? '#2C3A34' : '#7A3E52', seed: 1 },
    { y: 0.68, hgt: 0.1, c: heat ? '#5A1468' : night ? '#3E5048' : '#4A2236', seed: 2 },
    { y: 0.8, hgt: 0.14, c: heat ? '#2A0A40' : night ? '#56685E' : '#2A1420', seed: 3 },
  ];
  for (const r of rows) {
    g.fillStyle = r.c;
    g.beginPath();
    g.moveTo(0, h);
    let x = 0, k = r.seed;
    while (x < w) {
      const bw = w * (0.08 + ((k * 37) % 7) * 0.012);
      const top = h * (r.y - r.hgt * (0.4 + ((k * 13) % 5) * 0.12));
      g.lineTo(x, h * r.y);
      g.lineTo(x + bw * 0.12, top);
      g.lineTo(x + bw * 0.88, top);
      g.lineTo(x + bw, h * r.y);
      // труба
      if (k % 2) { g.lineTo(x + bw, top - h * 0.02); g.lineTo(x + bw + w * 0.012, top - h * 0.02); g.lineTo(x + bw + w * 0.012, h * r.y); }
      x += bw + w * 0.012;
      k++;
    }
    g.lineTo(w, h);
    g.closePath();
    g.fill();
  }
  // окна мансард: тёплые точки (на тепловизоре — горячие)
  for (let i = 0; i < 26; i++) {
    const x = w * ((i * 0.137 + 0.05) % 1), y = h * (0.62 + ((i * 7) % 5) * 0.045);
    const on = Math.sin(t * 0.6 + i * 1.7) > -0.4;
    if (!on) continue;
    g.fillStyle = heat ? '#FFE15A' : night ? 'rgba(220,255,230,.85)' : 'rgba(255,214,140,.9)';
    g.fillRect(x, y, w * 0.012, h * 0.012);
  }
  // на тепловизоре — человек на крыше, ярче всех
  if (heat) {
    const px = w * 0.42, py = h * 0.6;
    const grd = g.createRadialGradient(px, py, 0, px, py, w * 0.08);
    grd.addColorStop(0, '#FFFFFF');
    grd.addColorStop(0.3, '#FFD23A');
    grd.addColorStop(0.7, '#FF5A1A');
    grd.addColorStop(1, 'rgba(255,40,40,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(px, py, w * 0.03, h * 0.05, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(px, py - h * 0.06, w * 0.02, 0, Math.PI * 2);
    g.fill();
  }
  if (night) {
    // ИК-подсветка: светлое пятно и зерно
    const ir = g.createRadialGradient(w * 0.5, h * 0.65, 0, w * 0.5, h * 0.65, w * 0.6);
    ir.addColorStop(0, 'rgba(210,255,220,.22)');
    ir.addColorStop(1, 'rgba(210,255,220,0)');
    g.fillStyle = ir;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.05)';
    for (let i = 0; i < 160; i++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
  if (!heat && !night) {
    const glow = g.createRadialGradient(w * 0.15, 0, 0, w * 0.15, 0, w * 0.8);
    glow.addColorStop(0, accent + '55');
    glow.addColorStop(1, accent + '00');
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
  }
}

/* ---------- Экран телефона ---------- */

// Подписи на экране: у каждого Q своя система, модем и чип безопасности
export const Q_LABELS = {
  q4: {
    os: 'CamelOS 2.5', tess: 'Tesseract 5', net: (r) => (r === 'na' ? 'NC4 · 5G mmW' : 'NC4 · 5G'),
    bootSub: 'CamelOS 2.5 · первый в мире', boot: ['oasis 2 · ядро … ok', 'сборка OY · хеш … ok', 'подписи · 2 из 3 … ok'],
    update: 'Обновление 2.5.1', city: 'Париж · амбар · +9°',
  },
  q6: {
    os: 'CamelOS 4', tess: 'Tesseract 6', net: () => 'NC6 · 5G mmW',
    bootSub: 'CamelOS 4 Horizon · сборка OY', boot: ['horizon · ядро … ok', 'сборка OY · хеш … ok', 'табличка · E Ink … ok'],
    update: 'Обновление 4.0.3', city: 'Париж · амбар · −1°',
  },
};

const CAM_LABEL = {
  classic: '«КЛАССИКА 4» · 1× · 24 мм',
  shutter: '«ШТОРКА» · 1× · 24 мм',
  night: '«НОЧЬ» · ИК 940 нм',
  thermal: '«ТЕПЛО 2» · 640 × 512',
  beam: '«ЛУЧ 2» · КАМЕР НЕТ',
  cap: 'ЗАГЛУШКА · КАМЕР НЕТ',
};

export function drawScreen(canvas, mode, st = {}) {
  const g = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const now = st.now ?? performance.now();
  const ui = st.ui || '#FF8A5C';
  const L = st.labels || Q_LABELS.q4;
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  if (mode === 'off') return;
  g.textBaseline = 'middle';
  g.textAlign = 'center';

  const statusBar = () => {
    g.font = mono(22, 600);
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.textAlign = 'left';
    g.fillText(L.os, 44, 58);
    g.textAlign = 'right';
    const k0 = st.key0 ? ' · 0' : '', k1 = st.key1 ? ' · 1' : '';
    g.fillText(`${L.net(st.region)}${k0}${k1} · 88 %`, w - 44, 58);
    g.textAlign = 'center';
  };

  if (mode === 'lock' || mode === 'boot') {
    drawRoofs(g, w, h, { t: now / 1000, accent: ui });
    g.fillStyle = 'rgba(0,0,0,.18)';
    g.fillRect(0, 0, w, h);
    statusBar();
    const d = new Date();
    g.fillStyle = '#FFF6EC';
    g.font = sans(190, 700);
    g.fillText(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`, w / 2, h * 0.2);
    g.font = sans(30, 500);
    g.fillStyle = 'rgba(255,246,236,.78)';
    g.fillText(mode === 'boot' ? L.bootSub : L.city, w / 2, h * 0.28);
    if (mode === 'boot') {
      roundRect(g, 60, h * 0.36, w - 120, 200, 34);
      g.fillStyle = 'rgba(10,8,6,.55)';
      g.fill();
      g.textAlign = 'left';
      g.font = mono(24, 600);
      L.boot.forEach((s, i) => {
        g.fillStyle = i === 2 ? ui : 'rgba(255,246,236,.85)';
        g.fillText(s, 100, h * 0.36 + 52 + i * 50);
      });
      g.textAlign = 'center';
    }
    return;
  }

  if (mode === 'camera') {
    const mod = st.module || 'classic';
    if (mod === 'beam' || mod === 'cap' || (mod === 'shutter' && (st.shutter ?? 0) > 0.95)) {
      g.fillStyle = '#0B0908';
      g.fillRect(0, 0, w, h);
      statusBar();
      g.font = sans(54, 760);
      g.fillStyle = '#FFF6EC';
      g.fillText(mod === 'shutter' ? 'Шторка закрыта' : 'Задних камер нет', w / 2, h * 0.44);
      g.font = mono(26, 600);
      g.fillStyle = ui;
      g.fillText(mod === 'shutter' ? `${L.tess} обесточил сенсоры` : mod === 'beam' ? 'Модуль «Луч 2»: только свет' : 'Заглушка: спинка ровная', w / 2, h * 0.5);
      return;
    }
    drawRoofs(g, w, h, { t: now / 1000, accent: ui, mode: mod === 'night' ? 'night' : mod === 'thermal' ? 'thermal' : 'day' });
    g.strokeStyle = 'rgba(255,255,255,.28)';
    g.lineWidth = 2;
    for (const k of [1 / 3, 2 / 3]) {
      g.beginPath(); g.moveTo(w * k, 0); g.lineTo(w * k, h); g.stroke();
      g.beginPath(); g.moveTo(0, h * k); g.lineTo(w, h * k); g.stroke();
    }
    statusBar();
    g.fillStyle = 'rgba(0,0,0,.5)';
    g.fillRect(0, h * 0.84, w, h * 0.16);
    g.font = mono(24, 700);
    g.fillStyle = mod === 'thermal' ? '#FFD23A' : mod === 'night' ? '#BDFFCF' : '#FFF6EC';
    g.fillText(CAM_LABEL[mod], w / 2, h * 0.865);
    g.beginPath();
    g.arc(w / 2, h * 0.93, 44, 0, Math.PI * 2);
    g.fillStyle = '#FFF6EC';
    g.fill();
    return;
  }

  if (mode === 'kill') {
    g.fillStyle = '#0B0908';
    g.fillRect(0, 0, w, h);
    statusBar();
    g.font = sans(54, 760);
    g.fillStyle = '#FFF6EC';
    g.fillText('Кнопки «0» и «1»', w / 2, h * 0.16);
    g.font = mono(26, 600);
    g.fillStyle = ui;
    g.fillText(`аппаратный режим · ${L.tess}`, w / 2, h * 0.22);
    const rows = [['Камеры', st.key0], ['Микрофоны', st.key0], ['Сотовая связь', st.key1], ['Wi-Fi и Bluetooth', st.key1], ['Геолокация', st.key1]];
    rows.forEach(([name, off], i) => {
      const y = h * (0.34 + i * 0.1);
      roundRect(g, 50, y - 46, w - 100, 92, 24);
      g.fillStyle = off ? 'rgba(255,255,255,.04)' : 'rgba(255,138,92,.14)';
      g.fill();
      g.textAlign = 'left';
      g.font = sans(32, 600);
      g.fillStyle = off ? 'rgba(255,246,236,.35)' : '#FFF6EC';
      g.fillText(name, 84, y);
      g.textAlign = 'right';
      g.font = mono(26, 700);
      g.fillStyle = off ? '#FF5A4E' : ui;
      g.fillText(off ? 'обесточено' : 'вкл', w - 84, y);
    });
    g.textAlign = 'center';
    return;
  }

  if (mode === 'torch') {
    const on = st.torch ?? 0;
    g.fillStyle = '#0B0908';
    g.fillRect(0, 0, w, h);
    statusBar();
    const c = st.torchColor === 'red' ? '255,60,60' : '255,246,230';
    const grd = g.createRadialGradient(w / 2, 0, 0, w / 2, 0, h * 0.7);
    grd.addColorStop(0, `rgba(${c},${0.55 * on})`);
    grd.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    g.font = sans(54, 760);
    g.fillStyle = '#FFF6EC';
    g.fillText('Сигнальный фонарь', w / 2, h * 0.42);
    g.font = mono(28, 600);
    g.fillStyle = ui;
    g.fillText(st.torchMode || 'до 5000 м · в корпусе', w / 2, h * 0.49);
    return;
  }

  if (mode === 'sign') {
    g.fillStyle = '#0B0908';
    g.fillRect(0, 0, w, h);
    statusBar();
    g.font = sans(50, 760);
    g.fillStyle = '#FFF6EC';
    g.fillText(L.update, w / 2, h * 0.18);
    g.font = mono(26, 600);
    g.fillStyle = 'rgba(255,246,236,.6)';
    g.fillText('нужно 2 подписи из 3', w / 2, h * 0.24);
    const keys = st.keys || [0, 0, 0];
    [['Париж · OY', true], ['Стокгольм · Fyr', false], ['Стокгольм · Fyr', false]].forEach(([name, oy], i) => {
      const y = h * (0.36 + i * 0.12);
      roundRect(g, 60, y - 56, w - 120, 112, 28);
      g.fillStyle = keys[i] ? (oy ? 'rgba(255,138,92,.22)' : 'rgba(79,140,255,.22)') : 'rgba(255,255,255,.05)';
      g.fill();
      g.textAlign = 'left';
      g.font = sans(32, 650);
      g.fillStyle = '#FFF6EC';
      g.fillText(name, 100, y);
      g.textAlign = 'right';
      g.font = mono(26, 700);
      g.fillStyle = keys[i] ? (oy ? ui : '#7FA4FF') : 'rgba(255,246,236,.35)';
      g.fillText(keys[i] ? 'подписано' : 'ждёт', w - 100, y);
    });
    const n = keys.filter(Boolean).length;
    g.textAlign = 'center';
    g.font = sans(40, 760);
    g.fillStyle = n >= 2 ? '#8FD0A8' : 'rgba(255,246,236,.5)';
    g.fillText(n >= 2 ? `${L.tess}: обновление принято` : `${n} из 2`, w / 2, h * 0.78);
  }
}

/* ---------- E Ink «Табличка» 0X6Q ---------- */

export const INK_MODES = ['plaque', 'clock', 'note', 'module', 'battery', 'sos', 'kill'];
const INK_FG = '#18191C';
const INK_PAPER = '#E3DFD5';
const MOD_INK = {
  classic: ['«Классика 4»', '0,5× · 1× · 3×'],
  shutter: ['«Шторка»', 'открыта'],
  night: ['«Ночь»', 'ИК 940 нм'],
  thermal: ['«Тепло 2»', '−20…+650 °C'],
  beam: ['«Луч 2»', '5000 лм'],
  cap: ['Заглушка', 'камер нет'],
};
const DAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const serif = (px, wt = 600, it = false) => `${it ? 'italic ' : ''}${wt} ${px}px Georgia, "Times New Roman", serif`;

// Монохромный E Ink: бумага, чернила и шестнадцать оттенков серого. Картинка держится без энергии
export function drawInk(canvas, mode, st = {}) {
  const g = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const d = new Date();
  g.save();
  g.fillStyle = INK_PAPER;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 700; i++) {
    g.fillStyle = `rgba(0,0,0,${(Math.random() * 0.045).toFixed(3)})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
  }
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillStyle = INK_FG;
  g.strokeStyle = INK_FG;
  // строка, которая не влезает, уменьшает шрифт, а не уходит за край
  const line = (t, x, y, max = w * 0.86) => {
    let px = parseFloat(/([\d.]+)px/.exec(g.font)?.[1] || '12');
    const min = px * 0.5;
    while (g.measureText(t).width > max && px > min) {
      px *= 0.94;
      g.font = g.font.replace(/[\d.]+px/, `${px.toFixed(1)}px`);
    }
    g.fillText(t, x, y);
  };
  const frame = (k = 0.06, lw = 0.012) => {
    g.lineWidth = w * lw;
    roundRect(g, w * k, h * k, w * (1 - 2 * k), h * (1 - 2 * k), w * 0.05);
    g.stroke();
  };
  if (mode === 'plaque') {
    // табличка парижской улицы: рамка, округ мелко, название крупно
    frame(0.07, 0.016);
    g.lineWidth = w * 0.005;
    roundRect(g, w * 0.11, h * 0.11, w * 0.78, h * 0.78, w * 0.035);
    g.stroke();
    // текст не заходит на внутреннюю рамку
    const inner = w * 0.66;
    g.font = sans(h * 0.05, 600);
    line(st.arr || '6ᵉ ARRONDISSEMENT', w / 2, h * 0.28, inner);
    g.font = sans(h * 0.12, 800);
    line(st.top || 'RUE', w / 2, h * 0.47, inner);
    g.font = sans(h * 0.12, 800);
    line(st.street || 'DU GRENIER', w / 2, h * 0.62, inner);
    g.fillRect(w * 0.4, h * 0.7, w * 0.2, h * 0.008);
    g.font = mono(h * 0.04, 600);
    line(st.sub || 'OY 0X6Q · E INK', w / 2, h * 0.8, inner);
  } else if (mode === 'clock') {
    g.font = sans(h * 0.34, 760);
    line(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`, w / 2, h * 0.5);
    g.font = serif(h * 0.075, 400, true);
    line(`${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`, w / 2, h * 0.64);
    g.font = mono(h * 0.045, 600);
    line('ПАРИЖ · −1° · 0 ЭНЕРГИИ НА КАРТИНКУ', w / 2, h * 0.86);
  } else if (mode === 'note') {
    g.font = serif(h * 0.1, 400, true);
    const lines = st.lines || ['Ушёл за хлебом.', 'Вернусь к шести.', '— А.'];
    lines.forEach((t, i) => line(t, w / 2, h * (0.36 + i * 0.16)));
    g.lineWidth = w * 0.004;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(w * 0.12, h * (0.39 + i * 0.16)); g.lineTo(w * 0.88, h * (0.39 + i * 0.16)); g.stroke(); }
  } else if (mode === 'module') {
    const [name, sub] = MOD_INK[st.module] || MOD_INK.classic;
    g.font = mono(h * 0.05, 600);
    line('НА СПИНКЕ СЕЙЧАС', w / 2, h * 0.22);
    g.font = sans(h * 0.13, 800);
    line(name, w / 2, h * 0.44);
    g.font = serif(h * 0.08, 400, true);
    line(st.module === 'shutter' && st.shutter > 0.95 ? 'закрыта · сенсоры обесточены' : sub, w / 2, h * 0.58);
    g.font = mono(h * 0.045, 600);
    line('ключ модуля · свой · Tesseract 6', w / 2, h * 0.8);
  } else if (mode === 'battery') {
    const pct = st.pct ?? 88;
    g.font = mono(h * 0.05, 600);
    line('ЗАРЯД', w / 2, h * 0.2);
    g.font = sans(h * 0.26, 800);
    line(`${pct} %`, w / 2, h * 0.47);
    g.lineWidth = w * 0.01;
    roundRect(g, w * 0.16, h * 0.56, w * 0.64, h * 0.12, w * 0.02);
    g.stroke();
    g.fillRect(w * 0.81, h * 0.595, w * 0.03, h * 0.05);
    g.fillRect(w * 0.18, h * 0.58, w * 0.6 * pct / 100, h * 0.08);
    g.font = serif(h * 0.07, 400, true);
    line(st.days || 'ещё около трёх дней', w / 2, h * 0.82);
  } else if (mode === 'sos') {
    g.fillRect(0, 0, w, h * 0.3);
    g.fillStyle = INK_PAPER;
    g.font = sans(h * 0.2, 900);
    line('SOS', w / 2, h * 0.23);
    g.fillStyle = INK_FG;
    g.textAlign = 'left';
    const rows = st.rows || [['Группа крови', 'II (A) Rh+'], ['Аллергия', 'пенициллин'], ['Звонить', 'Мари · +33 6 •• •• 41'], ['Координаты', '48,86° N · 2,35° E']];
    rows.forEach(([k, v], i) => {
      const y = h * (0.42 + i * 0.13);
      g.font = mono(h * 0.04, 600);
      line(k.toUpperCase(), w * 0.1, y - h * 0.045, w * 0.8);
      g.font = sans(h * 0.065, 700);
      line(v, w * 0.1, y + h * 0.02, w * 0.8);
    });
    g.textAlign = 'center';
  } else if (mode === 'kill') {
    g.font = mono(h * 0.05, 600);
    line('ВИДНО И СЗАДИ', w / 2, h * 0.2);
    const on0 = !!st.key0, on1 = !!st.key1;
    [['0', 'камеры, микрофоны', on0], ['1', 'связь, геолокация', on1]].forEach(([k, t, on], i) => {
      const y = h * (0.4 + i * 0.25);
      g.lineWidth = w * 0.01;
      g.beginPath();
      g.arc(w * 0.22, y, h * 0.085, 0, Math.PI * 2);
      if (on) g.fill(); else g.stroke();
      g.fillStyle = on ? INK_PAPER : INK_FG;
      g.font = sans(h * 0.1, 800);
      g.fillText(k, w * 0.22, y + h * 0.035);
      g.fillStyle = INK_FG;
      g.textAlign = 'left';
      g.font = sans(h * 0.06, 700);
      line(on ? 'обесточено' : 'включено', w * 0.36, y - h * 0.005, w * 0.56);
      g.font = mono(h * 0.04, 500);
      line(t, w * 0.36, y + h * 0.06, w * 0.56);
      g.textAlign = 'center';
    });
  }
  g.restore();
}

/* ---------- Резервная процедурная модель ---------- */

function buildFallback(cfg = Q4) {
  const std = (name, color, o = {}) => new THREE.MeshPhysicalMaterial({ name, color, roughness: 0.45, ...o });
  const mats = {
    Body: std('Body', Q4_COLORS.tuile.body, { roughness: 0.5 }),
    Frame: std('Frame', Q4_COLORS.tuile.frame, { metalness: 0.9, roughness: 0.38 }),
    Planka: std('Planka', Q4_COLORS.tuile.frame, { metalness: 0.9, roughness: 0.45 }),
    Lens: std('Lens', 0x020306, { roughness: 0.05, clearcoat: 1 }),
    Screen: std('Screen', 0x020203),
    Glass: std('Glass', 0x030304, { roughness: 0.05, clearcoat: 1 }),
    PowerKey: std('PowerKey', Q4_COLORS.tuile.frame, { metalness: 1, roughness: 0.22 }),
    QKey: std('QKey', 0xC9A45C, { metalness: 1, roughness: 0.24 }),
    Shutter: std('Shutter', Q4_COLORS.tuile.frame, { metalness: 1, roughness: 0.3 }),
    TorchGlow: std('TorchGlow', 0xEDEDED, { emissive: 0xFFFFFF, emissiveIntensity: 0.4 }),
    EInk: std('EInk', 0xDEDAD0, { roughness: 0.85 }),
  };
  const root = new THREE.Group();
  root.name = cfg.root;
  const D = cfg.d, HD = D / 2;
  const add = (geo, mat, x = 0, y = 0, z = 0, name, parent = root) => {
    const m = new THREE.Mesh(geo, mats[mat]);
    m.position.set(x * MM, y * MM, z * MM);
    if (name) m.name = name;
    parent.add(m);
    return m;
  };
  // +Z — экран, −Z — спинка
  add(slab(W, H, 10, D, 0.45, 10), 'Frame', 0, 0, 0, 'Frame');
  add(slab(W - 3.4, H - 26, 8, 0.4, 0.15, 10), 'Body', 0, -11.4, -HD, 'Body');
  add(slab(W - 0.8, H - 0.8, 9.6, 0.4, 0.15, 10), 'Glass', 0, 0, HD, 'Glass');
  const scr = new THREE.PlaneGeometry(SCR.w * MM, SCR.h * MM);
  const uv = scr.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), 1 - uv.getY(i));
  add(scr, 'Screen', 0, 0, HD + 0.25, 'Screen');
  if (cfg.ink) {
    // табличка со спины: плоскость развёрнута к −Z, u слева направо со спины
    const ink = new THREE.PlaneGeometry(EINK.w * MM, EINK.h * MM);
    const iu = ink.attributes.uv;
    for (let i = 0; i < iu.count; i++) iu.setXY(i, iu.getX(i), 1 - iu.getY(i));
    const m = add(ink, 'EInk', 0, EINK.cy, -HD - 0.3, 'EInk');
    m.rotation.y = Math.PI;
  }
  const zm = HH - 1.7 - 10.5;
  for (const [id, n] of Object.entries(NODE)) {
    const grp = new THREE.Group();
    grp.name = n;
    root.add(grp);
    add(slab(W - 3.4, 21, 3, 8.2, 0.4, 10), 'Planka', 0, zm, -HD + 2, null, grp);
    if (id === 'cap') continue;
    for (const [x, r] of [[24, 5.2], [8, 7.6], [-8, 5.6]]) add(cylZ(r - 1.4, 0.6), 'Lens', x, zm, -HD - 2.25, null, grp);
    if (id === 'shutter') {
      const sh = new THREE.Group();
      sh.name = 'Shutter';
      sh.position.set(-24 * MM, zm * MM, (-HD - 2.95) * MM);
      grp.add(sh);
      add(boxG(55, 16, 0.6), 'Shutter', 27.5, 0, 0, null, sh);
    }
  }
  for (const [n, y] of [['Key0', HH - 40], ['Key1', HH - 53]]) add(boxG(1, 9.6, 2.5), 'PowerKey', -W / 2 - 0.3, y, 0, n);
  add(boxG(0.6, 6.6, 2.5), 'QKey', W / 2 + 0.3, HH - 78, 0, 'QButton');
  add(boxG(10, 0.4, 2.4), 'TorchGlow', 0, HH + 0.1, 0, 'Torch');
  return root;
}

/* ---------- Описание модели для сцены ---------- */

const Q4 = { root: 'OY0X4Q', url: '/models/oy0x4q.glb', d: 7.9, ink: false, labels: Q_LABELS.q4 };
const Q6 = { root: 'OY0X6Q', url: '/models/oy0x6q.glb', d: 8.4, ink: true, labels: Q_LABELS.q6 };

export const createOY0X4Q = (ctx) => createQ(ctx, Q4);
export const createOY0X6Q = (ctx) => createQ(ctx, Q6);

function createQ({ phone, scale, isRunning }, cfg) {
  // сигнальный фонарь на верхней грани светит вверх
  const { beam, glow, beamMat } = makeBeam();
  beam.position.set(0, TOP_Y * scale + 0.004, 0);
  glow.position.set(0, TOP_Y * scale + 0.01, 0);
  phone.add(beam, glow);

  const scrCanvas = document.createElement('canvas');
  scrCanvas.width = 600;
  scrCanvas.height = Math.round(600 * SCR.h / SCR.w);
  const scrTex = new THREE.CanvasTexture(scrCanvas);
  scrTex.colorSpace = THREE.SRGBColorSpace;
  scrTex.flipY = false;
  scrTex.anisotropy = 8;
  const screenMat = new THREE.MeshStandardMaterial({
    name: 'Screen', color: 0x000000, roughness: 0.2, metalness: 0, emissive: 0xffffff, emissiveMap: scrTex, emissiveIntensity: 1,
  });
  screenMat.toneMapped = false;
  screenMat.polygonOffset = true;
  screenMat.polygonOffsetFactor = -2;
  screenMat.polygonOffsetUnits = -8;

  // матовое стекло спинки и анодированный алюминий рамки, кнопок и модуля
  const bodyMat = new THREE.MeshPhysicalMaterial({ name: 'Body', color: Q4_COLORS.tuile.body, metalness: 0, roughness: 0.5, clearcoat: 0.08, clearcoatRoughness: 0.32, envMapIntensity: 0.6 });
  const frameMat = new THREE.MeshStandardMaterial({ name: 'Frame', color: Q4_COLORS.tuile.frame, metalness: 0.95, roughness: 0.36, envMapIntensity: 1.1 });
  const plankaMat = new THREE.MeshStandardMaterial({ name: 'Planka', color: Q4_COLORS.tuile.frame, metalness: 0.9, roughness: 0.44, envMapIntensity: 1 });
  const polishMat = new THREE.MeshStandardMaterial({ name: 'PlankaPolish', color: Q4_COLORS.tuile.frame, metalness: 1, roughness: 0.22, envMapIntensity: 1.3 });
  const logoMat = new THREE.MeshStandardMaterial({ name: 'Logo', color: Q4_COLORS.tuile.frame, metalness: 1, roughness: 0.16, envMapIntensity: 1.4 });

  let color = 'tuile';
  const tgt = { body: new THREE.Color(), frame: new THREE.Color() };
  const cur = { body: new THREE.Color(), frame: new THREE.Color() };
  function setTargets(name) {
    tgt.body.setHex(Q4_COLORS[name].body);
    tgt.frame.setHex(Q4_COLORS[name].frame);
  }
  setTargets(color);
  for (const k in cur) cur[k].copy(tgt[k]);

  const screen = { mode: 'lock', module: 'classic', region: 'eu' };
  let lastDraw = 0;
  function redraw(now = performance.now()) {
    drawScreen(scrCanvas, screen.mode, { ...screen, now, ui: Q4_COLORS[color].ui, labels: cfg.labels });
    scrTex.needsUpdate = true;
    lastDraw = now;
  }
  redraw();

  // E Ink не светится: матовый материал с картой цвета. Смена картинки — чёрный, белый, картинка
  let inkMat = null, inkTex = null, inkCanvas = null, inkShow = null;
  const ink = { mode: 'plaque', extra: {}, key: '' };
  let inkTimers = [];
  if (cfg.ink) {
    inkCanvas = document.createElement('canvas');
    inkCanvas.width = 480;
    inkCanvas.height = Math.round(480 * EINK.h / EINK.w);
    inkShow = document.createElement('canvas');
    inkShow.width = inkCanvas.width;
    inkShow.height = inkCanvas.height;
    inkTex = new THREE.CanvasTexture(inkShow);
    inkTex.colorSpace = THREE.SRGBColorSpace;
    inkTex.flipY = false;
    inkTex.anisotropy = 8;
    inkMat = new THREE.MeshStandardMaterial({ name: 'EInk', color: 0xffffff, map: inkTex, roughness: 0.86, metalness: 0, envMapIntensity: 0.35 });
    inkMat.polygonOffset = true;
    inkMat.polygonOffsetFactor = -2;
    inkMat.polygonOffsetUnits = -6;
  }
  function showInk(phase) {
    const g = inkShow.getContext('2d');
    if (phase === 'black') { g.fillStyle = '#16171A'; g.fillRect(0, 0, inkShow.width, inkShow.height); }
    else if (phase === 'white') { g.fillStyle = '#ECE9E1'; g.fillRect(0, 0, inkShow.width, inkShow.height); }
    else g.drawImage(inkCanvas, 0, 0);
    inkTex.needsUpdate = true;
  }
  function refreshInk(full = true) {
    if (!inkMat) return;
    drawInk(inkCanvas, ink.mode, ink.extra);
    inkTimers.forEach(clearTimeout);
    inkTimers = [];
    if (!full || !isRunning()) { showInk('image'); return; }
    showInk('black');
    inkTimers.push(setTimeout(() => showInk('white'), 110));
    inkTimers.push(setTimeout(() => showInk('image'), 230));
  }
  refreshInk(false);

  const parts = { mods: {}, modBase: {}, shutter: null, key0: null, key1: null, keyBase: [0, 0], torchMat: null };
  const torchTarget = new THREE.Color(0xffffff);
  const torchCur = new THREE.Color(0xffffff);
  // смена модуля: старый отходит от спинки, новый встаёт на место
  const swap = { from: 'classic', to: 'classic', t: 1 };

  function setup(root) {
    const byName = {};
    root.traverse((o) => {
      if (!o.isMesh) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) if (m?.name && !byName[m.name]) byName[m.name] = m;
      const pick = (m) => {
        switch (m?.name) {
          case 'Body': return bodyMat;
          case 'Frame': case 'PowerKey': return frameMat;
          case 'Planka': return plankaMat;
          case 'PlankaPolish': case 'Shutter': return polishMat;
          case 'Logo': return logoMat;
          case 'Screen': return screenMat;
          case 'EInk': return inkMat || m;
          default: return m;
        }
      };
      o.material = Array.isArray(o.material) ? o.material.map(pick) : pick(o.material);
    });
    if (byName.Lens) { const m = byName.Lens; m.envMapIntensity = 0.5; m.roughness = 0.04; if ('clearcoat' in m) m.clearcoat = 1; }
    if (byName.LensCoat) { const m = byName.LensCoat; m.color.set(0x140F33); m.metalness = 0.5; m.roughness = 0.06; m.envMapIntensity = 0.9; }
    if (byName.LensInner) { const m = byName.LensInner; m.color.set(0x05070C); m.metalness = 0.6; m.roughness = 0.1; }
    if (byName.LensChrome) { const m = byName.LensChrome; m.metalness = 1; m.roughness = 0.12; m.envMapIntensity = 1.6; }
    if (byName.Germanium) { const m = byName.Germanium; m.metalness = 1; m.roughness = 0.08; m.envMapIntensity = 1.5; }
    if (byName.BeamGlass) { const m = byName.BeamGlass; m.transparent = true; m.opacity = 0.35; m.depthWrite = false; }
    for (const n of ['IRLed', 'Laser', 'BeamLED']) if (byName[n]) byName[n].toneMapped = false;
    parts.torchMat = byName.TorchGlow || null;
    if (parts.torchMat) { parts.torchMat.emissive = new THREE.Color(0xffffff); parts.torchMat.emissiveIntensity = 0.3; parts.torchMat.toneMapped = false; }
    for (const [id, n] of Object.entries(NODE)) {
      const o = root.getObjectByName(n);
      if (!o) continue;
      parts.mods[id] = o;
      parts.modBase[id] = o.position.z;
    }
    parts.shutter = root.getObjectByName('Shutter');
    parts.key0 = root.getObjectByName('Key0');
    parts.key1 = root.getObjectByName('Key1');
    parts.keyBase = [parts.key0?.position.x ?? 0, parts.key1?.position.x ?? 0];
    showModules();
    stepColors(1);
  }

  function showModules() {
    const on = swap.t < 0.5 ? swap.from : swap.to;
    for (const [id, o] of Object.entries(parts.mods)) o.visible = id === on;
  }

  function stepColors(k) {
    for (const key in cur) cur[key].lerp(tgt[key], k);
    torchCur.lerp(torchTarget, k);
    bodyMat.color.copy(cur.body);
    frameMat.color.copy(cur.frame);
    plankaMat.color.copy(cur.frame);
    polishMat.color.copy(cur.frame);
    logoMat.color.copy(cur.frame).lerp(new THREE.Color(0xffffff), 0.1);
  }

  function update(st, dt, { reduced }) {
    const now = performance.now();
    stepColors(reduced ? 1 : 1 - Math.exp(-dt * 6));

    // смена модуля: отход и возврат за 0,7 с
    if (swap.t < 1) swap.t = reduced ? 1 : Math.min(1, swap.t + dt / 0.7);
    showModules();
    const swapLift = swap.t < 1 ? Math.sin(swap.t * Math.PI) : 0;
    const pull = Math.max(clamp01(st.pull), swapLift);
    const e = pull * pull * (3 - 2 * pull);
    for (const [id, o] of Object.entries(parts.mods)) o.position.z = parts.modBase[id] - PULL * e;

    if (parts.shutter) {
      const s = clamp01(st.shutter);
      parts.shutter.scale.x = Math.max(0.001, s);
      parts.shutter.visible = s > 0.01;
    }
    if (parts.key0) parts.key0.position.x = parts.keyBase[0] + KEY_TRAVEL * clamp01(st.key0);
    if (parts.key1) parts.key1.position.x = parts.keyBase[1] + KEY_TRAVEL * clamp01(st.key1);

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

    screenMat.emissiveIntensity = clamp01(st.screen) * 1.02;
    screen.shutter = clamp01(st.shutter);
    const live = screen.mode === 'camera' || screen.mode === 'lock' || screen.mode === 'boot';
    if (st.screen > 0.02 && now - lastDraw > (screen.mode === 'camera' ? 66 : live ? 1000 : 250)) redraw(now);
  }

  return {
    url: cfg.url,
    state: { pull: 0, shutter: 0, key0: 0, key1: 0, torch: 0, screen: 1 },
    parts,
    setup,
    buildFallback: () => buildFallback(cfg),
    update,
    snap() { stepColors(1); },
    api: {
      setBodyColor(name, instant = false) {
        if (!Q4_COLORS[name] || name === color) return;
        color = name;
        setTargets(name);
        redraw();
        if (instant || !isRunning()) stepColors(1);
      },
      setModule(id, instant = false) {
        if (!NODE[id]) return;
        const shown = swap.t < 0.5 ? swap.from : swap.to;
        if (id === shown && swap.t >= 1) return;
        swap.from = shown;
        swap.to = id;
        swap.t = instant || !isRunning() ? 1 : 0;
        screen.module = id;
        showModules();
        redraw();
      },
      setTorchColor(name, instant = false) {
        torchTarget.setHex(TORCH_COLORS[name] || TORCH_COLORS.white);
        if (instant || !isRunning()) torchCur.copy(torchTarget);
      },
      setScreen(mode, extra = {}) {
        screen.mode = SCREEN_MODES.includes(mode) ? mode : 'lock';
        Object.assign(screen, extra);
        redraw();
      },
      redrawScreen() { redraw(); refreshInk(false); },
      // E Ink: новая картинка со вспышкой; та же — ничего не делаем, бумага держит её сама
      setInk(mode, extra = {}, full = true) {
        if (!inkMat) return;
        const m = INK_MODES.includes(mode) ? mode : 'plaque';
        const key = m + JSON.stringify(extra);
        if (key === ink.key) return;
        const sameMode = m === ink.mode;
        ink.key = key;
        ink.mode = m;
        ink.extra = extra;
        refreshInk(full && !sameMode);
      },
    },
  };
}
