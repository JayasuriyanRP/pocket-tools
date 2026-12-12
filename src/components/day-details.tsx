import { isMood } from '../planner.ts';
import type { Day } from '../types/personal.ts';

export function DayDetails({
  day,
  disabled,
  onChange,
}: {
  day: Day;
  disabled: boolean;
  onChange: (patch: Partial<Day>) => void;
}) {
  return (
    <div className="day-details">
      <section className="day-card">
        <h2>One thing that matters</h2>
        <p className="day-card-description">Your top goal for the day.</p>
        <label className="day-label">
          Daily goal
          <input
            disabled={disabled}
            maxLength={400}
            value={day.goal}
            placeholder="If I do one thing today..."
            onChange={(event) => onChange({ goal: event.target.value })}
          />
        </label>
      </section>
      <section className="day-card">
        <h2>How are you feeling?</h2>
        <label className="day-label">
          Mood
          <select
            disabled={disabled}
            value={day.mood}
            onChange={(event) => {
              if (isMood(event.target.value))
                onChange({ mood: event.target.value });
            }}
          >
            <option value="">Choose a mood (optional)</option>
            <option value="great">Great</option>
            <option value="good">Good</option>
            <option value="okay">Okay</option>
            <option value="low">Low</option>
          </select>
        </label>
        <p className="day-card-description">
          No right answer. Just a small check-in.
        </p>
      </section>
      <section className="day-card">
        <h2>A little space to think</h2>
        <label className="day-label">
          Daily notes
          <textarea
            disabled={disabled}
            maxLength={10000}
            rows={6}
            value={day.notes}
            placeholder="Ideas, reminders, or a quick reflection..."
            onChange={(event) => onChange({ notes: event.target.value })}
          />
        </label>
      </section>
    </div>
  );
}
