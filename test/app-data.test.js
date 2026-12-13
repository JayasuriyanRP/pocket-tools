import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  appDataKey,
  emptyAppData,
  loadAppData,
  parseAppData,
  parseBackup,
} from '../src/app-data.ts';
import { emptyDay, plannerKey } from '../src/planner.ts';
import { achievementsKey } from '../src/achievements.ts';

const achievement = {
  id: 'one',
  date: '2026-12-12',
  title: 'Built a site',
  category: 'Learning',
  notes: 'React',
};
const complete = {
  ...emptyAppData(),
  planner: {
    version: 1,
    days: {
      '2026-12-12': {
        ...emptyDay(),
        goal: 'Learn',
        tasks: [{ id: 'task', title: 'Read', done: true, priority: 'high' }],
      },
    },
  },
  achievements: { version: 1, achievements: [achievement] },
  favorites: ['image-compress'],
  theme: 'dark',
};
test('complete backups round trip both personal datasets and all settings', () => {
  assert.deepEqual(parseAppData(JSON.stringify(complete)), complete);
  assert.deepEqual(
    parseBackup(JSON.stringify(complete), emptyAppData()).data,
    complete,
  );
  for (const changed of [
    { theme: 'blue' },
    { font: 'remote-font' },
    { font: null },
    { favorites: ['same', 'same'] },
    { planner: { version: 1, days: { bad: emptyDay() } } },
    {
      achievements: {
        version: 1,
        achievements: [{ ...achievement, title: '' }],
      },
    },
  ])
    assert.throws(() =>
      parseAppData(JSON.stringify({ ...complete, ...changed })),
    );
});
test('font preferences round trip and pre-font complete backups retain the original coding font', () => {
  for (const font of ['code', 'sans', 'serif']) {
    const data = { ...complete, font };
    assert.deepEqual(parseAppData(JSON.stringify(data)), data);
  }
  const { font, ...older } = complete;
  assert.equal(parseAppData(JSON.stringify(older)).font, font);
  const current = { ...complete, font: 'serif' };
  assert.equal(
    parseBackup(JSON.stringify(complete.planner), current).data.font,
    'serif',
  );
});
test('legacy storage migrates non-destructively and unified storage takes precedence', () => {
  const values = new Map([
    [plannerKey, JSON.stringify(complete.planner)],
    [achievementsKey, JSON.stringify(complete.achievements)],
    ['pocket-favorites', JSON.stringify(complete.favorites)],
    ['pocket-theme', 'dark'],
  ]);
  const storage = { getItem: (key) => values.get(key) ?? null };
  const migrated = loadAppData(storage);
  assert.deepEqual(migrated.data, complete);
  assert.equal(migrated.blocked, false);
  assert.equal(values.size, 4);
  values.set(appDataKey, JSON.stringify(emptyAppData()));
  assert.deepEqual(loadAppData(storage).data, emptyAppData());
  values.set(appDataKey, 'corrupt');
  const broken = loadAppData(storage);
  assert.equal(broken.blocked, true);
  assert.match(broken.error, /not been overwritten/);
  assert.equal(values.get(appDataKey), 'corrupt');
});
test('old backup imports preserve other current data and reject unknown formats', () => {
  const planner = { version: 1, days: {} };
  const result = parseBackup(JSON.stringify(planner), complete);
  assert.equal(result.kind, 'legacy My Day');
  assert.deepEqual(result.data.achievements, complete.achievements);
  assert.deepEqual(result.data.favorites, complete.favorites);
  assert.equal(result.data.theme, 'dark');
  assert.deepEqual(result.data.planner, planner);
  assert.throws(() => parseBackup('{"version":2}', complete));
});
test('old image and PDF favorites migrate and collapse without changing unrelated favorites', () => {
  const favorites = [
    'image-compressor',
    'image-background',
    'image-editor',
    'qr-code',
    'pdf-split',
    'images-pdf',
    'unknown-tool',
    'constructor',
    '__proto__',
  ];
  const expected = [
    'image-editor',
    'qr-code',
    'pdf-editor',
    'unknown-tool',
    'constructor',
    '__proto__',
  ];
  assert.deepEqual(
    parseAppData(JSON.stringify({ ...complete, favorites })).favorites,
    expected,
  );
  const original = JSON.stringify(favorites);
  const values = new Map([['pocket-favorites', original]]);
  const migrated = loadAppData({ getItem: (key) => values.get(key) ?? null });
  assert.equal(migrated.blocked, false);
  assert.deepEqual(migrated.data.favorites, expected);
  assert.equal(values.get('pocket-favorites'), original);
  assert.throws(() =>
    parseAppData(
      JSON.stringify({ ...complete, favorites: ['pdf-split', 'pdf-split'] }),
    ),
  );
});
test('replaced audio favorites migrate to one Audio Studio entry in storage and backups', () => {
  const favorites = [
    'audio-trim',
    'audio-convert',
    'audio-studio',
    'video-audio',
  ];
  const expected = ['audio-studio', 'video-audio'];
  assert.deepEqual(
    parseAppData(JSON.stringify({ ...complete, favorites })).favorites,
    expected,
  );
  const values = new Map([['pocket-favorites', JSON.stringify(favorites)]]);
  assert.deepEqual(
    loadAppData({ getItem: (key) => values.get(key) ?? null }).data.favorites,
    expected,
  );
  assert.deepEqual(
    parseBackup(JSON.stringify({ ...complete, favorites }), emptyAppData()).data
      .favorites,
    expected,
  );
});
