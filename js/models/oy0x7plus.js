/* OY 0X7 Plus · titanium frame, matte glass and three-camera Depth X capsule. */
import * as THREE from 'three';
import { MM, roundRect, slab, boxG, cylZ, makeBeam } from './oy0x0.js';

function finish(label, back, frame, island, logo, ant, wallA, wallB, accent, darkWall = true) {
  return {
    label, back, frame, island, power: frame, logo, ant,
    swNet: 0xC8102E, swSense: 0xD1862C, wallA, wallB, ui: wallB, accent, darkWall,
    ink: darkWall ? '#F3F4F6' : '#1E2025',
  };
}

export const X7_PLUS_COLORS = {
  eclipse: finish('Затмение', 0x25232D, 0x3E3A47, 0x2D3138, 0x464951, 0x51555D, '#2B303B', '#0E1015', '#C8102E'),
  titanium: finish('Титан', 0xAAA6A0, 0xB7ADA0, 0x9C9385, 0x746A5F, 0x878075, '#D7D1C4', '#B4AA98', '#6C523B', false),
  porcelain: finish('Фарфор', 0xE9DFD3, 0xC4BFB6, 0xD2CCC2, 0xA39B91, 0xA9A298, '#F5F0E7', '#D6CFC4', '#6E5B50', false),
  blueberry: finish('Черника', 0x514B8A, 0x595578, 0x393650, 0x68638C, 0x716C92, '#4D486F', '#211E36', '#B0A0F2'),
  fjord: finish('Фьорд', 0x507983, 0x4F7982, 0x31535B, 0x6B969E, 0x6E98A2, '#426F78', '#153237', '#91D6D6'),
  sunset: finish('Закат', 0xAE674F, 0xBD725A, 0x974D3D, 0xD38870, 0xD38A74, '#A44C3E', '#4E201D', '#F6AE8F'),
};
export const X7P_COLORS = X7_PLUS_COLORS;

export const SCREEN_MODES = ['off', 'lock', 'cpix', 'depth', 'switches', 'torch'];
export const TORCH_COLORS = { white: 0xFFFFFF, red: 0xFF2A2A };

// Геометрия, мм — синхронизирована с blender/build_oy0x7plus.py
const W = 83.1, H = 172.5, D = 7.8, HH = H / 2, HD = D / 2;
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
  const c = X7_PLUS_COLORS[st.color] || X7_PLUS_COLORS.eclipse;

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

    // Обои «Объём» — вложенные дуги с освещённой кромкой.
    g.save();
    g.translate(w * .47, h * .64);
    g.rotate(.53);
    for (let i = 0; i < 7; i++) {
      const radius = w * (.67 - .073 * i);
      const gradient = g.createLinearGradient(0, -radius, 0, radius);
      gradient.addColorStop(0, c.darkWall ? '#ffdcc0' : '#fffcf4');
      gradient.addColorStop(.045, c.darkWall ? '#f69977' : '#e5c4a8');
      gradient.addColorStop(.32, c.wallA);
      gradient.addColorStop(.72, c.wallB);
      gradient.addColorStop(.99, c.darkWall ? '#241121' : '#897c79');
      gradient.addColorStop(1, c.wallA);
      g.fillStyle = gradient;
      g.beginPath();
      g.ellipse(0, 0, radius * .62, radius, 0, 0, Math.PI * 2);
      g.fill();
      g.translate(w * .022, w * .045);
      g.rotate(.11);
    }
    g.restore();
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

    // Верхняя зона CPix Plus (позиция соответствует FC_Z = SCR_H/2 - 4.8 мм)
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
      cut ? 'CPIX PLUS · ОБЕСТОЧЕН («ТИШИНА»)' : open ? 'CPIX PLUS · ОКНО ОТКРЫТО' : 'CPIX PLUS · СПЛОШНОЙ ЭКРАН',
      w / 2, h * 0.16,
    );

    g.font = sans(52, 600);
    g.fillStyle = fg;
    g.fillText(cut ? 'Питание снято' : open ? 'Камера 50 Мп' : 'Ноль вырезов.', w / 2, h * 0.24);

    const rows = cut
      ? [
          ['Рубильник 02', '«Тишина» · цепь разомкнута'],
          ['Блок пикселей', 'Заперт магнитом'],
          ['Модуль 50 Мп', 'Обесточен физически'],
          ['Журнал «Веко»', 'Доступ запрещён платой'],
        ]
      : open
        ? [
            ['Привод', 'Магнитный · 0 шестерёнок'],
            ['Подъём', 'Пьезокерамика'],
            ['Питание', 'Подано (активна)'],
            ['Журнал «Веко»', `Запись #${st.vekoCount || 1042} подписана`],
          ]
        : [
            ['Блок пикселей', 'На месте'],
            ['Модуль 50 Мп', 'Обесточен физически'],
            ['Шов матрицы', 'Не виден (ступенька)'],
            ['Индикация', 'Окно закрыто'],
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
    g.fillText('Управление: Tesseract 7 Plus · журнал «Веко»', w / 2, h * 0.89);
    return;
  }

  if (mode === 'depth') {
    g.fillStyle = '#0D1017';
    g.fillRect(0, 0, w, h);
    statusBar(true);
    const paused = st.swSense === -1;
    g.font = mono(21, 500);
    g.fillStyle = '#91A7C7';
    g.fillText('DEPTH X', w / 2, h * 0.16);

    if (!paused) {
      // Перспективная карта из дискретных отсчётов глубины.
      const scene = st.depthScene || 'portrait';
      const portrait = scene === 'portrait';
      const y0 = h * 0.40;
      for (let row = -12; row <= 12; row++) {
        for (let col = -13; col <= 13; col++) {
          const x = col / 13, y = row / 12;
          const curve = portrait
            ? Math.max(0, 1 - (x * x * 2.6 + y * y) * 0.85)
            : Math.max(0, 1 - (Math.abs(x + y * 0.34) * 1.15 + Math.abs(y) * 0.45));
          g.fillStyle = `hsla(${208 - curve * 49}, 68%, ${40 + curve * 39}%, ${0.28 + curve * 0.60})`;
          g.beginPath();
          g.arc(w / 2 + col * 16, y0 + row * 16, 1.8 + curve * 1.7, 0, Math.PI * 2);
          g.fill();
        }
      }
    }

    g.font = sans(45, 600);
    g.fillStyle = '#EBF2FF';
    g.fillText(paused ? 'Питание снято' : 'Карта глубины', w / 2, h * 0.66);
    g.font = mono(19, 500);
    g.fillStyle = '#91A7C7';
    g.fillText(paused ? 'Рубильник «Органы» в положении «Тишина»' : 'LiDAR · дальность до 30 м', w / 2, h * 0.73);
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
    g.fillText('Tesseract 7 Plus · журнал переключений', w / 2, h * 0.67);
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
    g.fillText(red ? 'Красный свет' : on ? 'Белый свет' : 'Верхняя грань', w / 2, h * 0.65);
  }
}

/* ---------- Резервная процедурная модель ---------- */

function buildFallback() {
  const c0 = X7_PLUS_COLORS.eclipse;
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
    DepthGlass: new THREE.MeshPhysicalMaterial({ name: 'DepthGlass', color: 0x171D30, roughness: 0.09, metalness: 0.25, clearcoat: 1 }),
    DepthFacet: new THREE.MeshStandardMaterial({ name: 'DepthFacet', color: 0x474C64, roughness: 0.22, metalness: 0.75 }),
    AntBand: new THREE.MeshStandardMaterial({ name: 'AntBand', color: c0.ant, roughness: 0.55 }),
    Glass: new THREE.MeshPhysicalMaterial({ name: 'Glass', color: 0x040406, roughness: 0.04, clearcoat: 1 }),
    Screen: new THREE.MeshStandardMaterial({ name: 'Screen', color: 0x000000 }),
    TorchGlow: new THREE.MeshStandardMaterial({ name: 'TorchGlow', color: 0xEDEDED, emissive: 0xFFFFFF, emissiveIntensity: 0.3 }),
  };

  const root = new THREE.Group();
  root.name = 'OY0X7Plus';
  const add = (geo, mat, x = 0, y = 0, z = 0, name) => {
    const m = new THREE.Mesh(geo, mats[mat]);
    m.position.set(x * MM, y * MM, z * MM);
    if (name) m.name = name;
    root.add(m);
    return m;
  };

  add(slab(W, H, 12.6, D - 1.24, 0.48, 12), 'Frame', 0, 0, 0, 'Frame');
  add(slab(W - 1.3, H - 1.3, 11.95, 0.62, 0.32, 12), 'Back', 0, 0, -HD + 0.31, 'Back');
  add(slab(W - 1.0, H - 1.0, 12.1, 0.62, 0.28, 12), 'Glass', 0, 0, HD - 0.31, 'Glass');

  // Скруглённый сплошной экран
  const sw = SCR.w * MM, sh = SCR.h * MM, sr = 11.3 * MM;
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

  // CPix Plus lens (скрыта за экраном до активации)
  add(cylZ(1.5, 0.12), 'LensCoat', 0, SCR.h / 2 - 4.8, HD - 0.08, 'CpixLens');

  const cameraY = HH - 16.4;
  const cameraZ = -HD - 1.65;
  const anchor = (name, x, y, z) => {
    const node = new THREE.Object3D();
    node.name = name;
    node.position.set(x * MM, y * MM, z * MM);
    root.add(node);
  };
  add(slab(66.6, 16.8, 8.4, 0.46, 0.22, 16), 'Island', 0, cameraY, -HD - 0.03);
  add(slab(65.4, 15.6, 7.8, 1.65, 0.37, 16), 'Island', 0, cameraY, cameraZ + 0.825, 'Island');
  for (const [x, radius, label] of [[23.8, 5.72, 'LensMain'], [10, 4.72, 'LensWide']]) {
    add(cylZ(radius, 0.34), 'LensChrome', x, cameraY, cameraZ - 0.16);
    add(cylZ(radius - 0.54, 0.26), 'LensBezel', x, cameraY, cameraZ - 0.23);
    add(cylZ(radius - 1.10, 0.23), 'Lens', x, cameraY, cameraZ - 0.27);
    add(cylZ((radius - 1.10) * 0.67, 0.20), 'LensCoat', x, cameraY, cameraZ - 0.31);
    add(cylZ((radius - 1.10) * 0.31, 0.15), 'LensInner', x, cameraY, cameraZ - 0.35);
    anchor(label, x, cameraY, cameraZ - 0.18);
  }
  for (const [w, h, radius, depth, material] of [
    [12.2, 9.0, 2.7, 0.30, 'LensChrome'],
    [11.4, 8.2, 2.35, 0.36, 'LensBezel'],
    [8.9, 5.6, 1.15, 0.40, 'LensRing'],
    [8.5, 5.2, 0.96, 0.44, 'Lens'],
    [6.7, 3.65, 0.75, 0.48, 'LensInner'],
    [4.7, 2.7, 0.56, 0.52, 'LensCoat'],
  ]) add(slab(w, h, radius, 0.12, 0.029, 12), material, -21.6, cameraY, cameraZ - depth);
  anchor('LensPeriscope', -21.6, cameraY, cameraZ - 0.18);

  add(slab(10.2, 10.2, 2.4, 0.20, 0.06, 12), 'LensBezel', -4.8, cameraY, cameraZ);
  for (const radians of [-Math.PI / 4, Math.PI / 4]) {
    add(boxG(8.7, 1.44, 0.13), 'LensRing', -4.8, cameraY, cameraZ - 0.10).rotation.z = radians;
    add(boxG(8.7, 0.92, 0.05), 'DepthFacet', -4.8, cameraY, cameraZ - 0.18).rotation.z = radians;
  }
  add(cylZ(1.62, 0.13), 'LensChrome', -4.8, cameraY, cameraZ - 0.19);
  add(cylZ(1.34, 0.15), 'DepthGlass', -4.8, cameraY, cameraZ - 0.25);
  anchor('LensDepth', -4.8, cameraY, cameraZ - 0.18);
  anchor('CpixAnchor', 0, SCR.h / 2 - 4.8, HD + 0.03);
  add(cylZ(2.25, 0.11), 'LensChrome', 6, cameraY - 12.2, -HD);
  add(cylZ(1.85, 0.11), 'Flash', 6, cameraY - 12.2, -HD - 0.03);
  add(cylZ(0.42, 0.10), 'Dark', -6, cameraY - 12.2, -HD);

  for (const x of [-10.56, 10.56]) {
    const ring = new THREE.RingGeometry(3.55 * MM, 4.27 * MM, 48);
    add(ring, 'Logo', x, -4, -HD - 0.024).rotation.y = Math.PI;
  }
  for (const radians of [-0.94, 0.94]) {
    add(boxG(6.53, 0.73, 0.04), 'Logo', 0, -4, -HD - 0.02).rotation.z = radians;
  }

  for (const [name, top] of [['SwitchNet', 24.5], ['SwitchSense', 44.5]]) {
    const y = HH - top;
    add(slab(2.3, 11.8, 1.1, 0.15, 0.05, 8), 'Dark', -W / 2, y).rotation.y = Math.PI / 2;
    const toggle = add(slab(1.7, 5.0, 0.8, 0.60, 0.12, 8), name, -W / 2 - 0.25, y, 0, name);
    toggle.rotation.y = Math.PI / 2;
    for (const offset of [-1.25, 0, 1.25]) {
      const ridge = new THREE.Mesh(slab(1.13, 0.36, 0.15, 0.12, 0.04, 5), mats[name]);
      ridge.position.set(0, offset * MM, -0.29 * MM);
      toggle.add(ridge);
    }
  }
  for (const x of [-W / 2, W / 2]) {
    for (const y of [-HH + 16, HH - 16]) add(boxG(0.08, 1.2, D - 2.1), 'AntBand', x, y);
  }
  // Правая грань: громкость и питание
  add(boxG(0.5, 21.0, 2.0), 'Frame', W / 2 + 0.2, HH - 34.0, 0);
  add(boxG(0.5, 11.0, 2.0), 'PowerKey', W / 2 + 0.2, HH - 56.0, 0, 'PowerButton');
  // Фонарь сверху и USB-C снизу
  add(boxG(9.4, 0.35, 1.6), 'TorchGlow', 0, HH + 0.1, 0, 'Torch');
  add(slab(8.4, 2.4, 1.2, 0.16, 0.05, 8), 'Dark', 0, -HH, 0).rotation.x = Math.PI / 2;
  for (const direction of [-1, 1]) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const x = side * (19 + i * 1.75);
        add(cylZ(0.37, 0.13, 16), 'Dark', x, direction * HH, 0).rotation.x = Math.PI / 2;
      }
    }
  }
  return root;
}

/* ---------- Описание модели для stage.js ---------- */

export function createOY0X7Plus({ phone, scale, isRunning }) {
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

  const c0 = X7_PLUS_COLORS.eclipse;
  const backMat = new THREE.MeshPhysicalMaterial({
    name: 'Back', color: c0.back, metalness: 0.05, roughness: 0.58, clearcoat: 0.12, clearcoatRoughness: 0.45, envMapIntensity: 0.95,
  });
  const frameMat = new THREE.MeshPhysicalMaterial({
    name: 'Frame', color: c0.frame, metalness: 0.92, roughness: 0.29, envMapIntensity: 1.2,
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
  const depthGlassMat = new THREE.MeshPhysicalMaterial({
    name: 'DepthGlass', color: 0x171D30, metalness: 0.25, roughness: 0.09,
    clearcoat: 1, clearcoatRoughness: 0.04, iridescence: 0.45, envMapIntensity: 1.3,
  });

  let color = 'eclipse';
  const keys = ['back', 'frame', 'island', 'power', 'logo', 'swNet', 'swSense', 'ant'];
  const tgt = Object.fromEntries(keys.map((k) => [k, new THREE.Color(c0[k])]));
  const cur = Object.fromEntries(keys.map((k) => [k, new THREE.Color(c0[k])]));

  function setTargets(name) {
    const c = X7_PLUS_COLORS[name];
    for (const k of keys) tgt[k].setHex(c[k]);
  }

  const screen = { mode: 'lock', swNet: 0, swSense: 0, cpixOpen: false, torch: 0, torchColor: 'white', torchMode: 'Выключен' };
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
    lensMain: null, lensWide: null, lensDepth: null, lensPeriscope: null,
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
          case 'DepthGlass': return depthGlassMat;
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
    parts.lensDepth = root.getObjectByName('LensDepth');
    parts.lensPeriscope = root.getObjectByName('LensPeriscope');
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


    const torch = clamp01(st.torch ?? 0);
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
    url: '/models/oy0x7plus.glb',
    state: { swNet: 0, swSense: 0, cpix: 0, torch: 0, screen: 1 },
    parts,
    setup,
    buildFallback,
    update,
    snap() { stepColors(1); },
    api: {
      setBodyColor(name, instant = false) {
        if (!X7_PLUS_COLORS[name] || name === color) return;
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
