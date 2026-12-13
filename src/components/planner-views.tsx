import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { shiftDate } from '../planner.ts';
import type { Planner, Priority } from '../planner.ts';
import {
  monthGrid,
  monthKey,
  searchPlanner,
  shiftMonth,
  summarize,
  weekDates,
} from '../planner-views.ts';
import type { StatusFilter } from '../planner-views.ts';

interface ViewProps {
  planner: Planner;
  date: string;
  onNavigate: (date: string) => void;
  onOpen: (date: string) => void;
}

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const short = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T12:00:00`).toLocaleDateString(undefined, options);

function Nav({
  label,
  onPrev,
  onNext,
  onToday,
  what,
}: {
  label: string;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  what: string;
}) {
  return (
    <div className="pv-nav">
      <button
        className="icon-button"
        aria-label={`Previous ${what}`}
        onClick={onPrev}
      >
        <ChevronLeft size={20} />
      </button>
      <h2 aria-live="polite">{label}</h2>
      <button
        className="icon-button"
        aria-label={`Next ${what}`}
        onClick={onNext}
      >
        <ChevronRight size={20} />
      </button>
      <button className="secondary-button" onClick={onToday}>
        {`This ${what}`}
      </button>
    </div>
  );
}

export function WeekView({ planner, date, onNavigate, onOpen }: ViewProps) {
  const dates = weekDates(date);
  const { tasks, done } = summarize(planner, dates);
  const label = `${short(dates[0], { month: 'short', day: 'numeric' })} – ${short(dates[6], { month: 'short', day: 'numeric', year: 'numeric' })}`;
  return (
    <div className="pv">
      <Nav
        what="week"
        label={label}
        onPrev={() => onNavigate(shiftDate(date, -7) || date)}
        onNext={() => onNavigate(shiftDate(date, 7) || date)}
        onToday={() => onNavigate('')}
      />
      <p className="pv-summary">
        {tasks ? `${done}/${tasks} tasks done this week` : 'No tasks this week'}
      </p>
      <ul className="pv-week">
        {dates.map((value) => {
          const day = planner.days[value];
          return (
            <li key={value} className="day-card">
              <button className="pv-day-head" onClick={() => onOpen(value)}>
                <strong>{short(value, { weekday: 'short' })}</strong>
                <span>{short(value, { month: 'short', day: 'numeric' })}</span>
              </button>
              {day?.goal && <p className="pv-goal">★ {day.goal}</p>}
              {day?.tasks.length ? (
                <ul>
                  {day.tasks.map((task) => (
                    <li key={task.id} className={task.done ? 'done' : ''}>
                      <span aria-hidden="true">{task.done ? '✓' : '○'}</span>{' '}
                      {task.title}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="pv-empty">Nothing planned</p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function MonthView({ planner, date, onNavigate, onOpen }: ViewProps) {
  const grid = monthGrid(date);
  const dates = grid.flat().filter((value): value is string => Boolean(value));
  const { tasks, done, moods } = summarize(planner, dates);
  const logged = dates.filter((value) => planner.days[value]?.mood).length;
  return (
    <div className="pv">
      <Nav
        what="month"
        label={short(`${monthKey(date)}-01`, {
          month: 'long',
          year: 'numeric',
        })}
        onPrev={() => onNavigate(shiftMonth(date, -1))}
        onNext={() => onNavigate(shiftMonth(date, 1))}
        onToday={() => onNavigate('')}
      />
      <p className="pv-summary">
        {tasks ? `${done}/${tasks} tasks done` : 'No tasks this month'}
        {logged > 0 &&
          ` · Mood check-ins: ${Object.entries(moods)
            .map(([mood, count]) => `${count} ${mood}`)
            .join(', ')}`}
      </p>
      <table className="pv-month">
        <thead>
          <tr>
            {weekdays.map((name) => (
              <th key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.map((row, index) => (
            <tr key={index}>
              {row.map((value, cell) => {
                const day = value ? planner.days[value] : undefined;
                const dayDone = day?.tasks.filter((task) => task.done).length;
                return (
                  <td key={cell}>
                    {value && (
                      <button
                        className={`pv-cell ${day?.tasks.length ? 'has-tasks' : ''}`}
                        onClick={() => onOpen(value)}
                        aria-label={`${short(value, { weekday: 'long', month: 'long', day: 'numeric' })}: ${day?.tasks.length ? `${dayDone} of ${day.tasks.length} tasks done` : 'no tasks'}${day?.mood ? `, mood ${day.mood}` : ''}`}
                      >
                        <strong>{Number(value.slice(8))}</strong>
                        {day?.tasks.length ? (
                          <span>
                            {dayDone}/{day.tasks.length}
                          </span>
                        ) : null}
                        {day?.mood && <small>{day.mood}</small>}
                      </button>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SearchView({
  planner,
  onOpen,
}: Pick<ViewProps, 'planner' | 'onOpen'>) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [priority, setPriority] = useState<Priority | ''>('');
  const filtered = Boolean(query.trim() || priority || status !== 'all');
  const hits = filtered ? searchPlanner(planner, query, status, priority) : [];
  return (
    <div className="pv">
      <div className="pv-filters">
        <label>
          Search tasks, goals and notes
          <input
            type="search"
            value={query}
            placeholder="Type to search every day"
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label>
          Status
          <select
            value={status}
            onChange={(event) => {
              const value = event.target.value;
              if (value === 'all' || value === 'open' || value === 'done')
                setStatus(value);
            }}
          >
            <option value="all">All</option>
            <option value="open">Open</option>
            <option value="done">Done</option>
          </select>
        </label>
        <label>
          Priority
          <select
            value={priority}
            onChange={(event) => {
              const value = event.target.value;
              if (
                value === '' ||
                value === 'high' ||
                value === 'medium' ||
                value === 'low'
              )
                setPriority(value);
            }}
          >
            <option value="">Any</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </label>
      </div>
      <p className="pv-summary" role="status">
        {filtered
          ? `${hits.length} result${hits.length === 1 ? '' : 's'}`
          : 'Search by text, or filter by status and priority.'}
      </p>
      <ul className="pv-results">
        {hits.map((hit, index) => (
          <li key={`${hit.date}-${index}`}>
            <button onClick={() => onOpen(hit.date)}>
              <time dateTime={hit.date}>
                {short(hit.date, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </time>
              <span className="pv-kind">
                {hit.kind === 'task'
                  ? `${hit.done ? 'Done' : 'Open'} · ${hit.priority}`
                  : hit.kind}
              </span>
              <span className="pv-text">{hit.text}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
