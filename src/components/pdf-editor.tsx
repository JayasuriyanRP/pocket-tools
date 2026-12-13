import { useEffect, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import workerURL from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { exportCanvas, paintMarks } from '../editor.ts';
import { exportEditedPDF } from '../pdf-editor.ts';
import type { EditorPage } from '../types/editor.ts';
import type { OutputFile } from '../types/processing.ts';
import { useEditorHistory } from './editor-history.ts';
import { MarkControls, MarkSurface } from './mark-editor.tsx';
import type { MarkSettings } from './mark-editor.tsx';

GlobalWorkerOptions.workerSrc = workerURL;

function PageCanvas({
  document,
  entry,
  maximum,
  report,
}: {
  document: PDFDocumentProxy;
  entry: EditorPage;
  maximum: number;
  report: (error: string) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let disposed = false;
    let task: RenderTask | undefined;
    void (async () => {
      try {
        const page = await document.getPage(entry.index + 1);
        if (disposed) return;
        const rotation = (page.rotate + entry.rotation) % 360;
        const original = page.getViewport({ scale: 1, rotation });
        const viewport = page.getViewport({
          scale: maximum / Math.max(original.width, original.height),
          rotation,
        });
        // Render offscreen so a cancelled task never shares the visible canvas.
        const rendered = window.document.createElement('canvas');
        rendered.width = Math.ceil(viewport.width);
        rendered.height = Math.ceil(viewport.height);
        task = page.render({ canvas: rendered, viewport });
        await task.promise;
        if (disposed || !canvas.current) return;
        const context = rendered.getContext('2d');
        if (!context) throw new Error('PDF canvas preview is unavailable.');
        paintMarks(context, entry.marks, rendered.width, rendered.height);
        canvas.current.width = rendered.width;
        canvas.current.height = rendered.height;
        const visible = canvas.current.getContext('2d');
        if (!visible) throw new Error('PDF canvas preview is unavailable.');
        visible.drawImage(rendered, 0, 0);
      } catch (failure) {
        if (!disposed)
          report(
            failure instanceof Error ? failure.message : 'PDF preview failed.',
          );
      }
    })();
    return () => {
      disposed = true;
      task?.cancel();
    };
  }, [document, entry, maximum, report]);
  return (
    <canvas
      ref={canvas}
      aria-label={`Preview of source page ${entry.index + 1}`}
    />
  );
}

async function openFiles(files: File[]) {
  if (files.reduce((size, file) => size + file.size, 0) > 50 * 1024 ** 2)
    throw new Error('Interactive PDFs are limited to 50 MB total.');
  const merged = await PDFDocument.create();
  for (const file of files) {
    if (file.type === 'application/pdf') {
      const source = await PDFDocument.load(await file.arrayBuffer());
      if (source.getPageCount() + merged.getPageCount() > 100)
        throw new Error('The interactive PDF editor supports up to 100 pages.');
      for (const page of await merged.copyPages(
        source,
        source.getPageIndices(),
      ))
        merged.addPage(page);
    } else {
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
  return new Uint8Array(await merged.save());
}

function PDFWorkspace({
  document: renderer,
  bytes,
  split,
  result,
  changed,
}: {
  document: PDFDocumentProxy;
  bytes: Uint8Array;
  split: boolean;
  result: (files: OutputFile[]) => void;
  changed: () => void;
}) {
  const history = useEditorHistory<EditorPage[]>(
    Array.from({ length: renderer.numPages }, (_, index) => ({
      id: `page-${index}`,
      index,
      rotation: 0,
      selected: true,
      marks: [],
    })),
  );
  const { value: pages, change } = history;
  const [active, setActive] = useState(pages[0].id);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<MarkSettings>({
    tool: 'select',
    color: getComputedStyle(document.documentElement)
      .getPropertyValue('--accent')
      .trim(),
    size: 3,
    text: '',
  });
  const drag = useRef<string | null>(null);
  const mounted = useRef(true);
  const entry = pages.find((page) => page.id === active) ?? pages[0];
  const selected = pages.filter((page) => page.selected).length;

  useEffect(changed, [pages, changed]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function update(next: EditorPage) {
    setError('');
    change(pages.map((page) => (page.id === next.id ? next : page)));
  }
  function move(id: string, target: number) {
    const from = pages.findIndex((page) => page.id === id);
    if (from < 0 || target < 0 || target >= pages.length || from === target)
      return;
    const next = [...pages];
    next.splice(target, 0, next.splice(from, 1)[0]);
    change(next);
  }
  function rotate(page: EditorPage) {
    if (page.marks.length) {
      setError(
        'Rotate pages before annotating. Clear annotations on this page to rotate it.',
      );
      return;
    }
    update({ ...page, rotation: (page.rotation + 90) % 360 });
  }
  function remove() {
    if (pages.length === 1) {
      setError('Keep at least one page in the document.');
      return;
    }
    const next = pages.filter((page) => page.id !== entry.id);
    setActive(next[0].id);
    change(next);
  }
  async function save() {
    setError('');
    setSaving(true);
    try {
      if (!selected) throw new Error('Select at least one page to export.');
      const output = await exportEditedPDF(bytes, pages, split);
      if (mounted.current) result(output);
    } catch (failure) {
      if (mounted.current)
        setError(
          failure instanceof Error ? failure.message : 'PDF export failed.',
        );
    } finally {
      if (mounted.current) setSaving(false);
    }
  }

  return (
    <section className="interactive-editor" aria-label="Interactive PDF editor">
      <p className="warning">
        This editor adds visible annotations, not changes to existing text or
        images. It does not securely redact content or preserve digital
        signatures. Drawn signatures are not cryptographic signatures.
      </p>
      <fieldset className="tool-fields" disabled={saving}>
        <div className="editor-toolbar">
          <button
            className="secondary-button"
            onClick={() =>
              change(pages.map((page) => ({ ...page, selected: true })))
            }
          >
            Select all pages
          </button>
          <button
            className="secondary-button"
            onClick={() =>
              change(pages.map((page) => ({ ...page, selected: false })))
            }
          >
            Deselect all pages
          </button>
          <button
            className="secondary-button"
            disabled={!history.canUndo}
            onClick={history.undo}
          >
            Undo
          </button>
          <button
            className="secondary-button"
            disabled={!history.canRedo}
            onClick={history.redo}
          >
            Redo
          </button>
        </div>
        <p className="hint">
          Drag thumbnails to reorder, or use the earlier/later buttons. Only
          checked pages are exported. Rotate before annotating; annotations
          become PDF page content while existing content stays intact. PDF text
          supports Western Latin characters using Helvetica.
        </p>
        <div className="pdf-thumbnails" aria-label="PDF page thumbnails">
          {pages.map((page, index) => (
            <div
              key={page.id}
              className={`pdf-thumbnail ${entry.id === page.id ? 'active' : ''}`}
              draggable={!saving}
              onDragStart={(event) => {
                drag.current = page.id;
                event.dataTransfer.setData('text/plain', page.id);
                event.dataTransfer.effectAllowed = 'move';
              }}
              onDragEnd={() => {
                drag.current = null;
              }}
              onDragOver={(event) => {
                if (drag.current) event.preventDefault();
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (drag.current && !saving) move(drag.current, index);
                drag.current = null;
              }}
            >
              <button
                className="pdf-page-preview"
                aria-label={`Edit page ${index + 1} (source ${page.index + 1})`}
                aria-pressed={entry.id === page.id}
                onClick={() => setActive(page.id)}
              >
                <PageCanvas
                  document={renderer}
                  entry={page}
                  maximum={160}
                  report={setError}
                />
              </button>
              <label>
                <input
                  type="checkbox"
                  checked={page.selected}
                  onChange={(event) =>
                    update({ ...page, selected: event.target.checked })
                  }
                />
                Page {index + 1} · source {page.index + 1}
              </label>
              <div className="editor-toolbar">
                <button
                  className="secondary-button"
                  aria-label={`Move page ${index + 1} earlier`}
                  disabled={index === 0}
                  onClick={() => move(page.id, index - 1)}
                >
                  ←
                </button>
                <button
                  className="secondary-button"
                  aria-label={`Move page ${index + 1} later`}
                  disabled={index === pages.length - 1}
                  onClick={() => move(page.id, index + 1)}
                >
                  →
                </button>
              </div>
            </div>
          ))}
        </div>
        <h3>Editing source page {entry.index + 1}</h3>
        <div className="editor-toolbar">
          <button className="secondary-button" onClick={() => rotate(entry)}>
            Rotate page 90°
          </button>
          <button className="secondary-button" onClick={remove}>
            Delete page
          </button>
          <button
            className="secondary-button"
            disabled={!entry.marks.length}
            onClick={() => update({ ...entry, marks: [] })}
          >
            Clear page annotations
          </button>
        </div>
        <MarkControls settings={settings} change={setSettings} />
        <p className="hint">
          Click to place text; drag to draw, highlight, or sign. Focus the
          canvas and press Enter to place text at the top left.
        </p>
        <MarkSurface
          key={entry.id}
          label="PDF annotation canvas"
          marks={entry.marks}
          settings={settings}
          report={setError}
          add={(mark) => update({ ...entry, marks: [...entry.marks, mark] })}
        >
          <PageCanvas
            document={renderer}
            entry={entry}
            maximum={1100}
            report={setError}
          />
        </MarkSurface>
        <button className="primary-button" onClick={save} disabled={!selected}>
          {saving
            ? 'Exporting...'
            : split
              ? `Split ${selected} selected pages`
              : `Export ${selected} selected pages`}
        </button>
      </fieldset>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

export default function PDFEditor(props: {
  files: File[];
  id: string;
  result: (files: OutputFile[]) => void;
  changed: () => void;
}) {
  const [loaded, setLoaded] = useState<{
    bytes: Uint8Array;
    document: PDFDocumentProxy;
  } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let disposed = false;
    let task: ReturnType<typeof getDocument> | undefined;
    void (async () => {
      try {
        const bytes = await openFiles(props.files);
        if (disposed) return;
        task = getDocument({
          data: bytes.slice(),
          useSystemFonts: true,
          cMapUrl: `${new URL('./pdfjs/cmaps/', window.location.href)}`,
          cMapPacked: true,
          standardFontDataUrl: `${new URL('./pdfjs/standard_fonts/', window.location.href)}`,
          wasmUrl: `${new URL('./pdfjs/wasm/', window.location.href)}`,
        });
        const document = await task.promise;
        if (!disposed) setLoaded({ bytes, document });
      } catch (failure) {
        if (!disposed)
          setError(
            failure instanceof Error
              ? failure.message
              : 'PDF could not be opened.',
          );
      }
    })();
    return () => {
      disposed = true;
      void task
        ?.destroy()
        .catch((failure: unknown) =>
          console.error('PDF renderer cleanup failed.', failure),
        );
    };
  }, [props.files]);
  return loaded ? (
    <PDFWorkspace
      {...props}
      bytes={loaded.bytes}
      document={loaded.document}
      split={props.id === 'pdf-split'}
    />
  ) : error ? (
    <p role="alert" className="error">
      {error}
    </p>
  ) : (
    <p role="status">Opening PDF pages...</p>
  );
}
