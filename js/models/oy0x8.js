import * as THREE from 'three';
import { slab, boxG, cylZ, MM } from './oy0x0.js';
import { PRODUCTS } from '../data/products.js';

const { swatches } = PRODUCTS['0x8'];
const tau = Math.PI * 2;

export function buildOY0X8() {
  const root = new THREE.Group();
  const metal = (name, color, roughness, metalness = 0.9, extra = {}) =>
    new THREE.MeshStandardMaterial({ name, color, roughness, metalness, ...extra });
  const shell = metal('Iron', swatches.meteor, .32);
  const polish = metal('Edge', '#d2dbe4', .16);
  const carbon = metal('Carbon', '#0a0c11', .45, .35);
  const glass = metal('Glass', '#05080e', .09, .3);
  const sapphire = metal('Sapphire', '#101938', .12, .7);
  const copper = metal('Copper', '#f4b770', .22);
  const ice = metal('Ice', '#2cd3ff', .22, .45, { emissive: '#0081c8' });
  const solar = metal('Solar', '#10162a', .25, .6);
  const screen = metal('Display', '#ffffff', .24, 0, { emissive: '#ffffff' });
  const liquid = metal('Liquid', '#85d6ed', .14, .8);
  const bath = metal('Bath', '#1d80ab', .12, .3, { transparent: true, opacity: .44 });
  function add(parent, object, name, x = 0, y = 0, z = 0) {
    object.name = name;
    object.position.set(x * MM, y * MM, z * MM);
    parent.add(object);
    return object;
  }
  const group = (parent, name, ...pos) => add(parent, new THREE.Group(), name, ...pos);
  const mesh = (parent, geo, mat, ...pos) => add(parent, new THREE.Mesh(geo, mat), mat.name, ...pos);
  const disc = (parent, mat, r, depth, z) => mesh(parent, cylZ(r, depth), mat, 0, 0, z);
  const ring = (parent, mat, r, width, z) => mesh(parent,
    new THREE.TorusGeometry(r * MM, width * MM, 8, 96), mat, 0, 0, z);
  const back = group(root, 'Back');
  const front = group(root, 'Front');
  const body = group(root, 'Body');
  mesh(body, slab(75, 161, 11, 7.65, .68, 20), shell);
  mesh(back, slab(74.8, 160.8, 10.9, .76, .35, 20), shell, 0, 0, -3.92);
  mesh(front, slab(74.6, 160.6, 10.8, .83, .3, 20), glass, 0, 0, 3.885);
  const panel = mesh(front, slab(71.8, 154.4, 9.5, .08), screen, 0, 0, 4.31);
  const uv = panel.geometry.attributes.uv;
  const pos = panel.geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, .5 + pos.getX(i) / .0718, .5 + pos.getY(i) / .1544);
  }

  // Две камеры в отдельных прозрачных капсулах. Оси направлены к спинке.
  const cameras = group(back, 'Cameras');
  for (const [i, x, r] of [[0, 15, 15.4], [1, -16, 12.7]]) {
    const cell = group(cameras, 'Cell' + i, x, 57, -4.3);
    cell.rotation.y = Math.PI;
    disc(cell, carbon, r + .7, .52, .25);
    disc(cell, shell, r + .35, 2.45, 1.49);
    ring(cell, polish, r + .13, .22, 2.69);
    disc(cell, glass, r - .3, .32, 2.77);
    ring(cell, copper, r - .75, .12, 2.95);
    disc(cell, bath, r - 1, .24, 3);
    const lens = group(cell, 'Optic' + i);
    disc(lens, carbon, r - 2, .28, 3.16);
    for (let k = 0; k < 5; k++) ring(lens, k === 0 ? polish : glass, r - 2.2 - k * .5, .17, 3.34);
    const aperture = r - 5.3;
    disc(lens, sapphire, aperture, .25, 3.5);
    disc(lens, glass, aperture * .85, .3, 3.64);
    ring(lens, sapphire, aperture * .66, .32, 3.84);
    const lensGlass = mesh(lens, new THREE.SphereGeometry(aperture * MM * .58, 48, 24), sapphire, 0, 0, 3.74);
    lensGlass.scale.z = .13;
    mesh(lens, new THREE.SphereGeometry(.0011, 24, 12), ice, -2, 1.9, 4.27).scale.set(1, .47, .12);
    if (i) mesh(lens, slab(10.3, 7, .9, .2), glass, 0, 0, 4.5);
    for (let k = 0; k < 48; k++) {
      const t = k * tau / 48;
      const tick = mesh(cell, boxG(.12, k % 6 ? .42 : .8, .07), k % 6 ? polish : copper,
        (r - 1.5) * Math.sin(t), (r - 1.5) * Math.cos(t), 3.17);
      tick.rotation.z = -t;
    }
  }
  const flash = group(back, 'Flash', -22, 35, -4.3);
  disc(flash, polish, 3.25, .2, -.1);
  disc(flash, metal('Flash', '#fcf2ce', .35, .15), 2.8, .22, -.21);

  // Фотоэлементы по контуру фирменного знака.
  const logo = group(back, 'Photovoltaic', 0, -3, -4.31);
  for (const x of [-10.2, 10.2]) {
    const zero = group(logo, 'Zero', x);
    ring(zero, solar, 4, .94, -.12);
    ring(zero, polish, 5, .09, -.12);
    ring(zero, polish, 3, .09, -.12);
    for (let i = 0; i < 32; i++) {
      const t = i * tau / 32;
      mesh(zero, boxG(1.7, .06, .08), copper, 4 * Math.cos(t), 4 * Math.sin(t), -1).rotation.z = t;
    }
  }
  for (const angle of [-.65, .65]) {
    const stroke = group(logo, 'Cross');
    stroke.rotation.z = angle;
    mesh(stroke, boxG(1.85, 10.2, .42), solar, 0, 0, -.2);
    for (let i = -4; i <= 4; i++) mesh(stroke, boxG(1.7, .07, .06), copper, 0, i, -.45);
  }

  const selfie = group(front, 'Selfie', 0, 69, 4.36);
  const tube = disc(selfie, carbon, 4.15, 10, -5);
  tube.name = 'Tube';
  disc(selfie, polish, 4.24, .24, -.1);
  disc(selfie, glass, 3.96, .3, -.12);
  ring(selfie, copper, 3.35, .09, .05);
  disc(selfie, sapphire, 2.4, .16, .04);
  disc(selfie, glass, 1.82, .18, .11);
  ring(selfie, ice, 1.1, .07, .21);
  for (const x of [-1, 1]) {
    const switches = group(body, 'Keys', x * 37.5, 0, 0);
    switches.rotation.y = x * Math.PI / 2;
    for (const y of [42, 24]) {
      mesh(switches, slab(2.8, 13, 1.3, .67, .24), x < 0 ? copper : polish, 0, y, .3);
    }
  }
  for (const y of [-1, 1]) {
    const grille = group(body, 'Speaker', 0, y * 80.5, 0);
    grille.rotation.x = -y * Math.PI / 2;
    for (const side of [-1, 1]) {
      mesh(grille, slab(17, 1.9, .9, .16), carbon, side * 16);
      for (let i = -9; i <= 9; i++) mesh(grille, boxG(.22, 1.72, .12), polish, side * 16 + i * .82, 0, .14);
    }
    if (y < 0) mesh(grille, slab(9.4, 2.9, 1.4, .2), carbon);
  }

  const board = group(root, 'Board');
  mesh(board, slab(72, 157, 10, 1.8, .48), carbon);
  mesh(board, slab(67, 151, 9, .34), glass, 0, 0, -1.02);
  mesh(board, slab(62, 70, 5, 1, .25), shell, 0, -37, -1.55);
  const chip = group(board, 'Chip', 0, 25, -1.35);
  mesh(chip, slab(52, 48, 5, .6, .22), polish);
  mesh(chip, slab(50, 46, 4, .76, .22), glass, 0, 0, -.44);
  for (let i = 0; i < 12; i++) {
    const x = (i % 4 - 1.5) * 11;
    const y = (Math.floor(i / 4) - 1) * 12;
    const core = group(chip, 'Core' + i, x, y, -.95);
    ring(core, ice, 4.3, .17, 0);
    mesh(core, new THREE.SphereGeometry(.0039, 32, 20), liquid, 0, 0, -.7).scale.z = .53;
  }
  for (let i = 0; i < 24; i++) {
    const x = (i % 2 ? 1 : -1) * (26.8 + (i % 6) * .75);
    const y = 3 + (i % 12) * 3.6;
    const points = [[x, 61], [x, y], [x * .9, y], [x * .8, y - 2]]
      .map(([px, py]) => new THREE.Vector3(px * MM, py * MM, -.0015));
    const curve = new THREE.CatmullRomCurve3(points);
    mesh(board, new THREE.TubeGeometry(curve, 22, .00016, 6), i % 3 ? copper : ice);
  }
  return root;
}

export function createOY0X8() {
  const parts = {};
  let color = 'meteor';
  let iron, solar, screen, bath;
  const shutters = [];
  function setup(root) {
    for (const name of ['Back', 'Front', 'Body', 'Board', 'Selfie', 'Tube', 'Optic0', 'Optic1', 'Cameras']) {
      parts[name] = root.getObjectByName(name);
    }
    parts.cores = Array.from({ length: 12 }, (_, i) => root.getObjectByName('Core' + i));
    shutters.length = 0;
    root.traverse(obj => {
      if (!obj.isMesh) return;
      const mat = obj.material;
      if (mat.name === 'Iron') iron = mat;
      if (obj.parent.name.startsWith('Speaker') && mat.name === 'Edge') shutters.push(obj);
      if (mat.name === 'Solar') solar = mat;
      if (mat.name === 'Display') screen = mat;
      if (mat.name === 'Bath') bath = mat;
    });
    iron.color.set(swatches[color]);
    if (!screen.map) {
      const loader = new THREE.TextureLoader();
      const texture = name => {
        const map = loader.load('/img/0x8/' + name + '.webp');
        map.colorSpace = THREE.SRGBColorSpace;
        return map;
      };
      screen.map = screen.emissiveMap = texture('display');
      iron.map = texture('iron');
      iron.map.wrapS = iron.map.wrapT = THREE.RepeatWrapping;
      iron.map.repeat.set(.012, .006);
    }
  }

  function update(st) {
    const { Body, Back, Front, Board, Selfie, Tube, Optic0, Optic1, Cameras, cores } = parts;
    Selfie.position.z = (.00436 + st.lift * .01);
    Tube.scale.z = Math.max(.02, st.lift);
    Tube.position.z = -.005 * Tube.scale.z;
    Back.position.z = -.062 * st.open;
    Back.position.x = .136 * st.slide;
    Back.rotation.y = .3 * st.slide;
    for (const shutter of shutters) shutter.scale.x = 1 + st.seal * 2.75;
    Front.position.z = .056 * st.open;
    Body.position.z = .032 * st.open;
    Board.visible = st.open > .03;
    Cameras.position.z = -.016 * st.floatLens;
    bath.opacity = .12 + .5 * st.floatLens;
    for (const [i, lens] of [Optic0, Optic1].entries()) {
      lens.position.x = Math.sin(st.phase + i) * .0014 * st.floatLens;
      lens.position.y = Math.cos(st.phase * .85 + i) * .0018 * st.floatLens;
      lens.position.z = .006 * st.floatLens;
    }
    const merge = Math.sin(Math.PI * st.slide) ** 2;
    cores.forEach((core, i) => {
      const wave = Math.sin(st.phase + i * .8);
      const join = i >= 4 && i < 8 ? merge : 0;
      core.scale.set(1 + wave * .1 + join * .52, 1 - wave * .1, 1 + wave * .22);
      core.position.x = (i % 4 - 1.5) * .011 * (1 - join * .1);
      core.position.z = -.00095 - .002 * st.open * (1 + wave);
    });
    solar.emissive.set('#227ad0').multiplyScalar(st.sun);
    screen.emissiveIntensity = .92 + st.press * .45;
  }

  return {
    url: '/models/oy0x8.glb',
    state: { open: 0, slide: 0, lift: 0, floatLens: 0, phase: 0, sun: 0, press: 0, seal: 0 },
    parts, setup, update, buildFallback: buildOY0X8,
    snap() {},
    api: {
      setBodyColor(name) {
        if (!Object.hasOwn(swatches, name)) return;
        color = name;
        iron?.color.set(swatches[name]);
      },
    },
  };
}
