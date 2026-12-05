/* =========================================================================
   OY 0X010 — описание 3D-модели к десятилетию OY. Снаружи это OY 0X0:
   те же габариты, шторка, три ползунка, фонарь и пара камер с «X»,
   поэтому механика и позы — как у 0X0. Модель новая и подробнее
   (blender/build_oy0x010.py): скруглённая рамка с полированной дугой,
   линии антенн, объективы с просветлением, двухцветная вспышка.
   Под открытой шторкой — гравировка «2027 · 2037»: видна, когда шторка закрыта.
   Фонарь умеет SOS, экран — CamelOS 4 Horizon, внутри — GP40 и Tesseract 7.
   ========================================================================= */

import * as THREE from 'three';
import { MM, roundRect, boxG, labelTexture, drawChip, makeBeam, buildFallbackModel } from './oy0x0.js';

// Цвета — те же, что у 0X0 в 2027-м; antenna — полимер линий антенн, chamfer — полированная дуга рамки
export const BODY_COLORS = {
  red: {
    body: 0xB3202A, frame: 0xC8343E, chamfer: 0xE0525B, shutter: 0xB3202A, antenna: 0x6E141B,
    bodyMetal: 0.72, bodyRough: 0.42, frameMetal: 0.95, frameRough: 0.22,
    accent: '#FF6B73',
  },
  ice: {
    body: 0xDCE6EC, frame: 0xEEF3F6, chamfer: 0xFFFFFF, shutter: 0xD3DEE5, antenna: 0xB9C4CB,
    bodyMetal: 0.62, bodyRough: 0.38, frameMetal: 1.0, frameRough: 0.15,
    accent: '#9CC7DD',
  },
};

export const SIGNAL_COLORS = { white: 0xFFFFFF, red: 0xFF2A2A, sos: 0xFFFFFF };

const SHUTTER_TRAVEL = 0.023;
const SWITCH_TRAVEL = 0.0024;
const SIGNAL_Y = 0.0734;

const LAYER_OFFSET = { glass: 0.05, screen: 0.028, frame: 0, board: -0.024, battery: -0.047, back: -0.072, shutter: -0.094 };
const LAYER_BY_NAME = {
  Glass: 'glass', FrontCamera: 'glass', Screen: 'screen',
  Body: 'back', CameraIsland: 'back', CameraModules: 'back', EngraveX: 'back', EngraveDate: 'back', Flash: 'back', ShutterRails: 'back',
  Shutter: 'shutter', Board: 'board', Battery: 'battery',
};

// SOS азбукой Морзе: точка — 1 доля, тире — 3, пауза между знаками — 1, между буквами — 3, между словами — 7
const SOS = (() => {
  const on = [];
  const sym = (n) => { for (let i = 0; i < n; i++) on.push(1); on.push(0); };
  [1, 1, 1].forEach(sym); on.push(0, 0);
  [3, 3, 3].forEach(sym); on.push(0, 0);
  [1, 1, 1].forEach(sym); on.push(0, 0, 0, 0, 0, 0);
  return on;
})();
const SOS_UNIT = 0.2; // с

/* ---------- Экран: CamelOS 4 Horizon, сборка OY ---------- */

export function drawScreen010(canvas, mode, accent) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const night = mode === 'night';
  const ink = night ? '#FF3B30' : '#F4F4F2';
  const dim = night ? 'rgba(255,59,48,.55)' : 'rgba(244,244,242,.6)';
  const sans = '"Onest", system-ui, sans-serif';
  const mono = '"JetBrains Mono", ui-monospace, monospace';

  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, night ? '#070000' : '#0E0E12');
  bg.addColorStop(1, night ? '#000000' : '#030304');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  if (!night) {
    // два мягких пятна света — два «круга» знака
    for (const [x, y, r] of [[0.2, 0.2, 0.9], [0.85, 0.62, 0.8]]) {
      const g = ctx.createRadialGradient(W * x, H * y, 10, W * x, H * y, W * r);
      g.addColorStop(0, accent + '70');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
  }

  // Статус-бар
  ctx.fillStyle = ink;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `600 28px ${sans}`;
  ctx.fillText('20:37', 46, 62);
  ctx.textAlign = 'right';
  ctx.font = `600 24px ${mono}`;
  ctx.fillText('6G', W - 110, 62);
  roundRect(ctx, W - 92, 50, 46, 24, 7);
  ctx.strokeStyle = ink; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillRect(W - 88, 54, 34, 16);

  // Часы: 20:37 — год выхода
  ctx.textAlign = 'center';
  ctx.font = `200 196px ${sans}`;
  ctx.fillStyle = ink;
  ctx.fillText('20:37', W / 2, 300);
  ctx.font = `500 29px ${sans}`;
  ctx.fillStyle = dim;
  ctx.fillText(night ? 'Ночь · 0,1 нита' : 'Четверг, 10 декабря', W / 2, 412);

  // Знак: круг, X, круг — и «10» под ним
  const cy = 548;
  ctx.lineWidth = 6;
  ctx.strokeStyle = night ? ink : accent;
  ctx.beginPath(); ctx.arc(W / 2 - 88, cy, 40, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2 + 88, cy, 40, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = ink;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 18, cy - 24); ctx.lineTo(W / 2 + 18, cy + 24);
  ctx.moveTo(W / 2 + 18, cy - 24); ctx.lineTo(W / 2 - 18, cy + 24);
  ctx.stroke();
  ctx.font = `500 24px ${mono}`;
  ctx.fillStyle = dim;
  ctx.fillText('2027 — 2037', W / 2, cy + 82);

  // Карточки — стекло с тонкой кромкой
  const card = (y, h, title, lines, right) => {
    roundRect(ctx, 40, y, W - 80, h, 38);
    ctx.fillStyle = night ? 'rgba(255,40,30,.07)' : 'rgba(255,255,255,.075)';
    ctx.fill();
    ctx.strokeStyle = night ? 'rgba(255,40,30,.2)' : 'rgba(255,255,255,.12)';
    ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = ink;
    ctx.font = `600 29px ${sans}`;
    ctx.fillText(title, 78, y + 50);
    ctx.font = `400 21px ${mono}`;
    ctx.fillStyle = dim;
    lines.forEach((l, i) => ctx.fillText(l, 78, y + 94 + i * 34));
    if (right) right(y);
  };
  card(720, 182, 'Журнал доступа', ['Камера — Сканер — 20:31  ✓T7', 'Геолокация — отклонено — 20:35']);
  card(926, 140, 'Kill Switches', ['камера+мик · связь · гео'], (y) => {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(W - 88 - (2 - i) * 36, y + 50, 10, 0, Math.PI * 2);
      ctx.fillStyle = night ? ink : '#4ADE9B';
      ctx.fill();
    }
  });

  // Док
  for (let i = 0; i < 4; i++) {
    const x = 70 + i * ((W - 140 - 96) / 3);
    roundRect(ctx, x, H - 160, 96, 96, 30);
    ctx.fillStyle = night ? 'rgba(255,40,30,.14)' : 'rgba(255,255,255,.12)';
    ctx.fill();
  }
}

/* ---------- Внутренности для разлёта ---------- */

function buildInternals() {
  const W = 62, BH = 60, AH = 80;
  const boardTex = labelTexture(620, 600, (g, w, h) => {
    g.fillStyle = '#0B1310'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(160,200,170,.15)'; g.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      const y = 20 + i * 22;
      g.beginPath(); g.moveTo(0, y); g.lineTo(w * (0.2 + (i % 5) * 0.12), y); g.lineTo(w * (0.26 + (i % 5) * 0.12), y + 16); g.lineTo(w, y + 16); g.stroke();
    }
    drawChip(g, 160, 130, 300, 240, 'FYR GP40', '1,4 нм · 16 ядер');
    drawChip(g, 40, 420, 230, 130, 'LPDDR6');
    drawChip(g, 350, 420, 230, 130, 'UFS 5.0');
    drawChip(g, 470, 26, 130, 96, 'TESSERACT', '7');
  });
  // на аккумуляторе — восемь подписей: все восемь основателей снова вместе
  const battTex = labelTexture(620, 800, (g, w, h) => {
    g.fillStyle = '#141518'; g.fillRect(0, 0, w, h);
    roundRect(g, 24, 24, w - 48, h - 48, 20);
    g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 3; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#F2F2F0';
    g.font = '800 132px "Onest", system-ui, sans-serif';
    g.fillText('8000', w / 2, h / 2 - 120);
    g.font = '600 58px "Onest", system-ui, sans-serif';
    g.fillText('мАч', w / 2, h / 2 - 20);
    g.font = '500 32px "JetBrains Mono", ui-monospace, monospace';
    g.fillStyle = 'rgba(242,242,240,.55)';
    g.fillText('Si-C · 130 Вт · 2027–2037', w / 2, h / 2 + 50);
    g.strokeStyle = 'rgba(242,242,240,.5)'; g.lineWidth = 3; g.lineCap = 'round';
    let s = 7;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 8; i++) {
      const x = 90 + (i % 4) * 120, y = h / 2 + 150 + Math.floor(i / 4) * 90;
      g.beginPath(); g.moveTo(x - 40, y + 10);
      for (let k = 0; k < 4; k++) g.quadraticCurveTo(x - 30 + k * 22 + rnd() * 10, y - 30 + rnd() * 50, x - 20 + k * 22, y + rnd() * 18 - 4);
      g.stroke();
    }
  });

  const side = new THREE.MeshStandardMaterial({ color: 0x1A1B1E, metalness: 0.5, roughness: 0.5 });
  const make = (name, w, h, d, y, tex) => {
    const grp = new THREE.Group();
    grp.name = name;
    grp.add(new THREE.Mesh(boxG(w, h, d), side));
    const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.2 });
    for (const sz of [1, -1]) {
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(w * MM, h * MM), face);
      pl.position.z = sz * (d / 2 + 0.02) * MM;
      if (sz < 0) pl.rotation.y = Math.PI;
      grp.add(pl);
    }
    grp.position.y = y * MM;
    grp.visible = false;
    return grp;
  };
  return [make('Board', W, BH, 0.9, 38, boardTex), make('Battery', W, AH, 4.2, -31, battTex)];
}

/* ---------- Описание модели для сцены ---------- */

export function createOY0X010({ phone, scale, isRunning }) {
  const { beam, glow, beamMat } = makeBeam();
  beam.position.set(0, SIGNAL_Y * scale + 0.004, 0);
  glow.position.set(0, SIGNAL_Y * scale + 0.01, 0);
  phone.add(beam, glow);

  const scrCanvas = { day: document.createElement('canvas'), night: document.createElement('canvas') };
  for (const c of Object.values(scrCanvas)) { c.width = 600; c.height = 1290; }
  const scrTex = {};
  for (const k of ['day', 'night']) {
    const t = new THREE.CanvasTexture(scrCanvas[k]);
    t.colorSpace = THREE.SRGBColorSpace;
    t.flipY = false;
    t.anisotropy = 8;
    scrTex[k] = t;
  }
  const screenMat = new THREE.MeshStandardMaterial({
    name: 'Screen', color: 0x000000, roughness: 0.2, metalness: 0,
    emissive: 0xffffff, emissiveMap: scrTex.day, emissiveIntensity: 1,
  });
  let screenMode = 'day';
  let accentHex = BODY_COLORS.red.accent;
  function redrawScreen(accent = accentHex) {
    accentHex = accent;
    drawScreen010(scrCanvas.day, 'day', accentHex);
    drawScreen010(scrCanvas.night, 'night', accentHex);
    scrTex.day.needsUpdate = true;
    scrTex.night.needsUpdate = true;
  }
  redrawScreen();

  const parts = {
    shutter: null, shutterBase: 0,
    switches: [], switchBase: [], indicatorMats: [],
    body: [], frame: [], chamfer: [], antenna: [], shutterMats: [],
    signalMat: null,
    layers: [], internals: [],
  };

  const colorTarget = {
    body: new THREE.Color(), frame: new THREE.Color(), chamfer: new THREE.Color(), shutter: new THREE.Color(), antenna: new THREE.Color(),
    bodyMetal: 0.7, bodyRough: 0.4, frameMetal: 0.95, frameRough: 0.2,
  };
  const signalTarget = new THREE.Color(0xffffff);
  const signalCur = new THREE.Color(0xffffff);
  const indicatorOn = new THREE.Color(0xFF2D2D);
  const indicatorOff = new THREE.Color(0x3A3A3E);
  let sos = false;
  let clock = 0;

  function setupLayers(root) {
    const anchor = root.getObjectByName('Frame');
    const holder = anchor?.parent || root;
    const internals = buildInternals();
    holder.add(...internals);
    parts.internals = internals;
    root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    const c = new THREE.Vector3();
    const inv = new THREE.Matrix4().copy(holder.matrixWorld).invert();
    for (const o of holder.children) {
      let layer = LAYER_BY_NAME[o.name];
      if (!layer) {
        box.setFromObject(o).getCenter(c).applyMatrix4(inv);
        layer = c.z < -0.0045 ? 'back' : c.z > 0.0043 ? 'glass' : 'frame';
      }
      const off = LAYER_OFFSET[layer];
      if (off) parts.layers.push({ o, base: o.position.z, off });
    }
  }

  function setup(root) {
    setupLayers(root);
    const byName = {};
    root.traverse((o) => {
      if (!o.isMesh) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) if (m && m.name && !byName[m.name]) byName[m.name] = m;
    });
    const pick = (n) => (byName[n] ? [byName[n]] : []);
    parts.body = pick('Body');
    parts.frame = pick('Frame');
    parts.chamfer = pick('FrameChamfer');
    parts.antenna = pick('Antenna');
    parts.shutterMats = pick('Shutter');
    parts.signalMat = byName.SignalLightGlow || null;
    if (parts.signalMat) {
      parts.signalMat.emissive = new THREE.Color(0xffffff);
      parts.signalMat.emissiveIntensity = 0.3;
    }
    // Стекло камер — глубокий чёрный; просветление даёт лиловый отблеск
    if (byName.Lens) {
      byName.Lens.envMapIntensity = 0.14;
      if ('clearcoat' in byName.Lens) byName.Lens.clearcoat = 0;
      if ('specularIntensity' in byName.Lens) byName.Lens.specularIntensity = 0.75;
      byName.Lens.roughness = 0.04;
    }
    if (byName.LensCoat) {
      const m = byName.LensCoat;
      m.envMapIntensity = 0.55; m.roughness = 0.06; m.metalness = 0.5;
      if ('clearcoat' in m) m.clearcoat = 0;
      if ('iridescence' in m) { m.iridescence = 0.6; m.iridescenceIOR = 1.6; }
    }
    if (byName.LensInner) {
      const m = byName.LensInner;
      m.envMapIntensity = 0.25; m.color.set(0x050C1E); m.roughness = 0.1; m.metalness = 0.6;
      if ('clearcoat' in m) m.clearcoat = 0;
    }
    if (byName.LensRing) byName.LensRing.envMapIntensity = 0.8;
    if (byName.LensChrome) byName.LensChrome.envMapIntensity = 1.1;
    if (byName.FrameChamfer) byName.FrameChamfer.envMapIntensity = 1.25;

    parts.shutter = root.getObjectByName('Shutter');
    parts.shutterBase = parts.shutter ? parts.shutter.position.x : 0;

    for (let i = 1; i <= 3; i++) {
      const sw = root.getObjectByName(`Switch_${i}`);
      parts.switches.push(sw || null);
      parts.switchBase.push(sw ? sw.position.y : 0);
      const ind = root.getObjectByName(`SwitchIndicator_${i}`);
      let mat = null;
      ind?.traverse((o) => {
        if (o.isMesh) {
          o.material = o.material.clone();
          mat = o.material;
        }
      });
      parts.indicatorMats.push(mat);
    }

    const screen = root.getObjectByName('Screen');
    screen?.traverse((o) => { if (o.isMesh) o.material = screenMat; });
    screenMat.toneMapped = false;

    applyColorsInstant();
  }

  function setBodyTargets(name) {
    const c = BODY_COLORS[name] || BODY_COLORS.red;
    colorTarget.body.setHex(c.body);
    colorTarget.frame.setHex(c.frame);
    colorTarget.chamfer.setHex(c.chamfer);
    colorTarget.shutter.setHex(c.shutter);
    colorTarget.antenna.setHex(c.antenna);
    colorTarget.bodyMetal = c.bodyMetal;
    colorTarget.bodyRough = c.bodyRough;
    colorTarget.frameMetal = c.frameMetal;
    colorTarget.frameRough = c.frameRough;
  }
  setBodyTargets('red');

  function stepColors(k) {
    for (const m of parts.body) {
      m.color.lerp(colorTarget.body, k);
      m.metalness += (colorTarget.bodyMetal - m.metalness) * k;
      m.roughness += (colorTarget.bodyRough - m.roughness) * k;
    }
    for (const m of parts.frame) {
      m.color.lerp(colorTarget.frame, k);
      m.metalness += (colorTarget.frameMetal - m.metalness) * k;
      m.roughness += (colorTarget.frameRough - m.roughness) * k;
    }
    for (const m of parts.chamfer) {
      m.color.lerp(colorTarget.chamfer, k);
      m.metalness += (1 - m.metalness) * k;
      m.roughness += (0.07 - m.roughness) * k;
    }
    for (const m of parts.antenna) m.color.lerp(colorTarget.antenna, k);
    for (const m of parts.shutterMats) {
      m.color.lerp(colorTarget.shutter, k);
      m.metalness += (colorTarget.bodyMetal + 0.08 - m.metalness) * k;
      m.roughness += (colorTarget.bodyRough - 0.06 - m.roughness) * k;
    }
    signalCur.lerp(signalTarget, k);
  }
  function applyColorsInstant() { stepColors(1); }

  function update(cur, dt, { reduced }) {
    clock += dt;
    stepColors(reduced ? 1 : 1 - Math.exp(-dt * 6));

    const ex = clamp01(cur.explode);
    const e = ex * ex * (3 - 2 * ex);
    for (const l of parts.layers) l.o.position.z = l.base + l.off * e;
    for (const m of parts.internals) m.visible = e > 0.01;

    if (parts.shutter) parts.shutter.position.x = parts.shutterBase + clamp01(cur.shutter) * SHUTTER_TRAVEL;
    for (let i = 0; i < 3; i++) {
      const v = clamp01(cur[`sw${i + 1}`]);
      const sw = parts.switches[i];
      if (sw) sw.position.y = parts.switchBase[i] - (1 - v) * SWITCH_TRAVEL;
      const m = parts.indicatorMats[i];
      if (m) {
        m.color.copy(indicatorOff).lerp(indicatorOn, v);
        if (m.emissive) { m.emissive.copy(indicatorOn); m.emissiveIntensity = 1.6 * v; }
      }
    }

    // Фонарь; в режиме SOS свет мигает азбукой Морзе (при reduced motion — горит ровно)
    let sig = clamp01(cur.signal);
    if (sos && !reduced) sig *= SOS[Math.floor(clock / SOS_UNIT) % SOS.length] ? 1 : 0.04;
    if (parts.signalMat) {
      parts.signalMat.color.copy(signalCur).multiplyScalar(0.93);
      parts.signalMat.emissive.copy(signalCur);
      parts.signalMat.emissiveIntensity = 0.25 + sig * (1.2 + 7.8 * signalCur.g * signalCur.g);
    }
    beamMat.uniforms.uIntensity.value = sig;
    beamMat.uniforms.uColor.value.copy(signalCur);
    beam.visible = sig > 0.002;
    glow.material.opacity = sig;
    glow.material.color.copy(signalCur);
    glow.visible = sig > 0.002;

    const scr = clamp01(cur.screen);
    const mode = scr < 0.35 ? 'night' : 'day';
    if (mode !== screenMode) {
      screenMode = mode;
      screenMat.emissiveMap = scrTex[mode];
    }
    screenMat.emissiveIntensity = mode === 'night' ? 0.35 + scr : 0.15 + scr * 0.9;
  }

  return {
    url: '/models/oy0x010.glb',
    state: { shutter: 0, sw1: 1, sw2: 1, sw3: 1, signal: 0, screen: 1, explode: 0 },
    parts,
    setup,
    buildFallback: () => { const r = buildFallbackModel(); r.name = 'OY0X010'; return r; },
    update,
    snap: applyColorsInstant,
    api: {
      setBodyColor(name, instant = false) {
        setBodyTargets(name);
        redrawScreen((BODY_COLORS[name] || BODY_COLORS.red).accent);
        if (instant || !isRunning()) applyColorsInstant();
      },
      setSignalColor(name, instant = false) {
        sos = name === 'sos';
        signalTarget.setHex(SIGNAL_COLORS[name] || SIGNAL_COLORS.white);
        if (instant || !isRunning()) signalCur.copy(signalTarget);
      },
      redrawScreen,
    },
  };
}

function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
