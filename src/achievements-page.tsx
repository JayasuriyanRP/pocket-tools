import { useState } from 'react';
import { Award } from 'lucide-react';
import { useAppData } from './app-data-context.tsx';
import { BackupControls } from './backup-controls.tsx';
import { AchievementForm } from './components/achievement-form.tsx';
import { AchievementList } from './components/achievement-list.tsx';
import { YearReview } from './components/year-review.tsx';
import './achievements.css';

export function AchievementsPage({
  day,
  dayLabel,
}: {
  day?: string;
  dayLabel?: string;
}) {
  const shownDay = dayLabel ?? day;
  const { data, saved } = useAppData();
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [error, setError] = useState('');
  const years = [
    ...new Set([
      String(new Date().getFullYear()),
      ...data.achievements.achievements.map((item) => item.date.slice(0, 4)),
      ...Object.keys(data.planner.days).map((date) => date.slice(0, 4)),
      year,
    ]),
  ]
    .sort()
    .reverse();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const categories = [
    ...new Set(
      data.achievements.achievements
        .map((item) => item.category)
        .filter(Boolean),
    ),
  ].sort();
  const needle = query.trim().toLowerCase();
  const entries = data.achievements.achievements
    .filter((item) =>
      day ? item.date === day : item.date.startsWith(`${year}-`),
    )
    .filter(
      (item) =>
        day ||
        ((!category || item.category === category) &&
          (!needle ||
            `${item.title} ${item.notes}`.toLowerCase().includes(needle))),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <section
      className={`achievements-page ${day ? 'daily-achievements' : ''}`}
      aria-label={day ? 'Daily achievements' : 'Achievements overview'}
    >
      <div className="day-heading">
        <div>
          <span className="eyebrow">
            <Award size={16} /> YOUR PROGRESS LOG
          </span>
          {day ? (
            <h2>Achievements for {shownDay}</h2>
          ) : (
            <h1>
              Achievements<span>_</span>
            </h1>
          )}
          <p>Keep the small wins. See how far you have come.</p>
        </div>
        {!day && <BackupControls />}
      </div>
      {!day && (
        <p role="status" className="achievement-save">
          {saved ? 'Saved on this device' : 'Not saved to this device'}
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="achievement-layout">
        <section className="day-card">
          <h2>Log a win</h2>
          <p className="day-card-description">
            Finished a project, learned something, or made time for yourself?
          </p>
          <AchievementForm day={day} onSaved={setYear} onError={setError} />
        </section>
        <div>
          <section className="day-card">
            <div className="day-card-heading">
              <h2>{day ? "Today's wins" : 'Your year in progress'}</h2>
              {!day && (
                <label>
                  Year
                  <select
                    aria-label="Review year"
                    value={year}
                    onChange={(event) => setYear(event.target.value)}
                  >
                    {years.map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <div className="achievement-stats">
              <div>
                <strong>{entries.length}</strong>
                <span>achievements</span>
              </div>
              {!day && (
                <div>
                  <strong>
                    {new Set(entries.map((item) => item.date.slice(0, 7))).size}
                  </strong>
                  <span>months with wins</span>
                </div>
              )}
            </div>
            {!day && (
              <div className="achievement-filters">
                <label>
                  Search wins
                  <input
                    type="search"
                    value={query}
                    placeholder="Title or notes"
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </label>
                <label>
                  Category
                  <select
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                  >
                    <option value="">All categories</option>
                    {categories.map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            <AchievementList entries={entries} />
            {!entries.length && (
              <p className="day-card-description">
                {needle || category
                  ? 'No wins match these filters.'
                  : `No wins recorded for ${shownDay ?? year} yet. Start with one.`}
              </p>
            )}
          </section>
          {!day && <YearReview year={year} />}
        </div>
      </div>
      {!day && (
        <div className="day-privacy">
          <p>
            Export all data to back up tasks, achievements, favorites, and theme
            together. Data stays in this browser/profile; clearing site data
            removes it. Model downloads contact Hugging Face with normal request
            metadata only. A cached model may be evicted by your browser.
          </p>
        </div>
      )}
    </section>
  );
}
