import { Suspense, lazy, useEffect, useRef } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import type { Tool } from '../types/tool.ts';
import { icons } from './tool-icons.ts';
import '../finance.css';

const CraftTool = lazy(() => import('./craft-tools.tsx'));

export function CraftToolDialog({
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
      className="tool-dialog craft-dialog"
      aria-labelledby="craft-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="dialog-heading">
        <span className="tool-icon craft">
          <Icon size={24} />
        </span>
        <div>
          <h2 id="craft-title">{tool.name}</h2>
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
          <ShieldCheck size={16} /> Runs on your device. Nothing you enter is
          sent anywhere.
        </div>
        <Suspense fallback={<p className="hint">Loading calculator…</p>}>
          <CraftTool id={tool.id} />
        </Suspense>
      </div>
    </dialog>
  );
}
