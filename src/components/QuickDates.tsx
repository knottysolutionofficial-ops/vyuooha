import type { IsoDate } from '../types/lead';
import { addDays, toIsoDate } from '../utils/dates';

const CHOICES = [
  { label: 'Tomorrow', days: 1 },
  { label: 'In 3 days', days: 3 },
  { label: 'In a week', days: 7 },
] as const;

export function QuickDates({ onPick }: { onPick: (date: IsoDate) => void }) {
  return (
    <div className="quick-dates">
      {CHOICES.map(({ label, days }) => (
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
