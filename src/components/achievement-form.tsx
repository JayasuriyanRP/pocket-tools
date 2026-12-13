import { useState } from 'react';
import type { FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { useAppData } from '../app-data-context.tsx';
import { isDate, localDate } from '../planner.ts';

export function AchievementForm({
  day,
  disabled = false,
  onSaved,
  onError,
}: {
  day?: string;
  disabled?: boolean;
  onSaved: (year: string) => void;
  onError: (message: string) => void;
}) {
  const { data, commit, blocked } = useAppData();
  const [entryDate, setDate] = useState(localDate);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [notes, setNotes] = useState('');
  const date = day ?? entryDate;
  function add(event: FormEvent) {
    event.preventDefault();
    if (!isDate(date) || !title.trim()) {
      onError('Enter a valid date and achievement title.');
      return;
    }
    const item = {
      id: crypto.randomUUID(),
      date,
      title: title.trim(),
      category: category.trim(),
      notes: notes.trim(),
    };
    if (
      commit({
        ...data,
        achievements: {
          version: 1,
          achievements: [...data.achievements.achievements, item],
        },
      })
    ) {
      setTitle('');
      setCategory('');
      setNotes('');
      onError('');
      onSaved(date.slice(0, 4));
    }
  }
  return (
    <form onSubmit={add}>
      <fieldset className="day-fields" disabled={blocked || disabled}>
        <label className="day-label">
          Achievement date
          <input
            type="date"
            value={date}
            disabled={Boolean(day)}
            required
            onChange={(event) => setDate(event.target.value)}
          />
          {day && (
            <small>Wins are logged on the day selected in the planner.</small>
          )}
        </label>
        <label className="day-label">
          Achievement title
          <input
            value={title}
            maxLength={200}
            required
            placeholder="What are you proud of?"
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <label className="day-label">
          Category
          <input
            value={category}
            maxLength={60}
            placeholder="Learning, work, health..."
            onChange={(event) => setCategory(event.target.value)}
          />
        </label>
        <label className="day-label">
          Achievement notes
          <textarea
            rows={4}
            value={notes}
            maxLength={1000}
            placeholder="What changed? What did you learn?"
            onChange={(event) => setNotes(event.target.value)}
          />
        </label>
        <button type="submit" className="primary-button achievement-add">
          <Plus size={16} /> Save achievement
        </button>
      </fieldset>
    </form>
  );
}
