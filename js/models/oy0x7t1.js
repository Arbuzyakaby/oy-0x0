/* =========================================================================
   OY 0X7T1 & OY 0X7T1 Air — 3D-сцена дуэта планшетов (лето 2038).
   - OY 0X7T1 (от $829): 275 × 178 × 5,3 мм, 12,4" 0.5–120 Гц Tandem OLED,
     рамки 4,4 мм, фронталка + 90 см ИК-сканер сетчатки, кнопка питания с
     сапфировым отпечатком, плато 2×2 (3 × 50 Мп + dToF/LiDAR), 5 pogo-пинов,
     GP50 Large (x86-64), Love Gen 7 Max, OY 0Pen + 2 комплектных чехла.
   - OY 0X7T1 Air (от $499): 246 × 171 × 5,9 мм, 11,0" 60 Гц IPS, рамки 7,2 мм,
     одна альбомная фронталка, ноль задних камер (ровная спинка), GP45 Max (ARM),
     Love Gen 7, OY 0Pen Air в комплекте.
   ========================================================================= */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { MM, roundRect, slab, boxG, cylZ } from './oy0x0.js';

export const T1_PRO_COLORS = {
  graphite: {
    back: 0x262930, frame: 0x343840, island: 0x1E2127, islandRim: 0x525864,
    logo: 0x3E434D, ant: 0x464B54, swSense: 0xD1862C, stylusBody: 0x2B2F37, stylusRing: 0xD1862C,
    ui: '#1E2127', accent: '#4C7BFF', wallA: '#232730', wallB: '#121419', ink: '#F3F4F6', darkWall: true,
    label: 'Графит',
  },
  titan: {
    back: 0xCFCBC2, frame: 0xB6B1A6, island: 0x8E8A82, islandRim: 0x9C978D,
    logo: 0xB2ADA3, ant: 0xB5B0A5, swSense: 0xC87C28, stylusBody: 0xBDB8AE, stylusRing: 0x9C978D,
    ui: '#222428', accent: '#2D5BFF', wallA: '#EAE7E0', wallB: '#D4CFC5', ink: '#181A1E', darkWall: false,
    label: 'Титан',
  },
  indigo: {
    back: 0x1E2B42, frame: 0x2A3B59, island: 0x162033, islandRim: 0x405375,
    logo: 0x374B6E, ant: 0x3D5175, swSense: 0xD89338, stylusBody: 0x24334D, stylusRing: 0x4F6894,
    ui: '#182438', accent: '#5A8BFF', wallA: '#1E2C46', wallB: '#101828', ink: '#EEF3FA', darkWall: true,
    label: 'Индиго',
  },
  moss: {
    back: 0x2F3D34, frame: 0x3F5045, island: 0x232E27, islandRim: 0x556B5C,
    logo: 0x4A5E50, ant: 0x4D6153, swSense: 0xD48F36, stylusBody: 0x334238, stylusRing: 0x5D7665,
    ui: '#222E26', accent: '#48A86C', wallA: '#2D3C32', wallB: '#18221C', ink: '#EFF4F0', darkWall: true,
    label: 'Мох',
  },
};

export const T1_AIR_COLORS = {
  mist: {
    back: 0xC6D5E3, frame: 0xBCCCD9, logo: 0x98AAB9, power: 0xBCCCD9,
    ant: 0xDCE5ED, magPad: 0xAEBFCF, swSense: 0xC8102E, stylusBody: 0xEDEFF2, stylusRing: 0x8FA8BE,
    ui: '#2B4257', accent: '#3B7DD8', wallA: '#DCE6F0', wallB: '#C0D1E2', ink: '#16202A', darkWall: false,
    label: 'Туманный синий',
  },
  chalk: {
    back: 0xECEAE3, frame: 0xD8D5CD, logo: 0xBEB9AF, power: 0xD8D5CD,
    ant: 0xF4F2EC, magPad: 0xCCC8BE, swSense: 0xC8102E, stylusBody: 0xF2F0EA, stylusRing: 0xB8B2A6,
    ui: '#222224', accent: '#C8102E', wallA: '#F5F3EE', wallB: '#E2DFD6', ink: '#18181A', darkWall: false,
    label: 'Мел',
  },
  sage: {
    back: 0xC3D1C6, frame: 0xB2C2B6, logo: 0x93A697, power: 0xB2C2B6,
    ant: 0xD5E0D7, magPad: 0xA4B5A8, swSense: 0xC8102E, stylusBody: 0xEAEFEA, stylusRing: 0x88A08E,
    ui: '#223326', accent: '#2D8A56', wallA: '#DAE5DC', wallB: '#BACEBE', ink: '#172219', darkWall: false,
    label: 'Шалфей',
  },
  graphite: {
    back: 0x2C3037, frame: 0x393E47, logo: 0x4B525E, power: 0x393E47,
    ant: 0x4E5561, magPad: 0x22252B, swSense: 0xD1862C, stylusBody: 0x2F333B, stylusRing: 0x5A6373,
    ui: '#22262C', accent: '#5E8BFF', wallA: '#2A2E36', wallB: '#15181D', ink: '#F2F4F7', darkWall: true,
    label: 'Графит',
  },
};

export const SCREEN_MODES = ['off', 'lock', 'desktop', 'retina', 'hz', 'privacy', 'silk'];

const PRO_W = 275.0, PRO_H = 178.0, PRO_D = 5.3, PRO_R = 12.5, PRO_BEZEL = 4.4;
const AIR_W = 246.0, AIR_H = 171.0, AIR_D = 5.9, AIR_R = 14.0, AIR_BEZEL = 7.2;
const SW_STEP = 0.0026; // м: ход переключателя приватности
const STYLUS_LIFT_M = 0.024; // м: подъём стилуса над гранью

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const clamp01 = (v) => clamp(v, 0, 1);
const pad2 = (n) => String(n).padStart(2, '0');
const sans = (px, wt = 600) => `${wt} ${px}px "Onest", system-ui, sans-serif`;
const mono = (px, wt = 500) => `${wt} ${px}px "JetBrains Mono", ui-monospace, monospace`;

/* ---------- Динамические текстуры экранов (1024×660) ---------- */

function drawStatusBar(g, w, isPro, c, dark, st) {
  g.font = mono(16, 500);
  g.fillStyle = dark ? 'rgba(245,246,248,.76)' : 'rgba(22,24,28,.72)';
  g.textAlign = 'left';
  g.fillText(isPro ? 'CamelOS 4 · x86-64' : 'CamelOS 4 · Tablet', 34, 30);

  g.textAlign = 'right';
  const sw = st.swPos ?? 0;
  const swTxt = sw === -1 ? 'ТИШИНА' : sw === 1 ? 'БЕЗ МИКР.' : 'Wi-Fi 7';
  const hzTxt = isPro ? `${st.hz ?? 120} Гц` : '60 Гц';
  g.fillText(`${swTxt} · ${hzTxt} · ${isPro ? '94' : '91'}%`, w - 34, 30);
  g.textAlign = 'center';
}

export function drawTabletScreen(canvas, tabletKind, mode, st = {}) {
  const isPro = tabletKind === 'pro';
  const g = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const c = isPro
    ? (T1_PRO_COLORS[st.proColor] || T1_PRO_COLORS.graphite)
    : (T1_AIR_COLORS[st.airColor] || T1_AIR_COLORS.mist);

  g.fillStyle = '#050608';
  g.fillRect(0, 0, w, h);
  if (mode === 'off') return;
  if (mode === 'silk') {
    const palette = isPro
      ? ['#ffe2b7','#ff866a','#e23d65','#852564','#320f49']
      : ['#defffe','#69d9ea','#5283e8','#5f41ad','#201446'];
    g.save();
    g.scale(w/1600,h/1000);
    g.fillStyle = palette[4];
    g.fillRect(0,0,1600,1000);
    for (let i=0; i<10; i++) {
      g.save();
      g.translate(200+i*140, -650+i*235);
      g.rotate(.8*Math.sin(i*.89));
      const gradient = g.createLinearGradient(0,-510,0,200);
      palette.forEach((color,j)=>gradient.addColorStop([0,.09,.38,.61,1][j],color));
      g.fillStyle = gradient;
      g.beginPath();
      g.ellipse(0,0,1650,510,0,0,2*Math.PI);
      g.fill();
      g.restore();
    }
    g.restore();
    return;
  }

  g.textBaseline = 'middle';
  g.textAlign = 'center';

  const swPos = st.swPos ?? 0;
  const cutAll = swPos === -1;
  const cutMic = swPos === 1;

  if (mode === 'lock') {
    const bg = g.createLinearGradient(0, 0, w * 0.65, h);
    bg.addColorStop(0, c.wallA);
    bg.addColorStop(1, c.wallB);
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    const rad = g.createRadialGradient(w * 0.5, h * 0.42, 24, w * 0.5, h * 0.42, w * 0.52);
    rad.addColorStop(0, c.darkWall ? 'rgba(255,255,255,.11)' : 'rgba(255,255,255,.55)');
    rad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, w, h);

    drawStatusBar(g, w, isPro, c, !!c.darkWall, st);

    const d = new Date();
    g.font = sans(150, 300);
    g.fillStyle = c.ink;
    g.fillText(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`, w / 2, h * 0.34);

    // Знак ○×○
    g.strokeStyle = c.darkWall ? 'rgba(245,246,248,.24)' : 'rgba(22,24,28,.18)';
    g.lineWidth = 4;
    const cy = h * 0.61, r = 34;
    g.beginPath(); g.arc(w / 2 - 74, cy, r, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(w / 2 + 74, cy, r, 0, Math.PI * 2); g.stroke();
    g.beginPath();
    g.moveTo(w / 2 - 18, cy - 20); g.lineTo(w / 2 + 18, cy + 20);
    g.moveTo(w / 2 + 18, cy - 20); g.lineTo(w / 2 - 18, cy + 20);
    g.stroke();

    roundRect(g, w / 2 - 220, h * 0.80, 440, 44, 22);
    g.fillStyle = c.darkWall ? 'rgba(255,255,255,.08)' : 'rgba(22,24,28,.07)';
    g.fill();
    g.font = mono(16, 500);
    g.fillStyle = c.darkWall ? 'rgba(245,246,248,.76)' : 'rgba(22,24,28,.72)';
    g.fillText(
      isPro
        ? 'OY 0X7T1 · 12,4" Tandem OLED · GP50 Large'
        : 'OY 0X7T1 Air · 11,0" IPS · GP45 Max',
      w / 2, h * 0.80 + 22,
    );
    return;
  }

  if (mode === 'desktop') {
    if (isPro) {
      // x86-64 окна рабочего стола на флагмане OY 0X7T1
      const bg = g.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#10141C');
      bg.addColorStop(1, '#192130');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      drawStatusBar(g, w, true, c, true, st);

      const drawWin = (x, y, ww, wh, title, accentCol) => {
        roundRect(g, x, y, ww, wh, 18);
        g.fillStyle = 'rgba(24, 29, 39, 0.94)';
        g.fill();
        g.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        g.lineWidth = 2;
        g.stroke();

        // Заголовок окна
        g.fillStyle = 'rgba(255,255,255,.05)';
        roundRect(g, x, y, ww, 42, 18);
        g.fill();
        g.fillStyle = accentCol;
        g.beginPath(); g.arc(x + 24, y + 21, 6, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(245,246,248,.82)';
        g.textAlign = 'left';
        g.font = mono(15, 600);
        g.fillText(title, x + 42, y + 21);
      };

      // Окно 1: x86-64 Терминал + сборка
      drawWin(36, 66, 456, 464, 'x86-64 Terminal · GP50 Large', '#4C7BFF');
      const lines = [
        '$ uname -m',
        'x86_64 · OY GP50 Large (16C / 4,7 ГГц)',
        '$ ./fyr-cad --avx512 --native',
        '→ Love Gen 7 Max: подпись OK',
        '→ Память: 24 ГБ LPDDR6X · 136 ГБ/с',
        '→ Экран: 2880×1800 · 1800 нит · 120 Гц',
        '→ Чехол: OY KeyCover Pro / OY Folio Lite',
      ];
      g.textAlign = 'left';
      lines.forEach((ln, idx) => {
        g.font = mono(15, idx === 0 || idx === 2 ? 600 : 400);
        g.fillStyle = idx === 3 ? '#4ADE9B' : idx === 0 || idx === 2 ? '#8EB4FF' : 'rgba(238,242,248,.78)';
        g.fillText(ln, 58, 140 + idx * 42);
      });
      // График нагрузки ядер
      roundRect(g, 58, 430, 412, 76, 12);
      g.fillStyle = 'rgba(255,255,255,.04)';
      g.fill();
      for (let i = 0; i < 16; i++) {
        const bh = 20 + ((i * 19 + 11) % 36);
        g.fillStyle = i < 10 ? '#4C7BFF' : '#3CC47C';
        roundRect(g, 70 + i * 24, 492 - bh, 16, bh, 4);
        g.fill();
      }

      // Окно 2: Графический / 3D CAD просмотрщик
      drawWin(516, 66, 472, 464, 'OY Studio · 0Pen 8192 уровней', '#D1862C');
      const cx = 752, cy = 290;
      g.strokeStyle = 'rgba(209,134,44,.55)';
      g.lineWidth = 2;
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = cx + Math.cos(a) * 110;
        const py = cy + Math.sin(a) * 86;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath();
      g.stroke();
      g.strokeStyle = 'rgba(90,145,255,.6)';
      g.beginPath(); g.ellipse(cx, cy, 130, 48, -0.32, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.ellipse(cx, cy, 130, 48, 0.32, 0, Math.PI * 2); g.stroke();
      g.font = mono(15, 500);
      g.fillStyle = 'rgba(245,246,248,.7)';
      g.textAlign = 'center';
      g.fillText('100% нативный x86-64 · 120 к/с', cx, 468);

      // Док внизу
      roundRect(g, w / 2 - 220, h - 84, 440, 56, 20);
      g.fillStyle = 'rgba(255,255,255,.08)';
      g.fill();
      const dockCols = ['#4C7BFF', '#D1862C', '#3CC47C', '#E05260', '#9D7BFF', '#EAECEF'];
      dockCols.forEach((col, i) => {
        roundRect(g, w / 2 - 188 + i * 64, h - 72, 34, 34, 10);
        g.fillStyle = col;
        g.fill();
      });
    } else {
      // CamelOS Tablet Grid на OY 0X7T1 Air
      const bg = g.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, c.wallA);
      bg.addColorStop(1, c.wallB);
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      drawStatusBar(g, w, false, c, !!c.darkWall, st);

      const dark = !!c.darkWall;
      const cardBg = dark ? 'rgba(255,255,255,.09)' : 'rgba(255,255,255,.74)';
      const fg = dark ? '#F3F4F6' : '#181C22';
      const muted = dark ? 'rgba(243,244,246,.62)' : 'rgba(24,28,34,.58)';

      const tiles = [
        ['Заметки 0Pen Air', '4096 ур. · сейчас', '#3B7DD8'],
        ['Книги и PDF', '42 документа офлайн', '#2D8A56'],
        ['Почта и дела', '3 новых сообщения', '#C87C28'],
        ['Погода', '+22 °C · ясно', '#5E8BFF'],
        ['Медиа', '60 Гц IPS sRGB', '#C8102E'],
        ['Файлы', '128 / 256 ГБ свободно', '#6B7280'],
        ['Love Gen 7', swPos === 0 ? 'Контур замкнут' : 'Ограничение активно', swPos === 0 ? '#2D8A56' : '#C8102E'],
        ['GP45 Max', 'ARM · 14 ч работы', '#3B7DD8'],
      ];
      const cols = 4, padX = 48, gap = 22, cw = (w - padX * 2 - gap * (cols - 1)) / cols, ch = 186;
      tiles.forEach(([title, sub, dot], idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = padX + col * (cw + gap);
        const y = 78 + row * (ch + 22);
        roundRect(g, x, y, cw, ch, 24);
        g.fillStyle = cardBg;
        g.fill();
        g.fillStyle = dot;
        g.beginPath(); g.arc(x + 32, y + 38, 12, 0, Math.PI * 2); g.fill();
        g.textAlign = 'left';
        g.font = sans(21, 600);
        g.fillStyle = fg;
        g.fillText(title, x + 22, y + 102);
        g.font = mono(14, 500);
        g.fillStyle = muted;
        g.fillText(sub, x + 22, y + 138);
      });

      roundRect(g, w / 2 - 190, h - 82, 380, 52, 22);
      g.fillStyle = cardBg;
      g.fill();
      g.textAlign = 'center';
      g.font = mono(16, 600);
      g.fillStyle = fg;
      g.fillText('CamelOS 4 Tablet Grid · 11,0" IPS', w / 2, h - 56);
    }
    return;
  }

  if (mode === 'retina') {
    if (isPro) {
      g.fillStyle = '#090B10';
      g.fillRect(0, 0, w, h);
      drawStatusBar(g, w, true, c, true, st);

      const dist = clamp(Number(st.retinaCm ?? 60), 15, 110);
      const locked = cutAll;
      const inRange = dist <= 90 && !locked;
      const ringCol = locked ? '#E0323E' : inRange ? '#3CC47C' : '#E0922C';

      // Верхний маркер к ИК-сканеру сетчатки (центр верхней рамки)
      g.strokeStyle = ringCol;
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(w / 2, 18); g.lineTo(w / 2, 92);
      g.stroke();
      g.beginPath(); g.arc(w / 2, 16, 6, 0, Math.PI * 2); g.fillStyle = ringCol; g.fill();

      // Прицел ИК-сканера сетчатки
      const cx = w / 2, cy = h * 0.45;
      for (const [r, dash, alpha] of [[156, [10, 8], 0.35], [116, [], 0.8], [68, [4, 6], 0.65]]) {
        g.save();
        g.strokeStyle = ringCol;
        g.globalAlpha = alpha;
        g.lineWidth = r === 116 ? 3 : 2;
        g.setLineDash(dash);
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
        g.restore();
      }
      // Перекрестие
      g.strokeStyle = 'rgba(255,255,255,.35)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(cx - 180, cy); g.lineTo(cx - 86, cy);
      g.moveTo(cx + 86, cy); g.lineTo(cx + 180, cy);
      g.moveTo(cx, cy - 180); g.lineTo(cx, cy - 86);
      g.moveTo(cx, cy + 86); g.lineTo(cx, cy + 180);
      g.stroke();

      g.font = mono(48, 600);
      g.fillStyle = '#F5F6F8';
      g.fillText(`${Math.round(dist)} см`, cx, cy - 10);
      g.font = mono(16, 600);
      g.fillStyle = ringCol;
      g.fillText(locked ? 'ОТКЛЮЧЕНО («ТИШИНА»)' : inRange ? 'СЕТЧАТКА · МАКС. 90 СМ' : 'ВНЕ ЗОНЫ 90 СМ', cx, cy + 32);

      g.font = sans(24, 600);
      g.fillStyle = '#F5F6F8';
      g.fillText('ИК-сканер сетчатки 90 см + сапфир в кнопке питания', w / 2, h * 0.78);
      g.font = mono(17, 500);
      g.fillStyle = 'rgba(245,246,248,.62)';
      g.fillText('Love Gen 7 Max · безопасный ИК-луч 940 нм · работает со стола', w / 2, h * 0.86);
    } else {
      g.fillStyle = '#12161D';
      g.fillRect(0, 0, w, h);
      drawStatusBar(g, w, false, c, true, st);
      g.font = sans(34, 600);
      g.fillStyle = '#E5ECF4';
      g.fillText('OY 0X7T1 Air', w / 2, h * 0.40);
      g.font = mono(20, 500);
      g.fillStyle = 'rgba(229,236,244,.65)';
      g.fillText('Альбомная фронтальная камера 12 Мп', w / 2, h * 0.50);
      g.fillText('ИК-сканер сетчатки 90 см и отпечаток — только в 0X7T1', w / 2, h * 0.58);
    }
    return;
  }

  if (mode === 'hz') {
    const hz = Number(st.hz ?? 120);
    if (isPro) {
      const isAod = hz <= 1;
      g.fillStyle = isAod ? '#040507' : '#0B0E14';
      g.fillRect(0, 0, w, h);
      drawStatusBar(g, w, true, c, true, st);

      g.font = mono(116, 600);
      g.fillStyle = isAod ? '#8EB4FF' : hz >= 120 ? '#3CC47C' : '#F3F4F6';
      g.fillText(`${hz} Гц`, w / 2, h * 0.34);

      const frameMs = hz <= 1 ? '2000 мс · Always-On' : hz === 60 ? '16,7 мс · базовый режим' : '8,3 мс · Tandem OLED';
      g.font = sans(28, 600);
      g.fillStyle = '#F3F4F6';
      g.fillText(frameMs, w / 2, h * 0.50);

      // Полоса частоты
      roundRect(g, 112, h * 0.62, w - 224, 24, 12);
      g.fillStyle = 'rgba(255,255,255,.1)';
      g.fill();
      const fillFrac = hz <= 1 ? 0.08 : hz === 60 ? 0.5 : 1.0;
      roundRect(g, 112, h * 0.62, (w - 224) * fillFrac, 24, 12);
      g.fillStyle = isAod ? '#4C7BFF' : hz >= 120 ? '#3CC47C' : '#E0922C';
      g.fill();

      g.font = mono(18, 500);
      g.fillStyle = 'rgba(243,244,246,.68)';
      g.fillText('12,4" LTPO Tandem OLED · 2880×1800 · 1800 нит · 0.5–120 Гц', w / 2, h * 0.78);
    } else {
      g.fillStyle = '#151A22';
      g.fillRect(0, 0, w, h);
      drawStatusBar(g, w, false, c, true, st);
      g.font = mono(104, 600);
      g.fillStyle = '#C6D5E3';
      g.fillText('60 Гц', w / 2, h * 0.36);
      g.font = sans(26, 600);
      g.fillStyle = '#F3F4F6';
      g.fillText('16,7 мс · фиксированный IPS 11,0"', w / 2, h * 0.52);
      g.font = mono(18, 500);
      g.fillStyle = 'rgba(243,244,246,.62)';
      g.fillText('Без режима 0.5 Гц AOD и 120 Гц LTPO', w / 2, h * 0.68);
    }
    return;
  }

  if (mode === 'privacy') {
    g.fillStyle = cutAll ? '#120C0E' : cutMic ? '#14110B' : '#0B120F';
    g.fillRect(0, 0, w, h);
    drawStatusBar(g, w, isPro, c, true, st);

    const badgeCol = cutAll ? '#E0323E' : cutMic ? '#E0922C' : '#3CC47C';
    const title = cutAll ? 'РЕЖИМ «ТИШИНА»' : cutMic ? 'БЕЗ МИКРОФОНОВ' : 'ВСЕ КОНТУРЫ ЗАМКНУТЫ';
    const sub = isPro
      ? (cutAll ? 'Love Gen 7 Max · камеры, микрофоны и ИК-сетчатка обесточены' : cutMic ? 'Love Gen 7 Max · микрофонная решётка обесточена аппаратно' : 'Love Gen 7 Max · 3-позиционный аппаратный переключатель')
      : (cutAll ? 'Love Gen 7 · фронтальная камера и микрофоны обесточены' : cutMic ? 'Love Gen 7 · микрофоны обесточены аппаратно' : 'Love Gen 7 · 0 задних камер · полный контроль спереди');

    roundRect(g, w / 2 - 220, h * 0.24, 440, 56, 28);
    g.fillStyle = badgeCol;
    g.fill();
    g.font = mono(20, 600);
    g.fillStyle = '#090B0E';
    g.fillText(title, w / 2, h * 0.24 + 28);

    g.font = sans(30, 600);
    g.fillStyle = '#F5F6F8';
    g.fillText(isPro ? 'Love Gen 7 Max · 0X7T1' : 'Love Gen 7 · 0X7T1 Air', w / 2, h * 0.47);
    g.font = mono(18, 500);
    g.fillStyle = 'rgba(245,246,248,.72)';
    g.fillText(sub, w / 2, h * 0.58);

    const states = [
      ['Вверх (+1)', 'Без микрофонов', swPos === 1],
      ['Центр (0)', 'Всё включено', swPos === 0],
      ['Вниз (-1)', 'Тишина (полное отключение)', swPos === -1],
    ];
    states.forEach(([pos, lbl, active], i) => {
      const bx = 92 + i * 288;
      roundRect(g, bx, h * 0.70, 264, 88, 18);
      g.fillStyle = active ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.04)';
      g.fill();
      if (active) {
        g.strokeStyle = badgeCol;
        g.lineWidth = 2.5;
        g.stroke();
      }
      g.font = mono(16, 600);
      g.fillStyle = active ? badgeCol : 'rgba(245,246,248,.52)';
      g.fillText(pos, bx + 132, h * 0.70 + 30);
      g.font = sans(18, 600);
      g.fillStyle = active ? '#FFFFFF' : 'rgba(245,246,248,.62)';
      g.fillText(lbl, bx + 132, h * 0.70 + 60);
    });
  }
}

/* ---------- Утилиты UV и геометрии для резервных моделей ---------- */

function makeRoundedScreenGeo(swMm, shMm, srMm) {
  const sw = swMm * MM, sh = shMm * MM, sr = srMm * MM;
  const s = new THREE.Shape();
  s.moveTo(-sw / 2 + sr, -sh / 2);
  s.lineTo(sw / 2 - sr, -sh / 2);
  s.quadraticCurveTo(sw / 2, -sh / 2, sw / 2, -sh / 2 + sr);
  s.lineTo(sw / 2, sh / 2 - sr);
  s.quadraticCurveTo(sw / 2, sh / 2, sw / 2 - sr, sh / 2);
  s.lineTo(-sw / 2 + sr, sh / 2);
  s.quadraticCurveTo(-sw / 2, sh / 2, -sw / 2, sh / 2 - sr);
  s.lineTo(-sw / 2, -sh / 2 + sr);
  s.quadraticCurveTo(-sw / 2, -sh / 2, -sw / 2 + sr, -sh / 2);
  const g = new THREE.ShapeGeometry(s, 12);
  const pos = g.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = (pos.getX(i) + sw / 2) / sw;
    uvs[i * 2 + 1] = 1 - (pos.getY(i) + sh / 2) / sh;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return g;
}

function markFallback(obj) {
  obj.userData.isFallback = true;
  obj.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.userData.isFallback = true; });
  return obj;
}

function disposeTree(obj, onlyFallback = false) {
  obj?.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    if (!onlyFallback || o.geometry.userData?.isFallback) o.geometry.dispose();
  });
}

function buildFallbackPro(mats) {
  const root = new THREE.Group();
  root.name = 'OY0X7T1';
  const add = (geo, mat, x = 0, y = 0, z = 0, name, parent = root) => {
    const m = new THREE.Mesh(geo, mats[mat]);
    m.position.set(x * MM, y * MM, z * MM);
    if (name) m.name = name;
    parent.add(m);
    return m;
  };
  const hd = PRO_D / 2;
  add(slab(PRO_W, PRO_H, PRO_R, PRO_D - 1.06, 0.45, 12), 'Frame', 0, 0, 0, 'Frame');
  add(slab(PRO_W - 1.4, PRO_H - 1.4, PRO_R - 0.7, 0.54, 0.25, 12), 'Back', 0, 0, -hd + 0.27, 'Back');
  add(slab(PRO_W - 1.0, PRO_H - 1.0, PRO_R - 0.5, 0.52, 0.22, 12), 'Glass', 0, 0, hd - 0.26, 'Glass');
  add(makeRoundedScreenGeo(PRO_W - 2 * PRO_BEZEL, PRO_H - 2 * PRO_BEZEL, PRO_R - PRO_BEZEL), 'Screen', 0, 0, hd + 0.03, 'Screen');

  // Альбомная фронталка + 90 см ИК-сканер сетчатки
  const fcY = PRO_H / 2 - PRO_BEZEL / 2;
  add(cylZ(1.05, 0.06, 20), 'RetinaIR', -8, fcY, hd + 0.04, 'RetinaProjector');
  add(cylZ(1.12, 0.06, 24), 'Lens', 0, fcY, hd + 0.04, 'FrontCamera');
  add(cylZ(1.05, 0.06, 20), 'RetinaIR', 8, fcY, hd + 0.04, 'RetinaCam');

  // Остров камер 2×2 (со спины -X справа в glTF)
  const ix = -(PRO_W / 2 - 34), iy = PRO_H / 2 - 34;
  add(slab(48.7, 48.7, 10.9, 1.0, 0.3, 12), 'Island', ix, iy, -hd - 0.5, 'Island');
  add(slab(47.1, 47.1, 10.1, 1.8, 0.25, 12), 'IslandRim', ix, iy, -hd - 1.35, 'IslandRim');
  add(slab(44.7, 44.7, 8.8, 0.3, 0.1, 12), 'IslandGlass', ix, iy, -hd - 2.3, 'IslandGlass');
  for (const [dx, dy, r] of [[-10.6, 10.6, 7.25], [-10.6, -10.6, 6.75], [10.6, 10.6, 6.75]]) {
    add(cylZ(r, 0.3, 28), 'LensChrome', ix - dx, iy + dy, -hd - 2.55);
    add(cylZ(r - 1.3, 0.32, 24), 'Lens', ix - dx, iy + dy, -hd - 2.60);
    add(cylZ(r * 0.45, 0.34, 20), 'LensCoat', ix - dx, iy + dy, -hd - 2.64);
  }
  add(cylZ(5.7, 0.28, 24), 'LensChrome', ix - 10.6, iy - 10.6, -hd - 2.54);
  add(cylZ(4.4, 0.30, 20), 'DepthSensor', ix - 10.6, iy - 10.6, -hd - 2.58);
  add(boxG(2.0, 5.8, 0.2), 'Flash', ix, iy, -hd - 2.48);

  // 5 золотых pogo-контактов
  for (let k = -2; k <= 2; k++) add(cylZ(0.95, 0.1, 16), 'PogoGold', -k * 4.4, -PRO_H / 2 + 17.5, -hd - 0.02);

  // Переключатель приватности слева (-X)
  add(boxG(0.6, 4.8, 1.6), 'SwitchSense', -PRO_W / 2 - 0.26, PRO_H / 2 - 34, 0, 'SwitchSense');
  // Кнопка питания с сапфировым отпечатком сверху (+Y)
  add(boxG(13.2, 0.4, 1.6), 'FingerprintKey', -PRO_W / 2 + 24, PRO_H / 2 + 0.18, 0, 'FingerprintKey');

  // Стилус OY 0Pen сверху
  const stylus = new THREE.Group();
  stylus.name = 'Stylus';
  stylus.position.set(0, 93.0 * MM, 0);
  const penGeo = new THREE.CylinderGeometry(4.2 * MM, 4.2 * MM, 144 * MM, 20);
  penGeo.rotateZ(Math.PI / 2);
  stylus.add(new THREE.Mesh(penGeo, mats.StylusBody));
  const tipGeo = new THREE.ConeGeometry(4.1 * MM, 18 * MM, 18);
  tipGeo.rotateZ(Math.PI / 2);
  const tip = new THREE.Mesh(tipGeo, mats.StylusTip);
  tip.position.x = -81 * MM;
  stylus.add(tip);
  root.add(stylus);
  return markFallback(root);
}

function buildFallbackAir(mats) {
  const root = new THREE.Group();
  root.name = 'OY0X7T1Air';
  const add = (geo, mat, x = 0, y = 0, z = 0, name, parent = root) => {
    const m = new THREE.Mesh(geo, mats[mat]);
    m.position.set(x * MM, y * MM, z * MM);
    if (name) m.name = name;
    parent.add(m);
    return m;
  };
  const hd = AIR_D / 2;
  add(slab(AIR_W, AIR_H, AIR_R, AIR_D - 1.2, 0.48, 12), 'Frame', 0, 0, 0, 'Frame');
  add(slab(AIR_W - 1.6, AIR_H - 1.6, AIR_R - 0.8, 0.65, 0.25, 12), 'Back', 0, 0, -hd + 0.32, 'Back');
  add(slab(AIR_W - 1.0, AIR_H - 1.0, AIR_R - 0.5, 0.55, 0.24, 12), 'Glass', 0, 0, hd - 0.28, 'Glass');
  add(makeRoundedScreenGeo(AIR_W - 2 * AIR_BEZEL, AIR_H - 2 * AIR_BEZEL, AIR_R - AIR_BEZEL), 'Screen', 0, 0, hd + 0.03, 'Screen');

  // Одна альбомная фронтальная камера
  add(cylZ(1.22, 0.06, 24), 'Lens', 0, AIR_H / 2 - AIR_BEZEL / 2, hd + 0.04, 'FrontCamera');

  // Переключатель приватности слева
  add(boxG(0.6, 4.8, 1.6), 'SwitchSense', -AIR_W / 2 - 0.26, AIR_H / 2 - 48, 0, 'SwitchSense');
  add(boxG(0.45, 11.4, 2.0), 'PowerKey', -AIR_W / 2 - 0.2, AIR_H / 2 - 26, 0, 'PowerKey');

  // Стилус OY 0Pen Air сверху
  const stylus = new THREE.Group();
  stylus.name = 'Stylus';
  stylus.position.set(0, 89.33 * MM, 0);
  const penGeo = new THREE.CylinderGeometry(4.0 * MM, 4.0 * MM, 136 * MM, 18);
  penGeo.rotateZ(Math.PI / 2);
  stylus.add(new THREE.Mesh(penGeo, mats.StylusBody));
  const tipGeo = new THREE.ConeGeometry(3.9 * MM, 16 * MM, 16);
  tipGeo.rotateZ(Math.PI / 2);
  const tip = new THREE.Mesh(tipGeo, mats.StylusTip);
  tip.position.x = -76 * MM;
  stylus.add(tip);
  root.add(stylus);
  return markFallback(root);
}

function buildFallbackCases(mats) {
  const root = new THREE.Group();
  root.name = 'OY0X7T1Cases';

  const kb = new THREE.Group();
  kb.name = 'KeyboardCase';
  const deck = new THREE.Mesh(boxG(280, 4.4, 186), mats.CaseOuter);
  deck.position.set(0, 2.2 * MM, 93 * MM);
  kb.add(deck);
  const tp = new THREE.Mesh(boxG(108, 0.8, 50), mats.Trackpad);
  tp.position.set(0, 4.5 * MM, 142 * MM);
  kb.add(tp);
  const flap = new THREE.Group();
  flap.name = 'KeyboardBackFlap';
  flap.position.set(0, 4.5 * MM, 2 * MM);
  flap.rotation.x = THREE.MathUtils.degToRad(-22);
  const flapMesh = new THREE.Mesh(boxG(280, 183, 2.8), mats.CaseOuter);
  flapMesh.position.set(0, 95.5 * MM, -1.4 * MM);
  flap.add(flapMesh);
  const mount = new THREE.Object3D();
  mount.name = 'TabletMount';
  mount.position.set(0, 95.5 * MM, 2.8 * MM);
  flap.add(mount);
  kb.add(flap);
  root.add(kb);

  const folio = new THREE.Group();
  folio.name = 'SlimFolio';
  const fBase = new THREE.Mesh(boxG(280, 2.6, 118), mats.FolioOuter);
  fBase.position.set(0, 1.3 * MM, 0);
  folio.add(fBase);
  const fBack = new THREE.Group();
  fBack.name = 'SlimFolioBack';
  fBack.position.set(0, 2 * MM, 55 * MM);
  fBack.rotation.x = THREE.MathUtils.degToRad(-26);
  const fBackMesh = new THREE.Mesh(boxG(280, 183, 2.5), mats.FolioOuter);
  fBackMesh.position.set(0, 91.5 * MM, -1.25 * MM);
  fBack.add(fBackMesh);
  folio.add(fBack);
  const fProp = new THREE.Group();
  fProp.name = 'SlimFolioProp';
  fProp.position.set(0, 2 * MM, -55 * MM);
  fProp.rotation.x = THREE.MathUtils.degToRad(34);
  const fPropMesh = new THREE.Mesh(boxG(278, 114, 2.4), mats.FolioOuter);
  fPropMesh.position.set(0, 57 * MM, -1.2 * MM);
  fProp.add(fPropMesh);
  folio.add(fProp);
  root.add(folio);
  return markFallback(root);
}

/* ---------- Описание модели для stage.js ---------- */

export function createOY0X7T1(ctx = {}) {
  const { isRunning = () => true, onReady } = ctx;

  // Экраны 1024×660 для обоих планшетов
  const makeScreenBundle = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 660;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
    tex.anisotropy = 8;
    const mat = new THREE.MeshStandardMaterial({
      name: 'Screen', color: 0x000000, roughness: 0.14, metalness: 0,
      emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1,
    });
    mat.toneMapped = false;
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -2;
    mat.polygonOffsetUnits = -8;
    return { canvas, tex, mat };
  };
  const proScr = makeScreenBundle();
  const airScr = makeScreenBundle();

  // Общие оптические и служебные материалы
  const sharedMats = {
    Dark: new THREE.MeshStandardMaterial({ name: 'Dark', color: 0x0A0B0E, roughness: 0.58 }),
    Glass: new THREE.MeshPhysicalMaterial({ name: 'Glass', color: 0x030304, roughness: 0.04, clearcoat: 1 }),
    Flash: new THREE.MeshStandardMaterial({ name: 'Flash', color: 0xF5EFE0, emissive: 0xFFF6E2, emissiveIntensity: 0.12, roughness: 0.25 }),
    PogoGold: new THREE.MeshStandardMaterial({ name: 'PogoGold', color: 0xD4AF6A, metalness: 0.96, roughness: 0.18 }),
    FingerprintKey: new THREE.MeshPhysicalMaterial({ name: 'FingerprintKey', color: 0x181B20, metalness: 0.35, roughness: 0.12, clearcoat: 0.9 }),
    IslandGlass: new THREE.MeshPhysicalMaterial({ name: 'IslandGlass', color: 0x030406, roughness: 0.015, clearcoat: 1.0, clearcoatRoughness: 0.02 }),
    Lens: new THREE.MeshPhysicalMaterial({ name: 'Lens', color: 0x020203, metalness: 0.02, roughness: 0.015, clearcoat: 1.0 }),
    LensBezel: new THREE.MeshStandardMaterial({ name: 'LensBezel', color: 0x0B0D11, metalness: 0.35, roughness: 0.32 }),
    LensRing: new THREE.MeshStandardMaterial({ name: 'LensRing', color: 0x252932, metalness: 0.82, roughness: 0.22 }),
    LensChrome: new THREE.MeshStandardMaterial({ name: 'LensChrome', color: 0x626A78, metalness: 0.96, roughness: 0.16 }),
    LensCoat: new THREE.MeshPhysicalMaterial({ name: 'LensCoat', color: 0x091529, metalness: 0.26, roughness: 0.03, clearcoat: 1.0, iridescence: 0.85, iridescenceIOR: 1.55 }),
    LensInner: new THREE.MeshPhysicalMaterial({ name: 'LensInner', color: 0x040812, metalness: 0.38, roughness: 0.04, clearcoat: 1.0 }),
    LensCore: new THREE.MeshPhysicalMaterial({ name: 'LensCore', color: 0x0C1B38, metalness: 0.45, roughness: 0.02, clearcoat: 1.0, iridescence: 0.9, iridescenceIOR: 1.6 }),
    DepthSensor: new THREE.MeshPhysicalMaterial({ name: 'DepthSensor', color: 0x14060D, metalness: 0.25, roughness: 0.02, clearcoat: 1.0 }),
    RetinaIR: new THREE.MeshPhysicalMaterial({ name: 'RetinaIR', color: 0x64101D, emissive: 0x7A1022, emissiveIntensity: 0.25, metalness: 0.42, roughness: 0.05, clearcoat: 1.0 }),
    StylusTip: new THREE.MeshStandardMaterial({ name: 'StylusTip', color: 0x16181D, roughness: 0.52 }),
  };

  // Материалы Pro (матовое стекло + титаново-алюминиевая рама)
  const p0 = T1_PRO_COLORS.graphite;
  const proMats = {
    ...sharedMats,
    Screen: proScr.mat,
    Back: new THREE.MeshPhysicalMaterial({ name: 'Back', color: p0.back, metalness: 0.08, roughness: 0.54, clearcoat: 0.12, clearcoatRoughness: 0.45, envMapIntensity: 1.0 }),
    Frame: new THREE.MeshPhysicalMaterial({ name: 'Frame', color: p0.frame, metalness: 0.95, roughness: 0.26, envMapIntensity: 1.25 }),
    Island: new THREE.MeshPhysicalMaterial({ name: 'Island', color: p0.island, metalness: 0.88, roughness: 0.26, envMapIntensity: 1.2 }),
    IslandRim: new THREE.MeshPhysicalMaterial({ name: 'IslandRim', color: p0.islandRim, metalness: 0.96, roughness: 0.18, envMapIntensity: 1.35 }),
    Logo: new THREE.MeshStandardMaterial({ name: 'Logo', color: p0.logo, metalness: 0.32, roughness: 0.38 }),
    AntBand: new THREE.MeshStandardMaterial({ name: 'AntBand', color: p0.ant, metalness: 0, roughness: 0.55 }),
    SwitchSense: new THREE.MeshStandardMaterial({ name: 'SwitchSense', color: p0.swSense, metalness: 0.45, roughness: 0.28 }),
    StylusBody: new THREE.MeshStandardMaterial({ name: 'StylusBody', color: p0.stylusBody, metalness: 0.72, roughness: 0.32 }),
    StylusRing: new THREE.MeshStandardMaterial({ name: 'StylusRing', color: p0.stylusRing, metalness: 0.85, roughness: 0.22 }),
    MagPad: new THREE.MeshStandardMaterial({ name: 'MagPad', color: 0x181A20, metalness: 0.1, roughness: 0.65 }),
  };

  // Материалы Air (цельный анодированный алюминий)
  const a0 = T1_AIR_COLORS.mist;
  const airMats = {
    ...sharedMats,
    Screen: airScr.mat,
    Back: new THREE.MeshPhysicalMaterial({ name: 'Back', color: a0.back, metalness: 0.86, roughness: 0.36, envMapIntensity: 1.15 }),
    Frame: new THREE.MeshPhysicalMaterial({ name: 'Frame', color: a0.frame, metalness: 0.90, roughness: 0.32, envMapIntensity: 1.2 }),
    PowerKey: new THREE.MeshStandardMaterial({ name: 'PowerKey', color: a0.power, metalness: 0.90, roughness: 0.24 }),
    Logo: new THREE.MeshStandardMaterial({ name: 'Logo', color: a0.logo, metalness: 0.75, roughness: 0.25 }),
    AntBand: new THREE.MeshStandardMaterial({ name: 'AntBand', color: a0.ant, metalness: 0, roughness: 0.52 }),
    MagPad: new THREE.MeshStandardMaterial({ name: 'MagPad', color: a0.magPad, metalness: 0.4, roughness: 0.52 }),
    SwitchSense: new THREE.MeshStandardMaterial({ name: 'SwitchSense', color: a0.swSense, metalness: 0.38, roughness: 0.30 }),
    StylusBody: new THREE.MeshStandardMaterial({ name: 'StylusBody', color: a0.stylusBody, metalness: 0.14, roughness: 0.38 }),
    StylusRing: new THREE.MeshStandardMaterial({ name: 'StylusRing', color: a0.stylusRing, metalness: 0.80, roughness: 0.24 }),
  };

  // Материалы чехлов
  const caseMats = {
    CaseOuter: new THREE.MeshStandardMaterial({ name: 'CaseOuter', color: 0x202329, metalness: 0.05, roughness: 0.68 }),
    CaseInner: new THREE.MeshStandardMaterial({ name: 'CaseInner', color: 0x353942, metalness: 0.0, roughness: 0.85 }),
    CaseHinge: new THREE.MeshStandardMaterial({ name: 'CaseHinge', color: 0x4A505C, metalness: 0.90, roughness: 0.28 }),
    KeyDeck: new THREE.MeshStandardMaterial({ name: 'KeyDeck', color: 0x17191E, metalness: 0.10, roughness: 0.58 }),
    Keycap: new THREE.MeshStandardMaterial({ name: 'Keycap', color: 0x282C35, metalness: 0.05, roughness: 0.48 }),
    KeyLegend: new THREE.MeshStandardMaterial({ name: 'KeyLegend', color: 0xCFD7E3, emissive: 0xDCE4F0, emissiveIntensity: 0.08, roughness: 0.30 }),
    Trackpad: new THREE.MeshPhysicalMaterial({ name: 'Trackpad', color: 0x1D2027, metalness: 0.15, roughness: 0.20, clearcoat: 0.4 }),
    PogoGold: sharedMats.PogoGold,
    FolioOuter: new THREE.MeshStandardMaterial({ name: 'FolioOuter', color: 0x484D56, metalness: 0.04, roughness: 0.70 }),
    FolioInner: new THREE.MeshStandardMaterial({ name: 'FolioInner', color: 0x686E78, metalness: 0.0, roughness: 0.86 }),
  };

  function bindMaterials(obj, matDict) {
    obj.traverse((o) => {
      if (!o.isMesh) return;
      const pick = (m) => (m?.name && matDict[m.name]) ? matDict[m.name] : m;
      o.material = Array.isArray(o.material) ? o.material.map(pick) : pick(o.material);
    });
  }

  // Плавная интерполяция цветов корпуса Pro и Air
  let proColorName = 'graphite';
  let airColorName = 'mist';
  const proColorKeys = ['back', 'frame', 'island', 'islandRim', 'logo', 'ant', 'swSense', 'stylusBody', 'stylusRing'];
  const airColorKeys = ['back', 'frame', 'logo', 'power', 'ant', 'magPad', 'swSense', 'stylusBody', 'stylusRing'];
  const proTgt = Object.fromEntries(proColorKeys.map((k) => [k, new THREE.Color(p0[k])]));
  const proCur = Object.fromEntries(proColorKeys.map((k) => [k, new THREE.Color(p0[k])]));
  const airTgt = Object.fromEntries(airColorKeys.map((k) => [k, new THREE.Color(a0[k])]));
  const airCur = Object.fromEntries(airColorKeys.map((k) => [k, new THREE.Color(a0[k])]));

  function stepColors(k) {
    for (const key of proColorKeys) proCur[key].lerp(proTgt[key], k);
    for (const key of airColorKeys) airCur[key].lerp(airTgt[key], k);

    proMats.Back.color.copy(proCur.back);
    proMats.Frame.color.copy(proCur.frame);
    proMats.Island.color.copy(proCur.island);
    proMats.IslandRim.color.copy(proCur.islandRim);
    proMats.Logo.color.copy(proCur.logo);
    proMats.AntBand.color.copy(proCur.ant);
    proMats.SwitchSense.color.copy(proCur.swSense);
    proMats.StylusBody.color.copy(proCur.stylusBody);
    proMats.StylusRing.color.copy(proCur.stylusRing);

    airMats.Back.color.copy(airCur.back);
    airMats.Frame.color.copy(airCur.frame);
    airMats.Logo.color.copy(airCur.logo);
    airMats.PowerKey.color.copy(airCur.power);
    airMats.AntBand.color.copy(airCur.ant);
    airMats.MagPad.color.copy(airCur.magPad);
    airMats.SwitchSense.color.copy(airCur.swSense);
    airMats.StylusBody.color.copy(airCur.stylusBody);
    airMats.StylusRing.color.copy(airCur.stylusRing);
  }

  // Состояние экранов
  const screenState = {
    mode: 'lock',
    hz: 120,
    retinaCm: 60,
    swPos: 0,
  };
  let lastMinuteKey = '';
  function redrawScreens(now = performance.now()) {
    const d = new Date();
    lastMinuteKey = `${d.getHours()}:${d.getMinutes()}`;
    const payload = { ...screenState, proColor: proColorName, airColor: airColorName, now };
    drawTabletScreen(proScr.canvas, 'pro', screenState.mode, payload);
    drawTabletScreen(airScr.canvas, 'air', screenState.mode, payload);
    proScr.tex.needsUpdate = true;
    airScr.tex.needsUpdate = true;
  }
  redrawScreens();

  // Динамическое состояние дуэта и чехлов
  const modeState = {
    focus: 'duo',       // 'duo' | 'pro' | 'air'
    duoView: 'front',   // 'front' | 'back' | 'profile'
    casesMode: 'none',  // 'none' | 'keyboard' | 'folio'
  };

  // Анимируемые позы планшетов и чехлов (в метрах / радианах)
  const anim = {
    proX: -0.148, proY: 0, proZ: 0, proRx: 0, proRy: 0.08, proRz: 0.02, proS: 1,
    airX: 0.148, airY: 0, airZ: 0, airRx: 0, airRy: -0.08, airRz: -0.02, airS: 1,
    kbReveal: 0, folioReveal: 0,
  };

  const parts = {
    proPivot: null,
    airPivot: null,
    casesPivot: null,
    proStylus: null, proStylusBaseY: 0.093,
    airStylus: null, airStylusBaseY: 0.08933,
    proSw: null, proSwBaseY: 0.055,
    airSw: null, airSwBaseY: 0.0375,
    retinaAnchor: null,
    kbGroup: null,
    folioGroup: null,
    kbMountLocalPos: new THREE.Vector3(0, 0.0941, -0.0312),
    kbMountLocalRot: new THREE.Euler(THREE.MathUtils.degToRad(-22), 0, 0),
    folioMountLocalPos: new THREE.Vector3(0, 0.0842, 0.0174),
    folioMountLocalRot: new THREE.Euler(THREE.MathUtils.degToRad(-26), 0, 0),
  };

  const CASE_BASE_Y = -0.082;
  const KB_BASE_Z = -0.052;
  const FOLIO_BASE_Z = -0.012;

  function computeCaseMountOffsets() {
    if (parts.kbGroup) {
      const mount = parts.kbGroup.getObjectByName('TabletMount');
      if (mount) {
        parts.kbGroup.position.set(0, 0, 0);
        parts.kbGroup.rotation.set(0, 0, 0);
        parts.kbGroup.scale.setScalar(1);
        parts.kbGroup.updateMatrixWorld(true);
        const invParent = new THREE.Matrix4().copy(parts.kbGroup.matrixWorld).invert();
        const rel = new THREE.Matrix4().multiplyMatrices(invParent, mount.matrixWorld);
        const q = new THREE.Quaternion();
        const sc = new THREE.Vector3();
        rel.decompose(parts.kbMountLocalPos, q, sc);
        parts.kbMountLocalRot.setFromQuaternion(q);
      }
    }
    if (parts.folioGroup) {
      const fBack = parts.folioGroup.getObjectByName('SlimFolioBack');
      if (fBack) {
        parts.folioGroup.position.set(0, 0, 0);
        parts.folioGroup.rotation.set(0, 0, 0);
        parts.folioGroup.scale.setScalar(1);
        parts.folioGroup.updateMatrixWorld(true);
        const marker = new THREE.Object3D();
        marker.position.set(0, 0.0915, 0.0028);
        fBack.add(marker);
        parts.folioGroup.updateMatrixWorld(true);
        const invParent = new THREE.Matrix4().copy(parts.folioGroup.matrixWorld).invert();
        const rel = new THREE.Matrix4().multiplyMatrices(invParent, marker.matrixWorld);
        const q = new THREE.Quaternion();
        const sc = new THREE.Vector3();
        rel.decompose(parts.folioMountLocalPos, q, sc);
        parts.folioMountLocalRot.setFromQuaternion(q);
        fBack.remove(marker);
      }
    }
  }

  let airHolder = null;
  let casesHolder = null;
  let proHolder = null;

  function mountAirScene(airScene) {
    if (!airHolder) return;
    bindMaterials(airScene, airMats);
    for (const c of [...airHolder.children]) {
      airHolder.remove(c);
      disposeTree(c, true);
    }
    airHolder.add(airScene);
    parts.airStylus = airScene.getObjectByName('Stylus') || null;
    parts.airStylusBaseY = parts.airStylus?.position.y ?? 0.08933;
    parts.airSw = airScene.getObjectByName('SwitchSense') || null;
    parts.airSwBaseY = parts.airSw?.position.y ?? 0.0375;
    stepColors(1);
  }

  function mountCasesScene(casesScene) {
    if (!casesHolder) return;
    bindMaterials(casesScene, caseMats);
    for (const c of [...casesHolder.children]) {
      casesHolder.remove(c);
      disposeTree(c, true);
    }
    const kb = casesScene.getObjectByName('KeyboardCase');
    const folio = casesScene.getObjectByName('SlimFolio');
    if (kb) {
      kb.position.set(0, CASE_BASE_Y, KB_BASE_Z);
      kb.visible = false;
      casesHolder.add(kb);
      parts.kbGroup = kb;
    }
    if (folio) {
      folio.position.set(0, CASE_BASE_Y, FOLIO_BASE_Z);
      folio.visible = false;
      casesHolder.add(folio);
      parts.folioGroup = folio;
    }
    computeCaseMountOffsets();
  }

  // Асинхронная загрузка Air и чехлов (буквальные пути для Vite)
  const skipGlb = Boolean(
    ctx.forceFallback
    || (typeof location !== 'undefined' && new URLSearchParams(location.search).has('fallback')),
  );
  const loader = skipGlb ? null : new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  let loadedAirScene = null;
  let loadedCasesScene = null;

  const airPromise = skipGlb
    ? Promise.resolve({ ok: false, fallback: true })
    : loader.loadAsync('/models/oy0x7t1air.glb')
      .then((gltf) => {
        loadedAirScene = gltf.scene;
        mountAirScene(loadedAirScene);
        return { ok: true };
      })
      .catch((err) => {
        console.info('[OY] oy0x7t1air.glb fallback:', err?.message || err);
        return { ok: false };
      });

  const casesPromise = skipGlb
    ? Promise.resolve({ ok: false, fallback: true })
    : loader.loadAsync('/models/oy0x7t1_cases.glb')
      .then((gltf) => {
        loadedCasesScene = gltf.scene;
        mountCasesScene(loadedCasesScene);
        return { ok: true };
      })
      .catch((err) => {
        console.info('[OY] oy0x7t1_cases.glb fallback:', err?.message || err);
        return { ok: false };
      });

  function setup(root) {
    // Оборачиваем детей загруженного Pro-планшета в proHolder внутри root
    const originalChildren = [...root.children];
    proHolder = new THREE.Group();
    proHolder.name = 'ProPivot';
    for (const ch of originalChildren) proHolder.add(ch);
    bindMaterials(proHolder, proMats);
    root.add(proHolder);

    airHolder = new THREE.Group();
    airHolder.name = 'AirPivot';
    root.add(airHolder);

    casesHolder = new THREE.Group();
    casesHolder.name = 'CasesPivot';
    root.add(casesHolder);

    parts.proPivot = proHolder;
    parts.airPivot = airHolder;
    parts.casesPivot = casesHolder;
    parts.proStylus = proHolder.getObjectByName('Stylus') || null;
    parts.proStylusBaseY = parts.proStylus?.position.y ?? 0.093;
    parts.proSw = proHolder.getObjectByName('SwitchSense') || null;
    parts.proSwBaseY = parts.proSw?.position.y ?? 0.055;
    parts.retinaAnchor = proHolder.getObjectByName('RetinaAnchor') || null;

    if (loadedAirScene) mountAirScene(loadedAirScene);
    else mountAirScene(buildFallbackAir(airMats));

    if (loadedCasesScene) mountCasesScene(loadedCasesScene);
    else mountCasesScene(buildFallbackCases(caseMats));

    stepColors(1);
    snapPose();
    onReady?.({ parts });
  }

  function desiredPose() {
    const view = modeState.duoView;
    const focus = modeState.focus;
    const cMode = modeState.casesMode;

    if (cMode === 'keyboard') {
      const aligned = Math.abs(wrapAngle(parts.kbMountLocalRot.y - anim.proRy)) < 0.35;
      return {
        proX: parts.kbMountLocalPos.x,
        proY: CASE_BASE_Y + parts.kbMountLocalPos.y,
        proZ: KB_BASE_Z + parts.kbMountLocalPos.z + 0.0022,
        proRx: parts.kbMountLocalRot.x,
        proRy: parts.kbMountLocalRot.y,
        proRz: parts.kbMountLocalRot.z,
        proS: 1,
        airX: 0.0, airY: -0.05, airZ: -1.6,
        airRx: 0, airRy: 0, airRz: 0, airS: 0.001,
        kbReveal: aligned ? 1 : 0, folioReveal: 0,
      };
    }

    if (cMode === 'folio') {
      const aligned = Math.abs(wrapAngle(parts.folioMountLocalRot.y - anim.proRy)) < 0.35;
      return {
        proX: parts.folioMountLocalPos.x,
        proY: CASE_BASE_Y + parts.folioMountLocalPos.y,
        proZ: FOLIO_BASE_Z + parts.folioMountLocalPos.z + 0.0022,
        proRx: parts.folioMountLocalRot.x,
        proRy: parts.folioMountLocalRot.y,
        proRz: parts.folioMountLocalRot.z,
        proS: 1,
        airX: 0.0, airY: -0.05, airZ: -1.6,
        airRx: 0, airRy: 0, airRz: 0, airS: 0.001,
        kbReveal: 0, folioReveal: aligned ? 1 : 0,
      };
    }

    if (focus === 'pro') {
      const ry = view === 'back' ? Math.PI : view === 'profile' ? Math.PI / 2 - 0.14 : 0;
      const rx = view === 'profile' ? 0.04 : 0;
      return {
        proX: 0, proY: 0, proZ: 0, proRx: rx, proRy: ry, proRz: 0, proS: 1,
        airX: 0.0, airY: -0.04, airZ: -1.6, airRx: 0, airRy: ry, airRz: 0, airS: 0.001,
        kbReveal: 0, folioReveal: 0,
      };
    }

    if (focus === 'air') {
      const ry = view === 'back' ? Math.PI : view === 'profile' ? Math.PI / 2 - 0.14 : 0;
      const rx = view === 'profile' ? 0.04 : 0;
      return {
        proX: 0.0, proY: -0.04, proZ: -1.6, proRx: 0, proRy: ry, proRz: 0, proS: 0.001,
        airX: 0, airY: 0, airZ: 0, airRx: rx, airRy: ry, airRz: 0, airS: 1,
        kbReveal: 0, folioReveal: 0,
      };
    }

    // focus === 'duo'
    if (view === 'back') {
      return {
        proX: -0.148, proY: 0, proZ: 0, proRx: 0, proRy: Math.PI - 0.08, proRz: -0.02, proS: 1,
        airX: 0.148, airY: 0, airZ: 0, airRx: 0, airRy: Math.PI + 0.08, airRz: 0.02, airS: 1,
        kbReveal: 0, folioReveal: 0,
      };
    }
    if (view === 'profile') {
      return {
        proX: -0.046, proY: 0.022, proZ: 0.048, proRx: 0.04, proRy: Math.PI / 2 - 0.16, proRz: 0, proS: 1,
        airX: 0.046, airY: -0.022, airZ: -0.048, airRx: 0.04, airRy: Math.PI / 2 - 0.16, airRz: 0, airS: 1,
        kbReveal: 0, folioReveal: 0,
      };
    }
    return {
      proX: -0.148, proY: 0, proZ: 0, proRx: 0, proRy: 0.08, proRz: 0.02, proS: 1,
      airX: 0.148, airY: 0, airZ: 0, airRx: 0, airRy: -0.08, airRz: -0.02, airS: 1,
      kbReveal: 0, folioReveal: 0,
    };
  }

  function applyAnimToObjects(tNow) {
    if (parts.proPivot) {
      parts.proPivot.visible = anim.proS > 0.25;
      parts.proPivot.position.set(anim.proX, anim.proY, anim.proZ);
      parts.proPivot.rotation.set(anim.proRx, anim.proRy, anim.proRz);
      parts.proPivot.scale.setScalar(anim.proS);
    }
    if (parts.airPivot) {
      parts.airPivot.visible = anim.airS > 0.25;
      parts.airPivot.position.set(anim.airX, anim.airY, anim.airZ);
      parts.airPivot.rotation.set(anim.airRx, anim.airRy, anim.airRz);
      parts.airPivot.scale.setScalar(anim.airS);
    }
    if (parts.kbGroup) {
      const v = anim.kbReveal;
      parts.kbGroup.visible = v > 0.01;
      parts.kbGroup.position.set(0, CASE_BASE_Y - (1 - v) * 0.028, KB_BASE_Z);
      parts.kbGroup.scale.setScalar(0.92 + 0.08 * v);
    }
    if (parts.folioGroup) {
      const v = anim.folioReveal;
      parts.folioGroup.visible = v > 0.01;
      parts.folioGroup.position.set(0, CASE_BASE_Y - (1 - v) * 0.028, FOLIO_BASE_Z);
      parts.folioGroup.scale.setScalar(0.92 + 0.08 * v);
    }
    void tNow;
  }

  function snapPose() {
    Object.assign(anim, desiredPose());
    applyAnimToObjects(0);
  }

  const ANGLE_KEYS = new Set(['proRx', 'proRy', 'proRz', 'airRx', 'airRy', 'airRz']);
  const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  let clockTime = 0;
  function update(st, dt, { reduced } = {}) {
    const now = performance.now();
    clockTime += dt || 0;
    const kColor = reduced ? 1 : 1 - Math.exp(-dt * 6.5);
    const kPose = reduced ? 1 : 1 - Math.exp(-dt * 11.0);
    stepColors(kColor);

    const tgtPose = desiredPose();
    for (const key in tgtPose) {
      if (ANGLE_KEYS.has(key)) {
        const d = wrapAngle(tgtPose[key] - anim[key]);
        anim[key] = wrapAngle(anim[key] + d * kPose);
      } else {
        anim[key] += (tgtPose[key] - anim[key]) * kPose;
      }
    }
    applyAnimToObjects(clockTime);

    // Подъём стилуса OY 0Pen и OY 0Pen Air
    const lift = clamp01(st.stylusLift ?? 0);
    const hover = reduced ? 0 : Math.sin(clockTime * 2.2) * 0.0022 * lift;
    if (parts.proStylus) {
      parts.proStylus.position.y = parts.proStylusBaseY + lift * STYLUS_LIFT_M + hover;
      parts.proStylus.rotation.z = lift * 0.035;
    }
    if (parts.airStylus) {
      parts.airStylus.position.y = parts.airStylusBaseY + lift * (STYLUS_LIFT_M * 0.92) + hover;
      parts.airStylus.rotation.z = -lift * 0.035;
    }

    // 3-позиционный аппаратный переключатель приватности
    const sw = clamp(st.swPos ?? 0, -1, 1);
    if (parts.proSw) parts.proSw.position.y = parts.proSwBaseY + SW_STEP * sw;
    if (parts.airSw) parts.airSw.position.y = parts.airSwBaseY + SW_STEP * sw;

    // Индикатор ИК-сканера сетчатки тухнет в режиме «Тишина» (-1)
    sharedMats.RetinaIR.emissiveIntensity = sw < -0.5 ? 0.0 : (screenState.mode === 'retina' ? 0.95 : 0.25);

    const scrI = clamp01(st.screen ?? 1);
    proScr.mat.emissiveIntensity = scrI * 1.04;
    airScr.mat.emissiveIntensity = scrI * 1.00;
    if (scrI > 0.02 && screenState.mode === 'lock') {
      const d = new Date();
      const mk = `${d.getHours()}:${d.getMinutes()}`;
      if (mk !== lastMinuteKey) redrawScreens(now);
    }
  }

  return {
    url: '/models/oy0x7t1.glb',
    state: { stylusLift: 0, swPos: 0, screen: 1 },
    parts,
    setup,
    buildFallback: () => buildFallbackPro(proMats),
    update,
    snap() {
      stepColors(1);
      snapPose();
    },
    api: {
      setProColor(name, instant = false) {
        if (!T1_PRO_COLORS[name] || name === proColorName) return;
        proColorName = name;
        const c = T1_PRO_COLORS[name];
        for (const k of proColorKeys) proTgt[k].setHex(c[k]);
        redrawScreens();
        if (instant || !isRunning()) stepColors(1);
      },
      setAirColor(name, instant = false) {
        if (!T1_AIR_COLORS[name] || name === airColorName) return;
        airColorName = name;
        const c = T1_AIR_COLORS[name];
        for (const k of airColorKeys) airTgt[k].setHex(c[k]);
        redrawScreens();
        if (instant || !isRunning()) stepColors(1);
      },
      setBodyColor(which, name, instant = false) {
        if (which === 'air') this.setAirColor(name, instant);
        else this.setProColor(name, instant);
      },
      setFocus(focus) {
        if (focus === 'duo' || focus === 'pro' || focus === 'air') modeState.focus = focus;
      },
      setDuoView(view) {
        if (view === 'front' || view === 'back' || view === 'profile') modeState.duoView = view;
      },
      setCasesMode(mode) {
        if (mode === 'none' || mode === 'keyboard' || mode === 'folio') modeState.casesMode = mode;
      },
      setScreen(mode, extra = {}) {
        screenState.mode = SCREEN_MODES.includes(mode) ? mode : 'lock';
        Object.assign(screenState, extra);
        redrawScreens();
      },
      apply(opts = {}) {
        if (opts.focus) this.setFocus(opts.focus);
        if (opts.duoView) this.setDuoView(opts.duoView);
        if (opts.casesMode) this.setCasesMode(opts.casesMode);
        if (opts.screenMode) this.setScreen(opts.screenMode, opts.screenExtra);
      },
      redrawScreen() { redrawScreens(); },
      whenAllReady(timeoutMs = 4500) {
        return Promise.race([
          Promise.allSettled([airPromise, casesPromise]),
          new Promise((res) => setTimeout(res, timeoutMs)),
        ]);
      },
      dispose() {
        proScr.tex.dispose();
        airScr.tex.dispose();
        const mats = new Set([
          ...Object.values(sharedMats),
          ...Object.values(proMats),
          ...Object.values(airMats),
          ...Object.values(caseMats),
        ]);
        mats.forEach((m) => m?.dispose?.());
        disposeTree(proHolder, false);
        disposeTree(airHolder, false);
        disposeTree(casesHolder, false);
      },
    },
  };
}
