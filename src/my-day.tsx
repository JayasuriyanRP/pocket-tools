import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  CalendarCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  dailyQuote,
  emptyDay,
  isDate,
  isPriority,
  localDate,
} from './planner.ts';
import type { Day, Planner, Priority } from './planner.ts';
import { useAppData } from './app-data-context.tsx';
import { BackupControls } from './backup-controls.tsx';
import { AchievementsPage } from './achievements-page.tsx';
import { DayTaskList } from './components/day-task-list.tsx';
import { DayDetails } from './components/day-details.tsx';
import './my-day.css';

export function MyDay() {
  const { data: all, commit: commitAll, blocked, saved } = useAppData();
  const data = all.planner;
  const [date, setDate] = useState(localDate);
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const day = data.days[date] ?? emptyDay();
  const completed = day.tasks.filter((task) => task.done).length;
  const progress = day.tasks.length
    ? Math.round((completed / day.tasks.length) * 100)
    : 0;

  function commit(next: Planner) {
    const accepted = commitAll({ ...all, planner: next });
    if (accepted) setError('');
    return accepted;
  }
  function update(patch: Partial<Day>) {
    if (blocked) return false;
    return commit({
      version: 1,
      days: { ...data.days, [date]: { ...day, ...patch } },
    });
  }
  function addTask(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) {
      setError('Enter a task before adding it.');
      return;
    }
    if (day.tasks.length >= 200) {
      setError('A day can contain up to 200 tasks.');
      return;
    }
    if (
      update({
        tasks: [
          ...day.tasks,
          {
            id: crypto.randomUUID(),
            title: title.trim(),
            priority,
            done: false,
          },
        ],
      })
    )
      setTitle('');
  }
  function moveDate(offset: number) {
    const next = new Date(`${date}T12:00:00`);
    next.setDate(next.getDate() + offset);
    const key = localDate(next);
    if (!isDate(key)) {
      setError('Choose a date between the years 0001 and 9999.');
      return;
    }
    setDate(key);
    setTitle('');
  }
  const dateLabel = new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <section className="my-day" aria-label="Daily planner">
      <div className="day-heading">
        <div>
          <span className="eyebrow">
            <CalendarCheck size={15} /> A LITTLE FOCUS FOR TODAY
          </span>
          <h1>
            My Day<span>.</span>
          </h1>
          <p>
            A simple plan. A fresh start. A little progress at your own pace.
          </p>
        </div>
        <BackupControls />
      </div>
      <div className="day-date-row">
        <button
          className="icon-button"
          aria-label="Previous day"
          onClick={() => moveDate(-1)}
        >
          <ChevronLeft size={20} />
        </button>
        <label>
          Date
          <input
            type="date"
            value={date}
            onChange={(event) => {
              if (isDate(event.target.value)) {
                setDate(event.target.value);
                setTitle('');
              }
            }}
          />
        </label>
        <button
          className="icon-button"
          aria-label="Next day"
          onClick={() => moveDate(1)}
        >
          <ChevronRight size={20} />
        </button>
        <button
          className="secondary-button"
          onClick={() => {
            setDate(localDate());
            setTitle('');
          }}
        >
          Today
        </button>
        <span
          className={`day-save-status ${saved ? '' : 'unsaved'}`}
          role="status"
        >
          {saved ? <Check size={14} /> : <ShieldCheck size={14} />}{' '}
          {saved ? 'Saved on this device' : 'Not saved to this device'}
        </span>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="day-quote">
        <Sparkles size={23} />
        <div>
          <blockquote>{dailyQuote(date)}</blockquote>
          <small>
            Today&apos;s encouragement · an original Pocket Tools note
          </small>
        </div>
      </div>
      <div className="day-layout">
        <section className="day-card day-tasks">
          <div className="day-card-heading">
            <div>
              <h2>Your tasks</h2>
              <p>{dateLabel}</p>
            </div>
            <span>
              {completed}/{day.tasks.length} done
            </span>
          </div>
          <div className="day-progress">
            <div
              role="progressbar"
              aria-label="Completed tasks"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              <span style={{ width: `${progress}%` }} />
            </div>
            <small>
              {day.tasks.length
                ? `${progress}% complete. Every step counts.`
                : 'Start with one small, useful task.'}
            </small>
          </div>
          <fieldset disabled={blocked} className="day-fields">
            <form className="day-add-task" onSubmit={addTask}>
              <label className="day-task-title">
                <span>New task</span>
                <input
                  maxLength={200}
                  value={title}
                  placeholder="What would you like to do?"
                  onChange={(event) => setTitle(event.target.value)}
                />
              </label>
              <label>
                <span>Priority</span>
                <select
                  value={priority}
                  onChange={(event) => {
                    if (isPriority(event.target.value))
                      setPriority(event.target.value);
                  }}
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </label>
              <button className="primary-button" type="submit">
                <Plus size={16} /> Add
              </button>
            </form>
            <DayTaskList
              tasks={day.tasks}
              onChange={(tasks) => update({ tasks })}
              onError={setError}
            />
          </fieldset>
          {!day.tasks.length && (
            <div className="day-empty">
              <CalendarCheck size={30} />
              <h3>A little room for possibility</h3>
              <p>Your tasks for this day will appear here.</p>
            </div>
          )}
        </section>
        <DayDetails day={day} disabled={blocked} onChange={update} />
      </div>
      <AchievementsPage day={date} />
      <div className="day-privacy">
        <ShieldCheck size={19} />
        <p>
          Your planner stays in this browser on this device. Reopen this page in
          the same browser to continue. Clearing site data or using private
          browsing can erase it; export backups regularly. Nothing is uploaded
          or synced.
        </p>
      </div>
    </section>
  );
}
