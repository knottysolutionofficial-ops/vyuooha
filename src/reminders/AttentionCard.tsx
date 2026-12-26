import { useState } from 'react';
import { Link } from 'react-router-dom';
import { amountsOf } from '../billing/bill';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ContactCell, CustomerCell, LeadLink, serviceText } from '../leads/LeadCells';
import { LogCallDialog } from '../leads/LogCallDialog';
import type { BranchFilter, IsoDate, Lead } from '../types/lead';
import { daysBetween, formatDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { reminderDate, type ReminderGroup, type ReminderKind } from './reminders';
import { useReminders } from './useReminders';

/** Enough to work through without hiding the rest of the dashboard. */
const SHOWN = 6;

const ago = (days: number) => (days === 1 ? '1 day' : `${days} days`);

function reasonFor(kind: ReminderKind, lead: Lead, today: IsoDate): string {
  const date = reminderDate(kind, lead);
  const days = date ? daysBetween(date, today) : 0;
  switch (kind) {
    case 'appointment-missed':
      return `Appointment missed ${ago(days)} ago`;
    case 'call-missed':
      return `Call is ${ago(days)} late`;
    case 'post-late':
      return `Post is ${ago(days)} late`;
    case 'appointment-today':
      return 'Appointment today';
    case 'call-today':
      return 'Call today';
    case 'balance':
      return `${formatRupees(amountsOf(lead).balance)} to collect`;
    case 'post-waiting':
      return lead.postStatus ? 'Post to finish' : 'Ask about the post';
    case 'no-appointment-date':
      return 'Advance paid, day not fixed';
    case 'no-follow-up-date':
      return date ? `No follow-up since ${formatDate(date)}` : 'No follow-up date';
  }
}

/** The first thing on the dashboard: what was missed, what is due today and what could be forgotten. */
export function AttentionCard({ branch }: { branch: BranchFilter }) {
  const { today, groups, missed, dueToday, open } = useReminders(branch);
  const [chosen, setChosen] = useState<ReminderKind | null>(null);
  const [calling, setCalling] = useState<Lead | null>(null);

  // The chosen group can run empty while someone works through it
  const current = groups.find(({ kind }) => kind === chosen);
  const rows = (current ? [current] : groups).flatMap((group) =>
    group.leads.map((lead) => ({ group, lead })),
  );

  return (
    <Card
      title="Needs attention"
      description={`${missed} missed, ${dueToday} today, ${open} open`}
    >
      {groups.length === 0 ? (
        <p className="empty">All clear. Nothing is waiting.</p>
      ) : (
        <>
          <div className="attention-kinds" role="group" aria-label="Kinds of reminder">
            <button type="button" aria-pressed={!current} onClick={() => setChosen(null)}>
              Most urgent
            </button>
            {groups.map(({ kind, title, level, leads }) => (
              <button
                key={kind}
                type="button"
                className={`level-${level}`}
                aria-pressed={kind === current?.kind}
                onClick={() => setChosen(kind)}
              >
                {title} <strong>{leads.length}</strong>
              </button>
            ))}
          </div>
          <ul className="attention-list" aria-label="Reminders">
            {rows.slice(0, SHOWN).map(({ group, lead }) => (
              <li key={lead.leadId} className={`attention-item level-${group.level}`}>
                <CustomerCell lead={lead} />
                <p className="attention-reason">
                  <strong>{reasonFor(group.kind, lead, today)}</strong>
                  <span className="cell-note">{serviceText(lead)}</span>
                </p>
                <ContactCell lead={lead} />
                <Action group={group} lead={lead} onCall={() => setCalling(lead)} />
              </li>
            ))}
          </ul>
          {rows.length > SHOWN && (
            <p className="attention-more muted">
              Showing {SHOWN} of {rows.length}.{' '}
              {current && <Link to={current.to}>Open the full list</Link>}
            </p>
          )}
        </>
      )}
      {calling && (
        <LogCallDialog key={calling.leadId} lead={calling} onClose={() => setCalling(null)} />
      )}
    </Card>
  );
}

interface ActionProps {
  group: ReminderGroup;
  lead: Lead;
  onCall: () => void;
}

/** The button that deals with a reminder on the spot. */
function Action({ group: { kind, to }, lead, onCall }: ActionProps) {
  const style = 'button button-secondary button-small';
  const name = lead.customerName;
  switch (kind) {
    case 'appointment-missed':
    case 'no-appointment-date':
      return (
        <LeadLink lead={lead} section="booking" className={style} label={`Set the day for ${name}`}>
          Set the day
        </LeadLink>
      );
    case 'appointment-today':
      return (
        <LeadLink lead={lead} complete section="booking" className={style} label={`Complete: ${name}`}>
          Complete
        </LeadLink>
      );
    case 'balance':
      return (
        <LeadLink lead={lead} page="bill" className={style} label={`Take payment: ${name}`}>
          Take payment
        </LeadLink>
      );
    case 'post-late':
    case 'post-waiting':
      return (
        <Link to={to} className={style} aria-label={`Open posts for ${name}`}>
          Open posts
        </Link>
      );
    case 'call-missed':
    case 'call-today':
    case 'no-follow-up-date':
      return (
        <Button
          className="button-secondary button-small"
          aria-label={`Log a call with ${name}`}
          onClick={onCall}
        >
          Log call
        </Button>
      );
  }
}
