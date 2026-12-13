import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, degrees } from 'pdf-lib';
import JSZip from 'jszip';
import { defaultOptions, processFiles } from '../src/processing.ts';
import { tools } from '../src/catalog.ts';
import { mediaCommand } from '../src/media.ts';
import { removeBackground } from '../src/background.ts';
import { exportEditedPDF } from '../src/pdf-editor.ts';
import { imageDimensions, selectionRectangle } from '../src/editor.ts';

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
    { ...tools.find((tool) => tool.id === 'pdf-editor'), id },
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
test('interactive PDF export honors reordered selection, cumulative rotations, and split output', async () => {
  const bytes = new Uint8Array(await (await pdfFixture()).arrayBuffer());
  const pages = [
    { id: 'third', index: 2, rotation: 270, selected: true, marks: [] },
    { id: 'second', index: 1, rotation: 0, selected: false, marks: [] },
    { id: 'first', index: 0, rotation: 90, selected: true, marks: [] },
  ];
  const [output] = await exportEditedPDF(bytes, pages, false);
  const pdf = await readPDF(output);
  assert.deepEqual(
    pdf.getPages().map((page) => page.getWidth()),
    [300, 100],
  );
  assert.deepEqual(
    pdf.getPages().map((page) => page.getRotation().angle),
    [270, 180],
  );
  const split = await exportEditedPDF(bytes, pages, true);
  assert.equal(split.length, 2);
  assert.equal((await readPDF(split[1])).getPage(0).getWidth(), 100);
  await assert.rejects(
    exportEditedPDF(
      bytes,
      pages.map((page) => ({ ...page, selected: false })),
      false,
    ),
    /at least one page/,
  );
  await assert.rejects(
    exportEditedPDF(bytes, [{ ...pages[0], index: 3 }], false),
    /Invalid page/,
  );
  await assert.rejects(
    exportEditedPDF(
      bytes,
      [
        {
          ...pages[0],
          marks: [
            {
              kind: 'text',
              color: '#1764d6',
              size: 0.03,
              point: { x: 0.1, y: 0.1 },
              text: '字',
            },
          ],
        },
      ],
      false,
    ),
    /Western Latin/,
  );
});
test('interactive crops clamp reverse drags and image geometry enforces output limits', () => {
  assert.deepEqual(
    selectionRectangle({ x: 0.8, y: 1.2 }, { x: -0.1, y: 0.2 }),
    { x: 0, y: 0.2, width: 0.8, height: 0.8 },
  );
  const edits = {
    crop: { x: 0.25, y: 0, width: 0.5, height: 1 },
    width: 200,
    rotation: 90,
    brightness: 100,
    contrast: 100,
    saturation: 100,
    marks: [],
  };
  assert.deepEqual(imageDimensions(800, 400, edits), {
    width: 200,
    height: 200,
    drawWidth: 200,
    drawHeight: 200,
  });
  assert.equal(
    imageDimensions(100, 1, {
      ...edits,
      crop: { x: 0, y: 0, width: 1, height: 1 },
      width: 8192,
      rotation: 0,
    }).width,
    8192,
  );
  assert.throws(
    () => imageDimensions(800, 400, { ...edits, width: 0 }),
    /valid crop/,
  );
  assert.throws(
    () =>
      imageDimensions(800, 400, {
        ...edits,
        crop: { ...edits.crop, width: 1 },
      }),
    /valid crop/,
  );
  assert.throws(
    () => imageDimensions(800, 400, { ...edits, width: 8193 }),
    /limited to/,
  );
  assert.throws(
    () => imageDimensions(1, 1, { ...edits, width: 6000 }),
    /limited to/,
  );
});
test('PDF annotations preserve crop boxes, native text, and all page rotations', async () => {
  const source = await PDFDocument.create();
  for (const angle of [0, 90, 180, 270]) {
    const page = source.addPage([300, 400]);
    page.setCropBox(20, 30, 240, 320);
    page.setRotation(degrees(angle));
  }
  const pages = [0, 1, 2, 3].map((index) => ({
    id: `page-${index}`,
    index,
    rotation: 0,
    selected: true,
    marks: [
      {
        id: 'text',
        kind: 'text',
        color: '#1764d6',
        size: 0.03,
        text: `Note ${index + 1}`,
        point: { x: 0.2, y: 0.2 },
      },
      {
        id: 'stroke',
        kind: 'highlight',
        color: '#1764d6',
        size: 0.03,
        points: [
          { x: 0.3, y: 0.5 },
          { x: 0.6, y: 0.5 },
        ],
      },
    ],
  }));
  const [output] = await exportEditedPDF(
    new Uint8Array(await source.save()),
    pages,
    false,
  );
  const pdf = await readPDF(output);
  for (const page of pdf.getPages())
    assert.deepEqual(page.getCropBox(), {
      x: 20,
      y: 30,
      width: 240,
      height: 320,
    });
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({
    data: new Uint8Array(await output.blob.arrayBuffer()),
    useSystemFonts: true,
  });
  try {
    const rendered = await task.promise;
    for (let index = 0; index < 4; index++) {
      const page = await rendered.getPage(index + 1);
      assert.equal(page.rotate, index * 90);
      const text = await page.getTextContent();
      assert.equal(
        text.items.map((item) => item.str).join(''),
        `Note ${index + 1}`,
      );
    }
  } finally {
    await task.destroy();
  }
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
  assert.equal(
    trimmed.args[trimmed.args.indexOf('-vf') + 1],
    'setpts=PTS-STARTPTS,scale=trunc(iw/2)*2:trunc(ih/2)*2',
  );
  assert.equal(
    trimmed.args[trimmed.args.indexOf('-af') + 1],
    'asetpts=PTS-STARTPTS',
  );
  const trimmedWebm = mediaCommand(
    'video-trim',
    'input.mp4',
    { ...options, videoFormat: 'webm' },
    2,
  );
  assert.equal(trimmedWebm.mime, 'video/webm');
  assert.ok(trimmedWebm.args.includes('libvpx'));
  assert.ok(trimmedWebm.args.includes('libopus'));
  assert.equal(
    trimmedWebm.args[trimmedWebm.args.indexOf('-vf') + 1],
    'setpts=PTS-STARTPTS',
  );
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
