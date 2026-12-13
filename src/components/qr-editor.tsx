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
  const logoInput = useRef<HTMLInputElement>(null);
  const sizeInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{
    url: string;
    files: OutputFile[];
  } | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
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
    let disposed = false,
      url = '';
    setPreview(null);
    setLoading(true);
    setError('');
    changed();
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const qr = await createStyledQR(content, design);
          if (disposed) return;
          const blob = await qr.getRawData('svg');
          if (!(blob instanceof Blob)) throw new Error('QR SVG export failed.');
          url = URL.createObjectURL(blob);
          const files: OutputFile[] = [{ name: 'qr-code.svg', blob }];
          for (const extension of ['png', 'jpeg', 'webp'] as const) {
            if (disposed) return;
            const output = await qr.getRawData(extension);
            if (!(output instanceof Blob))
              throw new Error(`QR ${extension.toUpperCase()} export failed.`);
            files.push({ name: `qr-code.${extension}`, blob: output });
          }
          if (!disposed)
            setPreview({
              url,
              files,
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
    }, 200);
    return () => {
      disposed = true;
      clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
    };
  }, [content, design, changed]);

  function set<K extends keyof QRContent>(key: K, value: QRContent[K]) {
    if (content[key] === value) return;
    setContent({ ...content, [key]: value });
  }
  function save() {
    if (!preview || loading || logoLoading || error) {
      setError('Complete a valid QR code before exporting.');
      return;
    }
    result(preview.files);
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
    <section className="interactive-editor" aria-label="QR code editor">
      <EditorMenuBar
        open={() => {
          if (!logoInput.current) {
            setError('Logo file picker is unavailable.');
            return;
          }
          logoInput.current.click();
        }}
        openLabel="Add center logo..."
        exportOptions={() => {
          if (!sizeInput.current) {
            setError('QR export settings are unavailable.');
            return;
          }
          sizeInput.current.focus();
        }}
        exportFiles={save}
        exportLabel="Export QR downloads"
        undo={history.undo}
        redo={history.redo}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        canExport={!!preview && !loading && !logoLoading && !error}
        busy={logoLoading}
        zoom={zoom}
        setZoom={setZoom}
        viewEnabled={!!preview}
        tools={[
          {
            label: 'Website URL',
            icon: Link,
            run: () => set('preset', 'url'),
            checked: content.preset === 'url',
          },
          {
            label: 'Plain text',
            icon: Type,
            run: () => set('preset', 'text'),
            checked: content.preset === 'text',
          },
          {
            label: 'Wi-Fi network',
            icon: Wifi,
            run: () => set('preset', 'wifi'),
            checked: content.preset === 'wifi',
          },
          {
            label: 'Email',
            icon: Mail,
            run: () => set('preset', 'email'),
            checked: content.preset === 'email',
          },
          {
            label: 'Phone call',
            icon: Phone,
            run: () => set('preset', 'phone'),
            checked: content.preset === 'phone',
          },
        ]}
      />
      <fieldset className="tool-fields">
        <p className="hint">
          Content: {content.preset}. Choose content types in the Tools menu.
        </p>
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
                  gradientColor: design.gradientColor ?? design.foreground,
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
                  setDesign({ ...design, gradientColor: event.target.value })
                }
              />
            </label>
          )}
        </div>
        {(content.preset === 'url' || content.preset === 'text') && (
          <label>
            {content.preset === 'url' ? 'Website URL' : 'QR text'}
            <textarea
              rows={3}
              maxLength={2000}
              value={content.text}
              placeholder={
                content.preset === 'url' ? 'https://example.com' : 'Enter text'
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
                  if (value === 'WPA' || value === 'WEP' || value === 'nopass')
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
                  onChange={(event) => set('password', event.target.value)}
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
              The password is embedded in the QR code and visible to anyone who
              scans it. Nothing is saved to browser storage.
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
                setDesign({ ...design, margin: Number(event.target.value) })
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
              correction. The logo is limited to 15% of the symbol width. Test
              the downloaded code with your phone before sharing it.
            </p>
          </>
        )}
        {preview && (
          <div className="qr-preview-container">
            <img
              className="qr-preview"
              style={{ width: Math.min(design.size, (320 * zoom) / 100) }}
              src={preview.url}
              alt="Live QR code preview"
              width={design.size}
              height={design.size}
            />
          </div>
        )}
      </fieldset>
      {(loading || logoLoading) && (
        <p role="status">
          {logoLoading ? 'Processing logo...' : 'Updating QR preview...'}
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <p className="hint">
        Rounded corner eyes can reduce scanner compatibility. Use square corners
        for widest support and test downloaded codes before sharing. URLs and
        contact actions are encoded, not opened. QR designs and credentials
        remain in memory only.
      </p>
    </section>
  );
}
