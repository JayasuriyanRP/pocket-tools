import { useState } from 'react';
import { Cloud } from 'lucide-react';
import { useSync } from './sync-context.tsx';

const labels = {
  unconfigured: 'Not set up',
  'signed-out': 'Signed out',
  locked: 'Passphrase needed',
  choose: 'Choose which data to keep',
  syncing: 'Syncing…',
  synced: 'Synced',
  error: 'Needs attention',
} as const;

export function SyncCard() {
  const sync = useSync();
  const [config, setConfig] = useState('');
  const [passphrase, setPassphrase] = useState('');
  return (
    <section className="settings-card" aria-label="Sync between devices">
      <h2>
        <Cloud size={20} /> Sync between devices
      </h2>
      <p className="hint" role="status">
        Status: <strong>{labels[sync.status]}</strong>
        {sync.email && ` · ${sync.email}`}
      </p>
      {sync.message && (
        <p className="error" role="alert">
          {sync.message}
        </p>
      )}
      {sync.status === 'unconfigured' && (
        <div className="settings-fields">
          <label>
            Firebase web app config
            <textarea
              rows={5}
              value={config}
              placeholder={
                '{ apiKey: "...", projectId: "pocket-note", appId: "..." }'
              }
              onChange={(event) => setConfig(event.target.value)}
            />
          </label>
          <button
            className="primary-button"
            disabled={!config.trim()}
            onClick={() => sync.configure(config)}
          >
            Save config
          </button>
        </div>
      )}
      {sync.status === 'signed-out' && (
        <button className="primary-button" onClick={() => void sync.signIn()}>
          Sign in with Google
        </button>
      )}
      {sync.status === 'locked' && (
        <form
          className="settings-fields"
          onSubmit={(event) => {
            event.preventDefault();
            void sync.unlock(passphrase).then(() => setPassphrase(''));
          }}
        >
          <label>
            Sync passphrase
            <input
              type="password"
              autoComplete="off"
              minLength={8}
              value={passphrase}
              onChange={(event) => setPassphrase(event.target.value)}
            />
          </label>
          <p className="hint">
            Your data is encrypted with this passphrase before it leaves the
            device. Use the same one on every device. It cannot be recovered if
            you forget it.
          </p>
          <button className="primary-button" type="submit">
            Unlock and sync
          </button>
        </form>
      )}
      {sync.status === 'choose' && (
        <div className="day-backups">
          <button
            className="primary-button"
            onClick={() => void sync.choose('cloud')}
          >
            Use cloud data (replaces this device)
          </button>
          <button
            className="secondary-button"
            onClick={() => void sync.choose('device')}
          >
            Use this device (replaces cloud)
          </button>
        </div>
      )}
      {(sync.status === 'synced' ||
        sync.status === 'syncing' ||
        sync.status === 'error') &&
        sync.email && (
          <button
            className="secondary-button"
            onClick={() => void sync.signOut()}
          >
            Sign out and stop syncing
          </button>
        )}
      {sync.status !== 'unconfigured' && (
        <button
          className="secondary-button"
          onClick={() => {
            void sync.signOut().then(sync.clearConfig);
          }}
        >
          Remove Firebase config
        </button>
      )}
      <p className="hint">
        Changes upload automatically a couple of seconds after you edit, and the
        newest edit wins. Only an encrypted blob is stored in your Firestore
        database.
      </p>
    </section>
  );
}
