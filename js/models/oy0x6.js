/* =========================================================================
   OY 0X6 — описание 3D-модели: «Под настроение», 150,6 × 71,2 × 6,9 мм.
   Рамка и капсула ○X○ — анодированный алюминий в цвет модели; спинка —
   матовое стекло над слоем «Хамелеон»: её цвет сайт меняет на лету
   (12 тонов, «Под одежду», «Свой цвет» у контакта — вспышка при звонке).
   «Рубильник» на левой грани ходит на три положения (sw: −1, 0, 1),
   фонарь на верхней грани (torch). Экран CamelOS 4 Horizon рисуется на
   canvas: экран блокировки с обоями в тон спинки, шторка «Хамелеона»,
   звонок, селфи-видоискатель, «Клип», игра на GP35, зарядка очков Texas,
   день на одном заряде, «Рубильник» и фонарь. Процедурная резервная модель.
   OY 0X6 Plus — то же самое, только 7″ и с перископом 5× («Монокль»):
   createOY0X6Plus, модель blender/build_oy0x6plus.py, экран «tele».
   ========================================================================= */

import * as THREE from 'three';
import { MM, roundRect, slab, boxG, cylZ, makeBeam } from './oy0x0.js';

// frame — рамка, капсула и знак OY; tone — тон «Хамелеона» по умолчанию; ui — акцент интерфейса
export const X6_COLORS = {
  lime: { frame: 0xB7E04A, tone: 'acid', ui: '#C6F23A', label: 'Лайм' },
  gum: { frame: 0xF28DB2, tone: 'peach', ui: '#FF8FBE', label: 'Жвачка' },
  azure: { frame: 0x3FA9F5, tone: 'sky', ui: '#6CC4FF', label: 'Лазурь' },
  asphalt: { frame: 0x2B2D31, tone: 'graphite', ui: '#E8E8EA', label: 'Асфальт' },
  chalk: { frame: 0xECEBE6, tone: 'milk', ui: '#FFFFFF', label: 'Мел' },
};

// 12 тонов «Хамелеона» — в шторке они идут кругом, как на палитре
export const TONES = {
  acid: { hex: '#C6F23A', label: 'Кислота' },
  lemonade: { hex: '#F4E66B', label: 'Лимонад' },
  peach: { hex: '#F6B48F', label: 'Персик' },
  melon: { hex: '#F0566E', label: 'Арбуз' },
  berry: { hex: '#C2407E', label: 'Ягода' },
  lilac: { hex: '#B9A2F0', label: 'Сирень' },
  sky: { hex: '#8CCBF5', label: 'Небо' },
  sea: { hex: '#1F7FA6', label: 'Море' },
  mint: { hex: '#A8E6C8', label: 'Мята' },
  sand: { hex: '#DCC59A', label: 'Песок' },
  milk: { hex: '#F4F1EA', label: 'Молоко' },
  graphite: { hex: '#3A3D44', label: 'Графит' },
};
export const TONE_ORDER = Object.keys(TONES);

export const SCREEN_MODES = ['off', 'lock', 'tones', 'call', 'selfie', 'tele', 'clip', 'game', 'texas', 'day', 'switch', 'torch'];
export const TORCH_COLORS = { white: 0xFFFFFF, red: 0xFF2A2A };

// Геометрия, мм — как в blender/build_oy0x6.py и build_oy0x6plus.py
const GEO_X6 = { name: 'OY0X6', url: '/models/oy0x6.glb', W: 71.2, H: 150.6, D: 6.9, color: 'lime', tele: false };
const GEO_PLUS = { name: 'OY0X6Plus', url: '/models/oy0x6plus.glb', W: 77.4, H: 163.8, D: 7.4, color: 'azure', tele: true };
const SWITCH_STEP = 0.0032;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const pad2 = (n) => String(n).padStart(2, '0');
const sans = (px, wt = 700) => `${wt} ${px}px "Onest", system-ui, sans-serif`;
const mono = (px, wt = 600) => `${wt} ${px}px "JetBrains Mono", ui-monospace, monospace`;

// яркость цвета 0…1 — чтобы текст на обоях был читаемым
export function luma(hex) {
  const c = new THREE.Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}
function mixHex(a, b, k) {
  return `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
}

/* ---------- Селфи: город на закате и человек в худи ---------- */

// focus — 0 рука (30 см), 1 палка (90 см), 2 компания (1,5 м); blur — промах автофокуса 0…1
export function drawSelfie(g, w, h, { t = 0, focus = 0, blur = 0, tone = '#C6F23A', night = false, flash = 0 } = {}) {
  g.save();
  const sky = g.createLinearGradient(0, 0, 0, h);
  if (night) { sky.addColorStop(0, '#0B0E25'); sky.addColorStop(0.7, '#2A1C4A'); sky.addColorStop(1, '#3A2440'); }
  else { sky.addColorStop(0, '#5D6BD8'); sky.addColorStop(0.55, '#F08BB0'); sky.addColorStop(1, '#FFC98A'); }
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  // дома: фон размыт тем сильнее, чем ближе лицо
  const bgBlur = [6, 3, 1.5][focus] + blur * 2;
  g.filter = `blur(${(bgBlur * w / 600).toFixed(1)}px)`;
  for (let i = 0; i < 9; i++) {
    const bw = w * (0.1 + ((i * 37) % 7) * 0.012), bx = w * (i * 0.12 - 0.05), bh = h * (0.22 + ((i * 53) % 9) * 0.035);
    g.fillStyle = night ? '#141632' : '#3B3F7A';
    g.fillRect(bx, h * 0.62 - bh, bw, bh + h * 0.4);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 3; c++) {
      if (((i * 7 + r * 3 + c) % 5) > (night ? 1 : 2)) continue;
      g.fillStyle = night ? 'rgba(255,214,140,.85)' : 'rgba(255,240,210,.5)';
      g.fillRect(bx + bw * (0.18 + c * 0.26), h * 0.62 - bh + h * (0.03 + r * 0.04), bw * 0.14, h * 0.018);
    }
  }
  g.filter = 'none';
  // люди: 1, 1 или 3 — для «компании» по бокам двое друзей
  const S = [1, 0.72, 0.5][focus];
  const people = focus === 2 ? [[-0.27, 0.92, '#F2A65A', '#5C3B2E'], [0.27, 0.9, '#8C5A3C', '#1A1A1A'], [0, 1, '#E9B48F', '#2B1C14']] : [[0, 1, '#E9B48F', '#2B1C14']];
  const pBlur = blur * 8;
  g.filter = pBlur > 0.3 ? `blur(${(pBlur * w / 600).toFixed(1)}px)` : 'none';
  for (const [dx, k, skin, hair] of people) {
    const cx = w * (0.5 + dx), cy = h * (0.56 + (1 - S) * 0.22), r = w * 0.2 * S * k;
    // худи в цвет спинки
    g.fillStyle = dx === 0 ? tone : mixHex(tone, '#333', 0.4);
    g.beginPath();
    g.ellipse(cx, cy + r * 2.25, r * 1.9, r * 1.35, 0, Math.PI, 0);
    g.lineTo(cx + r * 1.9, h); g.lineTo(cx - r * 1.9, h); g.fill();
    g.fillStyle = skin;
    g.beginPath(); g.ellipse(cx, cy, r * 0.82, r, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = hair;
    g.beginPath(); g.ellipse(cx, cy - r * 0.45, r * 0.9, r * 0.62, 0, Math.PI, 0); g.fill();
    // глаза моргают; улыбка
    const blink = Math.sin(t * 1.3 + dx * 5) > 0.97 ? 0.15 : 1;
    g.fillStyle = '#1B120E';
    for (const ex of [-0.3, 0.3]) { g.beginPath(); g.ellipse(cx + ex * r, cy - r * 0.05, r * 0.08, r * 0.1 * blink, 0, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = '#7A2A2A';
    g.lineWidth = r * 0.07;
    g.lineCap = 'round';
    g.beginPath(); g.arc(cx, cy + r * 0.25, r * 0.3, 0.2, Math.PI - 0.2); g.stroke();
  }
  g.filter = 'none';
  // вспышка экраном в цвет спинки: ночью лицо подсвечено
  if (flash > 0) {
    const grd = g.createRadialGradient(w / 2, h * 0.56, 0, w / 2, h * 0.56, w * 0.7);
    grd.addColorStop(0, `rgba(255,255,255,${0.35 * flash})`);
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'soft-light';
    g.fillStyle = tone;
    g.globalAlpha = 0.5 * flash;
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  g.restore();
}

/* ---------- Телевик: крыши и башня с часами через перископ 5× ---------- */

// zoom — 0,5…10; оптически резко до 5×, дальше — цифра из центра 200 Мп и мягче
export function drawTele(g, w, h, { t = 0, zoom = 1, tone = '#8CCBF5' } = {}) {
  g.save();
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#7FB6E8'); sky.addColorStop(0.6, '#CFE3F2'); sky.addColorStop(1, '#F3E3C8');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const soft = zoom > 5 ? (zoom - 5) / 5 : 0;
  // сцена 1× рисуется в масштабе zoom вокруг циферблата
  const fx = w * 0.62, fy = h * 0.4;
  g.translate(w / 2, h / 2);
  g.scale(zoom, zoom);
  g.translate(-fx, -fy);
  if (soft > 0.02) g.filter = `blur(${(soft * 1.4 / zoom * w / 600).toFixed(2)}px)`;
  // дальние крыши
  for (let i = 0; i < 14; i++) {
    const bw = w * 0.11, bx = w * (i * 0.085 - 0.1), bh = h * (0.08 + ((i * 41) % 7) * 0.02);
    g.fillStyle = '#9AA9BC';
    g.fillRect(bx, h * 0.62 - bh, bw, bh + h);
  }
  // башня с часами
  const tw = w * 0.07, tx = fx - tw / 2;
  g.fillStyle = '#C9B48E';
  g.fillRect(tx, fy - h * 0.02, tw, h);
  g.beginPath(); g.moveTo(tx - tw * 0.1, fy - h * 0.02); g.lineTo(fx, fy - h * 0.12); g.lineTo(tx + tw * 1.1, fy - h * 0.02); g.fillStyle = '#5E6E5A'; g.fill();
  g.beginPath(); g.arc(fx, fy + h * 0.035, tw * 0.34, 0, Math.PI * 2); g.fillStyle = '#F6F1E4'; g.fill();
  g.strokeStyle = '#222'; g.lineWidth = tw * 0.03; g.stroke();
  const d = new Date();
  for (const [a, l] of [[(d.getHours() % 12 + d.getMinutes() / 60) / 12, 0.18], [d.getMinutes() / 60, 0.27]]) {
    const ang = a * Math.PI * 2 - Math.PI / 2;
    g.beginPath(); g.moveTo(fx, fy + h * 0.035); g.lineTo(fx + Math.cos(ang) * tw * l, fy + h * 0.035 + Math.sin(ang) * tw * l); g.stroke();
  }
  // голубь на карнизе, в тон спинки — шарф
  const bx = fx + tw * 0.32 + Math.sin(t * 0.7) * tw * 0.04, by = fy - h * 0.022;
  g.fillStyle = '#6F7785'; g.beginPath(); g.ellipse(bx, by - tw * 0.06, tw * 0.09, tw * 0.06, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(bx + tw * 0.08, by - tw * 0.12, tw * 0.035, 0, Math.PI * 2); g.fill();
  g.fillStyle = tone; g.fillRect(bx + tw * 0.05, by - tw * 0.1, tw * 0.05, tw * 0.02);
  // ближние дома
  for (let i = 0; i < 6; i++) {
    const bw = w * 0.24, bx2 = w * (i * 0.2 - 0.15), bh = h * (0.18 + ((i * 29) % 5) * 0.03);
    g.fillStyle = i % 2 ? '#4E5A6E' : '#5B6779';
    g.fillRect(bx2, h * 0.82 - bh, bw, bh + h);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) {
      g.fillStyle = 'rgba(255,240,210,.35)';
      g.fillRect(bx2 + bw * (0.1 + c * 0.22), h * 0.82 - bh + h * (0.03 + r * 0.05), bw * 0.1, h * 0.022);
    }
  }
  g.filter = 'none';
  g.restore();
  if (soft > 0.02) { g.fillStyle = `rgba(255,255,255,${(soft * 0.08).toFixed(3)})`; g.fillRect(0, 0, w, h); }
}

/* ---------- Экран телефона ---------- */

export function drawScreen(canvas, mode, st = {}) {
  const g = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const now = st.now ?? performance.now();
  const t = now / 1000;
  const tone = st.tone || '#C6F23A';
  const ui = st.ui || '#C6F23A';
  const ink = luma(tone) > 0.5 ? '#111214' : '#F7F7F2';
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  if (mode === 'off') return;
  g.textBaseline = 'middle';
  g.textAlign = 'center';

  const statusBar = (color = 'rgba(255,255,255,.88)') => {
    g.font = mono(22, 600);
    g.fillStyle = color;
    g.textAlign = 'left';
    const d = new Date();
    g.fillText(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`, 44, 58);
    g.textAlign = 'right';
    const sw = st.sw === 1 ? 'эфир выкл' : st.sw === -1 ? 'тишина' : 'FM4 · 5G';
    g.fillText(`${sw} · ${Math.round(st.pct ?? 78)} %`, w - 44, 58);
    g.textAlign = 'center';
  };
  const fit = (text, y, font, px, color, maxW = w - 100) => {
    let size = px;
    g.font = font(size);
    while (size > 12 && g.measureText(text).width > maxW) { size -= 1; g.font = font(size); }
    g.fillStyle = color;
    g.fillText(text, w / 2, y);
  };
  // обои в тон спинки: мягкие пятна, как от подсветки
  const wallpaper = (base = tone) => {
    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, mixHex(base, '#FFFFFF', 0.25));
    bg.addColorStop(1, mixHex(base, '#000000', 0.45));
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      const x = w * (0.2 + 0.6 * ((i * 0.37 + Math.sin(t * 0.2 + i) * 0.08) % 1)), y = h * (0.15 + i * 0.22);
      const r = w * (0.5 + 0.15 * Math.sin(t * 0.3 + i * 2));
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, i % 2 ? 'rgba(255,255,255,.28)' : `${mixHex(base, '#FF4FA0', 0.35)}66`);
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
    }
  };
  const dark = () => { g.fillStyle = '#0D0E12'; g.fillRect(0, 0, w, h); statusBar(); };
  const title = (a, b, y = 0.15) => {
    fit(a, h * y, (px) => sans(px, 760), 52, '#F7F7F2');
    if (b) fit(b, h * (y + 0.055), (px) => mono(px, 600), 25, ui);
  };
  const pill = (x, y, pw, ph, fill) => { roundRect(g, x, y, pw, ph, ph / 2); g.fillStyle = fill; g.fill(); };

  if (mode === 'lock') {
    wallpaper();
    statusBar(ink);
    const d = new Date();
    g.fillStyle = ink;
    g.font = sans(200, 800);
    g.fillText(pad2(d.getHours()), w / 2, h * 0.2);
    g.fillText(pad2(d.getMinutes()), w / 2, h * 0.34);
    g.font = sans(30, 500);
    g.fillText(st.toneLabel ? `Спинка: «${st.toneLabel}»` : 'Под настроение', w / 2, h * 0.43);
    // виджет Nomad и два ярлыка внизу
    roundRect(g, 60, h * 0.72, w - 120, 120, 36);
    g.fillStyle = luma(tone) > 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.16)';
    g.fill();
    g.fillStyle = ink;
    g.font = sans(26, 600);
    g.fillText('Nomad: пара в 10:40, захвати зарядку', w / 2, h * 0.72 + 60);
    for (const [x, glyph] of [[110, '◐'], [w - 110, '◉']]) {
      g.beginPath(); g.arc(x, h * 0.9, 46, 0, Math.PI * 2);
      g.fillStyle = luma(tone) > 0.5 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.2)'; g.fill();
      g.fillStyle = ink; g.font = sans(36, 600); g.fillText(glyph, x, h * 0.9 + 2);
    }
    return;
  }

  if (mode === 'tones') {
    wallpaper();
    g.fillStyle = 'rgba(10,10,14,.55)';
    g.fillRect(0, 0, w, h);
    statusBar();
    title('Хамелеон', st.toneLabel ? `спинка · ${st.toneLabel}` : 'спинка', 0.13);
    // 12 тонов кругом
    const cx = w / 2, cy = h * 0.42, R = w * 0.3;
    TONE_ORDER.forEach((id, i) => {
      const a = -Math.PI / 2 + (i / TONE_ORDER.length) * Math.PI * 2;
      const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
      const on = st.toneId === id;
      g.beginPath(); g.arc(x, y, on ? 44 : 34, 0, Math.PI * 2);
      g.fillStyle = TONES[id].hex; g.fill();
      if (on) { g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke(); }
    });
    g.beginPath(); g.arc(cx, cy, R * 0.55, 0, Math.PI * 2);
    g.fillStyle = tone; g.fill();
    g.fillStyle = ink; g.font = sans(30, 700);
    g.fillText(st.toneId ? TONES[st.toneId]?.label || 'свой' : 'свой', cx, cy);
    // кнопки шторки
    const btn = (y, label, active) => { pill(80, y, w - 160, 84, active ? ui : 'rgba(255,255,255,.12)'); g.fillStyle = active ? '#111' : '#F7F7F2'; g.font = sans(28, 650); g.fillText(label, w / 2, y + 43); };
    btn(h * 0.67, 'Под одежду', st.outfit);
    btn(h * 0.67 + 104, 'Свой цвет у контакта', false);
    g.font = mono(22, 500); g.fillStyle = 'rgba(247,247,242,.6)';
    g.fillText('смена цвета ≈ 0,01 % заряда', w / 2, h * 0.92);
    return;
  }

  if (mode === 'call') {
    const c = st.callColor || tone;
    wallpaper(c);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, w, h);
    statusBar();
    const pulse = 1 + 0.06 * Math.sin(t * 6);
    g.beginPath(); g.arc(w / 2, h * 0.3, 130 * pulse, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fill();
    g.beginPath(); g.arc(w / 2, h * 0.3, 110, 0, Math.PI * 2);
    g.fillStyle = c; g.fill();
    g.fillStyle = luma(c) > 0.5 ? '#111' : '#fff'; g.font = sans(90, 800);
    g.fillText((st.caller || '?').slice(0, 1), w / 2, h * 0.3 + 4);
    fit(st.caller || 'Звонок', h * 0.47, (px) => sans(px, 760), 60, '#fff');
    fit('спинка светится его цветом', h * 0.52, (px) => mono(px, 500), 24, 'rgba(255,255,255,.75)');
    for (const [x, fill, glyph] of [[w * 0.28, '#E5484D', '✕'], [w * 0.72, '#30C26B', '✓']]) {
      g.beginPath(); g.arc(x, h * 0.84, 70, 0, Math.PI * 2); g.fillStyle = fill; g.fill();
      g.fillStyle = '#fff'; g.font = sans(54, 700); g.fillText(glyph, x, h * 0.84 + 3);
    }
    return;
  }

  if (mode === 'selfie') {
    drawSelfie(g, w, h, { t, focus: st.focus ?? 0, blur: st.blur ?? 0, tone, night: st.night, flash: st.flash ?? 0 });
    statusBar();
    g.font = mono(24, 600); g.fillStyle = '#fff';
    g.fillText(['50 Мп · 30 см', '50 Мп · 90 см', '50 Мп · 1,5 м · шире'][st.focus ?? 0], w / 2, h * 0.08);
    // рамка фокуса на лице
    const fy = h * (0.56 + (1 - [1, 0.72, 0.5][st.focus ?? 0]) * 0.22);
    const s = 120 + (st.blur ?? 0) * 40;
    g.strokeStyle = (st.blur ?? 0) > 0.05 ? 'rgba(255,255,255,.7)' : ui;
    g.lineWidth = 5;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      g.beginPath(); g.moveTo(w / 2 + sx * s, fy + sy * (s - 30)); g.lineTo(w / 2 + sx * s, fy + sy * s); g.lineTo(w / 2 + sx * (s - 30), fy + sy * s); g.stroke();
    }
    g.beginPath(); g.arc(w / 2, h * 0.9, 64, 0, Math.PI * 2); g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke();
    g.beginPath(); g.arc(w / 2, h * 0.9, 50, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
    return;
  }

  if (mode === 'tele') {
    const z = st.zoom ?? 1;
    drawTele(g, w, h, { t, zoom: z, tone });
    statusBar();
    const lens = z < 1 ? 'сверхширокая' : z < 5 ? '200 Мп' : z === 5 ? 'перископ 5×' : 'перископ + цифра';
    g.font = mono(24, 600); g.fillStyle = '#fff';
    g.fillText(lens, w / 2, h * 0.08);
    const steps = [0.5, 1, 2, 5, 10];
    const y = h * 0.8, gap = (w - 120) / steps.length;
    steps.forEach((s, i) => {
      const x = 60 + gap * (i + 0.5), on = s === z;
      g.beginPath(); g.arc(x, y, on ? 44 : 34, 0, Math.PI * 2);
      g.fillStyle = on ? 'rgba(0,0,0,.6)' : 'rgba(0,0,0,.35)'; g.fill();
      g.fillStyle = on ? ui : '#fff'; g.font = mono(on ? 26 : 22, 700);
      g.fillText(`${String(s).replace('.', ',')}×`, x, y + 1);
    });
    g.beginPath(); g.arc(w / 2, h * 0.91, 56, 0, Math.PI * 2); g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke();
    g.beginPath(); g.arc(w / 2, h * 0.91, 44, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
    return;
  }

  if (mode === 'clip') {
    dark();
    title('Клип', st.rec ? '● запись · монтаж на ходу' : 'вертикаль · 4K/60', 0.12);
    // кадр
    const fx = 60, fy = h * 0.2, fw = w - 120, fh = h * 0.46;
    g.save();
    roundRect(g, fx, fy, fw, fh, 28); g.clip();
    const shot = st.shot ?? 0;
    const pal = [['#F08BB0', '#5D6BD8'], [tone, '#1C1D22'], ['#FFC98A', '#E5484D'], ['#8CCBF5', '#1F7FA6']][shot % 4];
    const grd = g.createLinearGradient(fx, fy, fx + fw, fy + fh);
    grd.addColorStop(0, pal[0]); grd.addColorStop(1, pal[1]);
    g.fillStyle = grd; g.fillRect(fx, fy, fw, fh);
    // в каждом кадре — своя форма, которая движется под бит
    const b = st.beat ?? 0;
    g.fillStyle = 'rgba(255,255,255,.85)';
    const cx = fx + fw / 2, cy = fy + fh / 2, r = fw * (0.16 + 0.05 * b);
    if (shot % 4 === 0) { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill(); }
    else if (shot % 4 === 1) { g.fillRect(cx - r, cy - r, r * 2, r * 2); }
    else if (shot % 4 === 2) { g.beginPath(); g.moveTo(cx, cy - r * 1.2); g.lineTo(cx + r * 1.1, cy + r); g.lineTo(cx - r * 1.1, cy + r); g.fill(); }
    else { g.fillRect(cx - r * 1.4, cy - r * 0.3, r * 2.8, r * 0.6); g.fillRect(cx - r * 0.3, cy - r * 1.4, r * 0.6, r * 2.8); }
    g.restore();
    // дорожка: клипы и биты
    const ty = h * 0.72, tw = w - 120;
    const clips = st.clips || [];
    let x = 60;
    const total = Math.max(1, clips.reduce((a, c) => a + c, 0));
    clips.forEach((c, i) => {
      const cw = Math.max(8, (c / Math.max(total, 12)) * tw - 6);
      roundRect(g, x, ty, cw, 90, 14);
      g.fillStyle = [ '#F08BB0', tone, '#FFC98A', '#8CCBF5'][i % 4]; g.fill();
      x += cw + 6;
    });
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
    for (let i = 0; i <= 12; i++) { const bx = 60 + (i / 12) * tw; g.beginPath(); g.moveTo(bx, ty + 110); g.lineTo(bx, ty + 130); g.stroke(); }
    g.font = mono(22, 600); g.fillStyle = 'rgba(247,247,242,.7)';
    g.fillText(`${clips.length} ${clips.length === 1 ? 'склейка' : 'склеек'} · ${Math.round(total * 0.5 * 10) / 10} с`, w / 2, h * 0.86);
    pill(w / 2 - 70, h * 0.89, 140, 72, st.rec ? '#E5484D' : 'rgba(255,255,255,.14)');
    g.fillStyle = '#fff'; g.font = sans(26, 700); g.fillText(st.rec ? 'стоп' : 'снять', w / 2, h * 0.89 + 37);
    return;
  }

  if (mode === 'game') {
    // «Неон-трасса»: игра, на которой мерили GP35
    g.fillStyle = '#08061A'; g.fillRect(0, 0, w, h);
    const hz = h * 0.42;
    const sky = g.createLinearGradient(0, 0, 0, hz);
    sky.addColorStop(0, '#120A3A'); sky.addColorStop(1, '#FF4FA0');
    g.fillStyle = sky; g.fillRect(0, 0, w, hz);
    g.beginPath(); g.arc(w / 2, hz, w * 0.22, Math.PI, 0); g.fillStyle = '#FFD25A'; g.fill();
    g.strokeStyle = ui; g.lineWidth = 3;
    const sp = (t * (st.fps ? st.fps / 60 : 1) * 0.9) % 1;
    for (let i = 0; i < 14; i++) {
      const k = ((i + sp) / 14) ** 2;
      const y = hz + (h - hz) * k;
      g.globalAlpha = 0.3 + 0.7 * k;
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    }
    g.globalAlpha = 1;
    for (let i = -6; i <= 6; i++) { g.beginPath(); g.moveTo(w / 2 + i * 8, hz); g.lineTo(w / 2 + i * w * 0.3, h); g.stroke(); }
    // машинка
    const cx = w / 2 + Math.sin(t * 1.4) * w * 0.12;
    g.fillStyle = tone; roundRect(g, cx - 90, h * 0.8, 180, 80, 20); g.fill();
    g.fillStyle = '#111'; roundRect(g, cx - 60, h * 0.8 - 40, 120, 50, 16); g.fill();
    statusBar();
    g.font = mono(28, 700); g.fillStyle = '#fff';
    g.fillText(`${st.fps ?? 120} к/с · FIG Five`, w / 2, h * 0.1);
    return;
  }

  if (mode === 'texas') {
    dark();
    title('Обратная зарядка', 'XMagnum · 10 Вт · для Texas', 0.14);
    const p = clamp01(st.charge ?? 0.3);
    const cx = w / 2, cy = h * 0.46, R = w * 0.28;
    g.lineWidth = 26; g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,.1)';
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = ui;
    g.beginPath(); g.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); g.stroke();
    g.fillStyle = '#fff'; g.font = sans(96, 800);
    g.fillText(`${Math.round(p * 100)} %`, cx, cy - 10);
    g.font = mono(24, 600); g.fillStyle = 'rgba(255,255,255,.7)';
    g.fillText('0X6 Texas · очки', cx, cy + 62);
    // очки: два кружка и «X» — лицо OY
    g.strokeStyle = '#fff'; g.lineWidth = 8;
    for (const dx of [-90, 90]) { g.beginPath(); g.arc(cx + dx, h * 0.78, 56, 0, Math.PI * 2); g.stroke(); }
    g.beginPath(); g.moveTo(cx - 16, h * 0.78 - 16); g.lineTo(cx + 16, h * 0.78 + 16); g.moveTo(cx + 16, h * 0.78 - 16); g.lineTo(cx - 16, h * 0.78 + 16); g.stroke();
    fit(st.charging ? 'положите очки на спинку — уже заряжаются' : 'положите очки на спинку', h * 0.9, (px) => mono(px, 500), 22, 'rgba(255,255,255,.6)');
    return;
  }

  if (mode === 'day') {
    dark();
    title('Один заряд', st.dayLabel || 'день студента', 0.13);
    const p = clamp01(st.dayPct ?? 1);
    const cx = w / 2, top = h * 0.24, bw = w * 0.36, bh = h * 0.5;
    roundRect(g, cx - bw / 2, top, bw, bh, 40); g.lineWidth = 8; g.strokeStyle = 'rgba(255,255,255,.5)'; g.stroke();
    roundRect(g, cx - 40, top - 22, 80, 22, 8); g.fillStyle = 'rgba(255,255,255,.5)'; g.fill();
    const fill = (bh - 28) * p;
    roundRect(g, cx - bw / 2 + 14, top + 14 + (bh - 28 - fill), bw - 28, fill, 26);
    g.fillStyle = p < 0.2 ? '#FF6B5A' : ui; g.fill();
    g.fillStyle = '#fff'; g.font = sans(84, 800);
    g.fillText(`${Math.round(p * 100)} %`, cx, top + bh + 80);
    fit(st.dayTime || '08:00', top + bh + 140, (px) => mono(px, 600), 30, 'rgba(255,255,255,.7)');
    return;
  }

  if (mode === 'switch') {
    dark();
    const s = st.sw ?? 0;
    title('Рубильник', s === 1 ? '«Эфир»: связь обесточена' : s === -1 ? '«Тишина»: ещё камеры и микрофоны' : 'середина: всё включено', 0.15);
    const rows = [['Связь и 5G', s === 0 || s === -1 ? s !== -1 && s !== 1 : false], ['Wi-Fi и Bluetooth', s === 0], ['Геолокация', s === 0], ['Камеры', s !== -1], ['Микрофоны', s !== -1]];
    rows.forEach(([name, on], i) => {
      const y = h * (0.32 + i * 0.1);
      roundRect(g, 60, y, w - 120, h * 0.08, 30);
      g.fillStyle = 'rgba(255,255,255,.06)'; g.fill();
      g.textAlign = 'left'; g.font = sans(30, 600); g.fillStyle = on ? '#F7F7F2' : 'rgba(247,247,242,.4)';
      g.fillText(name, 100, y + h * 0.04);
      g.textAlign = 'right'; g.font = mono(24, 700); g.fillStyle = on ? ui : '#FF6B5A';
      g.fillText(on ? 'вкл' : 'обесточено', w - 100, y + h * 0.04);
      g.textAlign = 'center';
    });
    return;
  }

  if (mode === 'torch') {
    const on = st.torch ?? 0;
    dark();
    const c = st.torchColor === 'red' ? '255,60,60' : '255,246,230';
    const grd = g.createRadialGradient(w / 2, 0, 0, w / 2, 0, h * 0.7);
    grd.addColorStop(0, `rgba(${c},${0.55 * on})`);
    grd.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    title('Сигнальный фонарь', st.torchMode || 'до 4500 м', 0.42);
  }
}

/* ---------- Резервная процедурная модель ---------- */

function buildFallback(geo) {
  const { W, H } = geo, HH = H / 2, HD = geo.D / 2;
  const SCR = { w: W - 3.0, h: H - 3.0 };
  const std = (name, color, o = {}) => new THREE.MeshPhysicalMaterial({ name, color, roughness: 0.45, ...o });
  const mats = {
    Body: std('Body', 0xC6F23A, { roughness: 0.62 }),
    Island: std('Island', X6_COLORS.lime.frame, { metalness: 0.75, roughness: 0.3 }),
    Frame: std('Frame', X6_COLORS.lime.frame, { metalness: 0.75, roughness: 0.36 }),
    Lens: std('Lens', 0x020306, { roughness: 0.05, clearcoat: 1 }),
    LensChrome: std('LensChrome', 0x8D9197, { metalness: 1, roughness: 0.2 }),
    Screen: std('Screen', 0x020203),
    Glass: std('Glass', 0x030304, { roughness: 0.05, clearcoat: 1 }),
    Switch: std('Switch', 0x1E2024, { metalness: 0.3, roughness: 0.34 }),
    TorchGlow: std('TorchGlow', 0xEDEDED, { emissive: 0xFFFFFF, emissiveIntensity: 0.4 }),
  };
  const root = new THREE.Group();
  root.name = geo.name;
  const add = (geo, mat, x = 0, y = 0, z = 0, name) => {
    const m = new THREE.Mesh(geo, mats[mat]);
    m.position.set(x * MM, y * MM, z * MM);
    if (name) m.name = name;
    root.add(m);
    return m;
  };
  // +Z — экран, −Z — спинка; капсула со спины слева, то есть +X
  add(slab(W, H, 12.6, 5.8, 0.9, 12), 'Frame', 0, 0, 0, 'Frame');
  add(slab(W - 1.8, H - 1.8, 11.7, 0.55, 0.25, 12), 'Body', 0, 0, -HD + 0.28, 'Body');
  add(slab(W - 1.8, H - 1.8, 11.7, 0.55, 0.25, 12), 'Glass', 0, 0, HD - 0.28, 'Glass');
  const scr = new THREE.PlaneGeometry(SCR.w * MM, SCR.h * MM);
  const uv = scr.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), 1 - uv.getY(i));
  add(scr, 'Screen', 0, 0, HD + 0.02, 'Screen');
  const capW = 2 * 11.2 + 2 * 9.3, capH = 18.6;
  const cx = W / 2 - 6.4 - capW / 2, cz = HH - 6.4 - capH / 2;
  // у Plus остров вытянут вниз: под основной камерой — перископ
  const tz = cz - 15.2, islH = geo.tele ? capH / 2 + 15.2 + 6.2 + 2.3 : capH;
  add(slab(capW, islH, capH / 2, 1.3, 0.5, 16), 'Island', cx, cz + capH / 2 - islH / 2, -HD - 0.65, 'Island');
  for (const dx of [-11.2, 11.2]) {
    add(cylZ(7, 0.4), 'LensChrome', cx + dx, cz, -HD - 1.4);
    add(cylZ(5.2, 0.5), 'Lens', cx + dx, cz, -HD - 1.5);
  }
  // «Монокль» у Plus — в том же острове, под основной камерой
  if (geo.tele) {
    add(cylZ(6.2, 0.4), 'LensChrome', cx + 11.2, tz, -HD - 1.4);
    add(cylZ(4.4, 0.5), 'Lens', cx + 11.2, tz, -HD - 1.5);
  }
  add(boxG(0.6, 5.4, 1.8), 'Switch', -W / 2 - 0.25, HH - (geo.tele ? 40 : 38), 0, 'Switch');
  add(boxG(9, 0.4, 2), 'TorchGlow', 0, HH + 0.1, 0, 'Torch');
  return root;
}

/* ---------- Описание модели для сцены ---------- */

export const createOY0X6 = (ctx) => makeOY0X6(GEO_X6, ctx);
export const createOY0X6Plus = (ctx) => makeOY0X6(GEO_PLUS, ctx);

function makeOY0X6(geo, { phone, scale, isRunning }) {
  const TOP_Y = (geo.H / 2) * MM;
  const SCR = { w: geo.W - 3.0, h: geo.H - 3.0 };
  const C0 = X6_COLORS[geo.color];
  const T0 = TONES[C0.tone].hex;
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

  // «Хамелеон» — матовое стекло: цвет живёт в слое под ним, поэтому без металла и с лёгким лаком
  const bodyMat = new THREE.MeshPhysicalMaterial({ name: 'Body', color: T0, metalness: 0, roughness: 0.62, clearcoat: 0.18, clearcoatRoughness: 0.5, envMapIntensity: 0.55 });
  const frameMat = new THREE.MeshStandardMaterial({ name: 'Frame', color: C0.frame, metalness: 0.75, roughness: 0.36, envMapIntensity: 1.1 });
  const islandMat = new THREE.MeshStandardMaterial({ name: 'Island', color: C0.frame, metalness: 0.75, roughness: 0.28, envMapIntensity: 1.2 });
  const logoMat = new THREE.MeshStandardMaterial({ name: 'Logo', color: C0.frame, metalness: 0.75, roughness: 0.2, envMapIntensity: 1.3 });

  let color = geo.color;
  const tgt = { frame: new THREE.Color(C0.frame), back: new THREE.Color(T0) };
  const cur = { frame: tgt.frame.clone(), back: tgt.back.clone() };
  // вспышка спинки: цвет звонящего поверх, пульсом
  const flash = { color: new THREE.Color(), until: 0, start: 0 };
  // скорость перетекания тона: «Хамелеон» меняется за ~0,6 с
  let backSpeed = 5;

  const screen = { mode: 'lock', sw: 0 };
  let lastDraw = 0;
  function redraw(now = performance.now()) {
    drawScreen(scrCanvas, screen.mode, { ...screen, now, ui: X6_COLORS[color].ui, tone: `#${cur.back.getHexString()}` });
    scrTex.needsUpdate = true;
    lastDraw = now;
  }
  redraw();

  const parts = { sw: null, swBase: 0, torchMat: null };
  const torchTarget = new THREE.Color(0xffffff);
  const torchCur = new THREE.Color(0xffffff);
  const white = new THREE.Color(0xffffff);
  const tmp = new THREE.Color();

  function setup(root) {
    const byName = {};
    root.traverse((o) => {
      if (!o.isMesh) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) if (m?.name && !byName[m.name]) byName[m.name] = m;
      const pick = (m) => {
        switch (m?.name) {
          case 'Body': return bodyMat;
          case 'Island': return islandMat;
          case 'Frame': case 'PowerKey': return frameMat;
          case 'Logo': return logoMat;
          case 'Screen': return screenMat;
          default: return m;
        }
      };
      o.material = Array.isArray(o.material) ? o.material.map(pick) : pick(o.material);
    });
    if (byName.Lens) { const m = byName.Lens; m.envMapIntensity = 0.5; m.roughness = 0.04; if ('clearcoat' in m) m.clearcoat = 1; }
    if (byName.LensCoat) { const m = byName.LensCoat; m.color.set(0x1A1030); m.metalness = 0.5; m.roughness = 0.06; m.envMapIntensity = 0.9; }
    if (byName.LensInner) { const m = byName.LensInner; m.color.set(0x05070C); m.metalness = 0.6; m.roughness = 0.1; }
    if (byName.LensChrome) { const m = byName.LensChrome; m.metalness = 1; m.roughness = 0.2; m.envMapIntensity = 1.4; }
    parts.torchMat = byName.TorchGlow || null;
    if (parts.torchMat) { parts.torchMat.emissive = new THREE.Color(0xffffff); parts.torchMat.emissiveIntensity = 0.3; parts.torchMat.toneMapped = false; }
    parts.sw = root.getObjectByName('Switch');
    parts.swBase = parts.sw?.position.y ?? 0;
    stepColors(1, 1);
  }

  function stepColors(kFrame, kBack, now = performance.now()) {
    cur.frame.lerp(tgt.frame, kFrame);
    cur.back.lerp(tgt.back, kBack);
    torchCur.lerp(torchTarget, kFrame);
    frameMat.color.copy(cur.frame);
    islandMat.color.copy(cur.frame).multiplyScalar(0.92);
    logoMat.color.copy(cur.frame).lerp(white, 0.08);
    // звонок: три мягких пульса цветом контакта, потом обратно
    if (now < flash.until) {
      const f = (now - flash.start) / 1000;
      const k = Math.max(0, Math.sin(f * Math.PI * 2.2)) ** 0.6;
      tmp.copy(cur.back).lerp(flash.color, k);
      bodyMat.color.copy(tmp);
      bodyMat.emissive = bodyMat.emissive || new THREE.Color();
      bodyMat.emissive.copy(flash.color).multiplyScalar(0.18 * k);
    } else {
      bodyMat.color.copy(cur.back);
      bodyMat.emissive?.setRGB(0, 0, 0);
    }
  }

  function update(st, dt, { reduced }) {
    const now = performance.now();
    const backWas = cur.back.getHex();
    stepColors(reduced ? 1 : 1 - Math.exp(-dt * 6), reduced ? 1 : 1 - Math.exp(-dt * backSpeed), now);
    if (parts.sw) parts.sw.position.y = parts.swBase + SWITCH_STEP * Math.max(-1, Math.min(1, st.sw));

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
    const moving = backWas !== cur.back.getHex();
    const fast = moving || ['selfie', 'tele', 'clip', 'game', 'call', 'texas', 'lock', 'tones'].includes(screen.mode);
    if (st.screen > 0.02 && now - lastDraw > (fast ? (reduced ? 1000 : 50) : 250)) redraw(now);
  }

  return {
    url: geo.url,
    state: { sw: 0, torch: 0, screen: 1 },
    parts,
    setup,
    buildFallback: () => buildFallback(geo),
    update,
    snap() { stepColors(1, 1); },
    api: {
      // цвет модели: рамка, капсула и тон «Хамелеона» к ней
      setBodyColor(name, instant = false) {
        if (!X6_COLORS[name]) return;
        color = name;
        tgt.frame.setHex(X6_COLORS[name].frame);
        tgt.back.set(TONES[X6_COLORS[name].tone].hex);
        redraw();
        if (instant || !isRunning()) stepColors(1, 1);
      },
      // тон спинки — любой цвет: из 12 тонов, «Под одежду» или свой
      setBack(hex, { instant = false, speed = 5 } = {}) {
        tgt.back.set(hex);
        backSpeed = speed;
        if (instant || !isRunning()) stepColors(0, 1);
      },
      getBack() { return `#${cur.back.getHexString()}`; },
      flashBack(hex, ms = 2600) {
        flash.color.set(hex);
        flash.start = performance.now();
        flash.until = flash.start + ms;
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
      redrawScreen() { redraw(); },
    },
  };
}
