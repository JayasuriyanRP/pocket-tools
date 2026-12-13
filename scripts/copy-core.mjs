import { mkdir, copyFile, readdir, cp } from 'node:fs/promises';

await mkdir('public/ffmpeg', { recursive: true });
for (const file of ['ffmpeg-core.js', 'ffmpeg-core.wasm']) {
  await copyFile(
    `node_modules/@ffmpeg/core/dist/esm/${file}`,
    `public/ffmpeg/${file}`,
  );
}

await mkdir('public/onnx', { recursive: true });
for (const file of await readdir('node_modules/onnxruntime-web/dist')) {
  if (file.startsWith('ort-wasm-') && /\.(mjs|wasm)$/.test(file)) {
    await copyFile(
      `node_modules/onnxruntime-web/dist/${file}`,
      `public/onnx/${file}`,
    );
  }
}

await mkdir('public/licenses', { recursive: true });
await copyFile(
  'node_modules/@huggingface/transformers/LICENSE',
  'public/licenses/transformers-LICENSE.txt',
);

for (const directory of ['cmaps', 'standard_fonts', 'wasm']) {
  await cp(
    `node_modules/pdfjs-dist/${directory}`,
    `public/pdfjs/${directory}`,
    {
      recursive: true,
    },
  );
}
await copyFile(
  'node_modules/pdfjs-dist/LICENSE',
  'public/licenses/pdfjs-LICENSE.txt',
);

await mkdir('public/embedpdf', { recursive: true });
for (const file of [
  'embedpdf.wasm',
  'embedpdf-worker.js',
  'encoder-worker.js',
]) {
  await copyFile(
    `node_modules/@embedpdf/viewer/dist/${file}`,
    `public/embedpdf/${file}`,
  );
}
await cp(
  'node_modules/@embedpdf/viewer/dist/chunks',
  'public/embedpdf/chunks',
  {
    recursive: true,
    filter: (source) => !source.endsWith('.map'),
  },
);
for (const [directory, name] of [
  ['@ascentsparksoftware/react-image-editor', 'image-editor'],
  ['@embedpdf/viewer', 'embedpdf'],
  ['qr-code-styling', 'qr-code-styling'],
]) {
  await copyFile(
    `node_modules/${directory}/LICENSE`,
    `public/licenses/${name}-LICENSE.txt`,
  );
}
