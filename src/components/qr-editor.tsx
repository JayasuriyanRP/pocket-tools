import { useEffect, useRef, useState } from 'react';
import type { SetStateAction } from 'react';
import { Link, Type, Wifi, Mail, Phone } from 'lucide-react';
import { EditorMenuBar } from './editor-menu-bar.tsx';
import { useEditorHistory } from './editor-history.ts';
import {
  createStyledQR,
  dotStyles,
  cornerStyles,
  eyeStyles,
  gradientStyles,
} from '../qr-style.ts';
import type { QRContent, QRDesign, QRSession } from '../types/qr.ts';
import type { OutputFile } from '../types/processing.ts';

const presets = [
  { preset: 'url', label: 'Website URL', icon: Link },
  { preset: 'text', label: 'Plain text', icon: Type },
  { preset: 'wifi', label: 'Wi-Fi network', icon: Wifi },
  { preset: 'email', label: 'Email', icon: Mail },
  { preset: 'phone', label: 'Phone call', icon: Phone },
] as const;

export default function QREditor({
  result,
  changed,
}: {
  result: (files: OutputFile[]) => void;
  changed: () => void;
}) {
  const history = useEditorHistory<QRSession>({
    content: {
      preset: 'url',
      text: '',
      ssid: '',
      password: '',
      security: 'WPA',
      hidden: false,
      email: '',
      subject: '',
      body: '',
      phone: '',
    },
    design: {
      size: 512,
      margin: 4,
      correction: 'M',
      foreground: '#000000',
      background: '#ffffff',
      logo: '',
    },
  });
  const { content, design } = history.value;
  function setContent(content: QRContent) {
    history.update((current) => ({ ...current, content }));
  }
  function setDesign(next: SetStateAction<QRDesign>) {
    history.update((current) => ({
      ...current,
      design: typeof next === 'function' ? next(current.design) : next,
    }));
  }
  const [zoom, setZoom] = useState(100);
  const [panel, setPanel] = useState<'content' | 'design' | 'export'>(
    'content',
  );
  const exportFocus = useRef(false);
  const logoInput = useRef<HTMLInputElement>(null);
  const sizeInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{
    url: string;
    qr: Awaited<ReturnType<typeof createStyledQR>>;
  } | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [logoLoading, setLogoLoading] = useState(false);
  const request = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (panel === 'export' && exportFocus.current) {
      exportFocus.current = false;
      sizeInput.current?.focus();
    }
  }, [panel]);
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview.url);
    };
  }, [preview]);
  useEffect(() => {
    let disposed = false;
    setLoading(true);
    setError('');
    setExportError('');
    changed();
    const source =
      content.preset === 'url' || content.preset === 'text'
        ? content.text
        : content.preset === 'wifi'
          ? content.ssid
          : content.preset === 'email'
            ? content.email
            : content.phone;
    if (!source.trim()) {
      setPreview(null);
      setLoading(false);
      return;
    }
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const qr = await createStyledQR(content, design);
          if (disposed) return;
          const blob = await qr.getRawData('svg');
          if (!(blob instanceof Blob)) throw new Error('QR SVG export failed.');
          if (!disposed)
            setPreview({
              url: URL.createObjectURL(blob),
              qr,
            });
        } catch (failure) {
          if (!disposed)
            setError(
              failure instanceof Error
                ? failure.message
                : 'QR generation failed.',
            );
        } finally {
          if (!disposed) setLoading(false);
        }
      })();
    }, 120);
    return () => {
      disposed = true;
      clearTimeout(timer);
    };
  }, [content, design, changed]);

  function set<K extends keyof QRContent>(key: K, value: QRContent[K]) {
    if (content[key] === value) return;
    setContent({ ...content, [key]: value });
  }
  async function save() {
    if (!preview || loading || logoLoading || exporting || error) {
      setExportError('Complete a valid QR code before exporting.');
      return;
    }
    setExporting(true);
    setExportError('');
    try {
      const files: OutputFile[] = [];
      for (const extension of ['svg', 'png', 'jpeg', 'webp'] as const) {
        const blob = await preview.qr.getRawData(extension);
        if (!(blob instanceof Blob))
          throw new Error(`QR ${extension.toUpperCase()} export failed.`);
        if (!mounted.current) return;
        files.push({ name: `qr-code.${extension}`, blob });
      }
      result(files);
    } catch (failure) {
      if (mounted.current)
        setExportError(
          failure instanceof Error ? failure.message : 'QR export failed.',
        );
    } finally {
      if (mounted.current) setExporting(false);
    }
  }
  async function logo(file: File | undefined) {
    const id = ++request.current;
    setError('');
    if (!file) {
      setLogoLoading(false);
      setDesign((value) => ({ ...value, logo: '' }));
      return;
    }
    setLogoLoading(true);
    let bitmap: ImageBitmap | undefined;
    try {
      if (
        !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
        file.size > 2 * 1024 ** 2
      )
        throw new Error('Choose a PNG, JPG, or WebP logo up to 2 MB.');
      bitmap = await createImageBitmap(file);
      if (Math.max(bitmap.width, bitmap.height) > 1024)
        throw new Error('Logo dimensions are limited to 1024 pixels per side.');
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 192 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Logo processing canvas is unavailable.');
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL('image/png');
      if (mounted.current && id === request.current)
        setDesign((value) => ({ ...value, correction: 'H', logo: data }));
    } catch (failure) {
      if (mounted.current && id === request.current)
        setError(
          failure instanceof Error
            ? failure.message
            : 'Logo could not be opened.',
        );
    } finally {
      bitmap?.close();
      if (mounted.current && id === request.current) setLogoLoading(false);
    }
  }

  return (
    <section
      className="interactive-editor qr-editor"
      aria-label="QR code editor"
    >
      <EditorMenuBar
        open={() => {
          if (!logoInput.current) {
            setError('Logo file picker is unavailable.');
            return;
          }
          setPanel('design');
          logoInput.current.click();
        }}
        openLabel="Add center logo..."
        exportOptions={() => {
          if (!sizeInput.current) {
            setError('QR export settings are unavailable.');
            return;
          }
          if (panel === 'export') sizeInput.current.focus();
          else {
            exportFocus.current = true;
            setPanel('export');
          }
        }}
        exportFiles={() => void save()}
        exportLabel="Export QR downloads"
        undo={history.undo}
        redo={history.redo}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        canExport={!!preview && !loading && !logoLoading && !error}
        busy={logoLoading || exporting}
        zoom={zoom}
        setZoom={setZoom}
        viewEnabled={!!preview}
        tools={presets.map(({ preset, label, icon }) => ({
          label,
          icon,
          run: () => {
            set('preset', preset);
            setPanel('content');
          },
          checked: content.preset === preset,
        }))}
      />
      <div className="qr-workspace">
        <section className="qr-canvas" aria-label="QR canvas">
          <div className="qr-canvas-heading">
            <h3>Live preview</h3>
            <span>
              {design.size} x {design.size} px / {zoom}%
            </span>
          </div>
          <div className="qr-canvas-surface">
            {preview ? (
              <img
                className={`qr-preview ${loading || error ? 'qr-preview-pending' : ''}`}
                style={{
                  width: `min(${(design.size * zoom) / 100}px, calc(var(--qr-fit-size) * ${zoom / 100}))`,
                  maxHeight: zoom > 100 ? 'none' : undefined,
                }}
                src={preview.url}
                alt={
                  loading || error
                    ? 'Previous QR code preview'
                    : 'Live QR code preview'
                }
                width={design.size}
                height={design.size}
              />
            ) : (
              <div className="qr-placeholder">
                <strong>Your QR canvas</strong>
                <p>
                  Enter content in the Content panel to create a live QR code.
                </p>
              </div>
            )}
          </div>
          <div className="qr-canvas-status">
            {(loading || logoLoading || exporting) && (
              <p role="status">
                {exporting
                  ? 'Preparing QR downloads...'
                  : logoLoading
                    ? 'Processing logo...'
                    : 'Updating QR preview...'}
              </p>
            )}
            {(error || exportError) && (
              <p role="alert" className="error">
                {error || exportError}
              </p>
            )}
            {!loading &&
              !logoLoading &&
              !exporting &&
              !error &&
              !exportError && (
                <p>
                  {preview
                    ? 'Changes apply automatically. Export when ready.'
                    : 'No QR content yet.'}
                </p>
              )}
          </div>
        </section>
        <aside className="qr-sidebar" aria-label="QR settings">
          <div
            className="qr-settings-tabs"
            role="group"
            aria-label="Settings panels"
          >
            <button
              className="secondary-button"
              aria-pressed={panel === 'content'}
              onClick={() => setPanel('content')}
            >
              Content
            </button>
            <button
              className="secondary-button"
              aria-pressed={panel === 'design'}
              onClick={() => setPanel('design')}
            >
              Design
            </button>
            <button
              className="secondary-button"
              aria-pressed={panel === 'export'}
              onClick={() => setPanel('export')}
            >
              Export settings
            </button>
          </div>
          <fieldset
            className="tool-fields qr-settings"
            disabled={exporting || logoLoading}
          >
            <div className="qr-settings-panel" hidden={panel !== 'design'}>
              <div className="editor-controls">
                <label>
                  Dot shape
                  <select
                    value={design.dots ?? 'square'}
                    onChange={(event) => {
                      const dots = dotStyles.find(
                        (value) => value === event.target.value,
                      );
                      if (!dots) {
                        setError('Unsupported QR dot shape.');
                        return;
                      }
                      setDesign({ ...design, dots });
                    }}
                  >
                    {dotStyles.map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Corner shape
                  <select
                    value={design.cornersSquare ?? 'square'}
                    onChange={(event) => {
                      const cornersSquare = cornerStyles.find(
                        (value) => value === event.target.value,
                      );
                      if (!cornersSquare) {
                        setError('Unsupported QR corner shape.');
                        return;
                      }
                      setDesign({ ...design, cornersSquare });
                    }}
                  >
                    {cornerStyles.map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Corner eye
                  <select
                    value={design.cornersDot ?? 'square'}
                    onChange={(event) => {
                      const cornersDot = eyeStyles.find(
                        (value) => value === event.target.value,
                      );
                      if (!cornersDot) {
                        setError('Unsupported QR eye shape.');
                        return;
                      }
                      setDesign({ ...design, cornersDot });
                    }}
                  >
                    {eyeStyles.map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Gradient
                  <select
                    value={design.gradient ?? 'none'}
                    onChange={(event) => {
                      const gradient = gradientStyles.find(
                        (value) => value === event.target.value,
                      );
                      if (!gradient) {
                        setError('Unsupported QR gradient.');
                        return;
                      }
                      setDesign({
                        ...design,
                        gradient,
                        gradientColor:
                          design.gradientColor ?? design.foreground,
                      });
                    }}
                  >
                    {gradientStyles.map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
                {design.gradient && design.gradient !== 'none' && (
                  <label>
                    Gradient end color
                    <input
                      type="color"
                      value={design.gradientColor ?? design.foreground}
                      onChange={(event) =>
                        setDesign({
                          ...design,
                          gradientColor: event.target.value,
                        })
                      }
                    />
                  </label>
                )}
              </div>
              <div className="editor-controls">
                <label>
                  QR foreground
                  <input
                    type="color"
                    value={design.foreground}
                    onChange={(event) =>
                      setDesign({ ...design, foreground: event.target.value })
                    }
                  />
                </label>
                <label>
                  QR background
                  <input
                    type="color"
                    value={design.background}
                    onChange={(event) =>
                      setDesign({ ...design, background: event.target.value })
                    }
                  />
                </label>
              </div>
              <label>
                Center logo (optional)
                <input
                  type="file"
                  ref={logoInput}
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) => {
                    void logo(event.target.files?.[0]);
                    event.currentTarget.value = '';
                  }}
                />
              </label>
              {design.logo && (
                <>
                  <button
                    className="secondary-button"
                    onClick={() => {
                      void logo(undefined);
                    }}
                  >
                    Remove logo
                  </button>
                  <p className="warning">
                    A logo can make a QR code unreadable, even with high error
                    correction. The logo is limited to 15% of the symbol width.
                    Test the downloaded code with your phone before sharing it.
                  </p>
                </>
              )}
            </div>
            <div className="qr-settings-panel" hidden={panel !== 'content'}>
              <p className="hint">
                Content:{' '}
                {
                  presets.find((entry) => entry.preset === content.preset)
                    ?.label
                }
                . Choose content types in the Tools menu.
              </p>
              {(content.preset === 'url' || content.preset === 'text') && (
                <label>
                  {content.preset === 'url' ? 'Website URL' : 'QR text'}
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={content.text}
                    placeholder={
                      content.preset === 'url'
                        ? 'https://example.com'
                        : 'Enter text'
                    }
                    onChange={(event) => set('text', event.target.value)}
                  />
                </label>
              )}
              {content.preset === 'wifi' && (
                <>
                  <label>
                    Network name (SSID)
                    <input
                      maxLength={128}
                      value={content.ssid}
                      onChange={(event) => set('ssid', event.target.value)}
                    />
                  </label>
                  <label>
                    Wi-Fi security
                    <select
                      value={content.security}
                      onChange={(event) => {
                        const value = event.target.value;
                        if (
                          value === 'WPA' ||
                          value === 'WEP' ||
                          value === 'nopass'
                        )
                          set('security', value);
                      }}
                    >
                      <option value="WPA">WPA / WPA2 / WPA3</option>
                      <option value="WEP">WEP</option>
                      <option value="nopass">Open network</option>
                    </select>
                  </label>
                  {content.security !== 'nopass' && (
                    <label>
                      Wi-Fi password
                      <input
                        type="password"
                        maxLength={256}
                        value={content.password}
                        onChange={(event) =>
                          set('password', event.target.value)
                        }
                      />
                    </label>
                  )}
                  <label className="qr-checkbox">
                    <input
                      type="checkbox"
                      checked={content.hidden}
                      onChange={(event) => set('hidden', event.target.checked)}
                    />
                    Hidden network
                  </label>
                  <p className="warning">
                    The password is embedded in the QR code and visible to
                    anyone who scans it. Nothing is saved to browser storage.
                  </p>
                </>
              )}
              {content.preset === 'email' && (
                <>
                  <label>
                    Email address
                    <input
                      type="email"
                      maxLength={254}
                      value={content.email}
                      onChange={(event) => set('email', event.target.value)}
                    />
                  </label>
                  <label>
                    Email subject
                    <input
                      maxLength={200}
                      value={content.subject}
                      onChange={(event) => set('subject', event.target.value)}
                    />
                  </label>
                  <label>
                    Email body
                    <textarea
                      rows={3}
                      maxLength={1000}
                      value={content.body}
                      onChange={(event) => set('body', event.target.value)}
                    />
                  </label>
                </>
              )}
              {content.preset === 'phone' && (
                <label>
                  Phone number
                  <input
                    type="tel"
                    maxLength={64}
                    value={content.phone}
                    onChange={(event) => set('phone', event.target.value)}
                  />
                </label>
              )}
            </div>
            <div className="qr-settings-panel" hidden={panel !== 'export'}>
              <div className="editor-controls">
                <label>
                  QR size (pixels)
                  <input
                    type="number"
                    ref={sizeInput}
                    min="128"
                    max="2048"
                    step="64"
                    value={design.size}
                    onChange={(event) =>
                      setDesign({ ...design, size: Number(event.target.value) })
                    }
                  />
                </label>
                <label>
                  Quiet-zone margin (modules)
                  <input
                    type="number"
                    min="4"
                    max="16"
                    value={design.margin}
                    onChange={(event) =>
                      setDesign({
                        ...design,
                        margin: Number(event.target.value),
                      })
                    }
                  />
                </label>
                <label>
                  Error correction
                  <select
                    disabled={!!design.logo}
                    value={design.correction}
                    onChange={(event) => {
                      const correction = event.target.value;
                      if (
                        correction === 'L' ||
                        correction === 'M' ||
                        correction === 'Q' ||
                        correction === 'H'
                      )
                        setDesign({ ...design, correction });
                    }}
                  >
                    <option value="L">Low (7%)</option>
                    <option value="M">Medium (15%)</option>
                    <option value="Q">Quartile (25%)</option>
                    <option value="H">High (30%)</option>
                  </select>
                </label>
              </div>
              <p className="hint">
                Use File &gt; Export QR downloads to prepare SVG, PNG, JPEG and
                WebP files from the current preview.
              </p>
            </div>
          </fieldset>
        </aside>
      </div>
      <details className="editor-help">
        <summary>QR compatibility &amp; privacy</summary>
        <p className="hint">
          Rounded corner eyes can reduce scanner compatibility. Use square
          corners for widest support and test downloaded codes before sharing.
          URLs and contact actions are encoded, not opened. QR designs and
          credentials remain in memory only.
        </p>
      </details>
    </section>
  );
}
