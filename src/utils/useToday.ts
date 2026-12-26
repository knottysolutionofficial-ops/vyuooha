import { useEffect, useState } from 'react';
import type { IsoDate } from '../types/lead';
import { toIsoDate } from './dates';

/** Today's date, also after midnight on a page that was left open. */
export function useToday(): IsoDate {
  const [today, setToday] = useState(() => toIsoDate(new Date()));

  useEffect(() => {
    const check = () => setToday(toIsoDate(new Date()));
    const timer = setInterval(check, 60_000);
    // Timers pause while a computer sleeps
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  return today;
}
