import type { FontPreference, ThemePreference } from './appearance.ts';

export type Priority = 'high' | 'medium' | 'low';
export type Mood = '' | 'great' | 'good' | 'okay' | 'low';
export interface Task {
  id: string;
  title: string;
  done: boolean;
  priority: Priority;
}
export interface Day {
  tasks: Task[];
  goal: string;
  notes: string;
  mood: Mood;
}
export interface Planner {
  version: 1;
  days: Record<string, Day>;
}
export interface Achievement {
  id: string;
  date: string;
  title: string;
  category: string;
  notes: string;
}
export interface Achievements {
  version: 1;
  achievements: Achievement[];
}
export interface AppData {
  format: 'pocket-tools';
  version: 1;
  planner: Planner;
  achievements: Achievements;
  favorites: string[];
  theme: ThemePreference;
  font: FontPreference;
}
export interface ReviewRequest {
  prompt: string;
  runtimeURL: string;
}
export type ReviewResponse =
  | { type: 'progress'; status: string }
  | { type: 'result'; text: string }
  | { type: 'error'; message: string };
