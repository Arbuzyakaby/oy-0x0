/* =========================================================================
   OY 0X6 Texas — описание 3D-модели: умные очки. Оправа из ацетата
   (blender/build_oy0x6texas.py): трапециевидные линзы, «○X○» поперёк лица —
   два SignalBeam на крыльях и титановый «X» на мостике с камерой и огоньками
   HonestLight. Дужки складываются (fold 0…1), на левой — Kill Switch
   (sw: −1 Air · 0 On · 1 Silent). Стёкла ShadeGlass темнеют (shade 0…1),
   экран волновода рисуется на canvas и виден только изнутри (hud).
   По дужкам бежит жидкий металл FlowTrace (flow), солнечные полосы ловят
   свет (solar). Процедурная резервная модель.
   ========================================================================= */

import * as THREE from 'three';
import { MM, roundRect, makeBeam } from './oy0x0.js';

// frame — ацетат; ui — акцент на странице и экране
export const TX_COLORS = {
  dune: { frame: 0xC29F70, ui: '#E0A646', label: 'Бархан' },
  canyon: { frame: 0x8A3A22, ui: '#F0703F', label: 'Каньон' },
  sage: { frame: 0x7C8A6C, ui: '#A8C78A', label: 'Шалфей' },
  cotton: { frame: 0xE8E2D4, ui: '#D7A25A', label: 'Хлопок' },
  midnight: { frame: 0x1B1C20, ui: '#8FA8D8', label: 'Полночь' },
};
export const HUD_MODES = ['off', 'home', 'lens', 'retina', 'guest', 'panic', 'panorama', 'space', 'sun', 'honest'];
export const BEAM_COLORS = { white: 0xFFFFFF, red: 0xFF2A2A };

// Геометрия, мм — как в blender/build_oy0x6texas.py (Blender: x, y — вглубь, z — вверх)
const WRAP = 7.0;
const wrap = (x) => WRAP * (x / 72) ** 2;
export const TX_DIMS = {
  HX: 67.6, HZ: 14.4, HY: 5.2 + 1.2 + wrap(67.6), // ось петли
  LED: { x: 65.6, z: 15.8, y: wrap(65.6) - 0.3 },  // SignalBeam
  CAM: { x: 0, z: 7.4, y: -0.5 },                  // камера в перекрестье «X»
  HON: { x: 4.3, z: 7.4 + 6.2 * (4.3 / 8.4), y: 1.6 }, // огоньки HonestLight, z вперёд
  WIDTH: 143.6,
};
const SWITCH_STEP = 0.003; // м: ход Kill Switch между положениями
const FOLD_R = Math.PI / 2;
const FOLD_L = Math.PI / 2 - 0.07; // левая ложится поверх правой

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const pad2 = (n) => String(n).padStart(2, '0');
const sans = (px, wt = 700) => `${wt} ${px}px "Onest", system-ui, sans-serif`;
const mono = (px, wt = 600) => `${wt} ${px}px "JetBrains Mono", ui-monospace, monospace`;

/* ---------- Экран волновода: виден только тому, кто надел очки ---------- */

export function drawHud(canvas, mode, st = {}) {
  const g = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const now = st.now ?? performance.now();
  const t = now / 1000;
  const ui = st.ui || '#E0A646';
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  if (mode === 'off') return;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const cx = w / 2, cy = h / 2;
  const line = (text, y, font, color = 'rgba(255,255,255,.9)') => { g.font = font; g.fillStyle = color; g.fillText(text, cx, y); };
  // строка состояния CamelOS 4 Horizon
  g.font = mono(15, 600);
  g.fillStyle = 'rgba(255,255,255,.55)';
  const d = new Date(now);
  g.fillText(`${pad2(d.getHours())}:${pad2(d.getMinutes())} · ${st.sw === -1 ? 'AIR' : st.sw === 1 ? 'SILENT' : 'FM4 · 5G'} · ${Math.round(st.pct ?? 82)}%`, cx, h * 0.2);

  if (mode === 'home') {
    line('Nomad', cy - 26, sans(30, 700), ui);
    line('Скажите, что нужно', cy + 8, sans(18, 500));
    line('видит, только когда попросите', cy + 34, mono(13, 600), 'rgba(255,255,255,.45)');
    return;
  }
  if (mode === 'lens') {
    const d2 = st.diopter ?? 0;
    line('FluidLens', cy - 34, sans(28, 700), ui);
    line(`${d2 > 0 ? '+' : d2 < 0 ? '−' : ''}${Math.abs(d2).toFixed(2).replace('.', ',')} D`, cy + 2, sans(34, 300));
    line(st.locked ? 'подстроено под вас' : 'ищу фокус…', cy + 36, mono(14, 600), 'rgba(255,255,255,.55)');
    return;
  }
  if (mode === 'retina' || mode === 'guest' || mode === 'panic') {
    const ok = mode === 'retina';
    const r = Math.min(w, h) * 0.17;
    g.strokeStyle = mode === 'guest' ? '#FF5A4E' : ui;
    g.lineWidth = 4;
    g.beginPath(); g.arc(cx, cy - 8, r, 0, Math.PI * 2); g.stroke();
    const sweep = (t * 1.6) % 1;
    g.globalAlpha = 0.6;
    g.beginPath(); g.arc(cx, cy - 8, r * sweep, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 1;
    line(ok ? 'RetinaKey · открыто' : mode === 'guest' ? 'Guest Eye · пусто' : 'Panic Glance', cy + r + 24, sans(18, 700));
    return;
  }
  if (mode === 'panorama') {
    // восемь экранов полукругом
    const n = st.count ?? 4;
    for (let i = 0; i < n; i++) {
      const a = (i - (n - 1) / 2) * 0.34;
      const x = cx + Math.sin(a) * w * 0.3, y = cy + (Math.abs(a) * 22) - 4;
      const ww = 64 * Math.cos(a), hh = 40;
      roundRect(g, x - ww / 2, y - hh / 2, ww, hh, 6);
      g.fillStyle = i === 0 ? ui : 'rgba(255,255,255,.18)';
      g.fill();
    }
    line(`Panorama · ${n} из 8`, cy + 62, mono(15, 700));
    return;
  }
  if (mode === 'space') {
    line('GP35 Vita', cy - 26, sans(28, 700), ui);
    line('412 дней на орбите', cy + 8, sans(17, 500));
    line('TripleCheck · 3 из 3', cy + 34, mono(13, 600), 'rgba(255,255,255,.5)');
    return;
  }
  if (mode === 'sun') {
    line(`☀ ${Math.round((st.sun ?? 0) * 100)} %`, cy - 20, sans(30, 600), ui);
    line(`ShadeGlass · ${Math.round(st.tint ?? 0)} %`, cy + 16, mono(15, 700));
    return;
  }
  if (mode === 'honest') {
    const rec = st.rec;
    g.fillStyle = rec ? '#FF2A2A' : 'rgba(255,255,255,.25)';
    g.beginPath(); g.arc(cx, cy - 18, 12, 0, Math.PI * 2); g.fill();
    line(rec ? 'Камера снимает' : st.sw === 1 ? 'Камера обесточена' : 'Камера не снимает', cy + 16, sans(18, 700));
    return;
  }
}

/* ---------- Текстуры: солнечные ячейки и жидкий металл ---------- */

function solarTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 64);
  bg.addColorStop(0, '#1D2A4A'); bg.addColorStop(0.5, '#0F1830'); bg.addColorStop(1, '#1A2442');
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 64);
  g.strokeStyle = 'rgba(190,205,235,.35)';
  g.lineWidth = 1.5;
  for (let x = 0; x <= 256; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke(); }
  g.strokeStyle = 'rgba(190,205,235,.18)';
  g.lineWidth = 1;
  for (let x = 8; x < 256; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke(); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}
function flowTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 8;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 256, 0);
  grd.addColorStop(0, 'rgba(0,0,0,1)');
  grd.addColorStop(0.42, 'rgba(0,0,0,1)');
  grd.addColorStop(0.5, 'rgba(255,255,255,1)');
  grd.addColorStop(0.56, 'rgba(120,120,120,1)');
  grd.addColorStop(0.7, 'rgba(0,0,0,1)');
  grd.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 8);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
// UV по положению вдоль дужки: в glTF дужка идёт в −Z, высота — Y
function uvAlongTemple(geo, lenM, hM) {
  const p = geo.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = -p.getZ(i) / lenM;
    uv[i * 2 + 1] = p.getY(i) / hM + 0.5;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/* ---------- Процедурная модель (если GLB не загрузился) ---------- */

function lensPath(side, grow = 0) {
  const s = new THREE.Path();
  const cx = 35 * side, cz = -2;
  const pts = [[-24, 17], [25.4, 18.4], [21.5, -19], [-17, -21.5]].map(([x, z]) => [cx + side * x * (1 + grow), cz + z * (1 + grow)]);
  s.moveTo(...pts[0]);
  s.lineTo(...pts[1]);
  s.quadraticCurveTo(pts[2][0] + side * 3, pts[2][1] + 2, pts[2][0] - side * 6, pts[2][1] - 1);
  s.lineTo(pts[3][0] + side * 4, pts[3][1]);
  s.quadraticCurveTo(pts[3][0], pts[3][1], pts[0][0], pts[0][1] - 4);
  s.closePath();
  return s;
}
function buildFallback() {
  const mat = (name, color, o = {}) => new THREE.MeshPhysicalMaterial({ name, color, roughness: 0.3, ...o });
  const frameM = mat('Frame', TX_COLORS.dune.frame, { clearcoat: 1 });
  const lensM = mat('Lens', 0x2A2A26, { transparent: true, opacity: 0.6 });
  const tiM = mat('Titanium', 0xB9B4AA, { metalness: 1, roughness: 0.18 });
  const ledM = mat('BeamLED', 0xE9E6DE);
  const honM = mat('Honest', 0x3A0A0C);
  const root = new THREE.Group();
  root.name = 'OY0X6Texas';
  const front = new THREE.Group();
  front.name = 'Front';
  root.add(front);

  const shape = new THREE.Shape();
  const half = [[0, 19.8], [34, 21.6], [64, 21.4], [71.8, 17.6], [69.4, 8.4], [63.8, -6], [55.6, -23.4], [32, -27], [15.4, -22.6], [9.6, -8], [0, -2.8]];
  const all = [...half, ...half.slice(1, -1).reverse().map(([x, z]) => [-x, z])];
  shape.moveTo(all[0][0], all[0][1]);
  shape.splineThru(all.slice(1).map(([x, z]) => new THREE.Vector2(x, z)));
  shape.closePath();
  shape.holes.push(lensPath(1), lensPath(-1));
  const fg = new THREE.ExtrudeGeometry(shape, { depth: 5.2, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.8, bevelSegments: 3, curveSegments: 24 });
  fg.scale(MM, MM, MM);
  fg.translate(0, 0, -5.2 * MM);
  front.add(new THREE.Mesh(fg, frameM));
  for (const side of [1, -1]) {
    const ls = new THREE.Shape(lensPath(side).getPoints(24));
    const lg = new THREE.ShapeGeometry(ls);
    lg.scale(MM, MM, MM);
    lg.translate(0, 0, -2.4 * MM);
    const lens = new THREE.Mesh(lg, lensM);
    lens.name = side > 0 ? 'LensR' : 'LensL';
    front.add(lens);
    const led = new THREE.Mesh(new THREE.CylinderGeometry(1.7 * MM, 1.7 * MM, 1 * MM, 24).rotateX(Math.PI / 2), ledM);
    led.position.set(side * 65.6 * MM, 15.8 * MM, 0.4 * MM);
    front.add(led);
    const hon = new THREE.Mesh(new THREE.SphereGeometry(0.7 * MM, 12, 8), honM);
    hon.position.set(side * 4.3 * MM, 10.6 * MM, 0.8 * MM);
    front.add(hon);
  }
  for (const a of [0.64, -0.64]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(21 * MM, 2.2 * MM, 1.4 * MM), tiM);
    bar.position.set(0, 7.4 * MM, 0.3 * MM);
    bar.rotation.z = a;
    front.add(bar);
  }
  const { HX, HY, HZ } = TX_DIMS;
  for (const side of [1, -1]) {
    const pivot = new THREE.Group();
    pivot.name = side > 0 ? 'TempleR' : 'TempleL';
    pivot.position.set(side * HX * MM, HZ * MM, -HY * MM);
    const ts = new THREE.Shape();
    ts.moveTo(0, 5); ts.lineTo(-104, 1.6); ts.quadraticCurveTo(-130, 0, -138, -30); ts.lineTo(-142, -28);
    ts.quadraticCurveTo(-128, -4, -104, -4.4); ts.lineTo(0, -5.2); ts.closePath();
    const tg = new THREE.ExtrudeGeometry(ts, { depth: 3.4, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelSegments: 2 });
    tg.translate(0, 0, -1.7);
    tg.rotateY(Math.PI / 2);
    tg.scale(MM, MM, MM);
    pivot.add(new THREE.Mesh(tg, frameM));
    if (side < 0) {
      const sw = new THREE.Group();
      sw.name = 'KillSwitch';
      sw.position.set(0, 5.6 * MM, -24 * MM);
      sw.add(new THREE.Mesh(new THREE.BoxGeometry(2.4 * MM, 1.1 * MM, 3.6 * MM), mat('Switch', 0xE8E4DA, { metalness: 0.9 })));
      pivot.add(sw);
    }
    root.add(pivot);
  }
  return root;
}

/* ---------- Описание модели для сцены ---------- */

export function createOY0X6Texas({ phone, scale, isRunning }) {
  // SignalBeam: два луча вперёд с крыльев оправы
  const beams = [1, -1].map((side) => {
    const b = makeBeam();
    b.beam.rotation.x = Math.PI / 2;
    b.beam.scale.setScalar(0.42);
    const { LED } = TX_DIMS;
    const p = new THREE.Vector3(side * LED.x * MM * scale, LED.z * MM * scale, -LED.y * MM * scale + 0.012);
    b.beam.position.copy(p);
    b.glow.position.copy(p).add(new THREE.Vector3(0, 0, 0.02));
    b.glow.scale.set(0.3, 0.3, 1);
    phone.add(b.beam, b.glow);
    return b;
  });

  // HonestLight: два красных огонька на верхних плечах «X» — с ореолом, чтобы их было видно издалека
  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.25, 'rgba(255,255,255,.55)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const honestGlows = [1, -1].map((side) => {
    const m = new THREE.SpriteMaterial({ map: glowTex, color: 0xFF2A2A, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    m.toneMapped = false;
    const sp = new THREE.Sprite(m);
    const { HON } = TX_DIMS;
    sp.position.set(side * HON.x * MM * scale, HON.z * MM * scale, HON.y * MM * scale);
    sp.scale.setScalar(0.07);
    sp.renderOrder = 3;
    sp.visible = false;
    phone.add(sp);
    return sp;
  });

  const hudCanvas = document.createElement('canvas');
  hudCanvas.width = hudCanvas.height = 512;
  const hudTex = new THREE.CanvasTexture(hudCanvas);
  hudTex.colorSpace = THREE.SRGBColorSpace;
  hudTex.flipY = false;
  // изнутри ось X смотрит в другую сторону: отражаем, чтобы надевший читал слева направо
  hudTex.wrapS = THREE.RepeatWrapping;
  hudTex.repeat.x = -1;
  hudTex.offset.x = 1;
  const hudMat = new THREE.MeshStandardMaterial({ name: 'Hud', color: 0x000000, emissive: 0xffffff, emissiveMap: hudTex, emissiveIntensity: 1, transparent: true, opacity: 0.92, roughness: 0.3 });
  hudMat.toneMapped = false;

  const c0 = TX_COLORS.dune;
  const frameMat = new THREE.MeshPhysicalMaterial({ name: 'Frame', color: c0.frame, roughness: 0.26, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.25, sheenRoughness: 0.5, envMapIntensity: 1.0 });
  const lensMat = new THREE.MeshPhysicalMaterial({ name: 'Lens', color: 0x2B2419, roughness: 0.04, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.35, depthWrite: false, envMapIntensity: 1.4 });
  const solarTex = solarTexture();
  solarTex.repeat.set(1, 1);
  const solarMat = new THREE.MeshPhysicalMaterial({ name: 'Solar', color: 0xffffff, map: solarTex, roughness: 0.16, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.3, emissive: 0x3A4E86, emissiveIntensity: 0 });
  const flowTex = flowTexture();
  const flowMat = new THREE.MeshStandardMaterial({ name: 'Flow', color: 0xC8CCD2, metalness: 1, roughness: 0.12, emissive: 0xBFE3FF, emissiveMap: flowTex, emissiveIntensity: 0 });
  const honestMat = new THREE.MeshStandardMaterial({ name: 'Honest', color: 0x3A0A0C, roughness: 0.3, emissive: 0xFF2A2A, emissiveIntensity: 0 });
  honestMat.toneMapped = false;
  const ledMat = new THREE.MeshStandardMaterial({ name: 'BeamLED', color: 0xE9E6DE, roughness: 0.25, emissive: 0xffffff, emissiveIntensity: 0.15 });
  ledMat.toneMapped = false;
  const camMat = new THREE.MeshPhysicalMaterial({ name: 'CamGlass', color: 0x0B0D12, roughness: 0.04, metalness: 0.4, clearcoat: 1, envMapIntensity: 1.6 });
  const irMat = new THREE.MeshStandardMaterial({ name: 'IR', color: 0x1A0A0C, roughness: 0.2, emissive: 0x8A1020, emissiveIntensity: 0 });

  let color = 'dune';
  const tgtFrame = new THREE.Color(c0.frame);
  const curFrame = new THREE.Color(c0.frame);
  const beamTarget = new THREE.Color(0xffffff);
  const beamCur = new THREE.Color(0xffffff);
  const camOpen = new THREE.Color(0x0B0D12);
  const camShut = new THREE.Color(0x2A2620);

  const hud = { mode: 'home' };
  let lastDraw = 0;
  function redraw(now = performance.now()) {
    drawHud(hudCanvas, hud.mode, { ...hud, now, ui: TX_COLORS[color].ui });
    hudTex.needsUpdate = true;
    lastDraw = now;
  }
  redraw();

  const parts = { templeL: null, templeR: null, sw: null, swBase: 0 };

  function setup(root) {
    root.traverse((o) => {
      if (!o.isMesh) return;
      const pick = (m) => {
        switch (m?.name) {
          case 'Frame': return frameMat;
          case 'Lens': return lensMat;
          case 'Hud': return hudMat;
          case 'Solar': return solarMat;
          case 'Flow': return flowMat;
          case 'Honest': return honestMat;
          case 'BeamLED': return ledMat;
          case 'CamGlass': return camMat;
          case 'IR': return irMat;
          case 'Titanium': m.metalness = 1; m.roughness = 0.16; m.envMapIntensity = 1.4; return m;
          case 'Contact': m.metalness = 1; m.roughness = 0.2; return m;
          default: return m;
        }
      };
      const list = Array.isArray(o.material) ? o.material : [o.material];
      const names = list.map((m) => m?.name);
      o.material = Array.isArray(o.material) ? o.material.map(pick) : pick(o.material);
      // UV для ячеек и канала — по длине дужки
      if (names.includes('Solar')) { uvAlongTemple(o.geometry, 0.016, 0.004); }
      if (names.includes('Flow')) { uvAlongTemple(o.geometry, 0.13, 0.002); }
      if (names.includes('Lens') || names.includes('Hud')) o.renderOrder = 2;
    });
    parts.templeL = root.getObjectByName('TempleL');
    parts.templeR = root.getObjectByName('TempleR');
    parts.sw = root.getObjectByName('KillSwitch');
    parts.swBase = parts.sw?.position.z ?? 0;
    stepColors(1);
  }

  function stepColors(k) {
    curFrame.lerp(tgtFrame, k);
    frameMat.color.copy(curFrame);
    // светлый ацетат — чуть матовее, тёмный — глубже лак
    frameMat.sheenColor?.copy(curFrame).lerp(new THREE.Color(0xffffff), 0.3);
    beamCur.lerp(beamTarget, k);
  }

  let flowT = 0;
  function update(st, dt, { reduced }) {
    const now = performance.now();
    stepColors(reduced ? 1 : 1 - Math.exp(-dt * 6));
    const fold = clamp01(st.fold);
    if (parts.templeR) parts.templeR.rotation.y = fold * FOLD_R;
    if (parts.templeL) parts.templeL.rotation.y = -fold * FOLD_L;
    if (parts.sw) parts.sw.position.z = parts.swBase + SWITCH_STEP * Math.max(-1, Math.min(1, st.sw));

    // ShadeGlass: 90 % пропускания → 3 %
    const shade = clamp01(st.shade);
    lensMat.opacity = 0.22 + 0.76 * shade;
    lensMat.color.setRGB(0.17 - 0.14 * shade, 0.14 - 0.12 * shade, 0.1 - 0.09 * shade);

    const hk = clamp01(st.honest) * (reduced ? 1 : 0.85 + 0.15 * Math.sin(now / 160));
    honestMat.emissiveIntensity = hk * 3.2;
    for (const sp of honestGlows) { sp.material.opacity = hk; sp.visible = hk > 0.01; }
    camMat.color.copy(camOpen).lerp(camShut, clamp01(st.cam));
    irMat.emissiveIntensity = clamp01(st.ir) * (0.6 + 0.4 * Math.sin(now / 90));

    const beam = clamp01(st.beam);
    for (const b of beams) {
      b.beamMat.uniforms.uIntensity.value = beam;
      b.beamMat.uniforms.uColor.value.copy(beamCur);
      b.beam.visible = beam > 0.002;
      b.glow.material.opacity = beam;
      b.glow.material.color.copy(beamCur);
      b.glow.visible = beam > 0.002;
    }
    ledMat.emissive.copy(beamCur);
    ledMat.emissiveIntensity = 0.15 + beam * 6;

    // FlowTrace: капля бежит по каналу от петли к ячейке
    const flow = clamp01(st.flow);
    if (!reduced) flowT += dt * 0.45;
    flowTex.offset.x = -(flowT % 1);
    flowMat.emissiveIntensity = flow * 2.2;

    solarMat.emissiveIntensity = clamp01(st.solar) * 0.55;

    hudMat.emissiveIntensity = clamp01(st.hud);
    const fast = hud.mode === 'retina' || hud.mode === 'guest' || hud.mode === 'panic' || hud.mode === 'honest';
    if (st.hud > 0.02 && now - lastDraw > (fast && !reduced ? 80 : 1000)) redraw(now);
  }

  return {
    url: '/models/oy0x6texas.glb',
    state: { fold: 0, shade: 0.3, honest: 0, cam: 0, beam: 0, flow: 0, solar: 0, hud: 0, ir: 0, sw: 0 },
    parts,
    setup,
    buildFallback,
    update,
    snap() { stepColors(1); },
    api: {
      setBodyColor(name, instant = false) {
        if (!TX_COLORS[name]) return;
        color = name;
        tgtFrame.setHex(TX_COLORS[name].frame);
        if (instant || !isRunning()) stepColors(1);
        redraw();
      },
      setBeamColor(name, instant = false) {
        beamTarget.setHex(BEAM_COLORS[name] || BEAM_COLORS.white);
        if (instant || !isRunning()) beamCur.copy(beamTarget);
      },
      setScreen(mode, extra = {}) {
        hud.mode = HUD_MODES.includes(mode) ? mode : 'home';
        Object.assign(hud, extra);
        redraw();
      },
      redrawScreen() { redraw(); },
    },
  };
}
