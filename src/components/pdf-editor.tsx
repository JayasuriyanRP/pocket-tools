import { useEffect, useMemo, useRef, useState } from 'react';
import { PDFViewer, ToolbarItem } from '@embedpdf/viewer-react';
import { ArrowDownToLine, FolderOpen, Merge, Scissors } from 'lucide-react';
import type {
  DocumentEntry,
  Viewer,
  LayoutFunction,
} from '@embedpdf/viewer-react';
import {
  preparePDFDocuments,
  mergeEditedPDFs,
  splitEditedPDF,
} from '../pdf-files.ts';
import type { OutputFile } from '../types/processing.ts';
import { useEditorTheme } from './editor-theme.ts';

const downloadLayout: LayoutFunction = (layout, { size }) => {
  if (size === 'compact')
    return layout.addBar('pdf-files', {
      place: 'bottom',
      start: [{ custom: 'open-sources' }],
      end: [
        { custom: 'merge-sources' },
        { custom: 'split-source' },
        { custom: 'prepare-download' },
      ],
    });
  return layout
    .add({ custom: 'open-sources' }, { to: 'main', section: 'start' })
    .add({ custom: 'merge-sources' }, { to: 'main', section: 'end' })
    .add({ custom: 'split-source' }, { to: 'main', section: 'end' })
    .add({ custom: 'prepare-download' }, { to: 'main', section: 'end' });
};

export default function PDFEditor({
  files,
  result,
  changed,
  open,
}: {
  files: File[];
  result: (files: OutputFile[]) => void;
  changed: () => void;
  open: () => void;
}) {
  const theme = useEditorTheme();
  const engine = useMemo(
    () => ({ assetsUrl: new URL('embedpdf/', document.baseURI).href }),
    [],
  );
  const viewer = useRef<Viewer | null>(null);
  const mounted = useRef(true);
  const abort = useRef<AbortController | null>(null);
  const [documents, setDocuments] = useState<DocumentEntry[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const actionStyle = {
    color: theme.text,
    background: theme.surface,
    border: 0,
    padding: 8,
    borderRadius: 'var(--radius-sm)',
  };
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      abort.current?.abort();
    };
  }, []);
  useEffect(() => {
    let disposed = false;
    setDocuments(null);
    setReady(false);
    setError('');
    if (!files.length) {
      setDocuments([]);
      return;
    }
    void preparePDFDocuments(files).then(
      (entries) => {
        if (!disposed) setDocuments(entries);
      },
      (failure: unknown) => {
        if (!disposed)
          setError(
            failure instanceof Error
              ? failure.message
              : 'PDF sources could not be opened.',
          );
      },
    );
    return () => {
      disposed = true;
    };
  }, [files]);
  async function save(mode: 'active' | 'merge' | 'split') {
    const handle = viewer.current;
    if (!handle) {
      setError('Wait for the PDF editor to finish opening.');
      return;
    }
    setBusy(true);
    setError('');
    changed();
    const controller = new AbortController();
    abort.current = controller;
    try {
      const active = handle.documents.getActive();
      if (!active || active.status !== 'ready')
        throw new Error('Choose an opened PDF first.');
      let output: OutputFile[];
      if (mode === 'merge') {
        const opened = handle.documents.list();
        if (opened.some((entry) => entry.status !== 'ready'))
          throw new Error(
            'Wait for all PDFs to finish opening before merging.',
          );
        const bytes: Uint8Array[] = [];
        for (const entry of opened)
          bytes.push(
            await handle.documents.download(entry.id, {
              mode: 'rewrite',
              signal: controller.signal,
            }),
          );
        output = [
          {
            name: 'merged-document.pdf',
            blob: new Blob([await mergeEditedPDFs(bytes)], {
              type: 'application/pdf',
            }),
          },
        ];
      } else {
        const bytes = await handle.documents.download(active.id, {
          mode: 'rewrite',
          signal: controller.signal,
        });
        output =
          mode === 'split'
            ? (await splitEditedPDF(bytes)).map((page, index) => ({
                name: `edited-page-${index + 1}.pdf`,
                blob: new Blob([new Uint8Array(page)], {
                  type: 'application/pdf',
                }),
              }))
            : [
                {
                  name: `${(active.name ?? 'document').replace(/\.pdf$/i, '')}-edited.pdf`,
                  blob: new Blob([new Uint8Array(bytes)], {
                    type: 'application/pdf',
                  }),
                },
              ];
      }
      if (mounted.current) result(output);
    } catch (failure) {
      if (mounted.current)
        setError(
          failure instanceof Error ? failure.message : 'PDF export failed.',
        );
    } finally {
      if (mounted.current) setBusy(false);
      abort.current = null;
    }
  }
  return (
    <section className="interactive-editor" aria-label="Interactive PDF editor">
      {documents && (
        <div
          className="sdk-pdf-editor"
          onPointerDownCapture={changed}
          onInputCapture={changed}
          onKeyDownCapture={changed}
        >
          <PDFViewer
            documents={documents}
            engine={engine}
            theme={{
              preference: theme.mode,
              accent: theme.accent,
              tokens: {
                background: theme.background,
                surface: theme.surface,
                text: theme.text,
                border: theme.border,
                font: theme.font,
              },
            }}
            style={{ height: '100%', width: '100%' }}
            layout={downloadLayout}
            onReady={(handle) => {
              viewer.current = handle;
              const updateReady = () => {
                if (mounted.current)
                  setReady(handle.documents.getActive()?.status === 'ready');
              };
              updateReady();
              handle.documents.onOpened(updateReady);
              handle.documents.onClosed(updateReady);
              handle.documents.onActiveChanged(updateReady);
              handle.documents.onOpenFailed((event) => {
                if (mounted.current) setError(event.error.message);
              });
              handle.documents.onUnsavedChangesChanged(() => {
                if (mounted.current) changed();
              });
            }}
          >
            <ToolbarItem id="open-sources">
              <button
                style={actionStyle}
                aria-label="Open PDF or image sources"
                title="Open or replace PDF/image sources"
                disabled={busy}
                onClick={open}
              >
                <FolderOpen size={18} />
              </button>
            </ToolbarItem>
            <ToolbarItem id="merge-sources">
              <button
                style={actionStyle}
                aria-label="Merge all opened PDFs"
                title="Merge all opened PDFs"
                disabled={busy || !ready}
                onClick={() => void save('merge')}
              >
                <Merge size={18} />
              </button>
            </ToolbarItem>
            <ToolbarItem id="split-source">
              <button
                style={actionStyle}
                aria-label="Split active PDF"
                title="Split active PDF"
                disabled={busy || !ready}
                onClick={() => void save('split')}
              >
                <Scissors size={18} />
              </button>
            </ToolbarItem>
            <ToolbarItem id="prepare-download">
              <button
                style={actionStyle}
                type="button"
                aria-label="Prepare PDF download"
                title="Prepare PDF download"
                disabled={busy || !ready}
                onClick={() => {
                  if (!busy) void save('active');
                }}
              >
                <ArrowDownToLine size={18} />
              </button>
            </ToolbarItem>
          </PDFViewer>
        </div>
      )}
      <details className="editor-help">
        <summary>PDF editing &amp; export tips</summary>
        <p className="hint">
          Open PDF or image sources from the folder button in the toolbar. Each
          source opens in its own tab. Use the viewer's native annotation, form,
          signature, redaction, page and history tools. Merge/split include
          current edits and flatten form fields; sources stay unchanged.
        </p>
      </details>
      {!documents && !error && <p role="status">Opening PDF sources...</p>}
      {busy && <p role="status">Preparing edited PDFs...</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
