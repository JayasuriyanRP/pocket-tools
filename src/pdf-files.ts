import { PDFDocument } from 'pdf-lib';
import { exportCanvas } from './editor.ts';
import { preparePDFForms } from './pdf-forms.ts';
import type { PDFFormField, PDFFormValues } from './types/pdf-form.ts';

export async function preparePDFDocuments(files: File[]) {
  if (!files.length) throw new Error('Choose at least one PDF or image.');
  if (files.reduce((sum, file) => sum + file.size, 0) > 50 * 1024 ** 2)
    throw new Error('Initial PDF sources are limited to 50 MB total.');
  const documents: { src: Uint8Array; name: string }[] = [];
  let count = 0;
  for (const file of files) {
    const bytes =
      file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
        ? new Uint8Array(await file.arrayBuffer())
        : (await openPDFFiles([file])).bytes;
    const pdf = await PDFDocument.load(bytes);
    count += pdf.getPageCount();
    if (count > 100)
      throw new Error('Initial PDF sources are limited to 100 pages.');
    if (!pdf.getPageCount()) throw new Error(`${file.name} has no pages.`);
    documents.push({
      src: bytes,
      name: file.name.replace(/\.[^.]+$/, '') + '.pdf',
    });
  }
  return documents;
}

async function flattenedPDF(bytes: Uint8Array) {
  const pdf = await PDFDocument.load(bytes);
  pdf.getForm().flatten();
  return pdf;
}

export async function mergeEditedPDFs(documents: Uint8Array[]) {
  if (!documents.length) throw new Error('Open at least one PDF to merge.');
  const merged = await PDFDocument.create();
  for (const bytes of documents) {
    const source = await flattenedPDF(bytes);
    if (merged.getPageCount() + source.getPageCount() > 100)
      throw new Error('Merged PDFs are limited to 100 pages.');
    for (const page of await merged.copyPages(source, source.getPageIndices()))
      merged.addPage(page);
  }
  return new Uint8Array(await merged.save());
}

export async function splitEditedPDF(bytes: Uint8Array) {
  const source = await flattenedPDF(bytes);
  if (!source.getPageCount() || source.getPageCount() > 100)
    throw new Error('Choose a PDF with 1-100 pages to split.');
  const output: Uint8Array[] = [];
  for (const index of source.getPageIndices()) {
    const pdf = await PDFDocument.create();
    const [page] = await pdf.copyPages(source, [index]);
    pdf.addPage(page);
    output.push(new Uint8Array(await pdf.save()));
  }
  return output;
}

export async function openPDFFiles(files: File[], values: PDFFormValues = {}) {
  if (files.reduce((size, file) => size + file.size, 0) > 50 * 1024 ** 2)
    throw new Error('Interactive PDFs are limited to 50 MB total.');
  const merged = await PDFDocument.create();
  const fields: PDFFormField[] = [],
    unsupported: string[] = [];
  for (const [index, file] of files.entries()) {
    if (file.type === 'application/pdf') {
      const source = await PDFDocument.load(await file.arrayBuffer());
      if (source.getPageCount() + merged.getPageCount() > 100)
        throw new Error('The interactive PDF editor supports up to 100 pages.');
      const prepared = preparePDFForms(source, index, file.name, values);
      fields.push(...prepared.fields);
      unsupported.push(...prepared.unsupported);
      if (fields.length > 200)
        throw new Error(
          'The editor supports at most 200 editable form fields across all files.',
        );
      for (const page of await merged.copyPages(
        source,
        source.getPageIndices(),
      ))
        merged.addPage(page);
    } else {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
        throw new Error('Choose PDF, JPG, PNG, or WebP files.');
      if (merged.getPageCount() >= 100)
        throw new Error('The interactive PDF editor supports up to 100 pages.');
      const bitmap = await createImageBitmap(file);
      try {
        if (
          bitmap.width * bitmap.height > 32_000_000 ||
          Math.max(bitmap.width, bitmap.height) > 8192
        )
          throw new Error(
            'Images to PDF are limited to 32 megapixels and 8192 pixels per side.',
          );
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Canvas is unavailable.');
        context.drawImage(bitmap, 0, 0);
        const image = await merged.embedPng(
          await (await exportCanvas(canvas, 'image/png')).arrayBuffer(),
        );
        merged.addPage([image.width, image.height]).drawImage(image, {
          x: 0,
          y: 0,
          width: image.width,
          height: image.height,
        });
      } finally {
        bitmap.close();
      }
    }
  }
  if (!merged.getPageCount()) throw new Error('This document has no pages.');
  if (
    Object.keys(values).some((id) => !fields.some((field) => field.id === id))
  )
    throw new Error('A form value refers to an unknown or unsupported field.');
  return { bytes: new Uint8Array(await merged.save()), fields, unsupported };
}
