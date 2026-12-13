import type { LucideIcon } from 'lucide-react';

export interface EditorMenuAction {
  label: string;
  icon: LucideIcon;
  run: () => void;
  disabled?: boolean;
  checked?: boolean;
  checkType?: 'radio' | 'checkbox';
}
