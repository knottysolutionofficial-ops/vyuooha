import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../components/Card';
import { ContactCell, CustomerCell, serviceText } from '../leads/LeadCells';
import type { BranchFilter } from '../types/lead';
import { NextStepButton, NextStepText } from './NextStep';
import type { ReminderKind } from './reminders';
import { useReminders } from './useReminders';

/** Enough to work through at one time. */
const SHOWN = 10;

/** The first thing on the dashboard: what was missed, what is due today and what could be forgotten. */
export function AttentionCard({ branch }: { branch: BranchFilter }) {
  const { groups, missed, dueToday, open } = useReminders(branch);
  const [chosen, setChosen] = useState<ReminderKind | null>(null);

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
                  <NextStepText lead={lead} />
                  <span className="cell-note">{serviceText(lead)}</span>
                </p>
                <ContactCell lead={lead} />
                <NextStepButton lead={lead} />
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
    </Card>
  );
}
