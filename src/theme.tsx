import { useEffect, useState } from 'react';
import { Moon, Sun, Type } from 'lucide-react';
import { useAppData } from './app-data-context.tsx';

export function ThemeToggle() {
  const { data, commit, blocked } = useAppData();
  const [systemDark, setSystemDark] = useState(
    () => matchMedia('(prefers-color-scheme: dark)').matches,
  );
  useEffect(() => {
    const preference = matchMedia('(prefers-color-scheme: dark)');
    const update = () => setSystemDark(preference.matches);
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);
  const theme =
    data.theme === 'system' ? (systemDark ? 'dark' : 'light') : data.theme;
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
  useEffect(() => {
    document.documentElement.dataset.font = data.font;
  }, [data.font]);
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
      <details className="appearance-settings">
        <summary
          className="secondary-button"
          aria-label="Appearance and font settings"
        >
          <Type size={16} />
          <span>Font</span>
        </summary>
        <div className="appearance-panel">
          <label>
            Theme
            <select
              value={data.theme}
              disabled={blocked}
              onChange={(event) => {
                const value = event.target.value;
                if (value === 'system' || value === 'light' || value === 'dark')
                  commit({ ...data, theme: value });
              }}
            >
              <option value="system">Follow device</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          <label>
            Interface font
            <select
              value={data.font}
              disabled={blocked}
              onChange={(event) => {
                const value = event.target.value;
                if (value === 'code' || value === 'sans' || value === 'serif')
                  commit({ ...data, font: value });
              }}
            >
              <option value="code">Code / monospace</option>
              <option value="sans">System sans-serif</option>
              <option value="serif">Classic serif</option>
            </select>
          </label>
          <p>
            Saved on this device and included in complete backups. No font
            downloads.
          </p>
        </div>
      </details>
    </div>
  );
}
