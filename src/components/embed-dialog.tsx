import { useEffect, useRef } from 'react';
import { ExternalLink, Maximize, X } from 'lucide-react';
import type { Tool } from '../types/tool.ts';
import { icons } from './tool-icons.ts';
import '../embed.css';

export function EmbedDialog({
  tool,
  close,
}: {
  tool: Tool;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const Icon = icons[tool.icon];
  const src = new URL(tool.embed ?? '', document.baseURI).href;
  useEffect(() => {
    const previous = document.activeElement;
    dialog.current?.showModal();
    return () => {
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="tool-dialog embed-dialog"
      aria-labelledby="embed-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="dialog-heading">
        <span className="tool-icon">
          <Icon size={24} />
        </span>
        <div>
          <h2 id="embed-title">{tool.name}</h2>
          <p>{tool.description}</p>
        </div>
        <button
          className="icon-button"
          onClick={() => void frame.current?.requestFullscreen()}
          aria-label="Full screen"
          title="Full screen"
        >
          <Maximize />
        </button>
        <a
          className="icon-button"
          href={src}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open in a new tab"
        >
          <ExternalLink />
        </a>
        <button
          className="icon-button close"
          onClick={close}
          aria-label="Close tool"
        >
          <X />
        </button>
      </div>
      <iframe
        ref={frame}
        className="embed-frame"
        src={src}
        title={tool.name}
        referrerPolicy="no-referrer"
        sandbox="allow-scripts allow-same-origin allow-forms allow-downloads allow-popups allow-modals"
        allow="fullscreen"
      />
    </dialog>
  );
}
