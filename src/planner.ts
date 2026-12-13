import type { Day, Mood, Planner, Priority, Task } from './types/personal.ts';
import { isRecord as record, isBoundedString as text } from './utils.ts';
export type { Day, Mood, Planner, Priority, Task } from './types/personal.ts';
export const plannerKey = 'pocket-my-day-v1';
export const priorities = ['high', 'medium', 'low'] as const;
export const moods = ['', 'great', 'good', 'okay', 'low'] as const;

export function emptyDay(): Day {
  return { tasks: [], goal: '', notes: '', mood: '' };
}
export function emptyPlanner(): Planner {
  return { version: 1, days: {} };
}
export function localDate(date = new Date()) {
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function isDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000'))
    return false;
  const date = new Date(`${value}T12:00:00`);
  return !Number.isNaN(date.getTime()) && localDate(date) === value;
}
export function shiftDate(date: string, offset: number) {
  const next = new Date(`${date}T12:00:00`);
  next.setDate(next.getDate() + offset);
  const key = localDate(next);
  return isDate(key) ? key : '';
}
export function isPriority(value: unknown): value is Priority {
  return priorities.some((priority) => priority === value);
}
export function isMood(value: unknown): value is Mood {
  return moods.some((mood) => mood === value);
}

export function parsePlanner(raw: string): Planner {
  if (new TextEncoder().encode(raw).length > 10 * 1024 ** 2)
    throw new Error('Planner backups are limited to 10 MB.');
  const value: unknown = JSON.parse(raw);
  if (!record(value) || value.version !== 1 || !record(value.days))
    throw new Error('This is not a supported Pocket Tools planner backup.');
  const days: Record<string, Day> = {};
  for (const [date, day] of Object.entries(value.days)) {
    if (
      !isDate(date) ||
      !record(day) ||
      !Array.isArray(day.tasks) ||
      day.tasks.length > 200 ||
      !text(day.goal, 400) ||
      !text(day.notes, 10000) ||
      !isMood(day.mood)
    )
      throw new Error(`Invalid planner day: ${date}.`);
    const ids = new Set<string>();
    const tasks: Task[] = day.tasks.map((task) => {
      if (
        !record(task) ||
        !text(task.id, 100) ||
        !task.id ||
        ids.has(task.id) ||
        !text(task.title, 200) ||
        !task.title.trim() ||
        typeof task.done !== 'boolean' ||
        !isPriority(task.priority)
      )
        throw new Error(`Invalid task in ${date}.`);
      ids.add(task.id);
      return {
        id: task.id,
        title: task.title,
        done: task.done,
        priority: task.priority,
      };
    });
    days[date] = { tasks, goal: day.goal, notes: day.notes, mood: day.mood };
  }
  return { version: 1, days };
}

const quotes = [
  'One small step is still a step forward.',
  'Make room for progress, not perfection.',
  'Focus on the next useful thing.',
  'A thoughtful pause can be part of moving forward.',
  'Your effort matters, even on the quiet days.',
  'Build a day that leaves room to breathe.',
  'Start where you are. Do one thing with care.',
];
export function dailyQuote(date: string) {
  const index = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86400000);
  return quotes[((index % quotes.length) + quotes.length) % quotes.length];
}
