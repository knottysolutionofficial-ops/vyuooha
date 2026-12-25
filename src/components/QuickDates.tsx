import type { IsoDate } from '../types/lead';
import { addDays, toIsoDate } from '../utils/dates';

const CHOICES = [
  { label: 'Tomorrow', days: 1 },
  { label: 'In 3 days', days: 3 },
  { label: 'In a week', days: 7 },
] as const;

interface QuickDatesProps {
  onPick: (date: IsoDate) => void;
  /** Offers today as well */
  today?: boolean;
}

export function QuickDates({ onPick, today = false }: QuickDatesProps) {
  return (
    <div className="quick-dates">
      {[...(today ? [{ label: 'Today', days: 0 }] : []), ...CHOICES].map(({ label, days }) => (
        <button
          key={label}
          type="button"
          className="text-button"
          onClick={() => onPick(toIsoDate(addDays(new Date(), days)))}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
