import { useEffect } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useAppData } from './app-data-context.tsx';

export function ThemeToggle() {
  const { data, commit, blocked } = useAppData();
  const theme =
    data.theme === 'system'
      ? matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : data.theme;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute(
        'content',
        getComputedStyle(document.documentElement)
          .getPropertyValue('--bg')
          .trim(),
      );
  }, [theme]);
  return (
    <div className="theme-control">
      <button
        className="secondary-button theme-toggle"
        disabled={blocked}
        onClick={() =>
          commit({ ...data, theme: theme === 'dark' ? 'light' : 'dark' })
        }
        aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
      >
        {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
      </button>
    </div>
  );
}
