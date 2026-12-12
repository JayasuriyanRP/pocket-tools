import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  appDataKey,
  emptyAppData,
  loadAppData,
  parseAppData,
} from './app-data.ts';
import type { AppData } from './app-data.ts';

interface DataContext {
  data: AppData;
  saved: boolean;
  blocked: boolean;
  error: string;
  commit: (next: AppData, replace?: boolean) => boolean;
}
const Context = createContext<DataContext | null>(null);
export function AppDataProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(() => {
    try {
      return loadAppData(localStorage);
    } catch {
      return {
        data: emptyAppData(),
        blocked: true,
        error:
          'Browser storage is unavailable. Import a backup to continue in memory; export your data before leaving.',
      };
    }
  });
  const [data, setData] = useState(initial.data);
  const [saved, setSaved] = useState(!initial.blocked);
  const [blocked, setBlocked] = useState(initial.blocked);
  const [error, setError] = useState(initial.error);
  useEffect(() => {
    function changed(event: StorageEvent) {
      if (event.key !== appDataKey && event.key !== null) return;
      setSaved(false);
      setBlocked(true);
      setError(
        'Saved data changed or was cleared in another tab. Editing is paused to avoid overwriting it. Export this view if needed, then reload to use the latest data, or import a backup.',
      );
    }
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, []);
  function commit(next: AppData, replace = false) {
    if (blocked && !replace) {
      setError(
        'Editing is paused. Reload to recover saved data, or import a valid backup.',
      );
      return false;
    }
    const raw = JSON.stringify(next);
    try {
      parseAppData(raw);
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : 'Invalid app data.',
      );
      return false;
    }
    setData(next);
    if (replace) setBlocked(false);
    try {
      localStorage.setItem(appDataKey, raw);
      setSaved(true);
      setError('');
    } catch {
      setSaved(false);
      setError(
        'Changes are only in memory: browser storage is unavailable or full. Export a complete backup before closing or refreshing this page.',
      );
    }
    return true;
  }
  return (
    <Context.Provider value={{ data, saved, blocked, error, commit }}>
      {children}
    </Context.Provider>
  );
}
export function useAppData() {
  const value = useContext(Context);
  if (!value) throw new Error('App data provider is missing.');
  return value;
}
