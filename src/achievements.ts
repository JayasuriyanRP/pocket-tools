import { isDate, parsePlanner } from './planner.ts';
import type { Planner } from './planner.ts';
import type { Achievement, Achievements } from './types/personal.ts';
import { isRecord as record, isBoundedString as text } from './utils.ts';
export type {
  Achievement,
  Achievements,
  ReviewRequest,
  ReviewResponse,
} from './types/personal.ts';

export const achievementsKey = 'pocket-achievements-v1';
export function emptyAchievements(): Achievements {
  return { version: 1, achievements: [] };
}
export function parseAchievements(raw: string): Achievements {
  if (new TextEncoder().encode(raw).length > 10 * 1024 ** 2)
    throw new Error('Achievement backups are limited to 10 MB.');
  const value: unknown = JSON.parse(raw);
  if (
    !record(value) ||
    value.version !== 1 ||
    !Array.isArray(value.achievements) ||
    value.achievements.length > 2000
  )
    throw new Error(
      'This is not a supported achievement backup (maximum 2,000 entries).',
    );
  const ids = new Set<string>();
  const achievements: Achievement[] = value.achievements.map((item) => {
    if (
      !record(item) ||
      !text(item.id, 100) ||
      !item.id ||
      ids.has(item.id) ||
      !text(item.date, 10) ||
      !isDate(item.date) ||
      !text(item.title, 200) ||
      !item.title.trim() ||
      !text(item.category, 60) ||
      !text(item.notes, 1000)
    )
      throw new Error('An achievement contains invalid or duplicated data.');
    ids.add(item.id);
    return {
      id: item.id,
      date: item.date,
      title: item.title,
      category: item.category,
      notes: item.notes,
    };
  });
  return { version: 1, achievements };
}
export function yearFacts(year: string, data: Achievements, planner: Planner) {
  if (!/^\d{4}$/.test(year) || year === '0000')
    throw new Error('Choose a valid year.');
  const entries = data.achievements
    .filter((item) => item.date.startsWith(`${year}-`))
    .sort((a, b) => a.date.localeCompare(b.date));
  const days = Object.entries(planner.days).filter(([date]) =>
    date.startsWith(`${year}-`),
  );
  const completed = days.reduce(
    (sum, [, day]) => sum + day.tasks.filter((task) => task.done).length,
    0,
  );
  const planned = days.reduce((sum, [, day]) => sum + day.tasks.length, 0);
  return {
    entries,
    completed,
    planned,
    activeDays: days.filter(
      ([, day]) => day.tasks.length || day.goal || day.notes || day.mood,
    ).length,
  };
}
export function reviewPrompt(
  year: string,
  data: Achievements,
  plannerRaw: string | null,
) {
  const facts = yearFacts(
    year,
    data,
    plannerRaw === null ? { version: 1, days: {} } : parsePlanner(plannerRaw),
  );
  if (!facts.entries.length && !facts.planned)
    throw new Error(
      'Add achievements or tasks for this year before generating a review.',
    );
  const selected = facts.entries.slice(0, 12);
  const prompt = `My recorded progress in ${year}:\nAchievements: ${facts.entries.length}. Completed tasks: ${facts.completed} of ${facts.planned}. Days with planner entries: ${facts.activeDays}.\nExamples of my achievements:\n${selected.map((item) => `- ${item.title.slice(0, 120)} (${item.category.slice(0, 40) || 'General'}). ${item.notes.slice(0, 80)}`).join('\n')}\n\nPlease write a warm, short year-end reflection addressed to me as "you". Celebrate only the achievements above. Do not continue the list or invent new achievements. Write three sentences: recognize my progress, describe something I learned, and offer one suggestion for next year.`;
  const source = `# My ${year} progress\n\nRecorded achievements: ${facts.entries.length}\nCompleted tasks: ${facts.completed} / ${facts.planned}\nDays with planner entries: ${facts.activeDays}\n\n## All recorded achievements\n${facts.entries.map((item) => `- ${item.date} | ${item.title} | ${item.category || 'General'}${item.notes ? `\n  ${item.notes}` : ''}`).join('\n') || 'No achievements recorded.'}`;
  return {
    prompt,
    source,
    sampled: selected.length,
    total: facts.entries.length,
  };
}
