import { useState } from 'react';
import type { IsoDate, Lead } from '../types/lead';
import { addDays, formatDate, formatTime, toIsoDate } from '../utils/dates';
import { useToday } from '../utils/useToday';
import { CalendarEvent } from './CalendarEvent';

const OPENS = 9;
const CLOSES = 20;

const hourOf = (lead: Lead) =>
  lead.appointmentTime ? Number(lead.appointmentTime.slice(0, 2)) : null;
const timeAt = (hour: number) => `${String(hour).padStart(2, '0')}:00`;

/** Sunday to Saturday around a day. */
export function weekAround(day: IsoDate): IsoDate[] {
  const date = new Date(`${day}T00:00:00`);
  return Array.from({ length: 7 }, (_, index) => toIsoDate(addDays(date, index - date.getDay())));
}

interface WeekCalendarProps {
  day: IsoDate;
  days: ReadonlyMap<IsoDate, readonly Lead[]>;
  onSelect: (day: IsoDate) => void;
  /** An empty time was clicked. */
  onSlot: (day: IsoDate, time: string | null) => void;
  onDrag?: ((lead: Lead) => void) | undefined;
  onDrop: (day: IsoDate, time: string | null) => void;
}

/** One week by the hour. The first row holds appointments without a time. */
export function WeekCalendar({ day, days, onSelect, onSlot, onDrag, onDrop }: WeekCalendarProps) {
  const today = useToday();
  const [over, setOver] = useState('');
  const week = weekAround(day);
  const booked = week.flatMap((date) => days.get(date) ?? []).flatMap((lead) => hourOf(lead) ?? []);
  const first = Math.min(OPENS, ...booked);
  const last = Math.max(CLOSES, ...booked);
  const rows = [null, ...Array.from({ length: last - first + 1 }, (_, index) => first + index)];
  const move = (by: number) =>
    onSelect(toIsoDate(addDays(new Date(`${day}T00:00:00`), by * 7)));

  return (
    <div className="calendar calendar-week" role="group" aria-label="Appointments by hour">
      <div className="calendar-top">
        <button
          type="button"
          className="calendar-arrow"
          aria-label="Previous week"
          onClick={() => move(-1)}
        >
          ‹
        </button>
        <strong aria-live="polite">
          {formatDate(week[0] ?? day)} to {formatDate(week[6] ?? day)}
        </strong>
        <button
          type="button"
          className="calendar-arrow"
          aria-label="Next week"
          onClick={() => move(1)}
        >
          ›
        </button>
        {!week.includes(today) && (
          <button type="button" className="text-button" onClick={() => onSelect(today)}>
            This week
          </button>
        )}
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col" className="week-time">
                Time
              </th>
              {week.map((date) => (
                <th key={date} scope="col" aria-current={date === today ? 'date' : undefined}>
                  {new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short' })}{' '}
                  <span className="calendar-date">{Number(date.slice(8))}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((hour) => (
              <tr key={hour ?? 'none'}>
                <th scope="row" className="week-time">
                  {hour === null ? 'No time' : formatTime(timeAt(hour))}
                </th>
                {week.map((date) => {
                  const time = hour === null ? null : timeAt(hour);
                  const key = `${date} ${time}`;
                  return (
                    <td
                      key={date}
                      className={over === key ? 'calendar-over' : undefined}
                      onDragOver={(event) => {
                        event.preventDefault();
                        setOver(key);
                      }}
                      onDragLeave={() => setOver('')}
                      onDrop={(event) => {
                        event.preventDefault();
                        setOver('');
                        onDrop(date, time);
                      }}
                    >
                      <button
                        type="button"
                        className="calendar-day"
                        aria-label={`${formatDate(date)}, ${time ? formatTime(time) : 'no time'}`}
                        aria-pressed={hour === null && date === day}
                        onClick={() => onSlot(date, time)}
                      />
                      <span className="calendar-names">
                        {(days.get(date) ?? [])
                          .filter((lead) => hourOf(lead) === hour)
                          .map((lead) => (
                            <CalendarEvent
                              key={lead.leadId}
                              lead={lead}
                              today={today}
                              onOpen={() => onSelect(date)}
                              onDrag={onDrag}
                            />
                          ))}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
