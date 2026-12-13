import { useEffect, useRef } from 'react';
import { ExternalLink, X } from 'lucide-react';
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
  const Icon = icons[tool.icon];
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
        <a
          className="icon-button"
          href={tool.embed}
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
      <p className="hint embed-note">
        This is an external site shown inside Pocket Tools. It is not run by
        Pocket Tools, and the privacy promise here does not cover it.
      </p>
      <iframe
        className="embed-frame"
        src={tool.embed}
        title={tool.name}
        loading="lazy"
        referrerPolicy="no-referrer"
        sandbox="allow-scripts allow-same-origin allow-forms allow-downloads allow-popups allow-modals"
        allow="fullscreen"
      />
    </dialog>
  );
}
