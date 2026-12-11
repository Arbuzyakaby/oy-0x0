/* =========================================================================
   OY 0X7L1 — 3D-модель (лето 2038, 31-й смартфон OY, технологический прорыв).
   156,0 × 73,0 × 3,333 мм, 99 г. Аморфный титаново-углеродный монокок.
   - Ноль задних камер: идеально ровная спинка без единого выступа (0,000 мм).
   - Ноль портов: глухая нижняя грань, зарядка XMagnum 2 (45 Вт) + «Резонанс 2»
     + беспроводной мост данных AirBus 60 ГГц (40 Гбит/с).
   - Только верхний динамик: прецизионная акустическая щель 0,35 мм и плоский
     лазерно-фосфорный маяк «Маяк-L» на верхней грани.
   - Интерактивный 3D-разрез на 6 слоёв (сумма ровно 3,333 мм) и магнитная
     шайба AirPuck 45W.
   ========================================================================= */

import * as THREE from 'three';
import { MM, roundRect, rrShape, slab, boxG, cylZ, makeBeam } from './oy0x0.js';

export const X7L1_COLORS = {
  mercury: {
    back: 0xD5D8DD, frame: 0xBCC1C9, accentEdge: 0xE2E5EA,
    logo: 0x8D939E, sw: 0xE61C2E, ant: 0xAEB4BE,
    ui: '#181A1F', accent: '#E61C2E', wallA: '#E5E8EE', wallB: '#C3C9D4', ink: '#121418', darkWall: false,
    metalness: 0.92, roughness: 0.18,
    label: 'Ртуть',
  },
  laser: {
    back: 0xE61C2E, frame: 0xC91424, accentEdge: 0xFF3B4D,
    logo: 0xFF7A85, sw: 0xF5F5F7, ant: 0xA8101E,
    ui: '#E61C2E', accent: '#E61C2E', wallA: '#D91426', wallB: '#4A060D', ink: '#FFF5F6', darkWall: true,
    metalness: 0.52, roughness: 0.24,
    label: 'Лазер',
  },
  graphene: {
    back: 0x1B1D21, frame: 0x282B31, accentEdge: 0x3A3E47,
    logo: 0x454A54, sw: 0xE61C2E, ant: 0x333740,
    ui: '#15171A', accent: '#E61C2E', wallA: '#202329', wallB: '#0D0E11', ink: '#F3F4F6', darkWall: true,
    metalness: 0.72, roughness: 0.30,
    label: 'Графен',
  },
  quartz: {
    back: 0xEDEAE3, frame: 0xD6D2C8, accentEdge: 0xF5F2EC,
    logo: 0xACA79C, sw: 0xE61C2E, ant: 0xC6C1B7,
    ui: '#1E1D1B', accent: '#E61C2E', wallA: '#F5F2EC', wallB: '#DDD8CE', ink: '#181715', darkWall: false,
    metalness: 0.32, roughness: 0.26,
    label: 'Кварц',
  },
  nitrogen: {
    back: 0xB9D0E2, frame: 0x9CB9CF, accentEdge: 0xD2E3F0,
    logo: 0x7A9AB3, sw: 0xE61C2E, ant: 0x8BAAC2,
    ui: '#1A2D3D', accent: '#1F6FD8', wallA: '#CCE0EE', wallB: '#95B5CE', ink: '#101D28', darkWall: false,
    metalness: 0.78, roughness: 0.22,
    label: 'Азот',
  },
};

export const SCREEN_MODES = ['off', 'lock', 'blade', 'cpix', 'audio', 'wireless', 'silicon', 'switch'];
export const TORCH_COLORS = { white: 0xFFFFFF, red: 0xFF1E32 };

// Точная геометрия в миллиметрах: 156,0 × 73,0 × 3,333 мм
const W = 73.0;
const H = 156.0;
const D = 3.333;
const HW = W / 2;
const HH = H / 2;
const HD = D / 2;
const R = 9.2;
const BEZEL = 0.9;
const SCR = { w: W - BEZEL * 2, h: H - BEZEL * 2 };
const TOP_Y = HH * MM;
const SW_STEP = 0.0034; // м: чёткий ход микро-рубильника 3,4 мм

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const pad2 = (n) => String(n).padStart(2, '0');
const sans = (px, wt = 600) => `${wt} ${px}px "Onest", system-ui, sans-serif`;
const mono = (px, wt = 500) => `${wt} ${px}px "JetBrains Mono", ui-monospace, monospace`;

/* ---------- Динамический экран CamelOS 4.1 Horizon (576×1248) ---------- */

export function drawScreen(canvas, mode, st = {}) {
  const g = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const c = X7L1_COLORS[st.color] || X7L1_COLORS.mercury;

  g.fillStyle = '#050608';
  g.fillRect(0, 0, w, h);
  if (mode === 'off') return;

  g.textBaseline = 'middle';
  g.textAlign = 'center';

  const statusBar = (dark) => {
    g.font = mono(18, 500);
    g.fillStyle = dark ? 'rgba(245,246,248,.76)' : 'rgba(18,20,24,.68)';
    g.textAlign = 'left';
    g.fillText('CamelOS 4.1', 34, 48);
    g.textAlign = 'right';
    const sw = st.swPos ?? 0;
    const swTxt = sw === -1 ? 'ТИШИНА' : sw === 1 ? 'БЕЗ МИКР.' : '5G+ · eSIM';
    g.fillText(`${swTxt} · 96%`, w - 34, 48);
    g.textAlign = 'center';
  };

  if (mode === 'lock') {
    const bg = g.createLinearGradient(0, 0, w * 0.4, h);
    bg.addColorStop(0, c.wallA);
    bg.addColorStop(1, c.wallB);
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    // Тончайшая лазерная горизонталь по центру — символ 3,333 мм
    const lineY = h * 0.52;
    const lg = g.createLinearGradient(0, lineY, w, lineY);
    lg.addColorStop(0, 'rgba(230,28,46,0)');
    lg.addColorStop(0.5, st.color === 'laser' ? 'rgba(255,255,255,.85)' : 'rgba(230,28,46,.85)');
    lg.addColorStop(1, 'rgba(230,28,46,0)');
    g.fillStyle = lg;
    g.fillRect(0, lineY - 1.5, w, 3);

    statusBar(!!c.darkWall);

    const d = new Date();
    g.font = sans(148, 200);
    g.fillStyle = c.ink;
    g.fillText(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`, w / 2, h * 0.24);

    g.font = mono(22, 600);
    g.fillStyle = st.color === 'laser' ? 'rgba(255,245,246,.86)' : c.accent;
    g.fillText('3.333 mm', w / 2, lineY - 30);

    // Знак ○×○
    g.strokeStyle = c.darkWall ? 'rgba(245,246,248,.22)' : 'rgba(18,20,24,.18)';
    g.lineWidth = 3.5;
    const cy = h * 0.67, r = w * 0.075;
    g.beginPath(); g.arc(w * 0.35, cy, r, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(w * 0.65, cy, r, 0, Math.PI * 2); g.stroke();
    g.beginPath();
    g.moveTo(w * 0.46, cy - r * 0.55); g.lineTo(w * 0.54, cy + r * 0.55);
    g.moveTo(w * 0.54, cy - r * 0.55); g.lineTo(w * 0.46, cy + r * 0.55);
    g.stroke();

    g.font = mono(17, 500);
    g.fillStyle = c.darkWall ? 'rgba(245,246,248,.52)' : 'rgba(18,20,24,.48)';
    g.fillText('OY 0X7L1 · 99 Г · НОЛЬ ПОРТОВ', w / 2, h * 0.90);
    return;
  }

  if (mode === 'blade') {
    g.fillStyle = '#0B0C10';
    g.fillRect(0, 0, w, h);
    statusBar(true);

    // Сетка микрометра
    g.strokeStyle = 'rgba(255,255,255,.06)';
    g.lineWidth = 1;
    for (let y = 120; y < h - 100; y += 44) {
      g.beginPath(); g.moveTo(32, y); g.lineTo(w - 32, y); g.stroke();
    }

    g.font = mono(18, 600);
    g.fillStyle = '#E61C2E';
    g.fillText('МИКРОМЕТР · РАЗРЕЗ 6 СЛОЁВ', w / 2, h * 0.14);

    g.font = sans(74, 300);
    g.fillStyle = '#F5F6F8';
    g.fillText('3,333 мм', w / 2, h * 0.22);

    const layers = [
      ['01 Стекло', '0,350 мм', '#94A3B8'],
      ['02 Tandem OLED', '0,240 мм', '#38BDF8'],
      ['03 Ti-Carbon', '0,420 мм', '#CBD5E1'],
      ['04 Si-C Ячейка', '1,680 мм', '#E61C2E'],
      ['05 60 ГГц / Qi2.2', '0,243 мм', '#F59E0B'],
      ['06 Монолит-спинка', '0,400 мм', '#94A3B8'],
    ];
    layers.forEach(([name, val, col], i) => {
      const y0 = h * (0.33 + i * 0.088);
      roundRect(g, 38, y0 - 28, w - 76, 56, 12);
      g.fillStyle = 'rgba(255,255,255,.05)';
      g.fill();
      g.fillStyle = col;
      g.fillRect(38, y0 - 28, 6, 56);
      g.textAlign = 'left';
      g.font = sans(21, 500);
      g.fillStyle = '#F5F6F8';
      g.fillText(name, 62, y0);
      g.textAlign = 'right';
      g.font = mono(20, 600);
      g.fillStyle = col;
      g.fillText(val, w - 58, y0);
    });

    g.textAlign = 'center';
    g.font = mono(18, 500);
    g.fillStyle = 'rgba(245,246,248,.52)';
    g.fillText('ВЫСТУП КАМЕР: 0,000 ММ · 99 Г', w / 2, h * 0.90);
    return;
  }

  if (mode === 'cpix') {
    const cut = st.swPos === -1;
    const open = !!st.cpixOpen && !cut;
    g.fillStyle = '#0A0B0F';
    g.fillRect(0, 0, w, h);
    statusBar(true);

    const cx = w / 2;
    const cy = Math.round(h * 0.055);
    if (open) {
      g.fillStyle = '#030406';
      g.beginPath(); g.arc(cx, cy, 18, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#E61C2E';
      g.lineWidth = 2.5;
      g.beginPath(); g.arc(cx, cy, 24, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(230,28,46,.35)';
      g.beginPath(); g.arc(cx, cy, 34, 0, Math.PI * 2); g.stroke();
    } else {
      g.strokeStyle = 'rgba(255,255,255,.18)';
      g.setLineDash([4, 4]);
      g.lineWidth = 2;
      g.beginPath(); g.arc(cx, cy, 20, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
    }

    g.font = mono(18, 600);
    g.fillStyle = cut ? '#E61C2E' : open ? '#3CC47C' : 'rgba(245,246,248,.55)';
    g.fillText(
      cut ? 'CPIX PAPER · ОБЕСТОЧЕН («ТИШИНА»)' : open ? 'METALENS 1,85 ММ · ОТКРЫТО' : 'CPIX PAPER · СПЛОШНОЙ ЭКРАН',
      w / 2, h * 0.16,
    );

    g.font = sans(48, 600);
    g.fillStyle = '#F5F6F8';
    g.fillText(cut ? 'Цепь разомкнута' : open ? 'Металинза 16 Мп' : 'Ноль вырезов.', w / 2, h * 0.24);

    const rows = [
      ['Оптика', 'Плоская MetaLens'],
      ['Толщина модуля', '1,85 мм (без линз)'],
      ['Задние камеры', '0 шт · монолит'],
      ['Журнал «Веко»', cut ? 'Заблокировано' : `Запись #${st.vekoCount || 701}`],
    ];
    rows.forEach(([k, v], i) => {
      const y0 = h * (0.39 + i * 0.095);
      roundRect(g, 42, y0 - 30, w - 84, 60, 14);
      g.fillStyle = 'rgba(255,255,255,.055)';
      g.fill();
      g.textAlign = 'left';
      g.font = mono(18, 500);
      g.fillStyle = 'rgba(245,246,248,.55)';
      g.fillText(k, 66, y0);
      g.textAlign = 'right';
      g.font = sans(21, 600);
      g.fillStyle = '#F5F6F8';
      g.fillText(v, w - 66, y0);
    });

    g.textAlign = 'center';
    g.font = mono(18, 500);
    g.fillStyle = 'rgba(245,246,248,.45)';
    g.fillText('Tesseract 7 Nano · контроль затвора', w / 2, h * 0.89);
    return;
  }

  if (mode === 'audio') {
    g.fillStyle = '#090B0E';
    g.fillRect(0, 0, w, h);
    statusBar(true);

    // Акустические волны от верхней кромки
    const phase = ((st.now || 0) * 0.0022) % 1;
    for (let i = 0; i < 6; i++) {
      const p = (phase + i / 6) % 1;
      const rad = 24 + p * 340;
      g.strokeStyle = `rgba(230,28,46,${(1 - p) * 0.55})`;
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(w / 2, 14, rad, 0.12 * Math.PI, 0.88 * Math.PI);
      g.stroke();
    }

    g.font = mono(18, 600);
    g.fillStyle = '#E61C2E';
    g.fillText('АКУСТИКА · ВЕРХНЯЯ КРОМКА', w / 2, h * 0.36);

    g.font = sans(46, 600);
    g.fillStyle = '#F5F6F8';
    g.fillText('Один динамик.', w / 2, h * 0.43);

    g.font = sans(24, 400);
    g.fillStyle = 'rgba(245,246,248,.68)';
    g.fillText('Щель 0,35 мм · MEMS-драйвер', w / 2, h * 0.50);

    roundRect(g, 46, h * 0.60, w - 92, 130, 18);
    g.fillStyle = 'rgba(255,255,255,.05)';
    g.fill();
    g.font = mono(18, 500);
    g.fillStyle = 'rgba(245,246,248,.62)';
    g.fillText('НИЖНЯЯ ГРАНЬ: ГЛУХАЯ', w / 2, h * 0.64);
    g.font = sans(24, 600);
    g.fillStyle = '#F5F6F8';
    g.fillText('0 портов · 0 решёток · IP69K', w / 2, h * 0.69);

    g.font = mono(17, 500);
    g.fillStyle = 'rgba(245,246,248,.42)';
    g.fillText('ПОГРУЖЕНИЕ ДО 10 М · БЕЗ РАЗЪЁМОВ', w / 2, h * 0.90);
    return;
  }

  if (mode === 'wireless') {
    g.fillStyle = '#080A0F';
    g.fillRect(0, 0, w, h);
    statusBar(true);

    const cy = h * 0.44;
    const pulse = ((st.now || 0) * 0.0018) % 1;
    for (let i = 0; i < 4; i++) {
      const p = (pulse + i / 4) % 1;
      g.strokeStyle = `rgba(230,28,46,${(1 - p) * 0.55})`;
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(w / 2, cy, 62 + p * 140, 0, Math.PI * 2);
      g.stroke();
    }
    g.strokeStyle = '#F5F6F8';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(w / 2, cy, 60, 0, Math.PI * 2);
    g.stroke();

    g.font = mono(26, 700);
    g.fillStyle = '#F5F6F8';
    g.fillText('45 Вт', w / 2, cy - 8);
    g.font = mono(16, 500);
    g.fillStyle = '#E61C2E';
    g.fillText('60 ГГц', w / 2, cy + 20);

    g.font = mono(18, 600);
    g.fillStyle = '#E61C2E';
    g.fillText('AIRPUCK 45W · AIRBUS 40 ГБИТ/С', w / 2, h * 0.16);

    g.font = sans(44, 600);
    g.fillStyle = '#F5F6F8';
    g.fillText('0 разъёмов.', w / 2, h * 0.23);

    g.font = mono(19, 500);
    g.fillStyle = 'rgba(245,246,248,.74)';
    g.fillText('Solid-State Si-C · 4200 мАч', w / 2, h * 0.76);
    g.fillStyle = 'rgba(245,246,248,.48)';
    g.fillText('0–50 % за 16 мин · 4K/60 по воздуху', w / 2, h * 0.81);
    g.fillText('Загрузчик открывается через AirPuck', w / 2, h * 0.89);
    return;
  }

  if (mode === 'silicon' || mode === 'switch') {
    g.fillStyle = '#090A0D';
    g.fillRect(0, 0, w, h);
    statusBar(true);

    const isSw = mode === 'switch';
    g.font = mono(18, 600);
    g.fillStyle = '#E61C2E';
    g.fillText(isSw ? 'МИКРО-РУБИЛЬНИК И МАЯК-L' : 'FYR GP50 BLADE · 18 МКМ', w / 2, h * 0.15);

    g.font = sans(48, 600);
    g.fillStyle = '#F5F6F8';
    g.fillText(isSw ? (st.swPos === -1 ? 'Полная тишина' : st.swPos === 1 ? 'Без микрофонов' : 'Всё включено') : 'Гибкий 1,4 нм.', w / 2, h * 0.23);

    const items = isSw
      ? [
          ['Рубильник', st.swPos === -1 ? 'Радио + микр. OFF' : st.swPos === 1 ? 'Микр. + камера OFF' : 'Штатный режим'],
          ['Маяк-L', st.torchMode || 'Выключен'],
          ['Толщина', 'Заподлицо в 3,333 мм'],
          ['Чип', 'Tesseract 7 Nano'],
        ]
      : [
          ['Кристалл', '18 мкм · FlowTrace'],
          ['CPU / GPU', '14 ядер · FIG 7 Slim'],
          ['Нейроядро', 'Fyr N5 · 180 TOPS'],
          ['AnTuTu 11', '~4 950 000'],
        ];
    items.forEach(([k, v], i) => {
      const y0 = h * (0.37 + i * 0.10);
      roundRect(g, 42, y0 - 30, w - 84, 60, 14);
      g.fillStyle = 'rgba(255,255,255,.055)';
      g.fill();
      g.textAlign = 'left';
      g.font = mono(18, 500);
      g.fillStyle = 'rgba(245,246,248,.52)';
      g.fillText(k, 66, y0);
      g.textAlign = 'right';
      g.font = sans(21, 600);
      g.fillStyle = '#F5F6F8';
      g.fillText(v, w - 66, y0);
    });

    g.textAlign = 'center';
    g.font = mono(17, 500);
    g.fillStyle = 'rgba(245,246,248,.45)';
    g.fillText('Tesseract 7 Nano · 512 ГБ · 400 мАч', w / 2, h * 0.89);
  }
}

/* ---------- Текстура идеально ровной спинки (гравировка ○X○ и 3.333) ---------- */

function makeBackTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1094;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);

  // Едва заметный символ ○X○ по центру спинки
  g.strokeStyle = 'rgba(255,255,255,.32)';
  g.lineWidth = 4;
  const cy = c.height * 0.44;
  const r = 24;
  g.beginPath(); g.arc(c.width * 0.37, cy, r, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(c.width * 0.63, cy, r, 0, Math.PI * 2); g.stroke();
  g.beginPath();
  g.moveTo(c.width * 0.46, cy - 16); g.lineTo(c.width * 0.54, cy + 16);
  g.moveTo(c.width * 0.54, cy - 16); g.lineTo(c.width * 0.46, cy + 16);
  g.stroke();

  // Лазерная микронная метка 3.333 внизу спинки
  g.font = '600 18px "JetBrains Mono", monospace';
  g.fillStyle = 'rgba(255,255,255,.36)';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('OY 0X7L1 · 3.333 mm', c.width / 2, c.height * 0.86);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/* ---------- Процедурная 3D-модель с 6-слойным разрезом и AirPuck ---------- */

function buildProceduralModel(mats) {
  const root = new THREE.Group();
  root.name = 'OY0X7L1';

  const wM = W * MM;
  const hM = H * MM;
  const rM = R * MM;

  // Толщины 6 слоёв в метрах (сумма = 3.333 мм)
  const L = {
    glass: 0.350 * MM,
    oled: 0.240 * MM,
    frame: 0.420 * MM,
    cell: 1.680 * MM,
    coil: 0.243 * MM,
    back: 0.400 * MM,
  };

  // Z-центры каждого слоя в собранном виде (от +HD спереди до -HD сзади)
  const zTop = HD * MM;
  const zGlass = zTop - L.glass * 0.5;
  const zOled = zGlass - L.glass * 0.5 - L.oled * 0.5;
  const zFrame = zOled - L.oled * 0.5 - L.frame * 0.5;
  const zCell = zFrame - L.frame * 0.5 - L.cell * 0.5;
  const zCoil = zCell - L.cell * 0.5 - L.coil * 0.5;
  const zBack = zCoil - L.coil * 0.5 - L.back * 0.5;

  // 1. Внешняя оболочка-монокок (боковые грани + идеально ровная спинка)
  const outerShell = new THREE.Group();
  outerShell.name = 'LayerBack';
  outerShell.userData.baseZ = 0;

  // Основной ультратонкий корпус-плита (3.333 мм минус переднее стекло)
  const bodyD = D - 0.35;
  const bodyMesh = new THREE.Mesh(slab(W, H, R, bodyD, 0.28, 16), mats.frame);
  bodyMesh.position.z = -0.175 * MM;
  outerShell.add(bodyMesh);

  // Ровная задняя панель без камер
  const backPlate = new THREE.Mesh(slab(W - 0.8, H - 0.8, R - 0.4, 0.12, 0.02, 16), mats.back);
  backPlate.position.z = (-HD + 0.04) * MM;
  outerShell.add(backPlate);

  // Лазерная гравировка на спинке
  const engravePlane = new THREE.Mesh(
    new THREE.PlaneGeometry((W - 4) * MM, (H - 4) * MM),
    mats.backEngrave,
  );
  engravePlane.rotation.y = Math.PI;
  engravePlane.position.z = (-HD - 0.012) * MM;
  outerShell.add(engravePlane);

  // Кнопки справа (ультратонкие, заподлицо)
  const volBtn = new THREE.Mesh(boxG(0.6, 22, 1.4), mats.accentEdge);
  volBtn.position.set((HW + 0.15) * MM, 26 * MM, 0);
  outerShell.add(volBtn);

  const pwrBtn = new THREE.Mesh(boxG(0.6, 11, 1.4), mats.accentEdge);
  pwrBtn.position.set((HW + 0.15) * MM, 4 * MM, 0);
  outerShell.add(pwrBtn);

  // Слева: выраженный тактильный титановый микро-рубильник с насечками
  const swFrame = new THREE.Mesh(boxG(0.75, 17.6, 2.45), mats.accentEdge);
  swFrame.position.set((-HW - 0.08) * MM, 34 * MM, 0);
  outerShell.add(swFrame);

  const swSlot = new THREE.Mesh(boxG(0.65, 16.2, 2.15), mats.darkMetal);
  swSlot.position.set((-HW - 0.16) * MM, 34 * MM, 0);
  outerShell.add(swSlot);

  const swGroup = new THREE.Group();
  swGroup.name = 'MicroSwitch';
  swGroup.position.set((-HW - 0.52) * MM, 34 * MM, 0);
  const swCore = new THREE.Mesh(boxG(1.45, 8.4, 2.15), mats.sw);
  swGroup.add(swCore);
  // Три рельефные насечки на торце рубильника для читаемости силуэта
  for (const dy of [-2.2, 0, 2.2]) {
    const ridge = new THREE.Mesh(boxG(0.35, 0.7, 1.85), mats.darkMetal);
    ridge.position.set(-0.74 * MM, dy * MM, 0);
    swGroup.add(ridge);
  }
  outerShell.add(swGroup);

  // Верхняя грань: ЕДИНСТВЕННЫЙ верхний динамик (щель 0,35 мм) + лазерный Маяк-L
  const spkSlit = new THREE.Mesh(boxG(18, 0.35, 0.75), mats.darkMetal);
  spkSlit.name = 'TopSpeaker';
  spkSlit.position.set(0, (HH + 0.02) * MM, 0.35 * MM);
  outerShell.add(spkSlit);

  // Плоский лазерно-фосфорный фонарь «Маяк-L» на верхней грани
  const torchBezel = new THREE.Mesh(boxG(8.4, 0.3, 1.4), mats.darkMetal);
  torchBezel.position.set(17 * MM, (HH + 0.01) * MM, 0);
  outerShell.add(torchBezel);

  const torchEmit = new THREE.Mesh(boxG(7.2, 0.32, 1.0), mats.torchGlow);
  torchEmit.name = 'TorchGlowMesh';
  torchEmit.position.set(17 * MM, (HH + 0.03) * MM, 0);
  outerShell.add(torchEmit);

  // Тонкие антенные вставки по углам граней
  for (const sy of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const ant = new THREE.Mesh(boxG(0.35, 1.4, bodyD * 0.96), mats.ant);
      ant.position.set(sx * (HW + 0.01) * MM, sy * (HH - 14) * MM, -0.175 * MM);
      outerShell.add(ant);
    }
  }

  root.add(outerShell);

  // 2. Внутренние слои для 3D-разреза (видны при explode > 0.01)
  const internals = new THREE.Group();
  internals.name = 'ExplodeInternals';
  internals.visible = false;

  // Слой 5: Плёнка катушки «Резонанс 2» + 60 ГГц AirBus
  const layerCoil = new THREE.Group();
  layerCoil.name = 'LayerCoil';
  layerCoil.userData.baseZ = zCoil;
  const coilBase = new THREE.Mesh(slab(W - 8, H - 14, R - 2, 0.22, 0.02, 12), mats.coilFilm);
  layerCoil.add(coilBase);
  const coilRing = new THREE.Mesh(new THREE.RingGeometry(17 * MM, 26 * MM, 64), mats.copper);
  coilRing.position.set(0, -4 * MM, 0.14 * MM);
  layerCoil.add(coilRing);
  const coilRingBack = coilRing.clone();
  coilRingBack.rotation.y = Math.PI;
  coilRingBack.position.z = -0.14 * MM;
  layerCoil.add(coilRingBack);
  internals.add(layerCoil);

  // Слой 4: Твердотельная Si-C батарея 4200 мАч (1,680 мм)
  const layerCell = new THREE.Group();
  layerCell.name = 'LayerCell';
  layerCell.userData.baseZ = zCell;
  const cellSlab = new THREE.Mesh(slab(W - 9, H - 44, 4.5, 1.55, 0.12, 12), mats.cell);
  cellSlab.position.y = -11 * MM;
  layerCell.add(cellSlab);
  // Плата с Fyr GP50 Blade (18 мкм) и Tesseract 7 Nano в верхней трети
  const pcb = new THREE.Mesh(slab(W - 10, 26, 3.0, 0.65, 0.05, 10), mats.pcb);
  pcb.position.y = 51 * MM;
  layerCell.add(pcb);
  const soc = new THREE.Mesh(boxG(14, 14, 0.85), mats.silicon);
  soc.position.set(-10 * MM, 51 * MM, 0.25 * MM);
  layerCell.add(soc);
  const tess = new THREE.Mesh(boxG(8, 8, 0.82), mats.tesseract);
  tess.position.set(12 * MM, 51 * MM, 0.25 * MM);
  layerCell.add(tess);
  internals.add(layerCell);

  // Слой 3: Несущий Ti-Carbon каркас + графен (0,420 мм)
  const layerFrame = new THREE.Group();
  layerFrame.name = 'LayerFrame';
  layerFrame.userData.baseZ = zFrame;
  const framePlate = new THREE.Mesh(slab(W - 5, H - 5, R - 1.5, 0.40, 0.04, 12), mats.graphene);
  layerFrame.add(framePlate);
  internals.add(layerFrame);

  // Слой 2: Tandem LTPO OLED матрица (0,240 мм)
  const layerOled = new THREE.Group();
  layerOled.name = 'LayerOled';
  layerOled.userData.baseZ = zOled;
  const oledPlate = new THREE.Mesh(slab(SCR.w, SCR.h, R - 1.0, 0.22, 0.02, 12), mats.oledBack);
  layerOled.add(oledPlate);
  internals.add(layerOled);

  root.add(internals);

  // 3. Передний дисплей + стекло (сдвигается вперёд при explode)
  const frontGroup = new THREE.Group();
  frontGroup.name = 'LayerGlass';
  frontGroup.userData.baseZ = 0;

  // Чёрная рамка-стекло 0,9 мм
  const glassPlate = new THREE.Mesh(slab(W - 0.4, H - 0.4, R - 0.2, 0.34, 0.08, 16), mats.glass);
  glassPlate.position.z = (HD - 0.17) * MM;
  frontGroup.add(glassPlate);

  // Живая плоскость экрана со скруглёнными углами под рамку 0,9 мм
  const scrGeo = new THREE.ShapeGeometry(rrShape(SCR.w, SCR.h, R - BEZEL), 14);
  const sPos = scrGeo.attributes.position;
  const sUv = scrGeo.attributes.uv;
  for (let i = 0; i < sPos.count; i++) {
    sUv.setXY(i, (sPos.getX(i) + SCR.w / 2) / SCR.w, (sPos.getY(i) + SCR.h / 2) / SCR.h);
  }
  scrGeo.scale(MM, MM, MM);
  const screenMesh = new THREE.Mesh(scrGeo, mats.screen);
  screenMesh.position.z = (HD + 0.015) * MM;
  frontGroup.add(screenMesh);

  // Фронтальная металинза CPix Paper (1,85 мм, появляется при открытии)
  const cpixGroup = new THREE.Group();
  cpixGroup.name = 'CpixMetaLens';
  cpixGroup.position.set(0, (SCR.h / 2 - 5.2) * MM, (HD + 0.022) * MM);
  const mlRing = new THREE.Mesh(new THREE.RingGeometry(1.4 * MM, 2.3 * MM, 32), mats.metaLensRing);
  const mlCore = new THREE.Mesh(new THREE.CircleGeometry(1.4 * MM, 32), mats.metaLensCore);
  mlCore.position.z = -0.00005;
  cpixGroup.add(mlRing, mlCore);
  cpixGroup.visible = false;
  frontGroup.add(cpixGroup);

  root.add(frontGroup);

  // 4. Магнитная шайба-док OY AirPuck 45W (подплывает к спинке в главе wireless)
  const puckGroup = new THREE.Group();
  puckGroup.name = 'AirPuck';
  puckGroup.position.set(0, -4 * MM, (-HD - 18) * MM);
  puckGroup.visible = false;

  const puckBody = new THREE.Mesh(cylZ(26, 4.2, 64), mats.puckBody);
  puckGroup.add(puckBody);
  const puckGlowRing = new THREE.Mesh(new THREE.RingGeometry(18 * MM, 20.5 * MM, 64), mats.puckGlow);
  puckGlowRing.position.z = 2.15 * MM;
  puckGroup.add(puckGlowRing);
  const puckCore = new THREE.Mesh(new THREE.RingGeometry(7 * MM, 8.2 * MM, 48), mats.puckGlow);
  puckCore.position.z = 2.16 * MM;
  puckGroup.add(puckCore);
  root.add(puckGroup);

  // Сохраняем габариты в userData на случай проекции
  root.userData.dims = { wM, hM, rM };
  return root;
}

/* ---------- Фабрика для createStage ---------- */

export function createOY0X7L1({ phone, scale, isRunning }) {
  const c0 = X7L1_COLORS.mercury;

  const scrCanvas = document.createElement('canvas');
  scrCanvas.width = 576;
  scrCanvas.height = 1248;
  const scrTex = new THREE.CanvasTexture(scrCanvas);
  scrTex.colorSpace = THREE.SRGBColorSpace;
  scrTex.anisotropy = 4;

  const backTex = makeBackTexture();

  const mats = {
    back: new THREE.MeshPhysicalMaterial({
      name: 'Back', color: c0.back, metalness: c0.metalness, roughness: c0.roughness,
      clearcoat: 0.35, clearcoatRoughness: 0.25, envMapIntensity: 1.45,
    }),
    frame: new THREE.MeshPhysicalMaterial({
      name: 'Frame', color: c0.frame, metalness: 0.94, roughness: 0.16,
      clearcoat: 0.25, clearcoatRoughness: 0.2, envMapIntensity: 1.65,
    }),
    accentEdge: new THREE.MeshStandardMaterial({
      name: 'AccentEdge', color: c0.accentEdge, metalness: 0.95, roughness: 0.14, envMapIntensity: 1.7,
    }),
    sw: new THREE.MeshStandardMaterial({
      name: 'MicroSwitchMat', color: c0.sw, metalness: 0.42, roughness: 0.28, envMapIntensity: 1.3,
    }),
    ant: new THREE.MeshStandardMaterial({
      name: 'Ant', color: c0.ant, metalness: 0.1, roughness: 0.5,
    }),
    darkMetal: new THREE.MeshStandardMaterial({
      name: 'DarkMetal', color: 0x0B0C0F, metalness: 0.6, roughness: 0.35,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      name: 'Glass', color: 0x06070A, metalness: 0.05, roughness: 0.04,
      clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.15,
    }),
    screen: new THREE.MeshStandardMaterial({
      name: 'Screen', map: scrTex, emissiveMap: scrTex, emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.02, roughness: 0.06, metalness: 0.0,
    }),
    backEngrave: new THREE.MeshBasicMaterial({
      map: backTex, transparent: true, opacity: 0.62, depthWrite: false,
    }),
    torchGlow: new THREE.MeshStandardMaterial({
      name: 'TorchGlow', color: 0xFFFFFF, emissive: new THREE.Color(0xFFFFFF),
      emissiveIntensity: 0.25, roughness: 0.1, metalness: 0.1, toneMapped: false,
    }),
    metaLensRing: new THREE.MeshPhysicalMaterial({
      color: 0xE61C2E, metalness: 0.85, roughness: 0.12, iridescence: 0.9, iridescenceIOR: 1.6,
    }),
    metaLensCore: new THREE.MeshPhysicalMaterial({
      color: 0x091326, metalness: 0.5, roughness: 0.05, clearcoat: 1.0, iridescence: 1.0,
    }),
    // Материалы для 3D-разреза
    coilFilm: new THREE.MeshStandardMaterial({
      color: 0x1A1E26, metalness: 0.3, roughness: 0.55,
    }),
    copper: new THREE.MeshStandardMaterial({
      color: 0xD9822B, metalness: 0.9, roughness: 0.22, side: THREE.DoubleSide,
    }),
    cell: new THREE.MeshStandardMaterial({
      color: 0x20252E, metalness: 0.68, roughness: 0.32,
    }),
    pcb: new THREE.MeshStandardMaterial({
      color: 0x0F261F, metalness: 0.25, roughness: 0.45,
    }),
    silicon: new THREE.MeshPhysicalMaterial({
      color: 0x3A4556, metalness: 0.92, roughness: 0.1, iridescence: 0.85,
    }),
    tesseract: new THREE.MeshStandardMaterial({
      color: 0xE61C2E, metalness: 0.55, roughness: 0.22,
    }),
    graphene: new THREE.MeshStandardMaterial({
      color: 0x2C3038, metalness: 0.85, roughness: 0.24,
    }),
    oledBack: new THREE.MeshStandardMaterial({
      color: 0x101828, metalness: 0.4, roughness: 0.22,
    }),
    puckBody: new THREE.MeshPhysicalMaterial({
      color: 0x1A1D24, metalness: 0.78, roughness: 0.2, clearcoat: 0.6,
    }),
    puckGlow: new THREE.MeshBasicMaterial({
      color: 0xE61C2E, transparent: true, opacity: 0.85, side: THREE.DoubleSide,
    }),
  };

  // Луч сигнального фонаря «Маяк-L»
  const { beam, beamMat, glow } = makeBeam();
  beam.position.set(17 * MM * scale, TOP_Y * scale, 0);
  glow.position.set(17 * MM * scale, (TOP_Y + 0.0005) * scale, 0);
  phone.add(beam, glow);

  let color = 'mercury';
  const keys = ['back', 'frame', 'accentEdge', 'sw', 'ant'];
  const tgt = Object.fromEntries(keys.map((k) => [k, new THREE.Color(c0[k])]));
  const cur = Object.fromEntries(keys.map((k) => [k, new THREE.Color(c0[k])]));
  let tgtMetal = c0.metalness;
  let tgtRough = c0.roughness;

  function setTargets(name) {
    const c = X7L1_COLORS[name];
    for (const k of keys) tgt[k].setHex(c[k]);
    tgtMetal = c.metalness;
    tgtRough = c.roughness;
  }

  const screen = { mode: 'lock', swPos: 0, cpixOpen: false, vekoCount: 701, torchMode: 'Выключен' };
  let lastDraw = 0;
  function redraw(now = performance.now()) {
    drawScreen(scrCanvas, screen.mode, { ...screen, color, now });
    scrTex.needsUpdate = true;
    lastDraw = now;
  }
  redraw();

  const parts = {
    sw: null, swBaseY: 0,
    cpix: null,
    internals: null,
    layerGlass: null,
    layerOled: null,
    layerFrame: null,
    layerCell: null,
    layerCoil: null,
    layerBack: null,
    puck: null,
    topSpeaker: null,
  };

  const torchTarget = new THREE.Color(0xffffff);
  const torchCur = new THREE.Color(0xffffff);

  function setup(root) {
    parts.sw = root.getObjectByName('MicroSwitch');
    parts.swBaseY = parts.sw?.position.y ?? 0;
    parts.cpix = root.getObjectByName('CpixMetaLens');
    parts.internals = root.getObjectByName('ExplodeInternals');
    parts.layerGlass = root.getObjectByName('LayerGlass');
    parts.layerOled = root.getObjectByName('LayerOled');
    parts.layerFrame = root.getObjectByName('LayerFrame');
    parts.layerCell = root.getObjectByName('LayerCell');
    parts.layerCoil = root.getObjectByName('LayerCoil');
    parts.layerBack = root.getObjectByName('LayerBack');
    parts.puck = root.getObjectByName('AirPuck');
    parts.topSpeaker = root.getObjectByName('TopSpeaker');
    stepColors(1);
  }

  function stepColors(k) {
    for (const key of keys) cur[key].lerp(tgt[key], k);
    torchCur.lerp(torchTarget, k);

    mats.back.color.copy(cur.back);
    mats.back.metalness += (tgtMetal - mats.back.metalness) * k;
    mats.back.roughness += (tgtRough - mats.back.roughness) * k;
    mats.frame.color.copy(cur.frame);
    mats.accentEdge.color.copy(cur.accentEdge);
    mats.sw.color.copy(cur.sw);
    mats.ant.color.copy(cur.ant);
  }

  function update(st, dt, { reduced }) {
    const now = performance.now();
    stepColors(reduced ? 1 : 1 - Math.exp(-dt * 6.5));

    // Микро-рубильник
    if (parts.sw) {
      parts.sw.position.y = parts.swBaseY + SW_STEP * Math.max(-1, Math.min(1, st.swPos ?? 0));
    }

    // CPix Paper MetaLens
    const cpix = st.swPos === -1 ? 0 : clamp01(st.cpix ?? 0);
    if (parts.cpix) {
      parts.cpix.visible = cpix > 0.05;
      parts.cpix.scale.setScalar(0.5 + cpix * 0.5);
    }

    // 3D-разрез на 6 слоёв (explode: 0..1)
    const ex = clamp01(st.explode ?? 0);
    if (parts.internals) {
      parts.internals.visible = ex > 0.015;
    }
    const spread = 0.011 * ex; // до 11 мм между слоями
    if (parts.layerGlass) parts.layerGlass.position.z = spread * 2.5;
    if (parts.layerOled) parts.layerOled.position.z = parts.layerOled.userData.baseZ + spread * 1.5;
    if (parts.layerFrame) parts.layerFrame.position.z = parts.layerFrame.userData.baseZ + spread * 0.5;
    if (parts.layerCell) parts.layerCell.position.z = parts.layerCell.userData.baseZ - spread * 0.5;
    if (parts.layerCoil) parts.layerCoil.position.z = parts.layerCoil.userData.baseZ - spread * 1.5;
    if (parts.layerBack) parts.layerBack.position.z = -spread * 2.5;

    // Магнитная шайба AirPuck 45W (puck: 0..1)
    const pk = clamp01(st.puck ?? 0);
    if (parts.puck) {
      parts.puck.visible = pk > 0.02;
      const zAttach = (-HD - 2.3) * MM;
      const zFar = (-HD - 28) * MM;
      parts.puck.position.z = zFar + (zAttach - zFar) * pk;
      mats.puckGlow.opacity = pk * (0.65 + 0.35 * Math.sin(now * 0.005));
    }

    // Фонарь «Маяк-L»
    const torch = clamp01(st.torch ?? 0);
    mats.torchGlow.color.copy(torchCur).multiplyScalar(0.95);
    mats.torchGlow.emissive.copy(torchCur);
    mats.torchGlow.emissiveIntensity = 0.25 + torch * (1.4 + 6.5 * torchCur.g * torchCur.g);
    beamMat.uniforms.uIntensity.value = torch;
    beamMat.uniforms.uColor.value.copy(torchCur);
    beam.visible = torch > 0.002;
    glow.material.opacity = torch;
    glow.material.color.copy(torchCur);
    glow.visible = torch > 0.002;

    // Экран: живая анимация в режимах audio / wireless
    screen.mode === 'audio' || screen.mode === 'wireless'
      ? (st.screen > 0.02 && now - lastDraw > 55 && redraw(now))
      : (st.screen > 0.02 && now - lastDraw > 1000 && redraw(now));
    mats.screen.emissiveIntensity = clamp01(st.screen ?? 1) * 1.02;
  }

  return {
    url: null,
    state: { swPos: 0, cpix: 0, explode: 0, puck: 0, torch: 0, screen: 1 },
    parts,
    setup,
    buildFallback: () => buildProceduralModel(mats),
    update,
    snap() { stepColors(1); },
    api: {
      setBodyColor(name, instant = false) {
        if (!X7L1_COLORS[name] || name === color) return;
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
