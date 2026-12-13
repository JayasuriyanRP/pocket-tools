import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { markBounds, transformMark } from '../src/marks.ts';
import {
  openPDFFiles,
  preparePDFDocuments,
  mergeEditedPDFs,
  splitEditedPDF,
} from '../src/pdf-files.ts';
import { exportEditedPDF } from '../src/pdf-editor.ts';

test('object transformations move, resize and clamp overlays without mutating originals', () => {
  const mark = {
    id: 'shape',
    kind: 'rectangle',
    rectangle: { x: 0.1, y: 0.2, width: 0.2, height: 0.3 },
    filled: true,
    color: '#1764d6',
    size: 0.01,
  };
  const resized = transformMark(mark, markBounds(mark), {
    x: 0.9,
    y: -1,
    width: 0.4,
    height: 0.5,
  });
  assert.deepEqual(resized.rectangle, {
    x: 0.6,
    y: 0,
    width: 0.4,
    height: 0.5,
  });
  assert.deepEqual(mark.rectangle, { x: 0.1, y: 0.2, width: 0.2, height: 0.3 });
  const stroke = {
    id: 'stroke',
    kind: 'draw',
    points: [
      { x: 0.1, y: 0.2 },
      { x: 0.3, y: 0.4 },
    ],
    color: '#1764d6',
    size: 0.01,
  };
  const moved = transformMark(stroke, markBounds(stroke), {
    x: 0.4,
    y: 0.5,
    width: 0.4,
    height: 0.4,
  });
  assert.ok(Math.abs(moved.points[1].x - 0.8) < 1e-10);
  assert.ok(Math.abs(moved.points[1].y - 0.9) < 1e-10);
  assert.ok(Math.abs(moved.size - 0.02) < 1e-10);
  const text = {
    id: 'text',
    kind: 'text',
    point: { x: 0.1, y: 0.2 },
    text: 'Hello',
    color: '#1764d6',
    size: 0.05,
  };
  assert.equal(
    transformMark(text, markBounds(text), {
      ...markBounds(text),
      height: markBounds(text).height * 2,
      width: markBounds(text).width * 2,
    }).size,
    0.1,
  );
  const longText = { ...text, text: 'Long annotation'.repeat(20) };
  assert.equal(
    transformMark(longText, markBounds(longText), {
      ...markBounds(longText),
      x: 0.2,
    }).size,
    longText.size,
  );
  assert.throws(
    () =>
      transformMark(mark, markBounds(mark), { ...mark.rectangle, width: 0 }),
    /positive/,
  );
  assert.throws(
    () => transformMark(mark, { ...mark.rectangle, width: 0 }, mark.rectangle),
    /positive/,
  );
});

async function formFixture() {
  const pdf = await PDFDocument.create(),
    page = pdf.addPage([500, 600]),
    form = pdf.getForm();
  const name = form.createTextField('Name');
  name.setMaxLength(20);
  name.setText('Original');
  name.addToPage(page, { x: 40, y: 450, width: 180, height: 30 });
  const check = form.createCheckBox('Agree');
  check.addToPage(page, { x: 40, y: 390, width: 20, height: 20 });
  const choice = form.createDropdown('Choice');
  choice.addOptions(['First', 'Second']);
  choice.select('First');
  choice.addToPage(page, { x: 40, y: 330, width: 180, height: 30 });
  const radio = form.createRadioGroup('Plan');
  radio.addOptionToPage('Basic', page, {
    x: 40,
    y: 270,
    width: 20,
    height: 20,
  });
  radio.addOptionToPage('Pro', page, { x: 80, y: 270, width: 20, height: 20 });
  const readOnly = form.createTextField('Read only');
  readOnly.setText('Keep this');
  readOnly.enableReadOnly();
  readOnly.addToPage(page, { x: 40, y: 210, width: 180, height: 30 });
  const button = form.createButton('Action');
  button.addToPage('Click', page, { x: 40, y: 150, width: 80, height: 30 });
  return new File([await pdf.save()], 'form.pdf', { type: 'application/pdf' });
}

test('viewer sources preserve interactive forms and merge/split include edited values and rotations', async () => {
  const file = await formFixture();
  const [entry] = await preparePDFDocuments([file]);
  const edited = await PDFDocument.load(entry.src);
  assert.equal(edited.getForm().getTextField('Name').getText(), 'Original');
  edited.getForm().getTextField('Name').setText('Updated');
  edited.getPage(0).setRotation({ type: 'degrees', angle: 90 });
  const second = await PDFDocument.create();
  second.addPage([100, 200]);
  const merged = await mergeEditedPDFs([
    await edited.save(),
    await second.save(),
  ]);
  const pdf = await PDFDocument.load(merged);
  assert.equal(pdf.getPageCount(), 2);
  assert.equal(pdf.getPage(0).getRotation().angle, 90);
  assert.equal(pdf.getForm().getFields().length, 0);
  const split = await splitEditedPDF(merged);
  assert.equal(split.length, 2);
  const first = await PDFDocument.load(split[0]);
  assert.equal(first.getPageCount(), 1);
  assert.equal(first.getPage(0).getRotation().angle, 90);
  assert.equal((await PDFDocument.load(split[1])).getPage(0).getWidth(), 100);
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({
    data: new Uint8Array(split[0]),
    useSystemFonts: true,
  });
  const renderer = await task.promise;
  try {
    const text = await (await renderer.getPage(1)).getTextContent();
    assert.match(text.items.map((item) => item.str).join(' '), /Updated/);
  } finally {
    await task.destroy();
  }
  assert.equal(
    (await PDFDocument.load(await file.arrayBuffer()))
      .getForm()
      .getTextField('Name')
      .getText(),
    'Original',
  );
});

test('viewer preparation and merge reject missing sources and excessive page counts', async () => {
  await assert.rejects(preparePDFDocuments([]), /at least one/);
  await assert.rejects(mergeEditedPDFs([]), /at least one/);
  const large = await PDFDocument.create();
  for (let index = 0; index < 101; index++) large.addPage();
  const bytes = await large.save();
  await assert.rejects(
    preparePDFDocuments([
      new File([bytes], 'large.pdf', { type: 'application/pdf' }),
    ]),
    /100 pages/,
  );
  await assert.rejects(mergeEditedPDFs([bytes]), /100 pages/);
  await assert.rejects(splitEditedPDF(bytes), /1-100 pages/);
});

test('PDF forms use source-specific IDs and filled values survive flattened page export', async () => {
  const file = await formFixture(),
    original = await file.arrayBuffer();
  const prepared = await openPDFFiles([file, file], {
    '0:Name': 'Updated',
    '0:Agree': true,
    '0:Choice': 'Second',
    '0:Plan': 'Pro',
  });
  assert.equal(prepared.fields.length, 10);
  assert.equal(
    prepared.fields.find((field) => field.id === '0:Name').value,
    'Updated',
  );
  assert.equal(
    prepared.fields.find((field) => field.id === '1:Name').value,
    'Original',
  );
  assert.equal(
    prepared.fields.find((field) => field.id === '0:Agree').value,
    true,
  );
  assert.equal(prepared.unsupported.length, 2);
  const [output] = await exportEditedPDF(
    prepared.bytes,
    [{ id: 'first', index: 0, selected: true, rotation: 0, marks: [] }],
    false,
  );
  const exported = await PDFDocument.load(await output.blob.arrayBuffer());
  assert.equal(exported.getForm().getFields().length, 0);
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({
    data: new Uint8Array(await output.blob.arrayBuffer()),
    useSystemFonts: true,
  });
  try {
    const pdf = await task.promise,
      text = await (await pdf.getPage(1)).getTextContent();
    const contents = text.items.map((item) => item.str).join(' ');
    assert.match(contents, /Updated/);
    assert.match(contents, /Second/);
    assert.match(contents, /Keep this/);
    assert.doesNotMatch(contents, /Original/);
  } finally {
    await task.destroy();
  }
  assert.deepEqual(await file.arrayBuffer(), original);
});

test('PDF form editing rejects incorrect types, unknown options, read-only fields and unknown IDs', async () => {
  const file = await formFixture();
  for (const values of [
    { '0:Agree': 'true' },
    { '0:Choice': 'Missing' },
    { '0:Read only': 'Changed' },
    { '0:Missing': 'No' },
    { '0:Name': 'A'.repeat(21) },
    { '0:Name': '字' },
  ])
    await assert.rejects(openPDFFiles([file], values));
});
