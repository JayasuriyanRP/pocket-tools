import { useEffect, useId, useRef, useState } from 'react';
import {
  File,
  Upload,
  Download,
  Undo2,
  Redo2,
  Pencil,
  Eye,
  Wrench,
  ZoomIn,
  ZoomOut,
  Scan,
  Settings2,
} from 'lucide-react';
import type { EditorMenuAction } from '../types/editor-menu.ts';

export function EditorMenuBar({
  open,
  openLabel,
  exportFiles,
  exportLabel,
  undo,
  redo,
  canUndo,
  canRedo,
  canExport,
  busy = false,
  zoom,
  setZoom,
  tools = [],
  viewEnabled = true,
  exportOptions,
}: {
  open: () => void;
  openLabel: string;
  exportFiles: () => void;
  exportLabel: string;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  canExport: boolean;
  busy?: boolean;
  zoom: number;
  setZoom: (zoom: number) => void;
  tools?: EditorMenuAction[];
  viewEnabled?: boolean;
  exportOptions?: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const group = useId();
  const [notice, setNotice] = useState('');
  function closeMenus() {
    root.current?.querySelectorAll('details').forEach((menu) => {
      menu.open = false;
    });
  }
  useEffect(() => {
    const current = root.current;
    if (!current) return;
    const element = current;
    const dialog = element.closest('dialog');
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !element.contains(event.target))
        closeMenus();
    }
    function position() {
      element
        .querySelectorAll<HTMLDetailsElement>('details[open]')
        .forEach((menu) => {
          const summary = menu.querySelector('summary'),
            popup = menu.querySelector<HTMLElement>('.editor-menu-popup');
          if (!summary || !popup) return;
          const trigger = summary.getBoundingClientRect(),
            box = popup.getBoundingClientRect();
          popup.style.left = `${Math.max(12, Math.min(trigger.left, window.innerWidth - box.width - 12))}px`;
          popup.style.top = `${Math.max(12, Math.min(trigger.bottom + 4, window.innerHeight - box.height - 12))}px`;
        });
    }
    function keys(event: KeyboardEvent) {
      if (
        !dialog?.open ||
        (event.target instanceof Node &&
          event.target !== document.body &&
          !dialog.contains(event.target))
      )
        return;
      if (event.key === 'Escape') {
        const summary = element.querySelector<HTMLElement>(
          'details[open] summary',
        );
        if (summary) {
          event.preventDefault();
          event.stopPropagation();
          closeMenus();
          summary.focus();
        }
        return;
      }
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === 's') {
        event.preventDefault();
        if (canExport && !busy) {
          closeMenus();
          exportFiles();
          setNotice('Generated exports are shown below the editor.');
        } else
          setNotice(
            'Export is unavailable. Complete valid content and wait for processing.',
          );
        return;
      }
      if (key === 'o') {
        event.preventDefault();
        if (!busy) open();
        return;
      }
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.matches('input, textarea') || target.isContentEditable)
      )
        return;
      if (key === 'z' || key === 'y') {
        event.preventDefault();
        if (busy) return;
        if (key === 'y' || event.shiftKey) {
          if (canRedo) redo();
        } else if (canUndo) undo();
      }
    }
    document.addEventListener('pointerdown', outside);
    const content = dialog?.querySelector('.dialog-content');
    content?.addEventListener('scroll', closeMenus);
    window.addEventListener('resize', position);
    document.addEventListener('keydown', keys, true);
    element
      .querySelectorAll('details')
      .forEach((menu) => menu.addEventListener('toggle', position));
    return () => {
      document.removeEventListener('pointerdown', outside);
      content?.removeEventListener('scroll', closeMenus);
      window.removeEventListener('resize', position);
      document.removeEventListener('keydown', keys, true);
      element
        .querySelectorAll('details')
        .forEach((menu) => menu.removeEventListener('toggle', position));
    };
  }, [open, exportFiles, undo, redo, canUndo, canRedo, canExport, busy]);
  function exportAction() {
    exportFiles();
    setNotice('Generated exports are shown below the editor.');
  }
  const menus = [
    {
      label: 'File',
      icon: File,
      actions: [
        { label: openLabel, icon: Upload, run: open, disabled: busy },
        {
          label: exportLabel,
          icon: Download,
          run: exportAction,
          disabled: busy || !canExport,
        },
        ...(exportOptions
          ? [
              {
                label: 'Export options...',
                icon: Settings2,
                run: exportOptions,
                disabled: busy,
              },
            ]
          : []),
      ],
    },
    {
      label: 'Edit',
      icon: Pencil,
      actions: [
        { label: 'Undo', icon: Undo2, run: undo, disabled: busy || !canUndo },
        { label: 'Redo', icon: Redo2, run: redo, disabled: busy || !canRedo },
      ],
    },
    {
      label: 'View',
      icon: Eye,
      actions: [
        {
          label: 'Fit width',
          icon: Scan,
          run: () => setZoom(100),
          disabled: !viewEnabled,
        },
        {
          label: 'Zoom in',
          icon: ZoomIn,
          run: () => setZoom(Math.min(200, zoom + 25)),
          disabled: !viewEnabled || zoom >= 200,
        },
        {
          label: 'Zoom out',
          icon: ZoomOut,
          run: () => setZoom(Math.max(50, zoom - 25)),
          disabled: !viewEnabled || zoom <= 50,
        },
      ],
    },
    ...(tools.length
      ? [
          {
            label: 'Tools',
            icon: Wrench,
            actions: tools.map((action) => ({
              ...action,
              disabled: busy || action.disabled,
            })),
          },
        ]
      : []),
  ];
  return (
    <div
      ref={root}
      className="editor-menu-bar"
      role="toolbar"
      aria-label="Editor menu bar"
    >
      <div className="editor-menus">
        {menus.map(({ label, icon: Icon, actions }) => (
          <details key={label} name={group} className="editor-menu">
            <summary
              aria-label={`${label} menu`}
              aria-haspopup="menu"
              onKeyDown={(event) => {
                if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')
                  return;
                event.preventDefault();
                const menu = event.currentTarget.parentElement;
                if (!(menu instanceof HTMLDetailsElement)) return;
                menu.open = true;
                const buttons = [
                  ...menu.querySelectorAll<HTMLButtonElement>(
                    'button:not(:disabled)',
                  ),
                ];
                (event.key === 'ArrowUp' ? buttons.at(-1) : buttons[0])?.focus({
                  preventScroll: true,
                });
              }}
            >
              <Icon size={16} />
              {label}
            </summary>
            <div
              className="editor-menu-popup"
              role="menu"
              aria-label={label}
              onKeyDown={(event) => {
                if (
                  !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)
                )
                  return;
                event.preventDefault();
                const buttons = [
                  ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
                    'button:not(:disabled)',
                  ),
                ];
                if (!buttons.length) return;
                const index = buttons.findIndex(
                  (button) => button === event.target,
                );
                const next =
                  event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? buttons.length - 1
                      : (index +
                          (event.key === 'ArrowUp' ? -1 : 1) +
                          buttons.length) %
                        buttons.length;
                buttons[next].focus();
              }}
            >
              {actions.map((action) => (
                <button
                  key={action.label}
                  type="button"
                  role={
                    action.checked === undefined
                      ? 'menuitem'
                      : action.checkType === 'checkbox'
                        ? 'menuitemcheckbox'
                        : 'menuitemradio'
                  }
                  aria-checked={action.checked}
                  disabled={action.disabled}
                  onClick={(event) => {
                    const summary = event.currentTarget
                      .closest('details')
                      ?.querySelector('summary');
                    closeMenus();
                    summary?.focus();
                    action.run();
                  }}
                >
                  <action.icon size={16} />
                  <span>{action.label}</span>
                </button>
              ))}
            </div>
          </details>
        ))}
      </div>
      <div className="editor-menu-actions">
        <button
          type="button"
          className="icon-button"
          aria-label="Undo"
          title="Undo (Ctrl/Cmd+Z)"
          disabled={busy || !canUndo}
          onClick={undo}
        >
          <Undo2 size={18} />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Redo"
          title="Redo (Ctrl/Cmd+Shift+Z)"
          disabled={busy || !canRedo}
          onClick={redo}
        >
          <Redo2 size={18} />
        </button>
        <button
          type="button"
          className="secondary-button"
          aria-label={exportLabel}
          disabled={busy || !canExport}
          onClick={exportAction}
        >
          <Download size={16} />
          Export
        </button>
      </div>
      {notice && (
        <span className="editor-menu-notice" role="status">
          {notice}
        </span>
      )}
    </div>
  );
}
