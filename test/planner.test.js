import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dailyQuote,
  emptyDay,
  isDate,
  localDate,
  parsePlanner,
} from '../src/planner.ts';

test('planner backups round trip tasks, separate dates, mood, and Unicode notes', () => {
  const planner = {
    version: 1,
    days: {
      '2026-12-12': {
        tasks: [
          { id: 'one', title: 'Read a chapter', done: true, priority: 'high' },
        ],
        goal: 'Learn something',
        notes: 'café 👋',
        mood: 'good',
      },
      '2026-12-13': emptyDay(),
    },
  };
  assert.deepEqual(parsePlanner(JSON.stringify(planner)), planner);
});
test('invalid backups reject dates, priorities, duplicated IDs, and incomplete fields', () => {
  const task = { id: 'one', title: 'Task', done: false, priority: 'medium' };
  for (const value of [
    { version: 2, days: {} },
    { version: 1, days: { '2026-02-30': emptyDay() } },
    { version: 1, days: { '2026-12-12': { ...emptyDay(), mood: 'unknown' } } },
    {
      version: 1,
      days: { '2026-12-12': { ...emptyDay(), tasks: [task, task] } },
    },
    {
      version: 1,
      days: {
        '2026-12-12': {
          ...emptyDay(),
          tasks: [{ ...task, priority: 'urgent' }],
        },
      },
    },
    {
      version: 1,
      days: {
        '2026-12-12': { ...emptyDay(), tasks: [{ ...task, title: ' ' }] },
      },
    },
    { version: 1, days: { '2026-12-12': { tasks: [] } } },
  ])
    assert.throws(() => parsePlanner(JSON.stringify(value)));
  assert.throws(() => parsePlanner('{'));
});
test('day keys use local calendar dates and reject calendar rollover', () => {
  assert.equal(localDate(new Date(2026, 11, 12, 23, 59)), '2026-12-12');
  assert.equal(isDate('2024-02-29'), true);
  assert.equal(isDate('2026-02-29'), false);
  assert.equal(isDate('2026-13-01'), false);
  assert.equal(isDate('0001-01-01'), true);
  assert.equal(isDate('0000-01-01'), false);
});
test('motivational quotes also work for dates before 1970', () => {
  assert.equal(typeof dailyQuote('1960-01-01'), 'string');
});
test('backup size limit counts UTF-8 bytes and allows the exact maximum', () => {
  const raw = JSON.stringify({ version: 1, days: {} }).padEnd(
    10 * 1024 ** 2,
    ' ',
  );
  assert.deepEqual(parsePlanner(raw), { version: 1, days: {} });
  assert.throws(() => parsePlanner(raw + ' '), /10 MB/);
  assert.throws(() => parsePlanner(raw.slice(0, -1) + 'é'), /10 MB/);
});
