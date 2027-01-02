import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

/** Kept in this browser, for everyone who uses it. index.html reads it too, before the page is drawn. */
const STORAGE_KEY = 'vyuooha-crm-theme';
const listeners = new Set<() => void>();

const currentTheme = (): Theme =>
  document.documentElement.dataset['theme'] === 'dark' ? 'dark' : 'light';

function show(theme: Theme) {
  document.documentElement.dataset['theme'] = theme;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

// Another tab changed it
window.addEventListener('storage', ({ key, newValue }) => {
  if (key === STORAGE_KEY) show(newValue === 'dark' ? 'dark' : 'light');
});

/** Light or dark, and a way to change to the other one. */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, currentTheme);
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem(STORAGE_KEY, next);
    show(next);
  };
  return { theme, toggle };
}
