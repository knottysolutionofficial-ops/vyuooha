import { TextField } from '../components/TextField';
import type { IsoDate } from '../types/lead';
import { lastMonth, lastThreeMonths, thisMonth, type Period } from './report';

interface PeriodPickerProps {
  period: Period;
  today: IsoDate;
  onChange: (period: Period) => void;
}

export function PeriodPicker({ period, today, onChange }: PeriodPickerProps) {
  const choices = [
    { label: 'Today', period: { from: today, to: today } },
    { label: 'This month', period: thisMonth(today) },
    { label: 'Last month', period: lastMonth(today) },
    { label: 'Last 3 months', period: lastThreeMonths(today) },
  ];

  return (
    <div className="period-picker">
      <div className="segments" role="group" aria-label="Period">
        {choices.map((choice) => (
          <button
            key={choice.label}
            type="button"
            aria-pressed={choice.period.from === period.from && choice.period.to === period.to}
            onClick={() => onChange(choice.period)}
          >
            {choice.label}
          </button>
        ))}
      </div>
      <TextField
        label="From"
        type="date"
        max={today}
        value={period.from}
        onChange={(event) => event.target.value && onChange({ ...period, from: event.target.value })}
      />
      <TextField
        label="To"
        type="date"
        min={period.from}
        max={today}
        value={period.to}
        onChange={(event) => event.target.value && onChange({ ...period, to: event.target.value })}
        error={period.to < period.from ? 'This is before the From date' : undefined}
      />
    </div>
  );
}
