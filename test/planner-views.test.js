import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  monthGrid,
  searchPlanner,
  shiftMonth,
  summarize,
  weekDates,
} from '../src/planner-views.ts';

const planner = {
  version: 1,
  days: {
    '2026-12-13': {
      tasks: [
        { id: '1', title: 'Write report', done: true, priority: 'high' },
        { id: '2', title: 'Buy milk', done: false, priority: 'low' },
      ],
      goal: 'Ship report',
      notes: 'Call the bank',
      mood: 'good',
    },
    '2026-12-01': {
      tasks: [{ id: '3', title: 'Plan month', done: false, priority: 'high' }],
      goal: '',
      notes: '',
      mood: '',
    },
  },
};

test('weeks run Monday to Sunday', () => {
  const dates = weekDates('2026-12-13');
  assert.equal(dates[0], '2026-12-07');
  assert.equal(dates[6], '2026-12-13');
  assert.equal(weekDates('2026-12-07')[0], '2026-12-07');
});

test('month grid pads to whole Monday-first weeks', () => {
  const grid = monthGrid('2026-12-13');
  assert.ok(grid.every((row) => row.length === 7));
  assert.equal(grid[0].indexOf('2026-12-01'), 1);
  assert.equal(grid.flat().filter(Boolean).length, 31);
  assert.equal(shiftMonth('2026-01-31', 1).slice(0, 7), '2026-02');
});

test('summaries count tasks and moods', () => {
  const dates = monthGrid('2026-12-01').flat().filter(Boolean);
  assert.deepEqual(summarize(planner, dates), {
    tasks: 3,
    done: 1,
    moods: { good: 1 },
  });
});

test('search matches tasks, goals and notes and honours filters', () => {
  assert.equal(searchPlanner(planner, 'report', 'all', '').length, 2);
  assert.equal(searchPlanner(planner, 'bank', 'all', '')[0].kind, 'notes');
  assert.deepEqual(
    searchPlanner(planner, '', 'open', 'high').map((hit) => hit.text),
    ['Plan month'],
  );
  assert.equal(searchPlanner(planner, 'REPORT', 'done', '').length, 1);
});
