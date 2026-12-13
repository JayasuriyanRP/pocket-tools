import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ImageEditor as PhotoEditor,
  aspectOption,
} from '@ascentsparksoftware/react-image-editor';
import type { AspBackgroundRemovalLoader } from '@ascentsparksoftware/react-image-editor';
import '@ascentsparksoftware/react-image-editor/styles.css';
import { defaultOptions } from '../processing.ts';
import type { Options, OutputFile } from '../types/processing.ts';
import { useEditorTheme } from './editor-theme.ts';

const fonts = [
  { label: 'System sans-serif', value: 'sans-serif' },
  { label: 'Coding / monospace', value: 'monospace' },
  { label: 'Serif', value: 'serif' },
];

export default function ImageEditor({
  files,
  options,
  result,
  changed,
  imported,
}: {
  files: File[];
  options: Options;
  result: (files: OutputFile[]) => void;
  changed: () => void;
  imported: (file: File) => void;
}) {
  const theme = useEditorTheme();
  const [index, setIndex] = useState(0);
  const [ready, setReady] = useState(!files.length);
  const [size, setSize] = useState({ width: 1, height: 1 });
  const originalAspect = useMemo(
    () => aspectOption(size.width, size.height, 'Original size'),
    [size],
  );
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [running, setRunning] = useState(false);
  const cancel = useRef<(() => void) | null>(null);
  const cancelled = useRef(false);
  const mounted = useRef(true);
  const file = files[index];
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      cancelled.current = true;
      cancel.current?.();
    };
  }, []);
  useEffect(() => {
    let disposed = false;
    if (!file) {
      setReady(true);
      return;
    }
    setReady(false);
    setError('');
    void (async () => {
      try {
        if (file.size > 20 * 1024 ** 2)
          throw new Error('Images are limited to 20 MB each.');
        const bitmap = await createImageBitmap(file);
        try {
          if (
            bitmap.width * bitmap.height > 32_000_000 ||
            Math.max(bitmap.width, bitmap.height) > 8192
          )
            throw new Error(
              'Images are limited to 32 megapixels and 8192 pixels per side.',
            );
          if (!disposed)
            setSize({ width: bitmap.width, height: bitmap.height });
        } finally {
          bitmap.close();
        }
        if (!disposed) setReady(true);
      } catch (failure) {
        if (!disposed)
          setError(
            failure instanceof Error
              ? failure.message
              : 'Image could not be opened.',
          );
      }
    })();
    return () => {
      disposed = true;
    };
  }, [file]);
  const backgroundRemovalLoader: AspBackgroundRemovalLoader = async () => ({
    removeBackground: async (source) => {
      cancelled.current = false;
      setRunning(true);
      setError('');
      try {
        if (
          typeof source === 'string' &&
          !source.startsWith('blob:') &&
          !source.startsWith('data:image/')
        )
          throw new Error('Background removal requires a local image.');
        const blob =
          typeof source === 'string'
            ? await (await fetch(source)).blob()
            : source;
        const { removeBackground } = await import('../background.ts');
        if (cancelled.current) throw new Error('Background removal cancelled.');
        const output = await removeBackground(
          new File([blob], 'edited-image.png', { type: blob.type }),
          defaultOptions,
          (message) => {
            if (mounted.current) setStatus(message);
          },
          (stop) => {
            cancel.current = stop;
            if (stop && cancelled.current) stop();
          },
        );
        if (cancelled.current || !mounted.current)
          throw new Error('Background removal cancelled.');
        return output[0].blob;
      } finally {
        cancel.current = null;
        if (mounted.current) {
          setRunning(false);
          setStatus('');
        }
      }
    },
  });
  function saved(blob: Blob) {
    if (!mounted.current) return;
    const extension =
      blob.type === 'image/jpeg' ? 'jpg' : blob.type.split('/')[1];
    result([
      {
        name: `${file?.name.replace(/\.[^.]+$/, '') ?? 'image'}-edited.${extension}`,
        blob,
        originalSize: file?.size,
      },
    ]);
  }
  return (
    <section
      className="interactive-editor"
      aria-label="Interactive image editor"
    >
      {files.length > 1 && (
        <div className="editor-toolbar">
          <label>
            Image to edit
            <select
              value={index}
              disabled={running}
              onChange={(event) => {
                if (
                  !window.confirm(
                    'Switch images? Export the current image first; unsaved edits will be discarded.',
                  )
                )
                  return;
                changed();
                setIndex(Number(event.target.value));
              }}
            >
              {files.map((entry, i) => (
                <option key={i} value={i}>
                  {i + 1}. {entry.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {ready && (
        <div
          className="sdk-image-editor"
          onPointerDownCapture={changed}
          onInputCapture={changed}
          onKeyDownCapture={changed}
        >
          <PhotoEditor
            key={index}
            src={file}
            mode="full"
            cropFrame="fixed"
            initialAspect={file ? originalAspect : undefined}
            aspectRatios={file ? [originalAspect] : []}
            fitMode="contain"
            exportTarget={file ? size : undefined}
            width="100%"
            height="100%"
            baseColor={theme.background}
            accentColor={theme.accent}
            themeMode={theme.mode}
            fonts={fonts}
            exportFormats={['png', 'jpeg', 'webp']}
            exportQuality={Math.round(options.quality * 100)}
            showDownload={false}
            commitLabel="Prepare download"
            backgroundRemovalLoader={backgroundRemovalLoader}
            onSaved={saved}
            onImageLoaded={(source) => {
              if (source instanceof File && source !== file) imported(source);
            }}
            onError={(failure) => {
              if (mounted.current) setError(failure.message);
            }}
          />
        </div>
      )}
      {!ready && !error && <p role="status">Opening image...</p>}
      <details className="editor-help">
        <summary>Editing tips &amp; local AI requirements</summary>
        <p className="hint">
          Use the editor's Image menu to open or replace an image. Export
          prepares a file in Downloads in the header. Format and quality are
          selected in its Export menu. Original size is the default crop/export
          frame; choose Free before changing the canvas dimensions.
        </p>
        <p className="warning">
          AI background removal runs locally and downloads ~44 MB plus its
          runtime on first use. Resize to at most 4096 pixels per side before
          using it.
        </p>
      </details>
      {running && (
        <button
          className="secondary-button"
          onClick={() => {
            cancelled.current = true;
            cancel.current?.();
          }}
        >
          Cancel background removal
        </button>
      )}
      {status && <p role="status">{status}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
