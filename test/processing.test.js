import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, degrees } from 'pdf-lib';
import JSZip from 'jszip';
import { defaultOptions, processFiles } from '../src/processing.ts';
import { tools } from '../src/catalog.ts';
import { mediaCommand } from '../src/media.ts';
import { removeBackground } from '../src/background.ts';

async function pdfFixture() {
  const document = await PDFDocument.create();
  for (const width of [100, 200, 300]) document.addPage([width, 400]);
  document.getPage(0).setRotation(degrees(90));
  return new File([await document.save()], 'source.pdf', {
    type: 'application/pdf',
  });
}
function process(id, files, options = {}) {
  return processFiles(
    tools.find((tool) => tool.id === id),
    files,
    { ...defaultOptions, ...options },
    () => {},
    () => {},
  );
}
async function readPDF(file) {
  return PDFDocument.load(await file.blob.arrayBuffer());
}

test('PDF splitting creates individual pages in source order with rotations preserved', async () => {
  const output = await process('pdf-split', [await pdfFixture()]);
  assert.equal(output.length, 3);
  for (const [index, file] of output.entries()) {
    const pdf = await readPDF(file);
    assert.equal(pdf.getPageCount(), 1);
    assert.equal(pdf.getPage(0).getWidth(), (index + 1) * 100);
  }
  assert.equal((await readPDF(output[0])).getPage(0).getRotation().angle, 90);
});
test('PDF rotation changes only selected pages and combines existing rotation', async () => {
  const [output] = await process('pdf-rotate', [await pdfFixture()], {
    pages: '1,3',
    rotation: 270,
  });
  const pdf = await readPDF(output);
  assert.deepEqual(
    pdf.getPages().map((page) => page.getRotation().angle),
    [0, 0, 270],
  );
});
test('PDF removal preserves remaining order and refuses removal of every page', async () => {
  const source = await pdfFixture();
  const [output] = await process('pdf-remove', [source], { pages: '2' });
  assert.deepEqual(
    (await readPDF(output)).getPages().map((page) => page.getWidth()),
    [100, 300],
  );
  await assert.rejects(
    process('pdf-remove', [source], { pages: '1-3' }),
    /at least one page/,
  );
  await assert.rejects(
    process('pdf-remove', [source], { pages: '4' }),
    /between 1 and 3/,
  );
});
test('ZIP compression preserves duplicate filenames and original content', async () => {
  const input = [
    new File(['first'], 'same.txt'),
    new File(['second'], 'same.txt'),
  ];
  const [output] = await process('file-compress', input);
  const zip = await JSZip.loadAsync(await output.blob.arrayBuffer());
  assert.equal(await zip.file('1-same.txt').async('string'), 'first');
  assert.equal(await zip.file('2-same.txt').async('string'), 'second');
});
test('GZIP files round trip Unicode and empty content', async () => {
  const input = [
    new File(['café 👋'.repeat(100)], 'text.txt'),
    new File([], 'empty.txt'),
  ];
  const output = await process('file-compress', input, {
    archiveFormat: 'gzip',
  });
  assert.equal(output.length, 2);
  for (const [index, file] of output.entries()) {
    const text = await new Response(
      file.blob.stream().pipeThrough(new DecompressionStream('gzip')),
    ).text();
    assert.equal(text, await input[index].text());
  }
});
test('media commands select requested codecs and accurately express trim intervals', () => {
  const options = { ...defaultOptions, start: '0.25', end: '1.75' };
  const trimmed = mediaCommand('video-trim', 'input.mp4', options, 2);
  assert.deepEqual(trimmed.args.slice(0, 6), [
    '-ss',
    '0.25',
    '-i',
    'input.mp4',
    '-t',
    '1.5',
  ]);
  assert.equal(trimmed.mime, 'video/mp4');
  const webm = mediaCommand('video-convert', 'input.mp4', {
    ...options,
    videoFormat: 'webm',
  });
  assert.ok(webm.args.includes('libvpx'));
  assert.ok(webm.args.includes('-threads'));
  assert.ok(webm.args.includes('libopus'));
  const wav = mediaCommand('audio-convert', 'input.mp3', {
    ...options,
    audioFormat: 'wav',
  });
  assert.ok(wav.args.includes('pcm_s16le'));
  assert.equal(wav.mime, 'audio/wav');
});

test('background removal rejects oversized files before loading the AI engine', async () => {
  const file = new File([new Uint8Array(20 * 1024 * 1024 + 1)], 'large.png', {
    type: 'image/png',
  });
  await assert.rejects(
    removeBackground(
      file,
      defaultOptions,
      () => {},
      () => {},
    ),
    /limited to 20 MB/,
  );
});
test('background removal rejects oversized dimensions and closes the decoded image', async (t) => {
  const original = globalThis.createImageBitmap;
  let closed = false;
  globalThis.createImageBitmap = async () => ({
    width: 4097,
    height: 100,
    close: () => {
      closed = true;
    },
  });
  t.after(() => {
    if (original === undefined) delete globalThis.createImageBitmap;
    else globalThis.createImageBitmap = original;
  });
  await assert.rejects(
    removeBackground(
      new File(['image'], 'large.png'),
      defaultOptions,
      () => {},
      () => {},
    ),
    /4096 pixels/,
  );
  assert.equal(closed, true);
});
