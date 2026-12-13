import { useEffect, useRef } from 'react';
import { ExternalLink, ShieldCheck, X } from 'lucide-react';
import type { Tool } from '../types/tool.ts';
import { icons } from './tool-icons.ts';

export default function StudioEditorDialog({
  tool,
  close,
}: {
  tool: Tool;
  close: () => void;
}) {
  const audio = tool.id === 'audio-studio';
  const Icon = icons[tool.icon];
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
        <span className="tool-icon">
          <Icon size={24} />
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
        {audio ? (
          <>
            <p>
              Audio Studio opens in its own full-screen tab. Record, edit
              waveforms, restore noise, mix tracks, master, and export multiple
              audio formats directly on this device.
            </p>
            <p className="warning">
              Recording requires microphone permission. Large files need
              substantial memory; Chrome or Edge on desktop is recommended.
              Format support depends on your browser.
            </p>
            <p className="hint">
              Audio Studio projects and recovery data are separate from planner
              backups. Export your audio and sessions before clearing site data.
              Puter cloud, sign-in, online speech generation, and analytics are
              not included.
            </p>
            <p>
              Licensed under{' '}
              <a
                href={
                  new URL('audio-studio/LICENSE.txt', document.baseURI).href
                }
                target="_blank"
                rel="noopener noreferrer"
              >
                AGPL-3.0
              </a>
              .{' '}
              <a
                href={new URL('audio-studio/source.zip', document.baseURI).href}
                download="audio-studio-source.zip"
              >
                Download matching source
              </a>
              .
            </p>
          </>
        ) : (
          <>
            <p>
              OpenReel opens in a separate full-screen tab with its own
              multi-track timeline, preview, cuts, effects, text, undo/redo and
              export controls.
            </p>
            <p className="warning">
              Use a desktop browser with WebCodecs support (Chrome or Edge
              recommended). Large projects need substantial memory. Available
              export codecs depend on your browser.
            </p>
            <p className="hint">
              Projects save in OpenReel's local browser storage, separately from
              My Day and complete planner backups. Export your OpenReel project
              and media before clearing site data. Optional online AI and
              collaboration are not part of this local integration.
            </p>
          </>
        )}
        <a
          className="primary-button"
          href={
            new URL(audio ? 'audio-studio/' : 'openreel/', document.baseURI)
              .href
          }
          target="_blank"
          rel="noopener noreferrer"
        >
          Open full-screen {tool.name} <ExternalLink size={18} />
        </a>
      </div>
    </dialog>
  );
}
