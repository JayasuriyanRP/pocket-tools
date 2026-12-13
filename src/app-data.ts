import { emptyPlanner, parsePlanner, plannerKey } from './planner.ts';
import {
  achievementsKey,
  emptyAchievements,
  parseAchievements,
} from './achievements.ts';
import { isRecord } from './utils.ts';
import { legacyToolAliases } from './catalog.ts';
import type { AppData } from './types/personal.ts';
export type { AppData } from './types/personal.ts';

export const appDataKey = 'pocket-data-v1';
export function emptyAppData(): AppData {
  return {
    format: 'pocket-tools',
    version: 1,
    planner: emptyPlanner(),
    achievements: emptyAchievements(),
    favorites: [],
    theme: 'system',
    font: 'code',
  };
}
function parseFavorites(value: unknown): string[] {
  if (
    !Array.isArray(value) ||
    value.length > 500 ||
    !value.every(
      (item) =>
        typeof item === 'string' && item.length > 0 && item.length <= 100,
    ) ||
    new Set(value).size !== value.length
  )
    throw new Error('Favorites data is invalid.');
  return [
    ...new Set(
      value.map((id) =>
        Object.hasOwn(legacyToolAliases, id) ? legacyToolAliases[id] : id,
      ),
    ),
  ];
}
export function parseAppData(raw: string): AppData {
  if (new TextEncoder().encode(raw).length > 25 * 1024 ** 2)
    throw new Error('Complete backups are limited to 25 MB.');
  const value: unknown = JSON.parse(raw);
  if (
    !isRecord(value) ||
    value.format !== 'pocket-tools' ||
    value.version !== 1 ||
    (value.theme !== 'system' &&
      value.theme !== 'light' &&
      value.theme !== 'dark')
  )
    throw new Error('This is not a supported complete Pocket Tools backup.');
  return {
    format: 'pocket-tools',
    version: 1,
    planner: parsePlanner(JSON.stringify(value.planner)),
    achievements: parseAchievements(JSON.stringify(value.achievements)),
    favorites: parseFavorites(value.favorites),
    theme: value.theme,
    font: parseFont(value.font),
  };
}
function parseFont(value: unknown): AppData['font'] {
  if (value === undefined) return 'code';
  if (value === 'code' || value === 'sans' || value === 'serif') return value;
  throw new Error('Font preference must be code, sans, or serif.');
}
export function loadAppData(storage: Pick<Storage, 'getItem'>) {
  const data = emptyAppData();
  try {
    const current = storage.getItem(appDataKey);
    if (current !== null)
      return { data: parseAppData(current), error: '', blocked: false };
    const planner = storage.getItem(plannerKey);
    if (planner !== null) data.planner = parsePlanner(planner);
    const achievements = storage.getItem(achievementsKey);
    if (achievements !== null)
      data.achievements = parseAchievements(achievements);
    const favorites = storage.getItem('pocket-favorites');
    if (favorites !== null)
      data.favorites = parseFavorites(JSON.parse(favorites));
    const theme = storage.getItem('pocket-theme');
    if (theme !== null) {
      if (theme !== 'light' && theme !== 'dark')
        throw new Error('Saved theme is invalid.');
      data.theme = theme;
    }
    return { data, error: '', blocked: false };
  } catch (failure) {
    return {
      data,
      error: `Saved data could not be read: ${failure instanceof Error ? failure.message : 'Storage unavailable.'} Existing storage has not been overwritten. Export this recoverable view, then reload or import a valid backup.`,
      blocked: true,
    };
  }
}
export function parseBackup(raw: string, current: AppData) {
  if (new TextEncoder().encode(raw).length > 25 * 1024 ** 2)
    throw new Error('Backups are limited to 25 MB.');
  const value: unknown = JSON.parse(raw);
  if (isRecord(value) && value.format === 'pocket-tools')
    return { data: parseAppData(raw), kind: 'complete' as const };
  if (isRecord(value) && 'days' in value)
    return {
      data: { ...current, planner: parsePlanner(raw) },
      kind: 'legacy My Day' as const,
    };
  if (isRecord(value) && 'achievements' in value)
    return {
      data: { ...current, achievements: parseAchievements(raw) },
      kind: 'legacy achievements' as const,
    };
  throw new Error('Unsupported backup format.');
}
