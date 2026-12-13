import { useEffect, useState } from 'react';
import { useAppData } from './app-data-context.tsx';

export function ThemeSync() {
  const { data } = useAppData();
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
  return null;
}
