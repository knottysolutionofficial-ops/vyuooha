import { useRef, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card } from '../components/Card';
import { serviceText } from '../leads/serviceText';
import { artistOf } from '../leads/workflow';
import { BRANCHES, type IsoDate, type Lead } from '../types/lead';
import { formatDate, formatTime } from '../utils/dates';
import { useToday } from '../utils/useToday';
import { CalendarEvent, stateOf } from './CalendarEvent';
import { useMoveAppointment } from './useMoveAppointment';
import { WeekCalendar } from './WeekCalendar';
import { appointmentsByDay, appointmentText, missedBefore, withoutDay } from './appointments';
import { MonthCalendar } from './MonthCalendar';

/** More than this many names do not fit in a day. */
const NAMES = 3;

interface AppointmentCalendarProps {
  leads: readonly Lead[];
  /** Shown when the chosen day has no one. */
  emptyMessage?: string | undefined;
  /** The customer's name, linked for those who may open the lead. */
  renderName: (lead: Lead) => ReactNode;
  /** Buttons for one appointment. */
  renderActions?: (lead: Lead) => ReactNode;
  /** A button for the whole day, such as booking someone. */
  dayAction?: (day: IsoDate) => ReactNode;
  /** Books someone at an empty time. Without it, nothing on the calendar can be changed. */
  onBook?: (day: IsoDate, time: string | null) => void;
}

/** The month with everyone's appointments, and the chosen day's customers beside it. */
export function AppointmentCalendar({
  leads,
  emptyMessage = 'No appointments on this day.',
  renderName,
  renderActions,
  dayAction,
  onBook,
}: AppointmentCalendarProps) {
  const [params, setParams] = useSearchParams();
  const today = useToday();
  const move = useMoveAppointment();
  const dragged = useRef<Lead | null>(null);
  const byWeek = params.get('show') === 'week';
  const asked = params.get('day') ?? '';
  const day =
    /^\d{4}-\d{2}-\d{2}$/.test(asked) && !Number.isNaN(Date.parse(asked)) ? asked : today;
  const days = appointmentsByDay(leads);
  const chosen = days.get(day) ?? [];
  const noDay = withoutDay(leads);
  // Missed on the chosen day are already in its list
  const missed = missedBefore(leads, today).filter((lead) => lead.appointmentDate !== day);

  const change = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    next.set(name, value);
    setParams(next, { replace: true });
  };
  const choose = (date: IsoDate) => change('day', date);
  /** A click on a day books someone, as in other calendars. A past day only shows who came. */
  const press = (date: IsoDate, time: string | null) => {
    choose(date);
    if (date >= today) onBook?.(date, time);
  };
  const onDrag = onBook && ((lead: Lead) => void (dragged.current = lead));
  /** A month has no times, so a day there keeps the time as it was. */
  const drop = (date: IsoDate, time?: string | null) => {
    const lead = dragged.current;
    dragged.current = null;
    if (lead) move(lead, date, time === undefined ? (lead.appointmentTime ?? null) : time);
  };

  const list = (items: readonly Lead[]) => (
    <ul className="day-list">
      {items.map((lead) => (
        <li key={lead.leadId}>
          <div className="booking-top">
            {renderName(lead)}
            {lead.appointmentDate && stateOf(lead, today) !== 'open' && (
              <span className={`badge badge-${stateOf(lead, today) === 'done' ? 'good' : 'bad'}`}>
                {stateOf(lead, today) === 'done'
                  ? 'Work done'
                  : `Missed, ${appointmentText({ ...lead, appointmentTime: null })}`}
              </span>
            )}
          </div>
          {lead.appointmentTime && <p className="day-time">{formatTime(lead.appointmentTime)}</p>}
          <p>{serviceText(lead)}</p>
          <p className="muted">
            {artistOf(lead) || 'No artist chosen'}, {lead.branch}
          </p>
          {renderActions && !lead.bookingCompletedDate && (
            <div className="booking-actions">{renderActions(lead)}</div>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <div className={byWeek ? 'calendar-layout calendar-wide' : 'calendar-layout'}>
      <Card title="Appointments">
        <div className="segments calendar-span" role="group" aria-label="Show">
          <button type="button" aria-pressed={!byWeek} onClick={() => change('show', 'month')}>
            Month
          </button>
          <button type="button" aria-pressed={byWeek} onClick={() => change('show', 'week')}>
            Week
          </button>
        </div>
        {onBook && (
          <p className="muted calendar-tip">
            Click a {byWeek ? 'time' : 'date'} to book an appointment.
            <span className="drag-tip">
              {' '}
              Drag a name to another {byWeek ? 'day or time' : 'date'} to move it.
            </span>
          </p>
        )}
        {byWeek ? (
          <WeekCalendar
            day={day}
            days={days}
            onSelect={choose}
            onSlot={press}
            onDrag={onDrag}
            onDrop={drop}
          />
        ) : (
        <MonthCalendar
          label="Appointments"
          selected={day}
          onSelect={(date) => press(date, null)}
          countOn={(date) => days.get(date)?.length ?? 0}
          renderDay={(date) => {
            const items = days.get(date) ?? [];
            return (
              <span className="calendar-names">
                {items.slice(0, NAMES).map((lead) => (
                  <CalendarEvent
                    key={lead.leadId}
                    lead={lead}
                    today={today}
                    onOpen={() => choose(date)}
                    onDrag={onDrag}
                  />
                ))}
                {items.length > NAMES && <span>+{items.length - NAMES} more</span>}
              </span>
            );
          }}
          {...(onBook ? { onDrop: (date: IsoDate) => drop(date) } : {})}
        />
        )}
        <ul className="legend calendar-legend" aria-hidden="true">
          {BRANCHES.filter((branch) => leads.some((lead) => lead.branch === branch)).map((branch) => (
            <li key={branch}>
              <span style={{ background: `var(--color-${branch.toLowerCase()})` }} />
              {branch}
            </li>
          ))}
        </ul>
      </Card>
      <div className="calendar-side">
        <Card
          title={day === today ? `Today, ${formatDate(day)}` : formatDate(day)}
          description={`${chosen.length} booked`}
        >
          {dayAction?.(day)}
          {onBook && day < today && (
            <p className="muted past-day">
              This day is over. To book, click today or a later date.
            </p>
          )}
          {chosen.length === 0 ? <p className="empty">{emptyMessage}</p> : list(chosen)}
        </Card>
        {missed.length > 0 && (
          <Card title="Missed appointments" description={`${missed.length} waiting`}>
            {list(missed)}
          </Card>
        )}
        {noDay.length > 0 && (
          <Card title="Day not fixed" description={`${noDay.length} booked`}>
            {list(noDay)}
          </Card>
        )}
      </div>
    </div>
  );
}
