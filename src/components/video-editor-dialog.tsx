import { useEffect, useRef } from 'react';
import { ExternalLink, ShieldCheck, Video, X } from 'lucide-react';
import type { Tool } from '../types/tool.ts';

export default function VideoEditorDialog({
  tool,
  close,
}: {
  tool: Tool;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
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
      className="tool-dialog"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="dialog-heading">
        <span className="tool-icon video">
          <Video size={24} />
        </span>
        <div>
          <h2>{tool.name}</h2>
          <p>{tool.description}</p>
        </div>
        <button
          className="icon-button close"
          onClick={close}
          aria-label="Close tool"
        >
          <X />
        </button>
      </div>
      <div className="dialog-content">
        <div className="private-note">
          <ShieldCheck size={16} /> Self-hosted editor. Your media stays on this
          device.
        </div>
        <p>
          OpenReel opens in a separate full-screen tab with its own multi-track
          timeline, preview, cuts, effects, text, undo/redo and export controls.
        </p>
        <p className="warning">
          Use a desktop browser with WebCodecs support (Chrome or Edge
          recommended). Large projects need substantial memory. Available export
          codecs depend on your browser.
        </p>
        <p className="hint">
          Projects save in OpenReel's local browser storage, separately from My
          Day and complete planner backups. Export your OpenReel project and
          media before clearing site data. Optional online AI and collaboration
          are not part of this local integration.
        </p>
        <a
          className="primary-button"
          href={new URL('openreel/', document.baseURI).href}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open full-screen Video Editor <ExternalLink size={18} />
        </a>
      </div>
    </dialog>
  );
}
