import { useEffect, useRef, useState } from 'react';
import { exportCanvas, renderImage, selectionRectangle } from '../editor.ts';
import type { ImageEdits, Point } from '../types/editor.ts';
import type { Options, OutputFile } from '../types/processing.ts';
import { useEditorHistory } from './editor-history.ts';
import { MarkControls, MarkSurface } from './mark-editor.tsx';
import type { MarkSettings } from './mark-editor.tsx';

function ImageWorkspace({
  file,
  id,
  options,
  result,
  changed,
}: {
  file: File;
  id: string;
  options: Options;
  result: (files: OutputFile[]) => void;
  changed: () => void;
}) {
  const history = useEditorHistory<ImageEdits>({
    crop: { x: 0, y: 0, width: 1, height: 1 },
    width: 1200,
    rotation: id === 'image-rotate' ? 90 : 0,
    brightness: 100,
    contrast: 100,
    saturation: 100,
    marks: [],
  });
  const { value: edits, change } = history;
  const [image, setImage] = useState<ImageBitmap | null>(null);
  const [original, setOriginal] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [cropMode, setCropMode] = useState(id === 'image-crop');
  const [settings, setSettings] = useState<MarkSettings>({
    tool: id === 'image-watermark' ? 'text' : 'select',
    color: getComputedStyle(document.documentElement)
      .getPropertyValue('--accent')
      .trim(),
    size: 5,
    text: '',
  });
  const canvas = useRef<HTMLCanvasElement>(null);
  const cropStart = useRef<Point | null>(null);
  const [cropDraft, setCropDraft] = useState(edits.crop);
  const ready = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    let disposed = false;
    let bitmap: ImageBitmap | undefined;
    let url = '';
    mounted.current = true;
    ready.current = false;
    void (async () => {
      try {
        if (file.size > 20 * 1024 ** 2)
          throw new Error('Interactive images are limited to 20 MB each.');
        bitmap = await createImageBitmap(file);
        if (disposed) return bitmap.close();
        if (
          bitmap.width * bitmap.height > 32_000_000 ||
          Math.max(bitmap.width, bitmap.height) > 8192
        )
          throw new Error(
            'Interactive images are limited to 32 megapixels and 8192 pixels per side.',
          );
        url = URL.createObjectURL(file);
        setOriginal(url);
        setImage(bitmap);
      } catch (failure) {
        bitmap?.close();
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
      mounted.current = false;
      bitmap?.close();
      if (url) URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    if (image && !ready.current) {
      ready.current = true;
      history.reset({
        ...edits,
        width: id === 'image-resizer' ? 1200 : image.width,
      });
    }
  }, [image, id, history, edits]);

  useEffect(changed, [edits, changed]);

  useEffect(() => {
    if (!image || !canvas.current) return;
    try {
      const preview = renderImage(image, edits, options.format, 1000);
      canvas.current.width = preview.width;
      canvas.current.height = preview.height;
      const context = canvas.current.getContext('2d');
      if (!context) throw new Error('Canvas preview is unavailable.');
      context.drawImage(preview, 0, 0);
      setError('');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Preview failed.');
    }
  }, [image, edits, options.format]);

  function cropPoint(event: React.PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
    };
  }

  async function save() {
    setSaving(true);
    setError('');
    try {
      if (!image) throw new Error('Wait for the image to load.');
      const output = renderImage(image, edits, options.format);
      const blob = await exportCanvas(output, options.format, options.quality);
      if (mounted.current)
        result([
          {
            name: `${file.name.replace(/\.[^.]+$/, '')}-edited.${options.format.split('/')[1].replace('jpeg', 'jpg')}`,
            blob,
            originalSize: file.size,
          },
        ]);
    } catch (failure) {
      if (mounted.current)
        setError(
          failure instanceof Error ? failure.message : 'Image export failed.',
        );
    } finally {
      if (mounted.current) setSaving(false);
    }
  }

  return (
    <section
      className="interactive-editor"
      aria-label="Interactive image editor"
    >
      <p className="hint">
        Edits apply to this image only. Export each edited image before
        switching files. Overlays are positioned on the final image.
      </p>
      <fieldset disabled={saving || !image} className="tool-fields">
        <div className="editor-toolbar">
          <button
            className="secondary-button"
            onClick={() => {
              setCropMode(!cropMode);
              setCropDraft(edits.crop);
            }}
            aria-pressed={cropMode}
          >
            Drag to crop
          </button>
          <button
            className="secondary-button"
            onClick={() =>
              change({ ...edits, rotation: (edits.rotation + 90) % 360 })
            }
          >
            Rotate 90°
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
          <button
            className="secondary-button"
            disabled={!edits.marks.length}
            onClick={() => change({ ...edits, marks: [] })}
          >
            Clear annotations
          </button>
        </div>
        <div className="editor-controls">
          <label>
            Image width (pixels)
            <input
              type="number"
              min="1"
              max="8192"
              value={edits.width}
              onChange={(event) =>
                change({ ...edits, width: Number(event.target.value) })
              }
            />
          </label>
          {(['brightness', 'contrast', 'saturation'] as const).map((name) => (
            <label key={name}>
              {name[0].toUpperCase() + name.slice(1)} · {edits[name]}%
              <input
                type="range"
                min="0"
                max="200"
                step="5"
                value={edits[name]}
                onChange={(event) =>
                  change({ ...edits, [name]: Number(event.target.value) })
                }
              />
            </label>
          ))}
        </div>
        {cropMode && original && (
          <>
            <p className="hint">
              Drag across the original to choose a crop, or use the percentage
              fields. The preview below shows the result.
            </p>
            <div
              className="editor-crop editor-stage"
              role="group"
              aria-label="Drag crop selection"
              onPointerDown={(event) => {
                if (event.button !== 0) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                cropStart.current = cropPoint(event);
              }}
              onPointerMove={(event) => {
                if (cropStart.current)
                  setCropDraft(
                    selectionRectangle(cropStart.current, cropPoint(event)),
                  );
              }}
              onPointerUp={(event) => {
                if (!cropStart.current) return;
                const crop = selectionRectangle(
                  cropStart.current,
                  cropPoint(event),
                );
                cropStart.current = null;
                if (crop.width < 0.01 || crop.height < 0.01) {
                  setError('Drag a crop at least 1% wide and high.');
                  return;
                }
                setCropDraft(crop);
                change({ ...edits, crop });
              }}
              onPointerCancel={() => {
                cropStart.current = null;
                setCropDraft(edits.crop);
              }}
            >
              <img
                src={original}
                alt="Original image for crop selection"
                draggable={false}
              />
              <div
                className="editor-crop-box"
                style={{
                  left: `${cropDraft.x * 100}%`,
                  top: `${cropDraft.y * 100}%`,
                  width: `${cropDraft.width * 100}%`,
                  height: `${cropDraft.height * 100}%`,
                }}
              />
            </div>
            <div className="editor-controls">
              {(['x', 'y', 'width', 'height'] as const).map((key) => (
                <label key={key}>
                  Crop {key} (%)
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={Math.round(edits.crop[key] * 1000) / 10}
                    onChange={(event) => {
                      const crop = {
                        ...edits.crop,
                        [key]: Number(event.target.value) / 100,
                      };
                      setCropDraft(crop);
                      change({ ...edits, crop });
                    }}
                  />
                </label>
              ))}
              <button
                className="secondary-button"
                onClick={() => {
                  const crop = { x: 0, y: 0, width: 1, height: 1 };
                  setCropDraft(crop);
                  change({ ...edits, crop });
                }}
              >
                Reset crop
              </button>
            </div>
          </>
        )}
        <MarkControls settings={settings} change={setSettings} />
        <p className="hint">
          Choose a tool, then click or draw on the preview. Text can also be
          placed at the top left by focusing the preview and pressing Enter.
        </p>
        <MarkSurface
          label="Image editing canvas"
          marks={edits.marks}
          settings={settings}
          report={setError}
          add={(mark) => change({ ...edits, marks: [...edits.marks, mark] })}
        >
          <canvas ref={canvas} aria-label="Live edited image preview" />
        </MarkSurface>
        <button className="primary-button" onClick={save}>
          {saving ? 'Exporting...' : 'Export edited image'}
        </button>
      </fieldset>
      {!image && !error && <p role="status">Opening image...</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

export default function ImageEditor(props: {
  files: File[];
  id: string;
  options: Options;
  result: (files: OutputFile[]) => void;
  changed: () => void;
}) {
  const [index, setIndex] = useState(0);
  return (
    <>
      {props.files.length > 1 && (
        <label>
          Image to edit
          <select
            value={index}
            onChange={(event) => {
              if (
                !window.confirm(
                  'Switch images? Export the current image first; its edits will be discarded.',
                )
              )
                return;
              setIndex(Number(event.target.value));
              props.changed();
            }}
          >
            {props.files.map((file, i) => (
              <option key={i} value={i}>
                {i + 1}. {file.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <ImageWorkspace key={index} {...props} file={props.files[index]} />
    </>
  );
}
