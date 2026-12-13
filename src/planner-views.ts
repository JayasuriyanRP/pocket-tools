import { localDate, shiftDate } from './planner.ts';
import type { Planner, Priority } from './planner.ts';

export type StatusFilter = 'all' | 'open' | 'done';

export interface SearchHit {
  date: string;
  kind: 'task' | 'goal' | 'notes';
  text: string;
  done?: boolean;
  priority?: Priority;
}

// Weeks start on Monday.
export function weekStart(date: string) {
  const weekday = (new Date(`${date}T12:00:00`).getDay() + 6) % 7;
  return shiftDate(date, -weekday) || date;
}

export function weekDates(date: string) {
  const start = weekStart(date);
  return Array.from({ length: 7 }, (_, index) =>
    shiftDate(start, index),
  ).filter(Boolean);
}

export function monthKey(date: string) {
  return date.slice(0, 7);
}

export function shiftMonth(date: string, offset: number) {
  const next = new Date(`${monthKey(date)}-01T12:00:00`);
  next.setMonth(next.getMonth() + offset);
  return localDate(next);
}

// Returns rows of 7 cells (Monday first); null marks padding outside the month.
export function monthGrid(date: string) {
  const first = new Date(`${monthKey(date)}-01T12:00:00`);
  const total = new Date(
    first.getFullYear(),
    first.getMonth() + 1,
    0,
  ).getDate();
  const cells: (string | null)[] = Array((first.getDay() + 6) % 7).fill(null);
  for (let day = 1; day <= total; day++)
    cells.push(`${monthKey(date)}-${String(day).padStart(2, '0')}`);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, row) =>
    cells.slice(row * 7, row * 7 + 7),
  );
}

export function summarize(planner: Planner, dates: string[]) {
  let tasks = 0;
  let done = 0;
  const moods: Record<string, number> = {};
  for (const date of dates) {
    const day = planner.days[date];
    if (!day) continue;
    tasks += day.tasks.length;
    done += day.tasks.filter((task) => task.done).length;
    if (day.mood) moods[day.mood] = (moods[day.mood] ?? 0) + 1;
  }
  return { tasks, done, moods };
}

export function searchPlanner(
  planner: Planner,
  query: string,
  status: StatusFilter,
  priority: Priority | '',
) {
  const needle = query.trim().toLowerCase();
  const hits: SearchHit[] = [];
  for (const [date, day] of Object.entries(planner.days)) {
    for (const task of day.tasks) {
      if (status === 'open' && task.done) continue;
      if (status === 'done' && !task.done) continue;
      if (priority && task.priority !== priority) continue;
      if (needle && !task.title.toLowerCase().includes(needle)) continue;
      hits.push({
        date,
        kind: 'task',
        text: task.title,
        done: task.done,
        priority: task.priority,
      });
    }
    // Goals and notes only match text queries; status/priority filters apply to tasks.
    if (needle && status === 'all' && !priority) {
      if (day.goal.toLowerCase().includes(needle))
        hits.push({ date, kind: 'goal', text: day.goal });
      if (day.notes.toLowerCase().includes(needle))
        hits.push({ date, kind: 'notes', text: day.notes });
    }
  }
  return hits.sort((a, b) => b.date.localeCompare(a.date));
}
