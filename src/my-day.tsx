import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowDownToLine, CalendarCheck, Check, ChevronLeft, ChevronRight, Plus, ShieldCheck, Sparkles, Trash2, Upload } from 'lucide-react';
import { dailyQuote, emptyDay, emptyPlanner, isDate, isMood, isPriority, localDate, parsePlanner, plannerKey } from './planner.ts';
import type { Day, Planner, Priority } from './planner.ts';
import { download } from './utils.ts';
import './my-day.css';

function loadPlanner() {
  try {
    const raw = localStorage.getItem(plannerKey);
    return { data: raw === null ? emptyPlanner() : parsePlanner(raw), error: '', blocked: false };
  } catch {
    return { data: emptyPlanner(), error: 'Saved planner data could not be read. It has not been overwritten. Import a valid backup to recover, or enable browser storage and reopen this page.', blocked: true };
  }
}

export function MyDay() {
  const [initial] = useState(loadPlanner);
  const [data, setData] = useState(initial.data);
  const [date, setDate] = useState(localDate);
  const [error, setError] = useState(initial.error);
  const [blocked, setBlocked] = useState(initial.blocked);
  const [saved, setSaved] = useState(!initial.blocked);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [pending, setPending] = useState<Planner | null>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const day = data.days[date] ?? emptyDay();
  const completed = day.tasks.filter(task => task.done).length;
  const progress = day.tasks.length ? Math.round(completed / day.tasks.length * 100) : 0;

  useEffect(() => {
    function changed(event: StorageEvent) {
      if (event.key !== plannerKey && event.key !== null) return;
      setBlocked(true);
      setSaved(false);
      setError('Planner storage changed or was cleared in another tab. Editing is paused to avoid overwriting it. Export a backup of this view, then reopen the page to load the latest data, or import a backup.');
    }
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, []);

  function commit(next: Planner) {
    const raw = JSON.stringify(next);
    try {
      parsePlanner(raw);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Planner data is invalid.');
      return false;
    }
    setData(next);
    try {
      localStorage.setItem(plannerKey, raw);
      setSaved(true);
      setError('');
    } catch {
      setSaved(false);
      setError('Changes are only in memory: browser storage is unavailable or full. Export a JSON backup before leaving this page.');
    }
    return true;
  }
  function update(patch: Partial<Day>) {
    if (blocked) return false;
    return commit({ version: 1, days: { ...data.days, [date]: { ...day, ...patch } } });
  }
  function addTask(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) { setError('Enter a task before adding it.'); return; }
    if (day.tasks.length >= 200) { setError('A day can contain up to 200 tasks.'); return; }
    if (update({ tasks: [...day.tasks, { id: crypto.randomUUID(), title: title.trim(), priority, done: false }] })) setTitle('');
  }
  function moveDate(offset: number) {
    const next = new Date(`${date}T12:00:00`);
    next.setDate(next.getDate() + offset);
    const key = localDate(next);
    if (!isDate(key)) { setError('Choose a date between the years 0001 and 9999.'); return; }
    setDate(key);
    setTitle('');
  }
  function exportData() {
    download(new Blob([JSON.stringify(data)], { type: 'application/json' }), `pocket-tools-my-day-${localDate()}.json`);
  }
  async function importData(file: File | undefined) {
    setPending(null);
    if (!file) return;
    try {
      if (file.size > 10 * 1024 ** 2) throw new Error('Planner backups are limited to 10 MB.');
      setPending(parsePlanner(await file.text()));
    } catch (failure) {
      setError(`Backup was not imported: ${failure instanceof Error ? failure.message : 'Invalid file.'}`);
    } finally {
      if (importInput.current) importInput.current.value = '';
    }
  }
  const dateLabel = new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  return <section className="my-day" aria-label="Daily planner">
    <div className="day-heading"><div><span className="eyebrow"><CalendarCheck size={15}/> A LITTLE FOCUS FOR TODAY</span><h1>My Day<span>.</span></h1><p>A simple plan. A fresh start. A little progress at your own pace.</p></div><div className="day-backups"><button className="secondary-button" onClick={exportData}><ArrowDownToLine size={16}/> Export backup</button><button className="secondary-button" onClick={() => importInput.current?.click()}><Upload size={16}/> Import backup</button><input ref={importInput} className="day-file-input" type="file" accept="application/json,.json" aria-label="Import planner JSON" onChange={event => void importData(event.target.files?.[0])}/></div></div>
    <div className="day-date-row"><button className="icon-button" aria-label="Previous day" onClick={() => moveDate(-1)}><ChevronLeft size={20}/></button><label>Date<input type="date" value={date} onChange={event => { if (isDate(event.target.value)) { setDate(event.target.value); setTitle(''); } }}/></label><button className="icon-button" aria-label="Next day" onClick={() => moveDate(1)}><ChevronRight size={20}/></button><button className="secondary-button" onClick={() => { setDate(localDate()); setTitle(''); }}>Today</button><span className={`day-save-status ${saved ? '' : 'unsaved'}`} role="status">{saved ? <Check size={14}/> : <ShieldCheck size={14}/>} {saved ? 'Saved on this device' : 'Not saved to this device'}</span></div>
    {error && <p className="error" role="alert">{error}</p>}
    {pending && <div className="day-import-confirm" role="region" aria-label="Confirm backup import"><strong>Replace your planner with {Object.keys(pending.days).length} saved days?</strong><p>This replaces all current days, tasks, and notes. Export your current data first if you want to keep it.</p><button className="primary-button" onClick={() => { commit(pending); setBlocked(false); setPending(null); }}>Replace with backup</button><button className="secondary-button" onClick={() => setPending(null)}>Cancel import</button></div>}
    <div className="day-quote"><Sparkles size={23}/><div><blockquote>{dailyQuote(date)}</blockquote><small>Today&apos;s encouragement · an original Pocket Tools note</small></div></div>
    <div className="day-layout">
      <section className="day-card day-tasks"><div className="day-card-heading"><div><h2>Your tasks</h2><p>{dateLabel}</p></div><span>{completed}/{day.tasks.length} done</span></div><div className="day-progress"><div role="progressbar" aria-label="Completed tasks" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{ width: `${progress}%` }}/></div><small>{day.tasks.length ? `${progress}% complete. Every step counts.` : 'Start with one small, useful task.'}</small></div>
        <fieldset disabled={blocked} className="day-fields"><form className="day-add-task" onSubmit={addTask}><label className="day-task-title"><span>New task</span><input maxLength={200} value={title} placeholder="What would you like to do?" onChange={event => setTitle(event.target.value)}/></label><label><span>Priority</span><select value={priority} onChange={event => { if (isPriority(event.target.value)) setPriority(event.target.value); }}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></label><button className="primary-button" type="submit"><Plus size={16}/> Add</button></form>
          <ul className="day-task-list">{day.tasks.map(task => <li key={task.id} className={task.done ? 'done' : ''}><input type="checkbox" aria-label={`Complete ${task.title}`} checked={task.done} onChange={event => update({ tasks: day.tasks.map(item => item.id === task.id ? { ...item, done: event.target.checked } : item) })}/><input className="day-edit-title" aria-label={`Task title: ${task.title}`} maxLength={200} value={task.title} onChange={event => {
            if (!event.target.value.trim()) { setError('Task titles cannot be empty. Use the delete button to remove a task.'); return; }
            update({ tasks: day.tasks.map(item => item.id === task.id ? { ...item, title: event.target.value } : item) });
          }}/><select className={`day-priority ${task.priority}`} aria-label={`Priority for ${task.title}`} value={task.priority} onChange={event => {
            const value = event.target.value;
            if (isPriority(value)) update({ tasks: day.tasks.map(item => item.id === task.id ? { ...item, priority: value } : item) });
          }}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select><button className="icon-button" aria-label={`Delete ${task.title}`} onClick={() => update({ tasks: day.tasks.filter(item => item.id !== task.id) })}><Trash2 size={16}/></button></li>)}</ul>
        </fieldset>
        {!day.tasks.length && <div className="day-empty"><CalendarCheck size={30}/><h3>A little room for possibility</h3><p>Your tasks for this day will appear here.</p></div>}
      </section>
      <div className="day-details"><section className="day-card"><h2>One thing that matters</h2><p className="day-card-description">Your top goal for the day.</p><label className="day-label">Daily goal<input disabled={blocked} maxLength={400} value={day.goal} placeholder="If I do one thing today..." onChange={event => update({ goal: event.target.value })}/></label></section><section className="day-card"><h2>How are you feeling?</h2><label className="day-label">Mood<select disabled={blocked} value={day.mood} onChange={event => { if (isMood(event.target.value)) update({ mood: event.target.value }); }}><option value="">Choose a mood (optional)</option><option value="great">Great</option><option value="good">Good</option><option value="okay">Okay</option><option value="low">Low</option></select></label><p className="day-card-description">No right answer. Just a small check-in.</p></section><section className="day-card"><h2>A little space to think</h2><label className="day-label">Daily notes<textarea disabled={blocked} maxLength={10000} rows={6} value={day.notes} placeholder="Ideas, reminders, or a quick reflection..." onChange={event => update({ notes: event.target.value })}/></label></section></div>
    </div>
    <div className="day-privacy"><ShieldCheck size={19}/><p>Your planner stays in this browser on this device. Reopen this page in the same browser to continue. Clearing site data or using private browsing can erase it; export backups regularly. Nothing is uploaded or synced.</p></div>
  </section>;
}
