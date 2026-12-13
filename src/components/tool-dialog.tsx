import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ArrowDownToLine,
  ArrowRight,
  Check,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import type { Tool } from '../types/tool.ts';
import type { Options, OutputFile } from '../types/processing.ts';
import { defaultOptions, generateQRCode, processFiles } from '../processing.ts';
import { download, formatBytes, transformText } from '../utils.ts';
import { icons } from './tool-icons.ts';
import { ExtendedOptions, TextOperation } from '../tool-options.tsx';
import '../editor.css';
import StudioEditorDialog from './studio-editor-dialog.tsx';
import { FinanceToolDialog } from './finance-dialog.tsx';
import { CraftToolDialog } from './craft-dialog.tsx';
import { EmbedDialog } from './embed-dialog.tsx';

const ImageEditor = lazy(() => import('./image-editor.tsx'));
const PDFEditor = lazy(() => import('./pdf-editor.tsx'));
const QREditor = lazy(() => import('./qr-editor.tsx'));

function ImagePreview({ blob, name }: { blob: Blob; name: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url ? <img className="output-preview" src={url} alt={name} /> : null;
}

export function ToolDialog({ tool, close }: { tool: Tool; close: () => void }) {
  if (tool.embed) return <EmbedDialog tool={tool} close={close} />;
  if (tool.category === 'Craft')
    return <CraftToolDialog tool={tool} close={close} />;
  if (tool.category === 'Finance')
    return <FinanceToolDialog tool={tool} close={close} />;
  return tool.id === 'video-trim' || tool.id === 'audio-studio' ? (
    <StudioEditorDialog tool={tool} close={close} />
  ) : (
    <ProcessingToolDialog tool={tool} close={close} />
  );
}

function FileDownload({ file }: { file: OutputFile }) {
  return (
    <div className="result-file">
      <div>
        <strong>{file.name}</strong>
        <small>
          {formatBytes(file.blob.size)}
          {file.originalSize !== undefined &&
            (file.blob.size < file.originalSize
              ? ` · ${Math.round((1 - file.blob.size / file.originalSize) * 100)}% smaller`
              : ' · not smaller than the original')}
        </small>
      </div>
      <button
        className="secondary-button"
        onClick={() => download(file.blob, file.name)}
        aria-label={`Download ${file.name}`}
      >
        <ArrowDownToLine size={16} /> Download
      </button>
    </div>
  );
}

function ProcessingToolDialog({
  tool,
  close,
}: {
  tool: Tool;
  close: () => void;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [options, setOptions] = useState<Options>(defaultOptions);
  const [text, setText] = useState('');
  const [mode, setMode] = useState(
    tool.id === 'text-case'
      ? 'upper'
      : tool.id === 'duplicate-lines'
        ? 'exact'
        : 'encode',
  );
  const [result, setResult] = useState<string | OutputFile[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const isQR = tool.id === 'qr-code';
  const [editing, setEditing] = useState(
    tool.id === 'image-editor' || tool.id === 'pdf-editor' || isQR,
  );
  const [selectionVersion, setSelectionVersion] = useState(0);
  const clearResult = useCallback(() => setResult(null), []);
  const dialog = useRef<HTMLDialogElement>(null);
  const sourceInput = useRef<HTMLInputElement>(null);
  const openSource = useCallback(() => {
    const input = sourceInput.current;
    if (!input) {
      setError('Source file picker is unavailable.');
      return;
    }
    const details = input.closest('details');
    if (details) details.open = true;
    input.click();
  }, []);
  const cancel = useRef<(() => void) | null>(null);
  const cancelled = useRef(false);
  const isImage = tool.id.startsWith('image-');
  const isBackground = tool.id === 'image-background';
  const isMedia = tool.category === 'Video' || tool.category === 'Audio';
  const hasEditor = (isImage && !isBackground) || tool.category === 'PDFs';
  const Icon = icons[tool.icon];
  function toggleEditing() {
    if (
      editing &&
      !window.confirm('Leave the editor? Unexported edits will be discarded.')
    )
      return;
    setEditing(!editing);
    setResult(null);
  }

  useEffect(() => {
    const previous = document.activeElement;
    dialog.current?.showModal();
    return () => {
      cancel.current?.();
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  useEffect(() => {
    setResult(null);
  }, [options]);
  useEffect(() => {
    if (!editing) return;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = overflow;
    };
  }, [editing]);

  function choose(list: FileList | File[] | null) {
    if (!list) return;
    const selected = Array.from(list);
    setError('');
    setResult(null);
    if (!tool.multiple && selected.length > 1) {
      setError('This tool accepts one file at a time.');
      return;
    }
    const accept = tool.accept ?? '';
    const valid = selected.every(
      (file) =>
        accept === '*' ||
        (accept.endsWith('/*')
          ? file.type.startsWith(accept.slice(0, -1))
          : accept.split(',').includes(file.type)),
    );
    if (!valid) {
      setError(
        `Choose supported files: ${accept.replaceAll('image/', '').replaceAll('application/', '').replaceAll('video/*', 'video')}.`,
      );
      return;
    }
    if (isMedia && tool.id.endsWith('-trim'))
      setOptions((current) => ({ ...current, start: '0', end: '' }));
    setFiles(selected);
    setSelectionVersion((version) => version + 1);
  }

  async function run() {
    setError('');
    setResult(null);
    cancelled.current = false;
    setBusy(true);
    try {
      if (
        isImage &&
        tool.id === 'image-resizer' &&
        (!Number.isInteger(Number(options.width)) ||
          Number(options.width) < 1 ||
          Number(options.width) > 8192)
      )
        throw new Error(
          'Width must be a whole number between 1 and 8192 pixels.',
        );
      const output =
        tool.id === 'qr-code'
          ? await generateQRCode(text, options)
          : tool.text
            ? transformText(tool.id, text, mode)
            : await processFiles(
                tool,
                files,
                {
                  ...options,
                  width:
                    tool.id === 'image-resizer' ? Number(options.width) : 0,
                },
                setStatus,
                (fn) => {
                  cancel.current = fn;
                  if (fn && cancelled.current) {
                    fn();
                    throw new Error('Processing cancelled.');
                  }
                },
              );
      if (cancelled.current) throw new Error('Processing cancelled.');
      setResult(output);
    } catch (failure) {
      setError(
        cancelled.current
          ? 'Processing cancelled. Your original file has not changed.'
          : failure instanceof Error
            ? failure.message
            : typeof failure === 'string'
              ? failure
              : 'Processing failed. Please try a different file.',
      );
    } finally {
      setBusy(false);
      setStatus('');
    }
  }

  async function downloadAll() {
    setError('');
    try {
      if (!Array.isArray(result))
        throw new Error('No files are available to download.');
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      result.forEach((file, i) => zip.file(`${i + 1}-${file.name}`, file.blob));
      download(await zip.generateAsync({ type: 'blob' }), 'pocket-tools.zip');
    } catch (failure) {
      setError(
        `Could not create ZIP: ${failure instanceof Error ? failure.message : 'Unknown ZIP error.'}`,
      );
    }
  }

  return (
    <dialog
      ref={dialog}
      className={`tool-dialog ${editing ? 'editor-dialog' : ''}`}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="dialog-heading">
        <span
          className={`tool-icon ${tool.category.split(' ')[0].toLowerCase()}`}
        >
          <Icon size={24} />
        </span>
        <div>
          <h2>{tool.name}</h2>
          <p>{tool.description}</p>
        </div>
        {hasEditor && tool.id !== 'pdf-editor' && (
          <button
            className="secondary-button"
            disabled={busy}
            aria-pressed={!editing}
            onClick={toggleEditing}
          >
            {editing ? 'Batch mode' : 'Editor mode'}
          </button>
        )}
        {editing && Array.isArray(result) && result.length > 0 && (
          <details className="editor-downloads">
            <summary>Downloads ({result.length})</summary>
            <div className="editor-download-list">
              {result.map((file, i) => (
                <FileDownload key={i} file={file} />
              ))}
              {result.length > 1 && (
                <button className="secondary-button" onClick={downloadAll}>
                  Download all as ZIP
                </button>
              )}
            </div>
          </details>
        )}
        <button
          className="icon-button close"
          onClick={close}
          disabled={busy}
          aria-label="Close tool"
        >
          <X />
        </button>
      </div>
      <div className="dialog-content">
        {!editing && (
          <div className="private-note">
            <ShieldCheck size={16} /> Your files stay on your device. Always.
          </div>
        )}
        {editing && tool.category === 'PDFs' && (
          <input
            hidden
            ref={sourceInput}
            type="file"
            accept={tool.accept}
            multiple={tool.multiple}
            aria-label="Open PDF source files"
            onChange={(event) => choose(event.target.files)}
          />
        )}
        {!isQR && !(editing && hasEditor) && (
          <details
            className={editing ? 'editor-source' : 'simple-source'}
            open={!editing || !files.length}
          >
            <summary>Source files and output settings</summary>
            <fieldset disabled={busy} className="tool-fields">
              {tool.text ? (
                <>
                  {(tool.id === 'base64' || tool.id === 'url-encoder') && (
                    <label>
                      Operation
                      <select
                        value={mode}
                        onChange={(event) => {
                          setMode(event.target.value);
                          setResult(null);
                        }}
                      >
                        <option value="encode">Encode</option>
                        <option value="decode">Decode</option>
                      </select>
                    </label>
                  )}
                  <label>
                    Your text
                    <textarea
                      rows={7}
                      placeholder={
                        tool.id === 'json-formatter'
                          ? '{"hello": "world"}'
                          : 'Paste or type your text here...'
                      }
                      value={text}
                      onChange={(event) => {
                        setText(event.target.value);
                        setResult(null);
                      }}
                    />
                  </label>
                  <TextOperation
                    id={tool.id}
                    mode={mode}
                    change={(value) => {
                      setMode(value);
                      setResult(null);
                    }}
                  />
                  <ExtendedOptions
                    id={tool.id}
                    options={options}
                    change={setOptions}
                  />
                </>
              ) : (
                <>
                  <label
                    className="drop-zone"
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault();
                      if (!busy) choose(event.dataTransfer.files);
                    }}
                  >
                    <Upload size={28} />
                    <strong>
                      Drop your {tool.multiple ? 'files' : 'file'} here
                    </strong>
                    <span>
                      or click to browse ·{' '}
                      {isMedia || tool.id === 'file-compress'
                        ? 'up to 200 MB'
                        : 'processed locally'}
                    </span>
                    <input
                      aria-label="Choose files"
                      ref={sourceInput}
                      type="file"
                      accept={tool.accept === '*' ? undefined : tool.accept}
                      multiple={tool.multiple}
                      onChange={(event) => {
                        choose(event.target.files);
                        event.currentTarget.value = '';
                      }}
                    />
                  </label>
                  {files.length > 0 && (
                    <ul className="file-list">
                      {files.map((file, i) => (
                        <li key={`${file.name}-${i}`}>
                          <span>
                            {i + 1}. {file.name}
                          </span>
                          <small>{formatBytes(file.size)}</small>
                          <button
                            className="icon-button"
                            aria-label={`Remove ${file.name}`}
                            onClick={() => {
                              setFiles(files.filter((_, index) => index !== i));
                              setSelectionVersion((version) => version + 1);
                              setResult(null);
                            }}
                          >
                            <X size={15} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {tool.multiple && (
                    <p className="hint">
                      Files are processed in the order listed.
                      {tool.id === 'pdf-editor' &&
                        ' PDF Editor accepts both PDFs and images.'}{' '}
                      Select again to replace the selection.
                    </p>
                  )}
                  {isImage && !isBackground && !editing && (
                    <div className="options">
                      <label>
                        Output format
                        <select
                          value={options.format}
                          onChange={(event) =>
                            setOptions({
                              ...options,
                              format: event.target.value,
                            })
                          }
                        >
                          <option value="image/webp">WebP (recommended)</option>
                          <option value="image/jpeg">
                            JPG (white background)
                          </option>
                          <option value="image/png">PNG (lossless)</option>
                        </select>
                      </label>
                      {!editing && tool.id === 'image-resizer' && (
                        <label>
                          Width (pixels)
                          <input
                            type="number"
                            min="1"
                            max="8192"
                            value={options.width}
                            onChange={(event) =>
                              setOptions({
                                ...options,
                                width: event.target.value,
                              })
                            }
                          />
                          <small>Aspect ratio is preserved.</small>
                        </label>
                      )}
                      {options.format !== 'image/png' && (
                        <label>
                          Quality · {Math.round(options.quality * 100)}%
                          <input
                            type="range"
                            min="0.1"
                            max="1"
                            step="0.05"
                            value={options.quality}
                            onChange={(event) =>
                              setOptions({
                                ...options,
                                quality: Number(event.target.value),
                              })
                            }
                          />
                        </label>
                      )}
                    </div>
                  )}
                  {!editing && tool.id === 'pdf-extract' && (
                    <label>
                      Pages to extract
                      <input
                        value={options.pages}
                        placeholder="1, 3-5"
                        onChange={(event) =>
                          setOptions({ ...options, pages: event.target.value })
                        }
                      />
                      <small>
                        Page numbers start at 1. Encrypted PDFs are not
                        supported.
                      </small>
                    </label>
                  )}
                  {tool.id === 'pdf-merge' && (
                    <p className="hint">
                      Encrypted PDFs are not supported. Merging may invalidate
                      digital signatures.
                    </p>
                  )}
                  {!editing && (
                    <>
                      <ExtendedOptions
                        id={tool.id}
                        options={options}
                        change={setOptions}
                      />
                    </>
                  )}
                  {isMedia && (
                    <p className="warning">
                      The media engine downloads ~32 MB on first use. Processing
                      can take minutes and uses significant memory. Keep this
                      tab open. Desktop browsers are recommended.
                    </p>
                  )}
                  {tool.id === 'video-compressor' && (
                    <div className="options">
                      <label>
                        Maximum width
                        <select
                          value={options.videoWidth}
                          onChange={(event) =>
                            setOptions({
                              ...options,
                              videoWidth: Number(event.target.value),
                            })
                          }
                        >
                          <option value="1920">1920 px</option>
                          <option value="1280">1280 px</option>
                          <option value="854">854 px</option>
                        </select>
                      </label>
                      <label>
                        Compression
                        <select
                          value={options.crf}
                          onChange={(event) =>
                            setOptions({
                              ...options,
                              crf: Number(event.target.value),
                            })
                          }
                        >
                          <option value="23">Gentle (better quality)</option>
                          <option value="28">Balanced</option>
                          <option value="34">Strong (smaller file)</option>
                        </select>
                      </label>
                    </div>
                  )}
                </>
              )}
            </fieldset>
          </details>
        )}
        {isQR && (
          <Suspense fallback={<p role="status">Loading QR editor...</p>}>
            <QREditor result={setResult} changed={clearResult} />
          </Suspense>
        )}
        {editing && !isQR && hasEditor && (
          <Suspense fallback={<p role="status">Loading local editor...</p>}>
            {isImage ? (
              <ImageEditor
                imported={(file) => choose([file])}
                key={selectionVersion}
                files={files}
                options={options}
                result={setResult}
                changed={clearResult}
              />
            ) : (
              <PDFEditor
                open={openSource}
                key={selectionVersion}
                files={files}
                result={setResult}
                changed={clearResult}
              />
            )}
          </Suspense>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {!editing && (
          <div className="run-row">
            <button
              className="primary-button"
              onClick={run}
              disabled={busy || (!tool.text && !files.length)}
            >
              {busy
                ? 'Working...'
                : isBackground
                  ? 'Remove background'
                  : tool.id === 'qr-code'
                    ? 'Generate QR code'
                    : tool.text
                      ? 'Process text'
                      : 'Process files'}
              {!busy && <ArrowRight size={17} />}
            </button>
            {busy && (isMedia || isBackground) && (
              <button
                className="secondary-button"
                onClick={() => {
                  cancelled.current = true;
                  cancel.current?.();
                }}
              >
                Cancel
              </button>
            )}
          </div>
        )}
        <p className="status" role="status" aria-live="polite">
          {status}
        </p>
        {!editing && result !== null && (
          <div className="results">
            <h3>
              <Check size={18} /> Ready to go
            </h3>
            {typeof result === 'string' ? (
              <>
                <pre>{result}</pre>
                <button
                  className="secondary-button"
                  onClick={() =>
                    download(
                      new Blob([result], { type: 'text/plain;charset=utf-8' }),
                      'result.txt',
                    )
                  }
                >
                  <ArrowDownToLine size={16} /> Download text
                </button>
              </>
            ) : (
              <>
                {isBackground && files[0] && (
                  <div className="background-previews">
                    <figure>
                      <figcaption>Original</figcaption>
                      <ImagePreview blob={files[0]} name="Original image" />
                    </figure>
                    <figure>
                      <figcaption>Background removed</figcaption>
                      <ImagePreview
                        blob={result[0].blob}
                        name="Background removed image"
                      />
                    </figure>
                  </div>
                )}
                {isImage &&
                  !isBackground &&
                  result.map((file, i) => (
                    <ImagePreview key={i} blob={file.blob} name={file.name} />
                  ))}
                {result.map((file, i) => (
                  <FileDownload key={i} file={file} />
                ))}
                {result.length > 1 && (
                  <button className="secondary-button" onClick={downloadAll}>
                    Download all as ZIP
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}
