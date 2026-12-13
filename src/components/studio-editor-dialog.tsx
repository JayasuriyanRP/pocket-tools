import { useEffect, useRef, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import type { Tool } from '../types/tool.ts';
import { icons } from './tool-icons.ts';
import '../editor.css';

export default function StudioEditorDialog({
  tool,
  close,
}: {
  tool: Tool;
  close: () => void;
}) {
  const audio = tool.id === 'audio-studio';
  const name = audio ? 'Audio Studio' : 'OpenReel';
  const src = new URL(audio ? 'audio-studio/' : 'openreel/', document.baseURI)
    .href;
  const Icon = icons[tool.icon];
  const dialog = useRef<HTMLDialogElement>(null);
  const [available, setAvailable] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const previous = document.activeElement;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = 'hidden';
    dialog.current?.showModal();
    return () => {
      root.style.overflow = overflow;
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setAvailable(false);
    setLoaded(false);
    setError('');
    void (async () => {
      try {
        const response = await fetch(src, { signal: controller.signal });
        if (!response.ok)
          throw new Error(`${name} could not load (HTTP ${response.status}).`);
        const html = new DOMParser().parseFromString(
          await response.text(),
          'text/html',
        );
        if (!html.title.includes(name))
          throw new Error(
            `${name} assets are missing. For development, run npm run build:${audio ? 'audio' : 'video'}.`,
          );
        if (!controller.signal.aborted) setAvailable(true);
      } catch (failure) {
        if (!controller.signal.aborted)
          setError(
            failure instanceof Error
              ? failure.message
              : `${name} could not load.`,
          );
      }
    })();
    return () => controller.abort();
  }, [src, name, audio, attempt]);
  function requestClose() {
    if (
      loaded &&
      !window.confirm(
        `Close ${name}? Export your media and project first. Unexported changes may be lost.`,
      )
    )
      return;
    close();
  }
  return (
    <dialog
      ref={dialog}
      className="tool-dialog editor-dialog studio-dialog"
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
    >
      <div className="dialog-heading">
        <span className="tool-icon">
          <Icon size={24} />
        </span>
        <div>
          <h2>{tool.name}</h2>
        </div>
        <details className="studio-help">
          <summary>Help</summary>
          <div className="studio-help-content">
            <p>
              Self-hosted {name}; your media stays on this device. Export media
              and projects before closing. Studio storage is separate from
              planner backups.
            </p>
            <p className="hint">
              Desktop Chrome or Edge is recommended. Large projects need
              substantial memory; codecs depend on your browser.
              {audio && ' Recording requires microphone permission.'} Cloud
              services and online AI are not included.
            </p>
            {audio && (
              <p>
                <a
                  href={new URL('LICENSE.txt', src).href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  AGPL-3.0 license
                </a>
                {' · '}
                <a
                  href={new URL('source.zip', src).href}
                  download="audio-studio-source.zip"
                >
                  Download matching source
                </a>
              </p>
            )}
          </div>
        </details>
        <a
          className="icon-button"
          href={src}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${name} in a separate tab`}
          title="Open in a separate tab"
        >
          <ExternalLink size={18} />
        </a>
        <button
          className="icon-button close"
          onClick={requestClose}
          aria-label="Close tool"
        >
          <X />
        </button>
      </div>
      <div className="studio-workspace">
        {!loaded && !error && (
          <p className="status" role="status">
            Loading {name}...
          </p>
        )}
        {error ? (
          <div className="studio-error">
            <p className="error" role="alert">
              {error}
            </p>
            <button
              className="secondary-button"
              onClick={() => setAttempt((value) => value + 1)}
            >
              Retry
            </button>
          </div>
        ) : (
          available && (
            <iframe
              key={attempt}
              className="studio-frame"
              src={src}
              title={name}
              allow="microphone; fullscreen"
              onLoad={() => setLoaded(true)}
              onError={() =>
                setError(
                  `${name} could not load. Retry or open it in a separate tab.`,
                )
              }
            />
          )
        )}
      </div>
    </dialog>
  );
}
