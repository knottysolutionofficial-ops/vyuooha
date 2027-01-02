import { useSyncExternalStore } from 'react';

/** Notice keys kept in this browser for each person: the ones they read, and the ones the device showed. */
type List = 'read' | 'shown';
const nameOf = (list: List, userId: string) => `vyuooha-crm-notices-${list}-${userId}`;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

export const remembered = (list: List, userId: string): string[] =>
  JSON.parse(localStorage.getItem(nameOf(list, userId)) ?? '[]') as string[];

export function remember(list: List, userId: string, keys: readonly string[]) {
  const before = remembered(list, userId);
  const added = keys.filter((key) => !before.includes(key));
  if (added.length === 0) return;
  // The oldest go first, so the list cannot grow for ever
  localStorage.setItem(nameOf(list, userId), JSON.stringify([...before, ...added].slice(-500)));
  listeners.forEach((listener) => listener());
}

export function useRead(userId: string): string[] {
  const saved = useSyncExternalStore(subscribe, () => localStorage.getItem(nameOf('read', userId)));
  return saved ? (JSON.parse(saved) as string[]) : [];
}
