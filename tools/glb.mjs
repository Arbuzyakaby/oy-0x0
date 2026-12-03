// Сжатие GLB для выкладки. Исходники в models/ не меняются: Blender пишет туда
// как есть, а сборка кладёт в dist/models/ сжатые копии.
//
// Чего здесь нарочно нет: quantize() и prune(). Квантование переносит масштаб
// и сдвиг в трансформы узлов, а страницы двигают части моделей (шторки, петли,
// кнопки) по их собственным position/rotation — анимации бы поехали. prune()
// удаляет пустые узлы-опоры, которые страницы ищут по имени.
//
// Что есть: dedup (одинаковые буферы и текстуры), квантование одних нормалей,
// UV и цветов (10–14 бит, на глаз не отличить; позиции остаются float),
// текстуры → WebP и EXT_meshopt_compression с фильтрами. Декодер —
// MeshoptDecoder из three/addons, его подключает js/core/stage.js.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, quantize, textureCompress } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

let io;
async function getIO() {
  if (io) return io;
  await MeshoptEncoder.ready;
  await MeshoptDecoder.ready;
  io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  return io;
}

/** @param {Uint8Array} input GLB @returns {Promise<Uint8Array>} сжатый GLB */
export async function compressGLB(input) {
  const io = await getIO();
  const doc = await io.readBinary(input);
  await doc.transform(
    dedup(),
    // только нормали, UV и цвета: позиции остаются float, узлы — как были
    quantize({ pattern: /^(NORMAL|TANGENT|TEXCOORD_\d+|COLOR_\d+)$/, quantizeNormal: 10, quantizeTexcoord: 14 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 88 }),
  );
  doc.createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  return io.writeBinary(doc);
}

// Запуск вручную: node tools/glb.mjs models/oy0x5.glb → размеры до и после
const { pathToFileURL } = await import('node:url');
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { readFileSync } = await import('node:fs');
  const { gzipSync } = await import('node:zlib');
  for (const p of process.argv.slice(2)) {
    const a = readFileSync(p);
    const b = await compressGLB(a);
    const kb = (n) => Math.round(n / 1024) + ' КБ';
    console.log(`${p}: ${kb(a.length)} (gzip ${kb(gzipSync(a).length)}) → ${kb(b.length)} (gzip ${kb(gzipSync(b).length)})`);
  }
}
