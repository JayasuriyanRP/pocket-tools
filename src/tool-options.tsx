import type { Options } from './types/processing.ts';

export function ExtendedOptions({
  id,
  options,
  change,
}: {
  id: string;
  options: Options;
  change: (options: Options) => void;
}) {
  function set<K extends keyof Options>(key: K, value: Options[K]) {
    change({ ...options, [key]: value });
  }

  return (
    <>
      {id === 'image-background' && (
        <>
          <p className="warning">
            The first use downloads an AI model (~44 MB) plus the inference
            runtime. Photos stay on your device. Best for people and portraits;
            products, pets, fine hair, and busy scenes may need touch-ups.
            Images up to 20 MB and 4096 pixels per side are supported. Desktop
            browsers are recommended.
          </p>
          <label>
            Background
            <select
              value={options.background}
              onChange={(event) =>
                set(
                  'background',
                  event.target.value === 'color' ? 'color' : 'transparent',
                )
              }
            >
              <option value="transparent">Transparent PNG</option>
              <option value="color">Solid color PNG</option>
            </select>
          </label>
          {options.background === 'color' && (
            <label>
              Background color
              <input
                type="color"
                value={options.backgroundColor}
                onChange={(event) => set('backgroundColor', event.target.value)}
              />
            </label>
          )}
          <p className="hint">
            Powered by the{' '}
            <a
              href="https://huggingface.co/onnx-community/ormbg-ONNX"
              target="_blank"
              rel="noreferrer"
            >
              ORMBG model
            </a>
            . No watermark. No image uploads.{' '}
            <a
              href="./licenses/transformers-LICENSE.txt"
              target="_blank"
              rel="noreferrer"
            >
              Apache-2.0 license
            </a>{' '}
            ·{' '}
            <a
              href="./licenses/onnxruntime-LICENSE.txt"
              target="_blank"
              rel="noreferrer"
            >
              ONNX Runtime license
            </a>
            .
          </p>
        </>
      )}
      {id === 'image-crop' && (
        <>
          <p className="hint">
            Crop coordinates are percentages of the original image. For example,
            X 25, Y 25, width 50, height 50 keeps the center quarter.
          </p>
          <div className="options">
            <label>
              X (%)
              <input
                type="number"
                min="0"
                max="100"
                value={options.cropX}
                onChange={(event) => set('cropX', event.target.value)}
              />
            </label>
            <label>
              Y (%)
              <input
                type="number"
                min="0"
                max="100"
                value={options.cropY}
                onChange={(event) => set('cropY', event.target.value)}
              />
            </label>
          </div>
          <div className="options">
            <label>
              Crop width (%)
              <input
                type="number"
                min="0.1"
                max="100"
                value={options.cropWidth}
                onChange={(event) => set('cropWidth', event.target.value)}
              />
            </label>
            <label>
              Crop height (%)
              <input
                type="number"
                min="0.1"
                max="100"
                value={options.cropHeight}
                onChange={(event) => set('cropHeight', event.target.value)}
              />
            </label>
          </div>
        </>
      )}
      {(id === 'image-rotate' || id === 'pdf-rotate') && (
        <label>
          Clockwise rotation
          <select
            value={options.rotation}
            onChange={(event) => set('rotation', Number(event.target.value))}
          >
            <option value="90">90 degrees</option>
            <option value="180">180 degrees</option>
            <option value="270">270 degrees</option>
          </select>
        </label>
      )}
      {(id === 'pdf-rotate' || id === 'pdf-remove') && (
        <label>
          {id === 'pdf-rotate' ? 'Pages to rotate' : 'Pages to remove'}
          <input
            value={options.pages}
            placeholder="1, 3-5"
            onChange={(event) => set('pages', event.target.value)}
          />
          <small>Page numbers start at 1. Use commas and ranges.</small>
        </label>
      )}
      {id.startsWith('pdf-') && id !== 'pdf-extract' && id !== 'pdf-merge' && (
        <p className="hint">
          Encrypted PDFs are not supported. Editing PDFs may invalidate digital
          signatures.
        </p>
      )}
      {id === 'image-watermark' && (
        <>
          <label>
            Watermark text
            <input
              maxLength={100}
              value={options.watermark}
              placeholder="Your name or copyright notice"
              onChange={(event) => set('watermark', event.target.value)}
            />
          </label>
          <div className="options">
            <label>
              Position
              <select
                value={options.watermarkPosition}
                onChange={(event) =>
                  set(
                    'watermarkPosition',
                    event.target.value === 'center' ? 'center' : 'bottom-right',
                  )
                }
              >
                <option value="bottom-right">Bottom right</option>
                <option value="center">Center</option>
              </select>
            </label>
            <label>
              Text size · {options.watermarkSize}% of width
              <input
                type="range"
                min="2"
                max="15"
                value={options.watermarkSize}
                onChange={(event) =>
                  set('watermarkSize', Number(event.target.value))
                }
              />
            </label>
          </div>
          <label>
            Opacity · {Math.round(options.watermarkOpacity * 100)}%
            <input
              type="range"
              min="0.1"
              max="1"
              step="0.1"
              value={options.watermarkOpacity}
              onChange={(event) =>
                set('watermarkOpacity', Number(event.target.value))
              }
            />
          </label>
        </>
      )}
      {(id === 'video-trim' || id === 'audio-trim') && (
        <>
          <div className="options">
            <label>
              Start (seconds)
              <input
                type="number"
                min="0"
                step="0.01"
                value={options.start}
                onChange={(event) => set('start', event.target.value)}
              />
            </label>
            <label>
              End (seconds)
              <input
                type="number"
                min="0"
                step="0.01"
                value={options.end}
                onChange={(event) => set('end', event.target.value)}
              />
            </label>
          </div>
          <p className="hint">
            End must be after start and within the file duration. Trimming
            re-encodes your media for accurate cuts.
          </p>
        </>
      )}
      {id === 'video-convert' && (
        <label>
          Video format
          <select
            value={options.videoFormat}
            onChange={(event) =>
              set('videoFormat', event.target.value === 'webm' ? 'webm' : 'mp4')
            }
          >
            <option value="mp4">MP4 (H.264 + AAC)</option>
            <option value="webm">WebM (VP8 + Opus)</option>
          </select>
          <small>WebM encoding can be slower than MP4.</small>
        </label>
      )}
      {id.startsWith('audio-') && (
        <label>
          Audio format
          <select
            value={options.audioFormat}
            onChange={(event) =>
              set(
                'audioFormat',
                event.target.value === 'wav'
                  ? 'wav'
                  : event.target.value === 'm4a'
                    ? 'm4a'
                    : 'mp3',
              )
            }
          >
            <option value="mp3">MP3</option>
            <option value="wav">WAV (uncompressed)</option>
            <option value="m4a">M4A (AAC)</option>
          </select>
        </label>
      )}
      {id === 'file-compress' && (
        <label>
          Archive format
          <select
            value={options.archiveFormat}
            onChange={(event) =>
              set(
                'archiveFormat',
                event.target.value === 'gzip' ? 'gzip' : 'zip',
              )
            }
          >
            <option value="zip">ZIP (all files in one archive)</option>
            <option value="gzip">GZIP (one compressed file per input)</option>
          </select>
          <small>
            Up to 200 MB total. Already compressed files may not become smaller.
            ZIP entries use numbered prefixes to preserve duplicate filenames.
          </small>
        </label>
      )}
      {id === 'qr-code' && (
        <div className="options">
          <label>
            Image size
            <select
              value={options.qrSize}
              onChange={(event) => set('qrSize', Number(event.target.value))}
            >
              <option value="256">256 px</option>
              <option value="512">512 px</option>
              <option value="1024">1024 px</option>
            </select>
          </label>
          <label>
            Error correction
            <select
              value={options.qrCorrection}
              onChange={(event) => {
                const value = event.target.value;
                if (
                  value === 'L' ||
                  value === 'M' ||
                  value === 'Q' ||
                  value === 'H'
                )
                  set('qrCorrection', value);
              }}
            >
              <option value="L">Low (7%)</option>
              <option value="M">Medium (15%)</option>
              <option value="Q">Quartile (25%)</option>
              <option value="H">High (30%)</option>
            </select>
          </label>
        </div>
      )}
    </>
  );
}

export function TextOperation({
  id,
  mode,
  change,
}: {
  id: string;
  mode: string;
  change: (mode: string) => void;
}) {
  if (id === 'text-case')
    return (
      <label>
        Operation
        <select value={mode} onChange={(event) => change(event.target.value)}>
          <option value="upper">UPPERCASE</option>
          <option value="lower">lowercase</option>
          <option value="title">Title Case</option>
        </select>
      </label>
    );
  if (id === 'duplicate-lines')
    return (
      <label>
        Comparison
        <select value={mode} onChange={(event) => change(event.target.value)}>
          <option value="exact">Exact match (case-sensitive)</option>
          <option value="ignore-case">Ignore case</option>
        </select>
        <small>
          Whitespace is preserved; the first occurrence of each line is kept.
        </small>
      </label>
    );
  return null;
}
