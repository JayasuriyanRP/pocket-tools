import { useEffect, useState } from 'react';

function readTheme() {
  const root = document.documentElement;
  const style = getComputedStyle(root);
  return {
    mode:
      root.dataset.theme === 'dark' ? ('dark' as const) : ('light' as const),
    background: style.getPropertyValue('--bg').trim(),
    surface: style.getPropertyValue('--surface').trim(),
    accent: style.getPropertyValue('--accent').trim(),
    text: style.getPropertyValue('--text').trim(),
    border: style.getPropertyValue('--border').trim(),
    font: style.fontFamily,
  };
}

export function useEditorTheme() {
  const [theme, setTheme] = useState(readTheme);
  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(readTheme()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-font'],
    });
    return () => observer.disconnect();
  }, []);
  return theme;
}
