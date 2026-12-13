import { useState } from 'react';
import { DatabaseBackup, Settings, Type } from 'lucide-react';
import { useAppData } from './app-data-context.tsx';
import { BackupControls } from './backup-controls.tsx';
import { SyncCard } from './sync-card.tsx';
import './my-day.css';

export function SettingsPage() {
  const { data, commit, blocked } = useAppData();
  const [error, setError] = useState('');
  return (
    <section className="settings-page" aria-label="Settings">
      <header className="section-heading">
        <div>
          <h1>
            <Settings size={26} /> Settings
          </h1>
          <p>Make this workspace feel like yours.</p>
        </div>
      </header>
      <section className="settings-card" aria-label="Appearance">
        <h2>
          <Type size={20} /> Appearance
        </h2>
        <div className="settings-fields">
          <label>
            Theme
            <select
              value={data.theme}
              disabled={blocked}
              onChange={(event) => {
                setError('');
                const value = event.target.value;
                if (value === 'system' || value === 'light' || value === 'dark')
                  commit({ ...data, theme: value });
                else setError('Unsupported theme preference.');
              }}
            >
              <option value="system">Follow device</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          <label>
            Interface font
            <select
              value={data.font}
              disabled={blocked}
              onChange={(event) => {
                setError('');
                const value = event.target.value;
                if (value === 'code' || value === 'sans' || value === 'serif')
                  commit({ ...data, font: value });
                else setError('Unsupported font preference.');
              }}
            >
              <option value="code">Code / monospace</option>
              <option value="sans">System sans-serif</option>
              <option value="serif">Classic serif</option>
            </select>
          </label>
        </div>
        <p className="hint">
          Preferences apply to every page and editor. Follow device changes with
          your system theme. Fonts use local system stacks with no downloads.
          Settings save on this device and are included in complete backups.
        </p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </section>
      <SyncCard />
      <section className="settings-card" aria-label="Backup and restore">
        <h2>
          <DatabaseBackup size={20} /> Backup &amp; restore
        </h2>
        <BackupControls disabled={blocked} />
        <p className="hint">
          One file holds everything: planner, achievements, favorites, theme,
          and font. Data stays in this browser; clearing site data removes it,
          so export a copy now and then.
        </p>
      </section>
    </section>
  );
}
