// node tools/build-0x8.mjs — экспорт той же геометрии, что используется при сбое загрузки GLB.
import { writeFile, mkdir } from 'node:fs/promises';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
import { buildOY0X8 } from '../js/models/oy0x8.js';

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};

const io = new NodeIO();
const binary = await new GLTFExporter().parseAsync(buildOY0X8(), { binary: true });
const model = await io.readBinary(new Uint8Array(binary));
const materials = model.getRoot().listMaterials();
await mkdir('public/img/0x8', { recursive: true });

async function texture(name, width, height, pixel) {
  const pixels = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const rgb = pixel(x / width, y / height);
      for (let i = 0; i < 3; i++) pixels[(y * width + x) * 3 + i] = Math.min(255, Math.max(0, rgb[i]));
    }
  }
  const image = sharp(pixels, { raw: { width, height, channels: 3 } });
  await image.clone().webp({ quality: 90 }).toFile('public/img/0x8/' + name + '.webp');
  return model.createTexture(name).setMimeType('image/jpeg').setImage(await image.jpeg({ quality: 95 }).toBuffer());
}

let seed = 8;
function random() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
const tau = Math.PI * 2;
const bands = Array.from({ length: 42 }, () => {
  const angle = Math.floor(random() * 4) * Math.PI / 4;
  return [Math.cos(angle), Math.sin(angle), random() * 2 - 1, random() * .025 + .004, random() * 25 - 12];
});
const iron = await texture('iron', 1024, 1024, (x, y) => {
  let value = 205 + random() * 35;
  for (const [a, b, offset, width, tone] of bands) {
    const d = Math.abs(x * a + y * b - offset);
    if (d < width) value += tone + (d > width - .0015 ? 20 : 0);
  }
  return [value, value, value];
});
const display = await texture('display', 900, 1940, (x, y) => {
  // Два переплетённых потока с тонкими световыми каустиками.
  const u = x - .5 + .12 * Math.sin(y * tau);
  const v = y - .5 + .08 * Math.cos(x * tau);
  const r = Math.hypot(u, v * 1.85);
  const a = Math.atan2(v * 1.85, u) + 2.4 * r;
  const wave = Math.sin(2 * a + .8 * Math.cos(5 * r)) + .44 * Math.sin(5 * r - a);
  const shine = Math.pow(.5 + .5 * Math.cos(wave * 6 + r * 9), 9);
  const light = Math.max(0, 1 - r) * (.22 + .78 * Math.pow(.5 + .5 * Math.sin(5 * wave), 3));
  const white = 155 * shine * light + 140 * light ** 3;
  return [5 + white + 15 * light, 12 + white + 150 * light, 29 + white + 225 * light];
});
const screen = materials.find(m => m.getName() === 'Display');
screen.setBaseColorTexture(display).setEmissiveTexture(display);
const shell = materials.find(m => m.getName() === 'Iron');
shell.setBaseColorTexture(iron);
for (const mesh of model.getRoot().listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    if (prim.getMaterial() !== shell) continue;
    const uv = prim.getAttribute('TEXCOORD_0');
    const arr = uv.getArray();
    for (let i = 0; i < arr.length; i++) arr[i] *= i % 2 ? .006 : .012;
  }
}
await writeFile('models/oy0x8.glb', await io.writeBinary(model));
