import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import type { FirebaseApp, FirebaseOptions } from 'firebase/app';
import type { Auth, User } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import { parseAppData } from './app-data.ts';
import { useAppData } from './app-data-context.tsx';
import { deriveKey, newSalt, open, seal } from './sync-crypto.ts';
import type { Sealed } from './sync-crypto.ts';

export type SyncStatus =
  | 'unconfigured'
  | 'signed-out'
  | 'locked'
  | 'choose'
  | 'syncing'
  | 'synced'
  | 'error';

interface RemoteDoc extends Sealed {
  salt: string;
  updatedAt: number;
}
interface Meta {
  modified: number;
  synced: number;
}

const configKey = 'pocket-sync-config';
const metaKey = 'pocket-sync-meta';
const collection = 'pocketTools';

export type SyncConfig = FirebaseOptions & { databaseId: string };

export function parseFirebaseConfig(text: string): SyncConfig {
  const pairs = [...text.matchAll(/["']?(\w+)["']?\s*:\s*["']([^"']*)["']/g)];
  const values = Object.fromEntries(pairs.map((pair) => [pair[1], pair[2]]));
  if (!values.apiKey || !values.projectId || !values.appId)
    throw new Error('Config needs apiKey, projectId and appId.');
  return {
    apiKey: values.apiKey,
    appId: values.appId,
    projectId: values.projectId,
    authDomain: values.authDomain || `${values.projectId}.firebaseapp.com`,
    databaseId: values.databaseId || '(default)',
  };
}
function storedConfig(): SyncConfig | null {
  try {
    const text =
      localStorage.getItem(configKey) ??
      (import.meta.env.VITE_FIREBASE_CONFIG as string | undefined);
    return text ? parseFirebaseConfig(text) : null;
  } catch {
    return null;
  }
}
function readMeta(): Meta {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(metaKey) ?? '');
    if (
      typeof value === 'object' &&
      value !== null &&
      'modified' in value &&
      'synced' in value &&
      typeof value.modified === 'number' &&
      typeof value.synced === 'number'
    )
      return { modified: value.modified, synced: value.synced };
  } catch {
    // Fall through to defaults.
  }
  return { modified: 0, synced: 0 };
}
function writeMeta(meta: Meta) {
  try {
    localStorage.setItem(metaKey, JSON.stringify(meta));
  } catch {
    // Sync state is best-effort; the next change rewrites it.
  }
}

function keyStore<T>(run: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const request = indexedDB.open('pocket-sync', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('keys');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const done = run(
        request.result.transaction('keys', 'readwrite').objectStore('keys'),
      );
      done.onsuccess = () => resolve(done.result);
      done.onerror = () => reject(done.error);
    };
  });
}
const saveKey = (uid: string, key: CryptoKey) =>
  keyStore((store) => store.put(key, uid));
const loadKey = (uid: string) =>
  keyStore<CryptoKey | undefined>((store) => store.get(uid));
const dropKey = (uid: string) => keyStore((store) => store.delete(uid));

// The SDK reports most setup problems as "client is offline"; ask the REST API for the real cause.
async function explain(
  failure: unknown,
  config: SyncConfig | null,
  user: User | null,
): Promise<{ text: string; databaseId?: string }> {
  const text = failure instanceof Error ? failure.message : 'Sync failed.';
  if (!/offline|unavailable/i.test(text) || !config || !user) return { text };
  const project = config.projectId ?? '';
  const console = `https://console.firebase.google.com/project/${project}/firestore`;
  try {
    const token = await user.getIdToken();
    const probe = async (database: string) => {
      const response = await fetch(
        `https://firestore.googleapis.com/v1/projects/${project}/databases/${encodeURIComponent(database)}/documents/${collection}/${user.uid}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const body = await response.text();
      const missing =
        response.status === 404 &&
        /database .* does not exist|NOT_FOUND.*database/i.test(body);
      return { response, body, missing };
    };
    const { response, body, missing } = await probe(config.databaseId);
    if (missing) {
      // The console makes it easy to name the database "default" instead of "(default)".
      const alternate = config.databaseId === '(default)' ? 'default' : '';
      if (alternate && !(await probe(alternate)).missing)
        return {
          text: `Found your Firestore database under the ID "${alternate}". Switched to it — enter your passphrase again.`,
          databaseId: alternate,
        };
      return {
        text: `No Firestore database "${config.databaseId}" in project "${project}". Create one in Firebase console → Build → Firestore Database (${console}), or add databaseId: "<your database id>" to the config.`,
      };
    }
    if (response.ok || response.status === 404)
      return {
        text: 'Firestore is reachable, but the live connection was blocked. Turn off ad-blockers or privacy extensions for this site (they often block firestore.googleapis.com), then reload.',
      };
    if (/SERVICE_DISABLED|has not been used|is disabled/i.test(body))
      return {
        text: `The Cloud Firestore API is not enabled for "${project}". Create the Firestore database in the Firebase console (${console}), wait a minute, then try again.`,
      };
    if (response.status === 403)
      return {
        text: 'Firestore rejected the request. Publish the security rules from the README so signed-in users can read and write pocketTools/{uid}.',
      };
    return {
      text: `Firestore returned ${response.status}: ${body.slice(0, 200)}`,
    };
  } catch {
    return {
      text: 'Cannot reach firestore.googleapis.com. Check your connection and turn off ad-blockers or privacy extensions for this site, then reload.',
    };
  }
}

interface SyncContext {
  status: SyncStatus;
  message: string;
  email: string;
  configure: (text: string) => void;
  clearConfig: () => void;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  unlock: (passphrase: string) => Promise<void>;
  choose: (source: 'cloud' | 'device') => Promise<void>;
}
const Context = createContext<SyncContext | null>(null);

export function SyncProvider({ children }: { children: ReactNode }) {
  const { data, commit, blocked } = useAppData();
  const [config, setConfig] = useState(storedConfig);
  const [status, setStatus] = useState<SyncStatus>(
    config ? 'signed-out' : 'unconfigured',
  );
  const [message, setMessage] = useState('');
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const firebase = useRef<{ auth: Auth; db: Firestore } | null>(null);
  const key = useRef<CryptoKey | null>(null);
  const salt = useRef('');
  const applied = useRef<unknown>(data);
  const latest = useRef(data);
  const pushing = useRef(0);
  const timer = useRef(0);
  const meta = useRef(readMeta());
  latest.current = data;

  const context = useRef({ config, user });
  context.current = { config, user };
  const report = useCallback(async (failure: unknown) => {
    const { config, user } = context.current;
    const result = await explain(failure, config, user);
    if (result.databaseId && config) {
      const next = { ...config, databaseId: result.databaseId };
      localStorage.setItem(configKey, JSON.stringify(next));
      setConfig(next);
    }
    setMessage(result.text);
    return result;
  }, []);
  const fail = useCallback(
    (failure: unknown) => {
      setStatus('error');
      void report(failure).then((result) => {
        if (result.databaseId) setStatus('locked');
      });
    },
    [report],
  );

  const push = useCallback(async () => {
    const live = firebase.current;
    if (!live || !key.current || !user) return;
    const stamp = meta.current.modified || Date.now();
    const id = ++pushing.current;
    setStatus('syncing');
    try {
      const { doc, setDoc } = await import('firebase/firestore');
      const sealed = await seal(key.current, JSON.stringify(latest.current));
      await setDoc(doc(live.db, collection, user.uid), {
        ...sealed,
        salt: salt.current,
        updatedAt: stamp,
      });
      meta.current = { modified: stamp, synced: stamp };
      writeMeta(meta.current);
      if (id === pushing.current) {
        setStatus('synced');
        setMessage('');
      }
    } catch (failure) {
      fail(failure);
    }
  }, [fail, user]);

  const pull = useCallback(
    async (remote: RemoteDoc) => {
      if (!key.current) return;
      const next = parseAppData(await open(key.current, remote));
      applied.current = next;
      if (!commit(next, true)) throw new Error('Synced data was rejected.');
      meta.current = { modified: remote.updatedAt, synced: remote.updatedAt };
      writeMeta(meta.current);
      setStatus('synced');
      setMessage('');
    },
    [commit],
  );

  useEffect(() => {
    if (!config) return;
    let off = () => {};
    let cancelled = false;
    void (async () => {
      try {
        const [{ initializeApp, getApps }, authApi, { getFirestore }] =
          await Promise.all([
            import('firebase/app'),
            import('firebase/auth'),
            import('firebase/firestore'),
          ]);
        const app: FirebaseApp =
          getApps()[0] ?? initializeApp(config, 'pocket-tools');
        const auth = authApi.getAuth(app);
        firebase.current = {
          auth,
          db: getFirestore(app, config.databaseId),
        };
        off = authApi.onAuthStateChanged(auth, (next) => {
          if (cancelled) return;
          setUser(next);
          setReady(true);
          if (!next) {
            key.current = null;
            setStatus('signed-out');
          }
        });
      } catch (failure) {
        fail(failure);
      }
    })();
    return () => {
      cancelled = true;
      off();
    };
  }, [config, fail]);

  useEffect(() => {
    if (!ready || !user) return;
    let cancelled = false;
    void loadKey(user.uid)
      .then((stored) => {
        if (cancelled) return;
        if (stored) {
          key.current = stored;
          void begin();
        } else setStatus('locked');
      })
      .catch(() => setStatus('locked'));
    async function begin() {
      const live = firebase.current;
      if (!live || !user) return;
      const { doc, getDoc } = await import('firebase/firestore');
      const snap = await getDoc(doc(live.db, collection, user.uid));
      if (cancelled) return;
      if (!snap.exists()) {
        salt.current = newSalt();
        key.current = null;
        setStatus('locked');
        return;
      }
      salt.current = (snap.data() as RemoteDoc).salt;
      setStatus(meta.current.synced === 0 ? 'choose' : 'syncing');
      if (meta.current.synced !== 0) void reconcile(snap.data() as RemoteDoc);
    }
    async function reconcile(remote: RemoteDoc) {
      try {
        if (remote.updatedAt > meta.current.modified) await pull(remote);
        else if (meta.current.modified > meta.current.synced) await push();
        else setStatus('synced');
      } catch (failure) {
        fail(failure);
      }
    }
    return () => {
      cancelled = true;
    };
  }, [ready, user, pull, push, fail]);

  useEffect(() => {
    if (status !== 'synced' && status !== 'syncing') return;
    if (data === applied.current) return;
    if (blocked) return;
    meta.current = { ...meta.current, modified: Date.now() };
    writeMeta(meta.current);
    applied.current = data;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void push(), 2000);
  }, [data, status, blocked, push]);

  useEffect(() => {
    if (status !== 'synced' || !firebase.current || !user) return;
    let off = () => {};
    let cancelled = false;
    void import('firebase/firestore').then(({ doc, onSnapshot }) => {
      if (cancelled || !firebase.current) return;
      off = onSnapshot(
        doc(firebase.current.db, collection, user.uid),
        (snap) => {
          if (!snap.exists() || snap.metadata.hasPendingWrites) return;
          const remote = snap.data() as RemoteDoc;
          if (remote.updatedAt > meta.current.synced && !blocked)
            pull(remote).catch(fail);
        },
        fail,
      );
    });
    return () => {
      cancelled = true;
      off();
    };
  }, [status, user, blocked, pull, fail]);

  const value: SyncContext = {
    status,
    message,
    email: user?.email ?? '',
    configure(text) {
      try {
        const parsed = parseFirebaseConfig(text);
        localStorage.setItem(configKey, text);
        setConfig(parsed);
        setStatus('signed-out');
        setMessage('');
      } catch (failure) {
        fail(failure);
      }
    },
    clearConfig() {
      localStorage.removeItem(configKey);
      localStorage.removeItem(metaKey);
      meta.current = { modified: 0, synced: 0 };
      setConfig(storedConfig());
      setUser(null);
      setStatus(storedConfig() ? 'signed-out' : 'unconfigured');
    },
    async signIn() {
      const live = firebase.current;
      if (!live) return;
      try {
        const { GoogleAuthProvider, signInWithPopup } =
          await import('firebase/auth');
        await signInWithPopup(live.auth, new GoogleAuthProvider());
      } catch (failure) {
        fail(failure);
      }
    },
    async signOut() {
      const live = firebase.current;
      if (user) await dropKey(user.uid).catch(() => undefined);
      key.current = null;
      if (live) await (await import('firebase/auth')).signOut(live.auth);
      meta.current = { modified: 0, synced: 0 };
      writeMeta(meta.current);
      setStatus('signed-out');
    },
    async unlock(passphrase) {
      const live = firebase.current;
      if (!live || !user) return;
      try {
        if (passphrase.length < 8)
          throw new Error('Use a passphrase of at least 8 characters.');
        const { doc, getDoc } = await import('firebase/firestore');
        const snap = await getDoc(doc(live.db, collection, user.uid));
        salt.current = snap.exists()
          ? (snap.data() as RemoteDoc).salt
          : salt.current || newSalt();
        const derived = await deriveKey(passphrase, salt.current);
        if (snap.exists()) await open(derived, snap.data() as RemoteDoc);
        key.current = derived;
        await saveKey(user.uid, derived);
        setMessage('');
        if (snap.exists() && meta.current.synced === 0) setStatus('choose');
        else if (snap.exists()) {
          const remote = snap.data() as RemoteDoc;
          if (remote.updatedAt > meta.current.modified) await pull(remote);
          else await push();
        } else await push();
      } catch (failure) {
        setStatus('locked');
        await report(failure);
      }
    },
    async choose(source) {
      const live = firebase.current;
      if (!live || !user) return;
      try {
        if (source === 'device') {
          meta.current = { modified: Date.now(), synced: 0 };
          await push();
        } else {
          const { doc, getDoc } = await import('firebase/firestore');
          const snap = await getDoc(doc(live.db, collection, user.uid));
          if (snap.exists()) await pull(snap.data() as RemoteDoc);
        }
      } catch (failure) {
        fail(failure);
      }
    },
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useSync() {
  const value = useContext(Context);
  if (!value) throw new Error('Sync provider is missing.');
  return value;
}
