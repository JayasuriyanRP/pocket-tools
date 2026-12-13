import { useRef, useState } from 'react';
import type { Mark, MarkTool, Point } from '../types/editor.ts';

export interface MarkSettings {
  tool: MarkTool;
  color: string;
  size: number;
  text: string;
}

export function MarkControls({
  settings,
  change,
}: {
  settings: MarkSettings;
  change: (settings: MarkSettings) => void;
}) {
  return (
    <div className="editor-controls">
      <label>
        Annotation tool
        <select
          value={settings.tool}
          onChange={(event) => {
            const tool = event.target.value;
            if (
              tool === 'select' ||
              tool === 'text' ||
              tool === 'draw' ||
              tool === 'highlight' ||
              tool === 'signature'
            )
              change({ ...settings, tool });
          }}
        >
          <option value="select">Preview (no drawing)</option>
          <option value="text">Text / watermark</option>
          <option value="draw">Freehand drawing</option>
          <option value="highlight">Highlight</option>
          <option value="signature">Draw signature</option>
        </select>
      </label>
      <label>
        Annotation color
        <input
          type="color"
          value={settings.color}
          onChange={(event) =>
            change({ ...settings, color: event.target.value })
          }
        />
      </label>
      <label>
        Size (% of height)
        <input
          type="number"
          min="0.2"
          max="20"
          step="0.2"
          value={settings.size}
          onChange={(event) =>
            change({ ...settings, size: Number(event.target.value) })
          }
        />
      </label>
      {settings.tool === 'text' && (
        <label className="editor-text">
          Annotation text
          <input
            maxLength={200}
            value={settings.text}
            onChange={(event) =>
              change({ ...settings, text: event.target.value })
            }
          />
        </label>
      )}
    </div>
  );
}

export function MarkSurface({
  marks,
  settings,
  add,
  report,
  children,
  label,
}: {
  marks: Mark[];
  settings: MarkSettings;
  add: (mark: Mark) => void;
  report: (error: string) => void;
  children: React.ReactNode;
  label: string;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ id: number; points: Point[] } | null>(null);
  const [draft, setDraft] = useState<Point[]>([]);

  function point(clientX: number, clientY: number): Point {
    const bounds = stage.current!.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (clientX - bounds.left) / bounds.width)),
      y: Math.max(0, Math.min(1, (clientY - bounds.top) / bounds.height)),
    };
  }

  function check() {
    if (
      !Number.isFinite(settings.size) ||
      settings.size < 0.2 ||
      settings.size > 20
    )
      return 'Annotation size must be between 0.2 and 20 percent.';
    if (marks.length >= 200)
      return 'Each image or page supports up to 200 annotations.';
    if (settings.tool === 'text' && !settings.text.trim())
      return 'Enter annotation text before placing it.';
    return '';
  }

  function addText(position: Point) {
    const error = check();
    if (error) return report(error);
    add({
      id: crypto.randomUUID(),
      kind: 'text',
      point: position,
      text: settings.text,
      color: settings.color,
      size: settings.size / 100,
    });
  }

  return (
    <div
      ref={stage}
      className={`editor-stage ${settings.tool !== 'select' ? 'editor-drawing' : ''}`}
      tabIndex={0}
      role="group"
      aria-label={label}
      onKeyDown={(event) => {
        if (settings.tool === 'text' && event.key === 'Enter') {
          event.preventDefault();
          addText({ x: 0.1, y: 0.1 });
        }
      }}
      onPointerDown={(event) => {
        if (settings.tool === 'select' || event.button !== 0) return;
        const error = check();
        if (error) return report(error);
        report('');
        const first = point(event.clientX, event.clientY);
        if (settings.tool === 'text') return addText(first);
        event.currentTarget.setPointerCapture(event.pointerId);
        gesture.current = { id: event.pointerId, points: [first] };
        setDraft([first]);
      }}
      onPointerMove={(event) => {
        if (gesture.current?.id !== event.pointerId) return;
        const points = gesture.current.points;
        if (points.length < 2000)
          points.push(point(event.clientX, event.clientY));
        setDraft([...points]);
      }}
      onPointerUp={(event) => {
        if (gesture.current?.id !== event.pointerId) return;
        const points = gesture.current.points;
        points.push(point(event.clientX, event.clientY));
        gesture.current = null;
        setDraft([]);
        if (
          settings.tool === 'draw' ||
          settings.tool === 'highlight' ||
          settings.tool === 'signature'
        )
          add({
            id: crypto.randomUUID(),
            kind: settings.tool,
            points,
            color: settings.color,
            size: settings.size / 100,
          });
      }}
      onPointerCancel={() => {
        gesture.current = null;
        setDraft([]);
      }}
    >
      {children}
      {draft.length > 0 && (
        <svg
          className="editor-overlay"
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <polyline
            points={draft.map((p) => `${p.x * 1000},${p.y * 1000}`).join(' ')}
            fill="none"
            stroke={settings.color}
            strokeWidth={settings.size * 10}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={settings.tool === 'highlight' ? 0.3 : 1}
          />
        </svg>
      )}
    </div>
  );
}
