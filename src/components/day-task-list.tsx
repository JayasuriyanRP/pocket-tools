import { Award, Trash2 } from 'lucide-react';
import { isPriority } from '../planner.ts';
import type { Task } from '../types/personal.ts';

export function DayTaskList({
  tasks,
  onChange,
  onError,
  onLogWin,
  isLogged,
}: {
  tasks: Task[];
  onChange: (tasks: Task[]) => void;
  onError: (message: string) => void;
  onLogWin: (task: Task) => void;
  isLogged: (task: Task) => boolean;
}) {
  function change(id: string, patch: Partial<Task>) {
    onChange(
      tasks.map((task) => (task.id === id ? { ...task, ...patch } : task)),
    );
  }
  return (
    <ul className="day-task-list">
      {tasks.map((task) => (
        <li key={task.id} className={task.done ? 'done' : ''}>
          <input
            type="checkbox"
            aria-label={`Complete ${task.title}`}
            checked={task.done}
            onChange={(event) =>
              change(task.id, { done: event.target.checked })
            }
          />
          <input
            className="day-edit-title"
            aria-label={`Task title: ${task.title}`}
            maxLength={200}
            value={task.title}
            onChange={(event) => {
              if (!event.target.value.trim()) {
                onError(
                  'Task titles cannot be empty. Use the delete button to remove a task.',
                );
                return;
              }
              change(task.id, { title: event.target.value });
            }}
          />
          <select
            className={`day-priority ${task.priority}`}
            aria-label={`Priority for ${task.title}`}
            value={task.priority}
            onChange={(event) => {
              if (isPriority(event.target.value))
                change(task.id, { priority: event.target.value });
            }}
          >
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          {task.done && (
            <button
              className="icon-button"
              disabled={isLogged(task)}
              title={
                isLogged(task) ? 'Already logged as a win' : 'Log as a win'
              }
              aria-label={
                isLogged(task)
                  ? `${task.title} is logged as a win`
                  : `Log ${task.title} as a win`
              }
              onClick={() => onLogWin(task)}
            >
              <Award size={16} />
            </button>
          )}
          <button
            className="icon-button"
            aria-label={`Delete ${task.title}`}
            onClick={() =>
              onChange(tasks.filter((item) => item.id !== task.id))
            }
          >
            <Trash2 size={16} />
          </button>
        </li>
      ))}
    </ul>
  );
}
