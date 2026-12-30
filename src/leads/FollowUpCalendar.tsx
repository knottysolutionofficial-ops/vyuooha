import { useSearchParams } from 'react-router-dom';
import { MonthCalendar } from '../calendar/MonthCalendar';
import { Card } from '../components/Card';
import type { IsoDate, Lead } from '../types/lead';
import { formatDate } from '../utils/dates';
import { useToday } from '../utils/useToday';
import { isMissed, recordDay, type FollowUpItem, type FollowUpState, type RecordLine } from './callLog';
import { WhatHappened, whenText } from './CallRecord';
import { LeadLink, serviceText } from './LeadCells';

export const TONES: Record<FollowUpState, string> = {
  Called: 'good',
  Booked: 'good',
  'Called late': 'warm',
  'Not called': 'bad',
  Overdue: 'bad',
  'To call': 'info',
  'No record': 'neutral',
};

const Name = ({ lead }: { lead: Lead }) => (
  <LeadLink lead={lead} page="view">
    {lead.customerName}
  </LeadLink>
);

/** The month with how many follow-ups were due each day, and what became of them beside it. */
export function FollowUpCalendar({
  items,
  calls,
}: {
  items: readonly FollowUpItem[];
  calls: readonly RecordLine[];
}) {
  const [params, setParams] = useSearchParams();
  const today = useToday();
  const asked = params.get('day') ?? '';
  const day =
    /^\d{4}-\d{2}-\d{2}$/.test(asked) && !Number.isNaN(Date.parse(asked)) ? asked : today;
  const dueOn = (date: IsoDate) => items.filter((item) => item.date === date);
  const callsOn = (date: IsoDate) => calls.filter(({ record }) => recordDay(record) === date);
  const due = dueOn(day);
  const made = callsOn(day);

  return (
    <div className="calendar-layout">
      <Card title="Follow-ups by day" description="The number is how many were due that day">
        <MonthCalendar
          label="Follow-ups by day"
          noun="follow-up"
          selected={day}
          onSelect={(date) => {
            const next = new URLSearchParams(params);
            next.set('day', date);
            setParams(next, { replace: true });
          }}
          countOn={(date) => dueOn(date).length}
          renderDay={(date) => {
            const missed = dueOn(date).filter(isMissed).length;
            const called = callsOn(date).length;
            return (
              <span className="calendar-names day-facts">
                {missed > 0 && <span className="day-fact-bad">{missed} not called</span>}
                {called > 0 && <span>{called} {called === 1 ? 'call' : 'calls'} made</span>}
              </span>
            );
          }}
        />
      </Card>
      <div className="calendar-side">
        <Card
          title={day === today ? `Due today, ${formatDate(day)}` : `Due on ${formatDate(day)}`}
          description={`${due.length} ${due.length === 1 ? 'follow-up' : 'follow-ups'}`}
        >
          {due.length === 0 ? (
            <p className="empty">No follow-ups were set for this day.</p>
          ) : (
            <ul className="day-list">
              {due.map(({ key, lead, state, record }) => (
                <li key={key}>
                  <div className="booking-top">
                    <Name lead={lead} />
                    <span className={`badge badge-${TONES[state]}`}>{state}</span>
                  </div>
                  <p>{serviceText(lead)}</p>
                  <p className="muted">{lead.executive}</p>
                  {record && (
                    <p className="muted">
                      {record.what}, {whenText(record)}, by {record.by}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Calls made this day" description={`${made.length} logged`}>
          {made.length === 0 ? (
            <p className="empty">No calls were logged on this day.</p>
          ) : (
            <ul className="day-list">
              {made.map(({ key, lead, record }) => (
                <li key={key}>
                  <Name lead={lead} />
                  <p>
                    <WhatHappened record={record} />
                  </p>
                  <p className="muted">
                    {whenText(record)}, by {record.by}
                    {record.next && `. Next ${formatDate(record.next)}`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
