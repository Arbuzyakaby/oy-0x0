/* =========================================================================
   OY 0X7 Essential — описание 3D-модели (весна 2038).
   155,8 × 74,6 × 7,4 мм, 172 г. Плоская рама из переработанного алюминия,
   цельная матовая спинка из минерального композита (без «Шва»), ультранизкая
   вертикальная «пилюля» (0,9 мм) с двумя камерами 50 Мп (база 13,5 мм),
   «Рубильник» слева, кнопка питания с отпечатком справа, фонарь сверху,
   разъём 3,5 мм и USB-C 3.2 снизу.

   Четыре спокойных оттенка и одна спецверсия — «Макет» (некрашеный композит,
   чёрная рама, жёлтая кнопка питания, красный «Рубильник»).
   ========================================================================= */

import * as THREE from 'three';
import { MM, roundRect, slab, boxG, cylZ, makeBeam } from './oy0x0.js';

export const E7_COLORS = {
  chalk: {
    back: 0xEBE8E1, frame: 0xD4D1CA, island: 0xD8D5CE, power: 0xD4D1CA,
    logo: 0xC7C3B9, sw: 0xC8102E, ant: 0xBEBCB5,
    ui: '#18181A', accent: '#C8102E', wallA: '#F3F0E9', wallB: '#E3DED3', ink: '#18181A',
    label: 'Мел',
  },
  slate: {
    back: 0x2B2D31, frame: 0x35383E, island: 0x232529, power: 0x35383E,
    logo: 0x41454D, sw: 0xC8102E, ant: 0x494E57,
    ui: '#2B2D31', accent: '#C8102E', wallA: '#24262B', wallB: '#15171A', ink: '#F2F2EE', darkWall: true,
    label: 'Графит',
  },
  pine: {
    back: 0x475A4B, frame: 0x394A3C, island: 0x344337, power: 0x394A3C,
    logo: 0x5E7463, sw: 0xC8102E, ant: 0x546858,
    ui: '#334937', accent: '#C8102E', wallA: '#3D4F40', wallB: '#263329', ink: '#F1F4EF', darkWall: true,
    label: 'Хвоя',
  },
  clay: {
    back: 0xB5654D, frame: 0x9C5540, island: 0x904C38, power: 0x9C5540,
    logo: 0xCA806A, sw: 0xF3EFE8, ant: 0xB9745F,
    ui: '#8E432C', accent: '#8E432C', wallA: '#BE6E56', wallB: '#954B35', ink: '#FAF6F1', darkWall: true,
    label: 'Глина',
  },
  proto: {
    back: 0xD4D1C9, frame: 0x1E2023, island: 0x1D1F22, power: 0xE6B422,
    logo: 0xA9A69D, sw: 0xC8102E, ant: 0x35383D,
    ui: '#1E2023', accent: '#C89212', wallA: '#DDDAD2', wallB: '#CAC6BC', ink: '#18181A', proto: true,
    label: 'Макет',
  },
};

export const SCREEN_MODES = ['off', 'lock', 'setup', 'switch', 'torch'];
export const TORCH_COLORS = { white: 0xFFFFFF, red: 0xFF2A2A };

// Геометрия, мм — синхронизирована с blender/build_oy0x7e.py
const W = 74.6, H = 155.8, D = 7.4, HH = H / 2, HD = D / 2;
const TOP_Y = HH * MM;
const SCR = { w: W - 3.6, h: H - 3.6 };
const SWITCH_STEP = 0.003; // м: ход «Рубильника» 3 мм

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const pad2 = (n) => String(n).padStart(2, '0');
const sans = (px, wt = 600) => `${wt} ${px}px "Onest", system-ui, sans-serif`;
const mono = (px, wt = 500) => `${wt} ${px}px "JetBrains Mono", ui-monospace, monospace`;

/* ---------- Экран CamelOS 4 Horizon: тихий и чистый ---------- */

export function drawScreen(canvas, mode, st = {}) {
  const g = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const c = E7_COLORS[st.color] || E7_COLORS.chalk;

  g.fillStyle = '#060708';
  g.fillRect(0, 0, w, h);
  if (mode === 'off') return;

  g.textBaseline = 'middle';
  g.textAlign = 'center';

  const statusBar = (dark) => {
    g.font = mono(21, 500);
    g.fillStyle = dark ? 'rgba(245,245,242,.72)' : 'rgba(24,24,26,.65)';
    g.textAlign = 'left';
    g.fillText('CamelOS 4', 44, 58);
    g.textAlign = 'right';
    const net = st.sw === 1 ? 'эфир выкл' : st.sw === -1 ? 'тишина' : '5G';
    g.fillText(`${net} · 84 %`, w - 44, 58);
    g.textAlign = 'center';
  };

  if (mode === 'lock') {
    const bg = g.createLinearGradient(0, 0, w * 0.35, h);
    bg.addColorStop(0, c.wallA);
    bg.addColorStop(1, c.wallB);
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    // Мягкий студийный овал света на обоях — без визуального шума
    const rad = g.createRadialGradient(w * 0.5, h * 0.44, w * 0.04, w * 0.5, h * 0.44, w * 0.56);
    rad.addColorStop(0, c.darkWall ? 'rgba(255,255,255,.10)' : 'rgba(255,255,255,.55)');
    rad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, w, h);

    statusBar(!!c.darkWall);

    const d = new Date();
    g.font = sans(148, 300);
    g.fillStyle = c.ink;
    g.fillText(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`, w / 2, h * 0.24);

    // Тонкий знак ○×○ — как тихое клеймо на бумаге
    g.strokeStyle = c.darkWall ? 'rgba(245,245,242,.22)' : 'rgba(24,24,26,.16)';
    g.lineWidth = 5;
    const cy = h * 0.55, r = w * 0.085;
    g.beginPath(); g.arc(w * 0.34, cy, r, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(w * 0.66, cy, r, 0, Math.PI * 2); g.stroke();
    g.beginPath();
    g.moveTo(w * 0.46, cy - r * 0.58); g.lineTo(w * 0.54, cy + r * 0.58);
    g.moveTo(w * 0.54, cy - r * 0.58); g.lineTo(w * 0.46, cy + r * 0.58);
    g.stroke();

    if (c.proto) {
      g.font = mono(22, 600);
      g.fillStyle = 'rgba(24,24,26,.55)';
      g.fillText('МАКЕТ · 0X7E · 2038', w / 2, h * 0.86);
    } else {
      g.font = mono(21, 500);
      g.fillStyle = c.darkWall ? 'rgba(245,245,242,.48)' : 'rgba(24,24,26,.45)';
      g.fillText('0X7 Essential', w / 2, h * 0.88);
    }
    return;
  }

  if (mode === 'setup') {
    const dark = !!c.darkWall;
    g.fillStyle = dark ? '#111316' : '#F6F4EE';
    g.fillRect(0, 0, w, h);
    statusBar(dark);

    const fg = dark ? '#F4F3EE' : '#18181A';
    const muted = dark ? 'rgba(244,243,238,.56)' : 'rgba(24,24,26,.54)';
    const cardBg = dark ? 'rgba(255,255,255,.06)' : 'rgba(24,24,26,.045)';

    g.font = mono(20, 500);
    g.fillStyle = muted;
    g.fillText('ПЕРВОЕ ВКЛЮЧЕНИЕ · ШАГ 1 ИЗ 1', w / 2, h * 0.16);

    g.font = sans(58, 500);
    g.fillStyle = fg;
    g.fillText('Привет.', w / 2, h * 0.245);

    const rows = [
      ['Язык', 'Русский'],
      ['Аккаунт', 'Не требуется'],
      ['Телеметрия', 'Отсутствует'],
      ['Экран', '1–144 Гц · плоский'],
    ];
    rows.forEach(([k, v], i) => {
      const y0 = h * (0.35 + i * 0.095);
      roundRect(g, 52, y0 - 36, w - 104, 72, 18);
      g.fillStyle = cardBg;
      g.fill();
      g.textAlign = 'left';
      g.font = mono(21, 500);
      g.fillStyle = muted;
      g.fillText(k, 80, y0);
      g.textAlign = 'right';
      g.font = sans(24, 600);
      g.fillStyle = fg;
      g.fillText(v, w - 80, y0);
    });

    g.textAlign = 'center';
    roundRect(g, 88, h * 0.785, w - 176, 82, 41);
    g.fillStyle = dark ? '#F4F3EE' : '#18181A';
    g.fill();
    g.font = sans(28, 600);
    g.fillStyle = dark ? '#111316' : '#F6F4EE';
    g.fillText('Начать работу', w / 2, h * 0.785 + 42);

    g.font = mono(19, 500);
    g.fillStyle = muted;
    g.fillText('CamelOS 4 Horizon · 0 облачных обязательств', w / 2, h * 0.905);
    return;
  }

  if (mode === 'switch') {
    const sw = st.sw ?? 0;
    const dark = sw !== 0;
    g.fillStyle = dark ? '#111214' : c.wallA;
    g.fillRect(0, 0, w, h);
    statusBar(dark || !!c.darkWall);

    const fg = dark ? '#F3F2EE' : c.ink;
    const muted = dark ? 'rgba(243,242,238,.55)' : 'rgba(24,24,26,.55)';
    const badgeColor = sw === -1 ? '#E0323E' : sw === 1 ? '#D69A2D' : '#3E8E5A';

    // Схематичный ползунок
    const tx = w * 0.5, ty = h * 0.36;
    roundRect(g, tx - 26, ty - 76, 52, 152, 26);
    g.fillStyle = dark ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.07)';
    g.fill();
    g.fillStyle = badgeColor;
    g.beginPath();
    g.arc(tx, ty - sw * 44, 18, 0, Math.PI * 2);
    g.fill();

    const title = sw === 1 ? 'Эфир выкл' : sw === -1 ? 'Тишина' : 'Всё включено';
    const subLines = sw === 1
      ? ['Связь, Wi-Fi и GPS', 'обесточены на плате']
      : sw === -1
        ? ['Связь, камеры и микрофоны', 'обесточены на плате']
        : ['Провода замкнуты'];

    g.font = sans(52, 600);
    g.fillStyle = fg;
    g.fillText(title, w / 2, h * 0.55);

    g.font = sans(23, 400);
    g.fillStyle = muted;
    subLines.forEach((line, idx) => g.fillText(line, w / 2, h * (0.625 + idx * 0.036)));

    g.font = mono(20, 500);
    g.fillStyle = muted;
    g.fillText('Аппаратный разрыв · Palladium 7', w / 2, h * 0.88);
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
  const c0 = E7_COLORS.chalk;
  const mats = {
    Back: new THREE.MeshStandardMaterial({ name: 'Back', color: c0.back, roughness: 0.72, metalness: 0 }),
    Frame: new THREE.MeshStandardMaterial({ name: 'Frame', color: c0.frame, roughness: 0.34, metalness: 0.92 }),
    Island: new THREE.MeshStandardMaterial({ name: 'Island', color: c0.island, roughness: 0.28, metalness: 0.88 }),
    PowerKey: new THREE.MeshStandardMaterial({ name: 'PowerKey', color: c0.power, roughness: 0.24, metalness: 0.85 }),
    Switch: new THREE.MeshStandardMaterial({ name: 'Switch', color: c0.sw, roughness: 0.32, metalness: 0.35 }),
    Logo: new THREE.MeshStandardMaterial({ name: 'Logo', color: c0.logo, roughness: 0.42, metalness: 0.25 }),
    Dark: new THREE.MeshStandardMaterial({ name: 'Dark', color: 0x0B0C0E, roughness: 0.6 }),
    Flash: new THREE.MeshStandardMaterial({ name: 'Flash', color: 0xF5EFE0, roughness: 0.25 }),
    LensChrome: new THREE.MeshStandardMaterial({ name: 'LensChrome', color: 0xD2D6DC, roughness: 0.14, metalness: 0.98 }),
    LensBezel: new THREE.MeshStandardMaterial({ name: 'LensBezel', color: 0x1E2128, roughness: 0.36, metalness: 0.45 }),
    LensRing: new THREE.MeshStandardMaterial({ name: 'LensRing', color: 0x767E8D, roughness: 0.22, metalness: 0.94 }),
    Lens: new THREE.MeshPhysicalMaterial({ name: 'Lens', color: 0x05070B, roughness: 0.03, clearcoat: 1 }),
    LensCoat: new THREE.MeshPhysicalMaterial({ name: 'LensCoat', color: 0x223886, roughness: 0.06, metalness: 0.52, clearcoat: 1, iridescence: 0.85, iridescenceIOR: 1.55 }),
    LensInner: new THREE.MeshPhysicalMaterial({ name: 'LensInner', color: 0x0C1A3D, roughness: 0.05, metalness: 0.68, clearcoat: 1 }),
    LensCore: new THREE.MeshPhysicalMaterial({ name: 'LensCore', color: 0x355CA8, roughness: 0.04, metalness: 0.72, clearcoat: 1 }),
    Glass: new THREE.MeshPhysicalMaterial({ name: 'Glass', color: 0x040406, roughness: 0.05, clearcoat: 1 }),
    Screen: new THREE.MeshStandardMaterial({ name: 'Screen', color: 0x000000 }),
    TorchGlow: new THREE.MeshStandardMaterial({ name: 'TorchGlow', color: 0xEDEDED, emissive: 0xFFFFFF, emissiveIntensity: 0.3 }),
  };

  const root = new THREE.Group();
  root.name = 'OY0X7E';
  const add = (geo, mat, x = 0, y = 0, z = 0, name) => {
    const m = new THREE.Mesh(geo, mats[mat]);
    m.position.set(x * MM, y * MM, z * MM);
    if (name) m.name = name;
    root.add(m);
    return m;
  };

  add(slab(W, H, 11.8, D - 1.3, 0.5, 12), 'Frame', 0, 0, 0, 'Frame');
  add(slab(W - 1.4, H - 1.4, 11.1, 0.65, 0.35, 12), 'Back', 0, 0, -HD + 0.32, 'Back');
  add(slab(W - 1.1, H - 1.1, 11.2, 0.65, 0.3, 12), 'Glass', 0, 0, HD - 0.32, 'Glass');

  // Скруглённый экран для резервной модели
  const sw = SCR.w * MM, sh = SCR.h * MM, sr = 10 * MM;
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
  add(scr, 'Screen', 0, 0, HD + 0.02, 'Screen');

  const px = W / 2 - 6.4 - 6.3, pz = HH - 6.4 - 13.6;
  add(slab(12.6, 27.2, 6.3, 0.9, 0.3, 12), 'Island', px, pz, -HD - 0.45, 'Island');
  for (const [dz, lname] of [[6.75, 'LensMain'], [-6.75, 'LensTele']]) {
    add(cylZ(4.95, 0.32), 'LensChrome', px, pz + dz, -HD - 0.98);
    add(cylZ(4.25, 0.34), 'LensBezel', px, pz + dz, -HD - 0.99);
    add(cylZ(3.6, 0.36), 'Lens', px, pz + dz, -HD - 1.00);
    add(cylZ(2.55, 0.38), 'LensChrome', px, pz + dz, -HD - 1.01);
    add(cylZ(2.35, 0.40), 'LensCoat', px, pz + dz, -HD - 1.02);
    add(cylZ(1.3, 0.42), 'LensRing', px, pz + dz, -HD - 1.03);
    add(cylZ(1.15, 0.44), 'LensInner', px, pz + dz, -HD - 1.04);
    add(cylZ(0.45, 0.46), 'LensCore', px, pz + dz, -HD - 1.05);
    const anchor = new THREE.Object3D();
    anchor.name = lname;
    anchor.position.set(px * MM, (pz + dz) * MM, (-HD - 1.06) * MM);
    root.add(anchor);
  }
  // Вспышка и знак ○×○
  add(cylZ(2.0, 0.15), 'Flash', px - 10.7, pz + 6.75, -HD - 0.05);
  for (const lx of [-11, 11]) add(new THREE.RingGeometry(3.5 * MM, 4.4 * MM, 32), 'Logo', lx, 4, -HD - 0.05).rotation.y = Math.PI;
  // Кнопки на гранях
  add(boxG(0.55, 12.6, 2.0), 'PowerKey', W / 2 + 0.2, HH - 49, 0, 'PowerButton');
  add(boxG(0.6, 5.2, 1.8), 'Switch', -W / 2 - 0.25, HH - 29, 0, 'Switch');
  add(boxG(0.5, 7.8, 2.0), 'Frame', -W / 2 - 0.2, HH - 45, 0);
  add(boxG(0.5, 7.8, 2.0), 'Frame', -W / 2 - 0.2, HH - 57.5, 0);
  // Верхняя грань: фонарь; нижняя: USB-C и 3,5 мм
  add(boxG(9.4, 0.35, 1.6), 'TorchGlow', 0, HH + 0.1, 0, 'Torch');
  add(boxG(8.4, 0.3, 2.4), 'Dark', 0, -HH - 0.05, 0);
  const jackRing = add(cylZ(2.1, 0.25), 'LensChrome', -14.8, -HH - 0.04, 0);
  jackRing.rotation.x = Math.PI / 2;
  const jackHole = add(cylZ(1.7, 0.3), 'Dark', -14.8, -HH - 0.06, 0);
  jackHole.rotation.x = Math.PI / 2;
  return root;
}

/* ---------- Описание модели для stage.js ---------- */

export function createOY0X7E({ phone, scale, isRunning }) {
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
    name: 'Screen', color: 0x000000, roughness: 0.18, metalness: 0,
    emissive: 0xffffff, emissiveMap: scrTex, emissiveIntensity: 1,
  });
  screenMat.toneMapped = false;
  screenMat.polygonOffset = true;
  screenMat.polygonOffsetFactor = -2;
  screenMat.polygonOffsetUnits = -8;

  const c0 = E7_COLORS.chalk;
  const backMat = new THREE.MeshPhysicalMaterial({
    name: 'Back', color: c0.back, metalness: 0.0, roughness: 0.72, clearcoat: 0.04, clearcoatRoughness: 0.65, envMapIntensity: 0.85,
  });
  const frameMat = new THREE.MeshPhysicalMaterial({
    name: 'Frame', color: c0.frame, metalness: 0.92, roughness: 0.34, envMapIntensity: 1.15,
  });
  const islandMat = new THREE.MeshPhysicalMaterial({
    name: 'Island', color: c0.island, metalness: 0.88, roughness: 0.28, envMapIntensity: 1.2,
  });
  const powerMat = new THREE.MeshStandardMaterial({
    name: 'PowerKey', color: c0.power, metalness: 0.85, roughness: 0.24, envMapIntensity: 1.2,
  });
  const logoMat = new THREE.MeshStandardMaterial({
    name: 'Logo', color: c0.logo, metalness: 0.25, roughness: 0.42, envMapIntensity: 1.1,
  });
  const switchMat = new THREE.MeshStandardMaterial({
    name: 'Switch', color: c0.sw, metalness: 0.35, roughness: 0.32,
  });
  const antMat = new THREE.MeshStandardMaterial({
    name: 'AntBand', color: c0.ant, metalness: 0.0, roughness: 0.55,
  });

  let color = 'chalk';
  const keys = ['back', 'frame', 'island', 'power', 'logo', 'sw', 'ant'];
  const tgt = Object.fromEntries(keys.map((k) => [k, new THREE.Color(c0[k])]));
  const cur = Object.fromEntries(keys.map((k) => [k, new THREE.Color(c0[k])]));
  let tgtPowerMetal = 0.85;
  let curPowerMetal = 0.85;

  function setTargets(name) {
    const c = E7_COLORS[name];
    for (const k of keys) tgt[k].setHex(c[k]);
    tgtPowerMetal = c.proto ? 0.28 : 0.85;
  }

  const screen = { mode: 'lock', sw: 0, torch: 0, torchColor: 'white', torchMode: 'Выключен' };
  let lastDraw = 0;
  function redraw(now = performance.now()) {
    drawScreen(scrCanvas, screen.mode, { ...screen, color, now });
    scrTex.needsUpdate = true;
    lastDraw = now;
  }
  redraw();

  const parts = { sw: null, swBase: 0, torchMat: null, lensMain: null, lensTele: null };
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
          case 'Switch': return switchMat;
          case 'AntBand': return antMat;
          case 'Screen': return screenMat;
          case 'Lens': return lensMat;
          case 'LensBezel': return lensBezelMat;
          case 'LensRing': return lensRingMat;
          case 'LensChrome': return lensChromeMat;
          case 'LensCoat': return lensCoatMat;
          case 'LensInner': return lensInnerMat;
          case 'LensCore': return lensCoreMat;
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
    parts.sw = root.getObjectByName('Switch');
    parts.swBase = parts.sw?.position.y ?? 0;
    parts.lensMain = root.getObjectByName('LensMain');
    parts.lensTele = root.getObjectByName('LensTele');
    stepColors(1);
  }

  function stepColors(k) {
    for (const key of keys) cur[key].lerp(tgt[key], k);
    curPowerMetal += (tgtPowerMetal - curPowerMetal) * k;
    torchCur.lerp(torchTarget, k);

    backMat.color.copy(cur.back);
    frameMat.color.copy(cur.frame);
    islandMat.color.copy(cur.island);
    powerMat.color.copy(cur.power);
    powerMat.metalness = curPowerMetal;
    logoMat.color.copy(cur.logo);
    switchMat.color.copy(cur.sw);
    antMat.color.copy(cur.ant);
  }

  function update(st, dt, { reduced }) {
    const now = performance.now();
    stepColors(reduced ? 1 : 1 - Math.exp(-dt * 6.5));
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
    if (st.screen > 0.02 && now - lastDraw > 1000) redraw(now);
  }

  return {
    url: '/models/oy0x7e.glb',
    state: { sw: 0, torch: 0, screen: 1 },
    parts,
    setup,
    buildFallback,
    update,
    snap() { stepColors(1); },
    api: {
      setBodyColor(name, instant = false) {
        if (!E7_COLORS[name] || name === color) return;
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
