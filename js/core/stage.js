/* =========================================================================
   OY — 3D-сцена (ядро)
   Одна модель на fixed-canvas. Описание модели приходит фабрикой
   createModel(ctx) из js/models/*. Внешний код задаёт целевое состояние
   (поза + состояние модели), сцена плавно догоняет его каждый кадр.
   ========================================================================= */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const MODEL_SCALE = 10; // модель в метрах -> 1.46 единицы по высоте

export const POSE_DEFAULTS = {
  x: 0, y: 0, fx: 0, fy: 0, fz: 0,
  rx: 0, ry: 0, rz: 0, s: 1, dist: 5.4,
  float: 1, spin: 0,
};

// Скорость: на плотных экранах (2×) сглаживание MSAA почти не видно, а стоит дорого — его нет.
// Разрешение рендера подстраивается под кадры: не успеваем в ~40 к/с — рисуем реже пикселей,
// снова быстро — возвращаем. Когда модель застыла (только покачивается), сцена рисуется 30 раз в секунду.
const QUALITY = [1, 0.85, 0.7, 0.55];
const SLOW_MS = 25;      // средний кадр дольше — снижаем разрешение
const FAST_MS = 17.5;    // средний кадр короче — можно вернуть
const IDLE_MS = 32;      // застывшая модель — не чаще 30 раз в секунду

export function createStage(canvas, createModel, { forceFallback = false, fitCanvas = false } = {}) {
  const dprMax = () => Math.min(window.devicePixelRatio || 1, 2);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: dprMax() < 1.5, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dprMax());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 100);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
  roomEnv.dispose?.();
  pmrem.dispose();
  scene.environmentIntensity = 0.95;

  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(3, 4, 5);
  const rim = new THREE.DirectionalLight(0xffffff, 1.8);
  rim.position.set(-5, 2.5, -4);
  const fill = new THREE.DirectionalLight(0xffffff, 0.5);
  fill.position.set(-2, -3, 3);
  scene.add(key, rim, fill);

  const phone = new THREE.Group();
  const modelRoot = new THREE.Group();
  modelRoot.scale.setScalar(MODEL_SCALE);
  phone.add(modelRoot);
  scene.add(phone);

  let raf = 0;
  const model = createModel({ phone, scale: MODEL_SCALE, isRunning: () => raf !== 0 });

  // Состояние: target задаёт скролл, cur догоняет его
  const target = { ...POSE_DEFAULTS, ...model.state };
  const cur = { ...target };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let reduced = false;

  /* ---- Применение состояния ---- */
  const focus = new THREE.Vector3();
  const clock = new THREE.Clock();
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));

  function update(dt) {
    const k = reduced ? 1 : 1 - Math.exp(-dt * 5.5);
    for (const key in target) cur[key] += (target[key] - cur[key]) * k;
    const pk = 1 - Math.exp(-dt * 3);
    pointer.x += (pointer.tx - pointer.x) * pk;
    pointer.y += (pointer.ty - pointer.y) * pk;

    const t = clock.elapsedTime;
    const fl = reduced ? 0 : Math.max(0, Math.min(1, cur.float));
    const idleY = Math.sin(t * 0.5) * 0.1 * fl;
    const idleX = Math.sin(t * 0.37) * 0.035 * fl;
    const bob = Math.sin(t * 0.8) * 0.018 * fl;

    phone.rotation.set(
      cur.rx + idleX + pointer.y * 0.1 * fl,
      cur.ry + cur.spin + idleY + pointer.x * 0.22 * fl,
      cur.rz,
    );
    phone.scale.setScalar(cur.s);

    camera.position.set(0, 0, cur.dist);
    camera.lookAt(0, 0, 0);
    const halfH = tanHalf * cur.dist;
    const halfW = halfH * camera.aspect;
    focus.set(cur.fx, cur.fy, cur.fz).applyEuler(phone.rotation).multiplyScalar(cur.s);
    phone.position.set(cur.x * halfW - focus.x, cur.y * halfH - focus.y + bob, -focus.z);

    model.update(cur, dt, { reduced });
  }

  /* ---- Цикл рендера ---- */
  let last = 0;
  let lastRender = 0;
  let wantActive = true;
  let disposed = false;
  let modelReady = false;

  // адаптивное разрешение: средний интервал кадра и ступень качества
  let quality = 0;
  let avgMs = 16.7;
  let framesAtStep = 0;
  let lastDrop = 0;
  function adapt(ms, now) {
    if (ms > 250) return;                       // вкладка просыпалась — не считаем
    avgMs += (ms - avgMs) * 0.06;
    framesAtStep++;
    if (avgMs > SLOW_MS && framesAtStep > 45 && quality < QUALITY.length - 1) {
      quality++; framesAtStep = 0; lastDrop = now; avgMs = 16.7; resize();
    } else if (avgMs < FAST_MS && framesAtStep > 240 && quality > 0 && now - lastDrop > 8000) {
      quality--; framesAtStep = 0; resize();
    }
  }
  function settled() {
    for (const key in target) if (Math.abs(target[key] - cur[key]) > 1e-3) return false;
    return Math.abs(pointer.tx - pointer.x) < 1e-3 && Math.abs(pointer.ty - pointer.y) < 1e-3;
  }

  let rendered = false;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    // меряем только кадр, который шёл после рендера: в нём и видна цена сцены
    if (rendered) adapt(now - last, now);
    last = now;
    rendered = false;
    // застывшая модель только покачивается — хватит 30 кадров в секунду
    if (now - lastRender < IDLE_MS && settled()) return;
    rendered = true;
    const dt = Math.min((now - lastRender) / 1000, 0.05);
    lastRender = now;
    update(dt);
    renderer.render(scene, camera);
  }

  function start() {
    if (raf || !modelReady) return;
    snap();
    last = lastRender = performance.now();
    framesAtStep = 0;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }
  function snap() {
    Object.assign(cur, target);
    model.snap();
  }

  // pxScale < 1 — модель рисуется в меньшем разрешении (настройка DLSS на странице 0X5 Butterfly)
  let pxScale = 1;
  function resize() {
    // fitCanvas: сцена в собственном canvas (витрина), иначе — на весь экран
    const w = fitCanvas ? canvas.clientWidth || 1 : window.innerWidth;
    const h = fitCanvas ? canvas.clientHeight || 1 : window.innerHeight;
    renderer.setPixelRatio(Math.max(0.75, dprMax() * QUALITY[quality]) * pxScale);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (modelReady && !raf) { update(0); renderer.render(scene, camera); }
  }
  resize();
  const ro = fitCanvas && 'ResizeObserver' in window ? new ResizeObserver(() => resize()) : null;
  ro?.observe(canvas);

  /* ---- Загрузка модели ---- */
  // Если GLB не успел за 8 с, показываем процедурную модель, но загрузку не бросаем:
  // настоящая модель тихо подменит заглушку, как только придёт.
  function swapIn(root) {
    if (disposed) return;
    for (const c of [...modelRoot.children]) modelRoot.remove(c);
    model.setup(root);
    modelRoot.add(root);
    snap();
    update(0);
    renderer.render(scene, camera);
  }
  const ready = (async () => {
    let fallback = forceFallback || !model.url;
    let root = null;
    if (!fallback && model.url) {
      // модели на сайте сжаты meshopt (tools/glb.mjs); исходники в models/ — без сжатия
      const load = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(model.url);
      try {
        const gltf = await Promise.race([
          load,
          new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 8000)),
        ]);
        root = gltf.scene;
      } catch (err) {
        console.info('[OY] GLB пока недоступен, временно процедурная модель:', err?.message || err);
        fallback = true;
        if (err?.message === 'timeout') load.then((gltf) => swapIn(gltf.scene)).catch(() => {});
      }
    }
    if (disposed) return { fallback };
    if (fallback) root = model.buildFallback();
    model.setup(root);
    modelRoot.add(root);
    modelReady = true;
    snap();
    update(0);
    renderer.render(scene, camera);
    if (wantActive) start();
    return { fallback };
  })();

  const projV = new THREE.Vector3();
  function project(obj) {
    if (!obj || !modelReady) return null;
    phone.updateMatrixWorld(true);
    if (obj.isObject3D) obj.getWorldPosition(projV);
    else projV.copy(obj).applyMatrix4(modelRoot.matrixWorld);
    projV.project(camera);
    const w = fitCanvas ? canvas.clientWidth || 1 : window.innerWidth;
    const h = fitCanvas ? canvas.clientHeight || 1 : window.innerHeight;
    return {
      x: (projV.x * 0.5 + 0.5) * w,
      y: (-projV.y * 0.5 + 0.5) * h,
      z: projV.z,
    };
  }

  return {
    ready,
    renderer,
    debug: { cur, target, parts: model.parts, get quality() { return QUALITY[quality]; }, get frameMs() { return avgMs; } },
    setTarget(values) {
      for (const k in values) if (k in target && Number.isFinite(values[k])) target[k] = values[k];
    },
    snap,
    project,
    setPointer(x, y) { pointer.tx = x; pointer.ty = y; },
    setActive(v) {
      wantActive = v;
      if (v) start(); else stop();
    },
    setReduced(v) { reduced = v; },
    resize,
    setPixelScale(v) { pxScale = Math.max(0.25, Math.min(1, v)); resize(); },
    // Освободить WebGL-контекст: на странице сравнения модели меняются на лету
    dispose() {
      disposed = true;
      stop();
      wantActive = false;
      ro?.disconnect();
      renderer.dispose();
      renderer.forceContextLoss();
    },
    ...model.api,
  };
}
