/* =========================================================================
   OY 0X7 — 3D-модель (весна 2038, 30-й смартфон OY).
   150,8 × 71,4 × 7,1 мм, 176 г. Плоская рама из переработанного анодированного
   алюминия, цельное матовое стекло сзади. По центру сверху — горизонтальная
   капсула ○X○ (выступ 1,1 мм): основная 200 Мп, сверхширокая 50 Мп и по центру
   в знаке X — блок «Спектр» (германиевое окно тепловизора + лазерный дальномер).
   Спереди — сплошной экран 6,36″ без выреза: CPix Lite (сдвижной блок пикселей
   и 32 Мп камера под стеклом). Слева — ДВА трёхпозиционных «Рубильника»
   (SwitchNet и SwitchSense). Сверху — сигнальный фонарь 5000 м и ИК-порт.
   ========================================================================= */

import * as THREE from 'three';
import { MM, roundRect, slab, boxG, cylZ, makeBeam } from './oy0x0.js';

export const X7_COLORS = {
  graphite: {
    back: 0x272A30, frame: 0x363A42, island: 0x202329, power: 0x363A42,
    logo: 0x3E434D, swNet: 0xC8102E, swSense: 0xD1862C, ant: 0x4A505A,
    ui: '#202329', accent: '#C8102E', wallA: '#23262C', wallB: '#131519', ink: '#F2F2EE', darkWall: true,
    label: 'Графит',
  },
  limestone: {
    back: 0xDFDBD1, frame: 0xC9C4B8, island: 0xCDC8BC, power: 0xC9C4B8,
    logo: 0xB8B2A5, swNet: 0xC8102E, swSense: 0xB87324, ant: 0xB3AEA2,
    ui: '#1A1B1E', accent: '#C8102E', wallA: '#ECE9E1', wallB: '#DAD5C9', ink: '#18181A',
    label: 'Известняк',
  },
  indigo: {
    back: 0x23304A, frame: 0x2D3E5E, island: 0x1B263B, power: 0x2D3E5E,
    logo: 0x3A4E73, swNet: 0xC8102E, swSense: 0xD89338, ant: 0x43577D,
    ui: '#1E2A42', accent: '#3B64B8', wallA: '#22304C', wallB: '#121B2D', ink: '#F0F3F8', darkWall: true,
    label: 'Индиго',
  },
  moss: {
    back: 0x36443A, frame: 0x445549, island: 0x2B372F, power: 0x445549,
    logo: 0x526658, swNet: 0xC8102E, swSense: 0xD48F36, ant: 0x566A5C,
    ui: '#2B3A30', accent: '#3E6B4C', wallA: '#35443A', wallB: '#1E2922', ink: '#F1F4F0', darkWall: true,
    label: 'Мох',
  },
  bordeaux: {
    back: 0x5A232B, frame: 0x6E2C36, island: 0x471A21, power: 0x6E2C36,
    logo: 0x823A44, swNet: 0xECE8E0, swSense: 0xB98A4E, ant: 0x803C46,
    ui: '#5A232B', accent: '#8E2836', wallA: '#5E242C', wallB: '#331116', ink: '#FAF4F2', darkWall: true,
    label: 'Бордо',
  },
};

export const SCREEN_MODES = ['off', 'lock', 'cpix', 'spectrum', 'switches', 'torch'];
export const TORCH_COLORS = { white: 0xFFFFFF, red: 0xFF2A2A };

// Геометрия, мм — синхронизирована с blender/build_oy0x7.py
const W = 71.4, H = 150.8, D = 7.1, HH = H / 2, HD = D / 2;
const TOP_Y = HH * MM;
const SCR = { w: W - 2.6, h: H - 2.6 };
const SWITCH_STEP = 0.0028; // м: ход каждого «Рубильника» 2,8 мм

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const pad2 = (n) => String(n).padStart(2, '0');
const sans = (px, wt = 600) => `${wt} ${px}px "Onest", system-ui, sans-serif`;
const mono = (px, wt = 500) => `${wt} ${px}px "JetBrains Mono", ui-monospace, monospace`;

/* ---------- Экран CamelOS 4 Horizon ---------- */

export function drawScreen(canvas, mode, st = {}) {
  const g = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const c = X7_COLORS[st.color] || X7_COLORS.graphite;

  g.fillStyle = '#060708';
  g.fillRect(0, 0, w, h);
  if (mode === 'off') return;

  g.textBaseline = 'middle';
  g.textAlign = 'center';

  const statusBar = (dark) => {
    g.font = mono(20, 500);
    g.fillStyle = dark ? 'rgba(245,245,242,.72)' : 'rgba(24,24,26,.65)';
    g.textAlign = 'left';
    g.fillText('CamelOS 4', 40, 54);
    g.textAlign = 'right';
    const net = st.swNet === 1 ? 'радио выкл' : st.swNet === -1 ? 'только сеть' : '5G+';
    const sns = st.swSense === -1 ? ' · тишина' : st.swSense === 1 ? ' · без микр.' : '';
    g.fillText(`${net}${sns} · 88 %`, w - 40, 54);
    g.textAlign = 'center';
  };

  if (mode === 'lock') {
    const bg = g.createLinearGradient(0, 0, w * 0.3, h);
    bg.addColorStop(0, c.wallA);
    bg.addColorStop(1, c.wallB);
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    const rad = g.createRadialGradient(w * 0.5, h * 0.42, w * 0.04, w * 0.5, h * 0.42, w * 0.55);
    rad.addColorStop(0, c.darkWall ? 'rgba(255,255,255,.10)' : 'rgba(255,255,255,.52)');
    rad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, w, h);

    statusBar(!!c.darkWall);

    const d = new Date();
    g.font = sans(146, 300);
    g.fillStyle = c.ink;
    g.fillText(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`, w / 2, h * 0.23);

    // Тонкий знак ○×○
    g.strokeStyle = c.darkWall ? 'rgba(245,245,242,.22)' : 'rgba(24,24,26,.16)';
    g.lineWidth = 4.5;
    const cy = h * 0.55, r = w * 0.082;
    g.beginPath(); g.arc(w * 0.34, cy, r, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(w * 0.66, cy, r, 0, Math.PI * 2); g.stroke();
    g.beginPath();
    g.moveTo(w * 0.46, cy - r * 0.58); g.lineTo(w * 0.54, cy + r * 0.58);
    g.moveTo(w * 0.54, cy - r * 0.58); g.lineTo(w * 0.46, cy + r * 0.58);
    g.stroke();

    g.font = mono(20, 500);
    g.fillStyle = c.darkWall ? 'rgba(245,245,242,.48)' : 'rgba(24,24,26,.45)';
    g.fillText('OY 0X7 · №30 · CPix Lite закрыт', w / 2, h * 0.89);
    return;
  }

  if (mode === 'cpix') {
    const cut = st.swSense === -1;
    const open = !!st.cpixOpen && !cut;
    const dark = cut || !!c.darkWall;
    g.fillStyle = cut ? '#101114' : dark ? '#101216' : '#F4F1EA';
    g.fillRect(0, 0, w, h);
    statusBar(dark);

    const fg = dark ? '#F4F3EE' : '#18181A';
    const muted = dark ? 'rgba(244,243,238,.56)' : 'rgba(24,24,26,.54)';
    const cardBg = dark ? 'rgba(255,255,255,.06)' : 'rgba(24,24,26,.045)';

    // Верхняя зона CPix Lite (позиция соответствует FC_Z = SCR_H/2 - 4.8 мм)
    const cx = w / 2;
    const cy = Math.round(h * (4.8 / SCR.h));
    if (open) {
      g.fillStyle = '#050608';
      g.beginPath();
      g.arc(cx, cy, 19, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#3CC47C';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(cx, cy, 24, 0, Math.PI * 2);
      g.stroke();
    } else {
      g.strokeStyle = cut ? 'rgba(224,50,62,.45)' : dark ? 'rgba(255,255,255,.16)' : 'rgba(24,24,26,.16)';
      g.setLineDash([4, 4]);
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, cy, 22, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
    }

    g.font = mono(20, 600);
    g.fillStyle = cut ? '#E0323E' : open ? '#3CC47C' : muted;
    g.fillText(
      cut ? 'CPIX LITE · ОБЕСТОЧЕН («ТИШИНА»)' : open ? 'CPIX LITE · ОКНО ОТКРЫТО (45 МС)' : 'CPIX LITE · СПЛОШНОЙ ЭКРАН',
      w / 2, h * 0.16,
    );

    g.font = sans(52, 600);
    g.fillStyle = fg;
    g.fillText(cut ? 'Питание снято' : open ? 'Камера 32 Мп' : 'Ноль вырезов.', w / 2, h * 0.24);

    const rows = cut
      ? [
          ['Рубильник 02', '«Тишина» · цепь разомкнута'],
          ['Блок пикселей', 'Заперт магнитом'],
          ['Модуль 32 Мп', 'Обесточен физически'],
          ['Журнал «Веко»', 'Доступ запрещён платой'],
        ]
      : open
        ? [
            ['Привод', 'Магнитный · 0 шестерёнок'],
            ['Подъём', 'Пьезокерамика · 45 мс'],
            ['Питание', 'Подано (активна)'],
            ['Журнал «Веко»', `Запись #${st.vekoCount || 1042} подписана`],
          ]
        : [
            ['Блок пикселей', 'На месте · 480 ppi'],
            ['Модуль 32 Мп', 'Обесточен физически'],
            ['Шов матрицы', 'Не виден (ступенька)'],
            ['Ресурс', '1 000 000 циклов'],
          ];

    rows.forEach(([k, v], i) => {
      const y0 = h * (0.37 + i * 0.095);
      roundRect(g, 48, y0 - 34, w - 96, 68, 16);
      g.fillStyle = cardBg;
      g.fill();
      g.textAlign = 'left';
      g.font = mono(19, 500);
      g.fillStyle = muted;
      g.fillText(k, 74, y0);
      g.textAlign = 'right';
      g.font = sans(22, 600);
      g.fillStyle = fg;
      g.fillText(v, w - 74, y0);
    });

    g.textAlign = 'center';
    g.font = mono(19, 500);
    g.fillStyle = muted;
    g.fillText('Управление: Tesseract 7 · журнал «Веко»', w / 2, h * 0.89);
    return;
  }

  if (mode === 'spectrum') {
    // Видоискатель блока «Спектр»: тепловизор + лазерный дальномер
    const scene = st.spectrumScene || 'thermal'; // thermal | wall | laser
    g.fillStyle = '#090A0D';
    g.fillRect(0, 0, w, h);
    statusBar(true);

    if (st.swSense === -1) {
      g.strokeStyle = 'rgba(224, 50, 62, .55)';
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(w / 2 - 44, h * 0.34 - 44); g.lineTo(w / 2 + 44, h * 0.34 + 44);
      g.moveTo(w / 2 + 44, h * 0.34 - 44); g.lineTo(w / 2 - 44, h * 0.34 + 44);
      g.stroke();
      g.font = mono(21, 600);
      g.fillStyle = '#E0323E';
      g.fillText('«СПЕКТР» ОБЕСТОЧЕН', w / 2, h * 0.47);
      g.font = sans(44, 600);
      g.fillStyle = '#F4F4F1';
      g.fillText('Режим «Тишина»', w / 2, h * 0.54);
      g.font = mono(20, 500);
      g.fillStyle = 'rgba(244,244,241,.62)';
      g.fillText('Рубильник 02 «Органы» разомкнул', w / 2, h * 0.62);
      g.fillText('питание камер, тепловизора и лазера', w / 2, h * 0.655);
      g.fillStyle = 'rgba(244,244,241,.40)';
      g.fillText('Переведите рубильник 02 в «Середину»', w / 2, h * 0.88);
      return;
    }

    // Окно видоискателя
    const vx = 36, vy = 110, vw = w - 72, vh = Math.round(h * 0.56);
    g.save();
    roundRect(g, vx, vy, vw, vh, 24);
    g.clip();

    if (scene === 'laser') {
      const bg = g.createLinearGradient(vx, vy, vx, vy + vh);
      bg.addColorStop(0, '#13171F');
      bg.addColorStop(1, '#0C0F14');
      g.fillStyle = bg;
      g.fillRect(vx, vy, vw, vh);
      // Перспективная сетка помещения
      g.strokeStyle = 'rgba(130, 175, 255, .18)';
      g.lineWidth = 2;
      for (let i = 1; i < 6; i++) {
        g.beginPath();
        g.moveTo(vx, vy + (vh / 6) * i);
        g.lineTo(vx + vw, vy + (vh / 6) * i);
        g.stroke();
      }
      // Контур измеряемой стены
      g.strokeStyle = 'rgba(255, 74, 88, .85)';
      g.lineWidth = 3;
      g.strokeRect(vx + 70, vy + 95, vw - 140, vh - 190);
      // Лазерная точка по центру
      const rad = g.createRadialGradient(w / 2, vy + vh / 2, 2, w / 2, vy + vh / 2, 34);
      rad.addColorStop(0, '#FF3A44');
      rad.addColorStop(0.35, 'rgba(255,58,68,.5)');
      rad.addColorStop(1, 'rgba(255,58,68,0)');
      g.fillStyle = rad;
      g.fillRect(w / 2 - 40, vy + vh / 2 - 40, 80, 80);
    } else {
      // Тепловая карта (Ironbow)
      const bg = g.createLinearGradient(vx, vy, vx + vw, vy + vh);
      bg.addColorStop(0, '#140B34');
      bg.addColorStop(0.5, '#2A1058');
      bg.addColorStop(1, '#120828');
      g.fillStyle = bg;
      g.fillRect(vx, vy, vw, vh);

      if (scene === 'wall') {
        // Скрытая труба отопления и проводка в стене
        g.strokeStyle = 'rgba(255, 118, 28, .85)';
        g.lineWidth = 24;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(vx + 80, vy + vh - 40);
        g.lineTo(vx + 80, vy + 180);
        g.lineTo(vx + vw - 90, vy + 180);
        g.stroke();
        g.strokeStyle = 'rgba(255, 232, 120, .92)';
        g.lineWidth = 10;
        g.stroke();
        // Вертикальный кабель
        g.strokeStyle = 'rgba(235, 72, 120, .65)';
        g.lineWidth = 8;
        g.beginPath();
        g.moveTo(vx + vw * 0.62, vy + 30);
        g.lineTo(vx + vw * 0.62, vy + vh - 30);
        g.stroke();
      } else {
        // Тёплый силуэт / источник тепла в темноте
        const h1 = g.createRadialGradient(w * 0.5, vy + vh * 0.48, 18, w * 0.5, vy + vh * 0.48, vw * 0.42);
        h1.addColorStop(0, '#FFF8B8');
        h1.addColorStop(0.26, '#FF9E2C');
        h1.addColorStop(0.56, '#C82864');
        h1.addColorStop(0.82, '#4A1270');
        h1.addColorStop(1, 'rgba(20,11,52,0)');
        g.fillStyle = h1;
        g.fillRect(vx, vy, vw, vh);
      }
    }

    // Прицел по центру
    const mx = w / 2, my = vy + vh / 2;
    g.strokeStyle = 'rgba(255,255,255,.85)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(mx - 22, my); g.lineTo(mx - 8, my);
    g.moveTo(mx + 8, my); g.lineTo(mx + 22, my);
    g.moveTo(mx, my - 22); g.lineTo(mx, my - 8);
    g.moveTo(mx, my + 8); g.lineTo(mx, my + 22);
    g.stroke();

    // Шкала температуры справа
    if (scene !== 'laser') {
      const bar = g.createLinearGradient(0, vy + 36, 0, vy + vh - 36);
      bar.addColorStop(0, '#FFF8B8');
      bar.addColorStop(0.35, '#FF8A24');
      bar.addColorStop(0.7, '#B82268');
      bar.addColorStop(1, '#1A0B3B');
      g.fillStyle = bar;
      roundRect(g, vx + vw - 26, vy + 36, 10, vh - 72, 5);
      g.fill();
    }
    g.restore();

    // Показания под видоискателем
    const mainVal = scene === 'laser' ? '4,18 м' : scene === 'wall' ? '+54,2 °C' : '+36,7 °C';
    const subVal = scene === 'laser' ? 'Точность ±1 мм · дальность до 20 м' : scene === 'wall' ? 'Труба в стене · LWIR 8–14 мкм' : 'Тепловизор 256×192 · 60 Гц';
    g.font = mono(58, 600);
    g.fillStyle = scene === 'laser' ? '#FF5A64' : '#FFB14A';
    g.fillText(mainVal, w / 2, h * 0.77);

    g.font = mono(20, 500);
    g.fillStyle = 'rgba(244,244,241,.68)';
    g.fillText(subVal, w / 2, h * 0.835);

    g.font = mono(18, 500);
    g.fillStyle = 'rgba(244,244,241,.42)';
    g.fillText('Блок «Спектр» · германиевое окно X', w / 2, h * 0.90);
    return;
  }

  if (mode === 'switches') {
    const swN = st.swNet ?? 0;
    const swS = st.swSense ?? 0;
    const anyCut = swN !== 0 || swS !== 0;
    g.fillStyle = anyCut ? '#101215' : c.wallA;
    g.fillRect(0, 0, w, h);
    statusBar(anyCut || !!c.darkWall);

    const fg = anyCut ? '#F3F2EE' : c.ink;
    const muted = anyCut ? 'rgba(243,242,238,.58)' : 'rgba(24,24,26,.56)';

    g.font = mono(20, 500);
    g.fillStyle = muted;
    g.fillText('ДВА ТРЁХПОЗИЦИОННЫХ РУБИЛЬНИКА', w / 2, h * 0.14);

    // Два ползунка рядом (поднято выше, чтобы полностью влезало при макро-зуме на грань)
    const drawRail = (rx, val, label, sub, colOn) => {
      const ty = h * 0.31;
      roundRect(g, rx - 24, ty - 66, 48, 132, 24);
      g.fillStyle = anyCut ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.08)';
      g.fill();
      g.fillStyle = val === 0 ? '#3E8E5A' : colOn;
      g.beginPath();
      g.arc(rx, ty - val * 38, 15, 0, Math.PI * 2);
      g.fill();
      g.font = sans(28, 600);
      g.fillStyle = fg;
      g.fillText(label, rx, h * 0.47);
      g.font = mono(18, 500);
      g.fillStyle = muted;
      g.fillText(sub, rx, h * 0.52);
    };

    const netSub = swN === 1 ? 'Без радио' : swN === -1 ? 'Только сеть' : 'Всё вкл.';
    const snsSub = swS === 1 ? 'Без микр.' : swS === -1 ? 'Тишина' : 'Всё вкл.';
    drawRail(w * 0.30, swN, 'Эфир', netSub, '#E0323E');
    drawRail(w * 0.70, swS, 'Органы', snsSub, '#E0922C');

    g.font = sans(21, 400);
    g.fillStyle = muted;
    g.fillText(anyCut ? 'Питание разомкнуто физически' : 'Обе цепи замкнуты', w / 2, h * 0.62);
    g.font = mono(18, 500);
    g.fillText('Tesseract 7 · журнал переключений', w / 2, h * 0.67);
    return;
  }

  if (mode === 'torch') {
    g.fillStyle = '#0A0B0D';
    g.fillRect(0, 0, w, h);
    statusBar(true);

    const on = (st.torch ?? 0) > 0.1;
    const red = st.torchColor === 'red';
    const col = red ? '#FF3A3A' : '#FFFFFF';
    const rad = g.createRadialGradient(w / 2, h * 0.38, 12, w / 2, h * 0.38, w * 0.34);
    rad.addColorStop(0, on ? (red ? 'rgba(255,58,58,.65)' : 'rgba(255,255,255,.55)') : 'rgba(255,255,255,.06)');
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, w, h);

    g.strokeStyle = on ? col : 'rgba(255,255,255,.22)';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(w / 2, h * 0.38, 56, 0, Math.PI * 2);
    g.stroke();

    g.font = sans(46, 600);
    g.fillStyle = '#F4F4F1';
    g.fillText(st.torchMode || 'Выключен', w / 2, h * 0.58);

    g.font = mono(22, 500);
    g.fillStyle = 'rgba(244,244,241,.55)';
    g.fillText(red ? 'Видно до 5000 м' : on ? 'Видно до 3000 м' : 'Верхняя грань', w / 2, h * 0.65);
  }
}

/* ---------- Резервная процедурная модель ---------- */

function buildFallback() {
  const c0 = X7_COLORS.graphite;
  const mats = {
    Back: new THREE.MeshStandardMaterial({ name: 'Back', color: c0.back, roughness: 0.58, metalness: 0.05 }),
    Frame: new THREE.MeshStandardMaterial({ name: 'Frame', color: c0.frame, roughness: 0.32, metalness: 0.92 }),
    Island: new THREE.MeshStandardMaterial({ name: 'Island', color: c0.island, roughness: 0.26, metalness: 0.88 }),
    PowerKey: new THREE.MeshStandardMaterial({ name: 'PowerKey', color: c0.power, roughness: 0.24, metalness: 0.88 }),
    SwitchNet: new THREE.MeshStandardMaterial({ name: 'SwitchNet', color: c0.swNet, roughness: 0.30, metalness: 0.38 }),
    SwitchSense: new THREE.MeshStandardMaterial({ name: 'SwitchSense', color: c0.swSense, roughness: 0.28, metalness: 0.45 }),
    Logo: new THREE.MeshStandardMaterial({ name: 'Logo', color: c0.logo, roughness: 0.40, metalness: 0.30 }),
    Dark: new THREE.MeshStandardMaterial({ name: 'Dark', color: 0x0A0B0E, roughness: 0.58 }),
    Flash: new THREE.MeshStandardMaterial({ name: 'Flash', color: 0xF5EFE0, roughness: 0.25 }),
    LensChrome: new THREE.MeshStandardMaterial({ name: 'LensChrome', color: 0xD2D6DC, roughness: 0.14, metalness: 0.98 }),
    LensBezel: new THREE.MeshStandardMaterial({ name: 'LensBezel', color: 0x1E2128, roughness: 0.36, metalness: 0.45 }),
    LensRing: new THREE.MeshStandardMaterial({ name: 'LensRing', color: 0x767E8D, roughness: 0.22, metalness: 0.94 }),
    Lens: new THREE.MeshPhysicalMaterial({ name: 'Lens', color: 0x05070B, roughness: 0.03, clearcoat: 1 }),
    LensCoat: new THREE.MeshPhysicalMaterial({ name: 'LensCoat', color: 0x223886, roughness: 0.06, metalness: 0.52, clearcoat: 1 }),
    LensInner: new THREE.MeshPhysicalMaterial({ name: 'LensInner', color: 0x0C1A3D, roughness: 0.05, metalness: 0.68, clearcoat: 1 }),
    LensCore: new THREE.MeshPhysicalMaterial({ name: 'LensCore', color: 0x355CA8, roughness: 0.04, metalness: 0.72, clearcoat: 1 }),
    SpectrumGe: new THREE.MeshPhysicalMaterial({ name: 'SpectrumGe', color: 0x4A3424, roughness: 0.10, metalness: 0.85, clearcoat: 1 }),
    SpectrumLaser: new THREE.MeshPhysicalMaterial({ name: 'SpectrumLaser', color: 0x9E1B28, roughness: 0.05, metalness: 0.35, clearcoat: 1 }),
    Glass: new THREE.MeshPhysicalMaterial({ name: 'Glass', color: 0x040406, roughness: 0.04, clearcoat: 1 }),
    Screen: new THREE.MeshStandardMaterial({ name: 'Screen', color: 0x000000 }),
    TorchGlow: new THREE.MeshStandardMaterial({ name: 'TorchGlow', color: 0xEDEDED, emissive: 0xFFFFFF, emissiveIntensity: 0.3 }),
  };

  const root = new THREE.Group();
  root.name = 'OY0X7';
  const add = (geo, mat, x = 0, y = 0, z = 0, name) => {
    const m = new THREE.Mesh(geo, mats[mat]);
    m.position.set(x * MM, y * MM, z * MM);
    if (name) m.name = name;
    root.add(m);
    return m;
  };

  add(slab(W, H, 11.4, D - 1.24, 0.48, 12), 'Frame', 0, 0, 0, 'Frame');
  add(slab(W - 1.3, H - 1.3, 10.7, 0.62, 0.32, 12), 'Back', 0, 0, -HD + 0.31, 'Back');
  add(slab(W - 1.0, H - 1.0, 10.8, 0.62, 0.28, 12), 'Glass', 0, 0, HD - 0.31, 'Glass');

  // Скруглённый сплошной экран
  const sw = SCR.w * MM, sh = SCR.h * MM, sr = 10.1 * MM;
  const sShape = new THREE.Shape();
  sShape.moveTo(-sw / 2 + sr, -sh / 2);
  sShape.lineTo(sw / 2 - sr, -sh / 2);
  sShape.quadraticCurveTo(sw / 2, -sh / 2, sw / 2, -sh / 2 + sr);
  sShape.lineTo(sw / 2, sh / 2 - sr);
  sShape.quadraticCurveTo(sw / 2, sh / 2, sw / 2 - sr, sh / 2);
  sShape.lineTo(-sw / 2 + sr, sh / 2);
  sShape.quadraticCurveTo(-sw / 2, sh / 2, -sw / 2, sh / 2 - sr);
  sShape.lineTo(-sw / 2, -sh / 2 + sr);
  sShape.quadraticCurveTo(-sw / 2, -sh / 2, -sw / 2 + sr, -sh / 2);
  const scr = new THREE.ShapeGeometry(sShape, 12);
  const pos = scr.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = (pos.getX(i) + sw / 2) / sw;
    uvs[i * 2 + 1] = 1 - (pos.getY(i) + sh / 2) / sh;
  }
  scr.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  add(scr, 'Screen', 0, 0, HD + 0.03, 'Screen');

  // CPix Lite lens (скрыта за экраном до активации)
  add(cylZ(1.5, 0.12), 'LensCoat', 0, SCR.h / 2 - 4.8, HD - 0.08, 'CpixLens');

  // Горизонтальная капсула ○X○ + «Спектр»
  const pz = HH - 14.8;
  add(slab(42.4, 14.0, 7.0, 1.1, 0.35, 12), 'Island', 0, pz, -HD - 0.55, 'Island');
  for (const [dx, rad, lname] of [[14.0, 5.35, 'LensMain'], [-14.0, 4.9, 'LensWide']]) {
    add(cylZ(rad, 0.34), 'LensChrome', dx, pz, -HD - 1.16);
    add(cylZ(rad - 0.7, 0.36), 'LensBezel', dx, pz, -HD - 1.18);
    add(cylZ(rad - 1.35, 0.38), 'Lens', dx, pz, -HD - 1.20);
    add(cylZ((rad - 1.35) * 0.65, 0.40), 'LensCoat', dx, pz, -HD - 1.22);
    const a = new THREE.Object3D();
    a.name = lname;
    a.position.set(dx * MM, pz * MM, (-HD - 1.28) * MM);
    root.add(a);
  }
  add(cylZ(1.8, 0.25), 'SpectrumGe', 0, pz, -HD - 1.20);
  add(cylZ(0.7, 0.22), 'SpectrumLaser', 0, pz + 3.45, -HD - 1.20);
  const specA = new THREE.Object3D();
  specA.name = 'LensSpectrum';
  specA.position.set(0, pz * MM, (-HD - 1.28) * MM);
  root.add(specA);

  // Два рубильника слева
  add(boxG(0.6, 5.0, 1.8), 'SwitchNet', -W / 2 - 0.25, HH - 24.5, 0, 'SwitchNet');
  add(boxG(0.6, 5.0, 1.8), 'SwitchSense', -W / 2 - 0.25, HH - 44.5, 0, 'SwitchSense');
  // Правая грань: громкость и питание
  add(boxG(0.5, 21.0, 2.0), 'Frame', W / 2 + 0.2, HH - 34.0, 0);
  add(boxG(0.5, 11.0, 2.0), 'PowerKey', W / 2 + 0.2, HH - 56.0, 0, 'PowerButton');
  // Фонарь сверху и USB-C снизу
  add(boxG(9.4, 0.35, 1.6), 'TorchGlow', 0, HH + 0.1, 0, 'Torch');
  add(boxG(8.4, 0.3, 2.4), 'Dark', 0, -HH - 0.05, 0);
  return root;
}

/* ---------- Описание модели для stage.js ---------- */

export function createOY0X7({ phone, scale, isRunning }) {
  const { beam, glow, beamMat } = makeBeam();
  beam.position.set(0, TOP_Y * scale + 0.004, 0);
  glow.position.set(0, TOP_Y * scale + 0.018, 0);
  glow.material.depthTest = false;
  glow.renderOrder = 10;
  phone.add(beam, glow);

  const scrCanvas = document.createElement('canvas');
  scrCanvas.width = 600;
  scrCanvas.height = Math.round(600 * SCR.h / SCR.w);
  const scrTex = new THREE.CanvasTexture(scrCanvas);
  scrTex.colorSpace = THREE.SRGBColorSpace;
  scrTex.flipY = false;
  scrTex.anisotropy = 8;
  const screenMat = new THREE.MeshStandardMaterial({
    name: 'Screen', color: 0x000000, roughness: 0.16, metalness: 0,
    emissive: 0xffffff, emissiveMap: scrTex, emissiveIntensity: 1,
  });
  screenMat.toneMapped = false;
  screenMat.polygonOffset = true;
  screenMat.polygonOffsetFactor = -2;
  screenMat.polygonOffsetUnits = -8;

  const c0 = X7_COLORS.graphite;
  const backMat = new THREE.MeshPhysicalMaterial({
    name: 'Back', color: c0.back, metalness: 0.05, roughness: 0.58, clearcoat: 0.12, clearcoatRoughness: 0.45, envMapIntensity: 0.95,
  });
  const frameMat = new THREE.MeshPhysicalMaterial({
    name: 'Frame', color: c0.frame, metalness: 0.92, roughness: 0.32, envMapIntensity: 1.2,
  });
  const islandMat = new THREE.MeshPhysicalMaterial({
    name: 'Island', color: c0.island, metalness: 0.88, roughness: 0.26, envMapIntensity: 1.25,
  });
  const powerMat = new THREE.MeshStandardMaterial({
    name: 'PowerKey', color: c0.power, metalness: 0.88, roughness: 0.24, envMapIntensity: 1.2,
  });
  const logoMat = new THREE.MeshStandardMaterial({
    name: 'Logo', color: c0.logo, metalness: 0.30, roughness: 0.40, envMapIntensity: 1.1,
  });
  const switchNetMat = new THREE.MeshStandardMaterial({
    name: 'SwitchNet', color: c0.swNet, metalness: 0.38, roughness: 0.30,
  });
  const switchSenseMat = new THREE.MeshStandardMaterial({
    name: 'SwitchSense', color: c0.swSense, metalness: 0.45, roughness: 0.28,
  });
  const antMat = new THREE.MeshStandardMaterial({
    name: 'AntBand', color: c0.ant, metalness: 0.0, roughness: 0.55,
  });
  const spectrumGeMat = new THREE.MeshPhysicalMaterial({
    name: 'SpectrumGe', color: 0x4A3424, metalness: 0.86, roughness: 0.10,
    clearcoat: 1.0, clearcoatRoughness: 0.04, iridescence: 0.9, iridescenceIOR: 1.8, envMapIntensity: 1.9,
  });
  const spectrumLaserMat = new THREE.MeshPhysicalMaterial({
    name: 'SpectrumLaser', color: 0x9E1B28, metalness: 0.35, roughness: 0.05,
    emissive: 0xC8102E, emissiveIntensity: 0.15, clearcoat: 1.0,
  });

  let color = 'graphite';
  const keys = ['back', 'frame', 'island', 'power', 'logo', 'swNet', 'swSense', 'ant'];
  const tgt = Object.fromEntries(keys.map((k) => [k, new THREE.Color(c0[k])]));
  const cur = Object.fromEntries(keys.map((k) => [k, new THREE.Color(c0[k])]));

  function setTargets(name) {
    const c = X7_COLORS[name];
    for (const k of keys) tgt[k].setHex(c[k]);
  }

  const screen = { mode: 'lock', swNet: 0, swSense: 0, cpixOpen: false, spectrumScene: 'thermal', torch: 0, torchColor: 'white', torchMode: 'Выключен' };
  let lastDraw = 0;
  function redraw(now = performance.now()) {
    drawScreen(scrCanvas, screen.mode, { ...screen, color, now });
    scrTex.needsUpdate = true;
    lastDraw = now;
  }
  redraw();

  const parts = {
    swNet: null, swNetBase: 0,
    swSense: null, swSenseBase: 0,
    cpixLens: null, cpixBaseZ: 0,
    torchMat: null,
    lensMain: null, lensSpectrum: null, lensWide: null,
  };
  const torchTarget = new THREE.Color(0xffffff);
  const torchCur = new THREE.Color(0xffffff);

  const lensMat = new THREE.MeshPhysicalMaterial({
    name: 'Lens', color: 0x05070B, metalness: 0.08, roughness: 0.03,
    clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 0.65,
  });
  const lensBezelMat = new THREE.MeshStandardMaterial({
    name: 'LensBezel', color: 0x1E2128, metalness: 0.45, roughness: 0.36, envMapIntensity: 1.15,
  });
  const lensRingMat = new THREE.MeshStandardMaterial({
    name: 'LensRing', color: 0x7A8292, metalness: 0.94, roughness: 0.22, envMapIntensity: 1.55,
  });
  const lensChromeMat = new THREE.MeshStandardMaterial({
    name: 'LensChrome', color: 0xD2D6DC, metalness: 0.98, roughness: 0.14, envMapIntensity: 1.65,
  });
  const lensCoatMat = new THREE.MeshPhysicalMaterial({
    name: 'LensCoat', color: 0x223886, metalness: 0.52, roughness: 0.06,
    clearcoat: 1.0, clearcoatRoughness: 0.04, iridescence: 0.85, iridescenceIOR: 1.55, envMapIntensity: 1.55,
  });
  const lensInnerMat = new THREE.MeshPhysicalMaterial({
    name: 'LensInner', color: 0x0C1A3D, metalness: 0.68, roughness: 0.05,
    clearcoat: 1.0, clearcoatRoughness: 0.04, iridescence: 0.5, iridescenceIOR: 1.5, envMapIntensity: 1.25,
  });
  const lensCoreMat = new THREE.MeshPhysicalMaterial({
    name: 'LensCore', color: 0x355CA8, metalness: 0.72, roughness: 0.04,
    clearcoat: 1.0, clearcoatRoughness: 0.03, iridescence: 0.9, iridescenceIOR: 1.6, envMapIntensity: 2.0,
  });

  function setup(root) {
    const byName = {};
    root.traverse((o) => {
      if (!o.isMesh) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) if (m?.name && !byName[m.name]) byName[m.name] = m;
      const pick = (m) => {
        switch (m?.name) {
          case 'Back': return backMat;
          case 'Frame': return frameMat;
          case 'Island': return islandMat;
          case 'PowerKey': return powerMat;
          case 'Logo': return logoMat;
          case 'SwitchNet': return switchNetMat;
          case 'SwitchSense': return switchSenseMat;
          case 'AntBand': return antMat;
          case 'Screen': return screenMat;
          case 'Lens': return lensMat;
          case 'LensBezel': return lensBezelMat;
          case 'LensRing': return lensRingMat;
          case 'LensChrome': return lensChromeMat;
          case 'LensCoat': return lensCoatMat;
          case 'LensInner': return lensInnerMat;
          case 'LensCore': return lensCoreMat;
          case 'SpectrumGe': return spectrumGeMat;
          case 'SpectrumLaser': return spectrumLaserMat;
          default: return m;
        }
      };
      o.material = Array.isArray(o.material) ? o.material.map(pick) : pick(o.material);
    });
    parts.torchMat = byName.TorchGlow || null;
    if (parts.torchMat) {
      parts.torchMat.emissive = new THREE.Color(0xffffff);
      parts.torchMat.emissiveIntensity = 0.25;
      parts.torchMat.toneMapped = false;
    }
    parts.swNet = root.getObjectByName('SwitchNet');
    parts.swNetBase = parts.swNet?.position.y ?? 0;
    parts.swSense = root.getObjectByName('SwitchSense');
    parts.swSenseBase = parts.swSense?.position.y ?? 0;
    parts.cpixLens = root.getObjectByName('CpixLens');
    parts.cpixBaseZ = parts.cpixLens?.position.z ?? 0;
    if (parts.cpixLens) {
      parts.cpixLens.visible = false;
      parts.cpixLens.traverse((c) => { if (c.isMesh) c.renderOrder = 4; });
    }
    parts.lensMain = root.getObjectByName('LensMain');
    parts.lensSpectrum = root.getObjectByName('LensSpectrum');
    parts.lensWide = root.getObjectByName('LensWide');
    stepColors(1);
  }

  function stepColors(k) {
    for (const key of keys) cur[key].lerp(tgt[key], k);
    torchCur.lerp(torchTarget, k);

    backMat.color.copy(cur.back);
    frameMat.color.copy(cur.frame);
    islandMat.color.copy(cur.island);
    powerMat.color.copy(cur.power);
    logoMat.color.copy(cur.logo);
    switchNetMat.color.copy(cur.swNet);
    switchSenseMat.color.copy(cur.swSense);
    antMat.color.copy(cur.ant);
  }

  function update(st, dt, { reduced }) {
    const now = performance.now();
    stepColors(reduced ? 1 : 1 - Math.exp(-dt * 6.5));
    if (parts.swNet) parts.swNet.position.y = parts.swNetBase + SWITCH_STEP * Math.max(-1, Math.min(1, st.swNet ?? 0));
    if (parts.swSense) parts.swSense.position.y = parts.swSenseBase + SWITCH_STEP * Math.max(-1, Math.min(1, st.swSense ?? 0));

    const cpix = st.swSense === -1 ? 0 : clamp01(st.cpix ?? 0);
    if (parts.cpixLens) {
      parts.cpixLens.visible = cpix > 0.05;
      parts.cpixLens.position.z = parts.cpixBaseZ + cpix * 0.00055;
    }

    spectrumLaserMat.emissiveIntensity = screen.mode === 'spectrum' && screen.spectrumScene === 'laser' && st.swSense !== -1 ? 1.8 : 0.15;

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
    if (st.screen > 0.02 && now - lastDraw > 1000) redraw(now);
  }

  return {
    url: '/models/oy0x7.glb',
    state: { swNet: 0, swSense: 0, cpix: 0, torch: 0, screen: 1 },
    parts,
    setup,
    buildFallback,
    update,
    snap() { stepColors(1); },
    api: {
      setBodyColor(name, instant = false) {
        if (!X7_COLORS[name] || name === color) return;
        color = name;
        setTargets(name);
        redraw();
        if (instant || !isRunning()) stepColors(1);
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
