import { Trash2 } from 'lucide-react';
import { useAppData } from '../app-data-context.tsx';
import type { Achievement } from '../types/personal.ts';

export function AchievementList({
  entries,
  disabled = false,
}: {
  entries: Achievement[];
  disabled?: boolean;
}) {
  const { data, commit, blocked } = useAppData();
  return (
    <ul className="achievement-list">
      {entries.map((item) => (
        <li key={item.id}>
          <div>
            <time dateTime={item.date}>{item.date}</time>
            <h3>{item.title}</h3>
            {item.category && (
              <span className="achievement-category">{item.category}</span>
            )}
            {item.notes && <p>{item.notes}</p>}
          </div>
          <button
            className="icon-button"
            disabled={disabled || blocked}
            aria-label={`Delete achievement ${item.title}`}
            onClick={() =>
              commit({
                ...data,
                achievements: {
                  version: 1,
                  achievements: data.achievements.achievements.filter(
                    (entry) => entry.id !== item.id,
                  ),
                },
              })
            }
          >
            <Trash2 size={17} />
          </button>
        </li>
      ))}
    </ul>
  );
}
