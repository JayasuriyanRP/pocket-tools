import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAchievements,
  reviewPrompt,
  yearFacts,
} from '../src/achievements.ts';
import { emptyDay } from '../src/planner.ts';

const achievement = {
  id: 'one',
  date: '2026-12-12',
  title: 'Built a website',
  category: 'Learning',
  notes: 'React and TypeScript',
};
test('achievement backup round trips and rejects unsupported, duplicated, or malformed entries', () => {
  const data = { version: 1, achievements: [achievement] };
  assert.deepEqual(parseAchievements(JSON.stringify(data)), data);
  for (const value of [
    { version: 2, achievements: [] },
    { version: 1, achievements: [achievement, achievement] },
    { version: 1, achievements: [{ ...achievement, date: '2026-02-30' }] },
    { version: 1, achievements: [{ ...achievement, title: ' ' }] },
    { version: 1, achievements: [{ ...achievement, notes: 'a'.repeat(1001) }] },
  ])
    assert.throws(() => parseAchievements(JSON.stringify(value)));
});
test('year facts count only selected-year achievements and completed tasks', () => {
  const data = {
    version: 1,
    achievements: [
      achievement,
      { ...achievement, id: 'two', date: '2025-12-12' },
    ],
  };
  const planner = {
    version: 1,
    days: {
      '2026-12-12': {
        ...emptyDay(),
        tasks: [
          { id: 'a', title: 'Build', done: true, priority: 'high' },
          { id: 'b', title: 'Read', done: false, priority: 'low' },
        ],
      },
      '2025-12-12': {
        ...emptyDay(),
        tasks: [{ id: 'c', title: 'Other year', done: true, priority: 'low' }],
      },
    },
  };
  const result = yearFacts('2026', data, planner);
  assert.equal(result.entries.length, 1);
  assert.equal(result.completed, 1);
  assert.equal(result.planned, 2);
  assert.equal(result.activeDays, 1);
});
test('AI prompt samples bounded examples while the source report preserves all wins', () => {
  const data = {
    version: 1,
    achievements: Array.from({ length: 15 }, (_, i) => ({
      ...achievement,
      id: String(i),
      title: `Win ${i}`,
    })),
  };
  const result = reviewPrompt('2026', data, null);
  assert.equal(result.sampled, 12);
  assert.equal(result.total, 15);
  assert.match(result.source, /Win 14/);
  assert.doesNotMatch(result.prompt, /Win 14/);
  assert.throws(
    () => reviewPrompt('2026', { version: 1, achievements: [] }, null),
    /Add achievements/,
  );
  assert.throws(() => reviewPrompt('2026', data, 'corrupt'), SyntaxError);
});
