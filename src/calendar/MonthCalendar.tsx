import { useState, type ReactNode } from 'react';
import type { IsoDate } from '../types/lead';
import { formatDate, toIsoDate } from '../utils/dates';
import { useToday } from '../utils/useToday';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** The weeks of a month as rows of seven, with null outside the month. */
export function weeksOf(month: string): (IsoDate | null)[][] {
  const [year = 0, number = 1] = month.split('-').map(Number);
  const before = new Date(year, number - 1, 1).getDay();
  const days = new Date(year, number, 0).getDate();
  const cells = Array.from({ length: Math.ceil((before + days) / 7) * 7 }, (_, index) => {
    const day = index - before + 1;
    return day >= 1 && day <= days ? `${month}-${String(day).padStart(2, '0')}` : null;
  });
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}

function moveMonth(month: string, by: number): string {
  const [year = 0, number = 1] = month.split('-').map(Number);
  return toIsoDate(new Date(year, number - 1 + by, 1)).slice(0, 7);
}

interface MonthCalendarProps {
  label: string;
  /** Empty while no day is chosen. */
  selected: IsoDate;
  onSelect: (date: IsoDate) => void;
  /** What is counted, such as "follow-up". */
  noun?: string;
  /** How many a day has. */
  countOn: (date: IsoDate) => number;
  /** Shown inside the day. Leave out for the small calendar, which shows only the count. */
  renderDay?: (date: IsoDate) => ReactNode;
  /** Something dragged was let go on a day. */
  onDrop?: (date: IsoDate) => void;
  /** Earlier days cannot be chosen. */
  min?: IsoDate | undefined;
}

export function MonthCalendar({
  label,
  selected,
  onSelect,
  noun = 'appointment',
  countOn,
  renderDay,
  onDrop,
  min,
}: MonthCalendarProps) {
  const today = useToday();
  const [month, setMonth] = useState((selected || today).slice(0, 7));
  const [over, setOver] = useState('');
  const [shownFor, setShownFor] = useState(selected);

  // A day chosen somewhere else, such as typed in, brings its month here
  if (selected !== shownFor) {
    setShownFor(selected);
    if (/^\d{4}-\d{2}-\d{2}$/.test(selected)) setMonth(selected.slice(0, 7));
  }

  const title = new Date(`${month}-01T00:00:00`).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className={renderDay ? 'calendar' : 'calendar calendar-small'} role="group" aria-label={label}>
      <div className="calendar-top">
        <button
          type="button"
          className="calendar-arrow"
          aria-label="Previous month"
          onClick={() => setMonth(moveMonth(month, -1))}
        >
          ‹
        </button>
        <strong aria-live="polite">{title}</strong>
        <button
          type="button"
          className="calendar-arrow"
          aria-label="Next month"
          onClick={() => setMonth(moveMonth(month, 1))}
        >
          ›
        </button>
        {month !== today.slice(0, 7) && (
          <button type="button" className="text-button" onClick={() => setMonth(today.slice(0, 7))}>
            This month
          </button>
        )}
      </div>
      <table>
        <thead>
          <tr>
            {WEEKDAYS.map((day) => (
              <th key={day} scope="col">
                {day}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeksOf(month).map((week, index) => (
            <tr key={index}>
              {week.map((date, position) => {
                if (!date) return <td key={position} />;
                const count = countOn(date);
                return (
                  <td
                    key={position}
                    className={over === date ? 'calendar-over' : undefined}
                    onDragOver={(event) => {
                      if (!onDrop) return;
                      event.preventDefault();
                      setOver(date);
                    }}
                    onDragLeave={() => setOver('')}
                    onDrop={(event) => {
                      event.preventDefault();
                      setOver('');
                      onDrop?.(date);
                    }}
                  >
                    <button
                      type="button"
                      className="calendar-day"
                      aria-label={`${formatDate(date)}, ${
                        count === 1 ? `1 ${noun}` : `${count} ${noun}s`
                      }`}
                      aria-pressed={date === selected}
                      aria-current={date === today ? 'date' : undefined}
                      disabled={min !== undefined && date < min}
                      onClick={() => onSelect(date)}
                    >
                      <span className="calendar-date">{Number(date.slice(8))}</span>
                      {count > 0 && <span className="calendar-count">{count}</span>}
                    </button>
                    {renderDay?.(date)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
