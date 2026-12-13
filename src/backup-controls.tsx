import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { parseBackup } from './app-data.ts';
import { useAppData } from './app-data-context.tsx';
import { markExported } from './backup-reminder.ts';
import { localDate } from './planner.ts';
import { download } from './utils.ts';

export function BackupControls({
  disabled = false,
  onExported,
}: {
  disabled?: boolean;
  onExported?: () => void;
}) {
  const { data, commit } = useAppData();
  const input = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const [pending, setPending] = useState<{
    raw: string;
    preview: ReturnType<typeof parseBackup>;
  } | null>(null);
  const [error, setError] = useState('');
  async function read(file: File | undefined) {
    const id = ++request.current;
    setPending(null);
    setError('');
    if (!file) return;
    try {
      if (file.size > 25 * 1024 ** 2)
        throw new Error('Complete backups are limited to 25 MB.');
      const raw = await file.text();
      if (id !== request.current) return;
      setPending({ raw, preview: parseBackup(raw, data) });
    } catch (failure) {
      if (id === request.current)
        setError(
          `Backup was not imported: ${failure instanceof Error ? failure.message : 'Invalid file.'}`,
        );
    } finally {
      if (id === request.current && input.current) input.current.value = '';
    }
  }
  return (
    <div className="complete-backup">
      <div className="day-backups">
        <button
          className="secondary-button"
          onClick={() => {
            download(
              new Blob([JSON.stringify(data)], { type: 'application/json' }),
              `pocket-tools-complete-${localDate()}.json`,
            );
            markExported();
            onExported?.();
          }}
        >
          <Download size={16} /> Export all data
        </button>
        <button
          className="secondary-button"
          disabled={disabled}
          onClick={() => input.current?.click()}
        >
          <Upload size={16} /> Import backup
        </button>
        <input
          ref={input}
          className="day-file-input"
          aria-label="Import complete backup JSON"
          type="file"
          accept=".json,application/json"
          onChange={(event) => void read(event.target.files?.[0])}
        />
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {pending && (
        <div
          className="day-import-confirm"
          role="region"
          aria-label="Confirm complete backup import"
        >
          <strong>Import {pending.preview.kind} backup?</strong>
          <p>
            {Object.keys(pending.preview.data.planner.days).length} daily
            entries, {pending.preview.data.achievements.achievements.length}{' '}
            achievements, and {pending.preview.data.favorites.length} favorites.
          </p>
          <p>
            {pending.preview.kind === 'complete'
              ? 'This replaces all saved tasks, goals, notes, moods, achievements, favorites, theme, and font. Export your current data first if you want to keep it.'
              : 'This older backup replaces only its own dataset. Other current data and settings will be preserved.'}
          </p>
          <button
            className="primary-button"
            disabled={disabled}
            onClick={() => {
              try {
                const next = parseBackup(pending.raw, data);
                if (commit(next.data, true)) setPending(null);
              } catch (failure) {
                setError(
                  failure instanceof Error ? failure.message : 'Import failed.',
                );
              }
            }}
          >
            Replace with backup
          </button>
          <button className="secondary-button" onClick={() => setPending(null)}>
            Cancel import
          </button>
        </div>
      )}
    </div>
  );
}
