import { useEffect, useRef, useState } from 'react';
import type { Options } from '../types/processing.ts';
import { validateTrim } from '../utils.ts';

export default function MediaTrimmer({
  file,
  options,
  change,
  disabled,
}: {
  file: File;
  options: Options;
  change: (options: Options) => void;
  disabled: boolean;
}) {
  const [url, setURL] = useState('');
  const [duration, setDuration] = useState<number | undefined>();
  const [error, setError] = useState('');
  const media = useRef<HTMLMediaElement | null>(null);
  const previewing = useRef(false);
  useEffect(() => {
    const source = URL.createObjectURL(file);
    setURL(source);
    setDuration(undefined);
    setError('');
    return () => URL.revokeObjectURL(source);
  }, [file]);
  let validation = '';
  if (options.end) {
    try {
      validateTrim(options.start, options.end, duration);
    } catch (failure) {
      validation =
        failure instanceof Error ? failure.message : 'Invalid trim selection.';
    }
  }
  function loaded(event: React.SyntheticEvent<HTMLMediaElement>) {
    const length = event.currentTarget.duration;
    if (!Number.isFinite(length) || length <= 0) {
      setError(
        'The browser cannot preview this duration. Use the time fields; FFmpeg will validate the file.',
      );
      return;
    }
    setDuration(length);
    if (!disabled && !options.end) change({ ...options, end: String(length) });
  }
  function time() {
    if (
      previewing.current &&
      media.current &&
      media.current.currentTime >= Number(options.end)
    ) {
      previewing.current = false;
      media.current.pause();
    }
  }
  async function preview() {
    try {
      if (!media.current) throw new Error('The media preview is not ready.');
      const trim = validateTrim(options.start, options.end, duration);
      media.current.currentTime = trim.start;
      previewing.current = true;
      await media.current.play();
    } catch (failure) {
      previewing.current = false;
      setError(
        failure instanceof Error ? failure.message : 'Media preview failed.',
      );
    }
  }
  const attributes = {
    src: url,
    controls: true,
    preload: 'metadata' as const,
    onLoadedMetadata: loaded,
    onTimeUpdate: time,
    onError: () =>
      setError(
        'This browser cannot preview this media codec. You can still enter times and trim with FFmpeg.',
      ),
  };
  return (
    <section className="media-trimmer" aria-label="Audio trim editor">
      {url && (
        <audio
          {...attributes}
          ref={(node) => {
            media.current = node;
          }}
        />
      )}
      {duration !== undefined && (
        <p className="hint">Duration: {duration.toFixed(2)} seconds</p>
      )}
      <div className="editor-controls">
        <label>
          Start (seconds)
          <input
            type="number"
            min="0"
            max={duration}
            step="0.01"
            value={options.start}
            disabled={disabled}
            onChange={(event) =>
              change({ ...options, start: event.target.value })
            }
          />
        </label>
        <label>
          End (seconds)
          <input
            type="number"
            min="0"
            max={duration}
            step="0.01"
            value={options.end}
            disabled={disabled}
            onChange={(event) =>
              change({ ...options, end: event.target.value })
            }
          />
        </label>
      </div>
      {duration !== undefined && (
        <div className="trim-timeline">
          <label>
            Trim start
            <input
              type="range"
              min="0"
              max={duration}
              step="0.01"
              value={options.start}
              disabled={disabled}
              onChange={(event) =>
                change({ ...options, start: event.target.value })
              }
            />
          </label>
          <label>
            Trim end
            <input
              type="range"
              min="0"
              max={duration}
              step="0.01"
              value={options.end || duration}
              disabled={disabled}
              onChange={(event) =>
                change({ ...options, end: event.target.value })
              }
            />
          </label>
        </div>
      )}
      <button
        className="secondary-button"
        disabled={disabled || !!validation || !duration}
        onClick={() => void preview()}
      >
        Preview selection
      </button>
      <p className="hint">
        Move the range handles or enter exact times. Export re-encodes with the
        locally hosted single-threaded FFmpeg core.
      </p>
      {(validation || error) && (
        <p className="error" role="alert">
          {validation || error}
        </p>
      )}
    </section>
  );
}
