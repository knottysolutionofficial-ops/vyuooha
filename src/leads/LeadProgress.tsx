import { amountsOf } from '../billing/bill';
import type { Lead } from '../types/lead';
import { isBooked, missingForPost } from './workflow';

/** How far a customer has come, from the enquiry to the post. A lost lead has no line. */
export function LeadProgress({ lead }: { lead: Lead }) {
  if (lead.leadStatus === 'Lost' || lead.bookingStatus === 'Cancelled') return null;
  const { total, balance } = amountsOf(lead);
  const finished = lead.bookingCompletedDate !== null;
  const steps = [
    { name: 'Enquiry', done: true },
    { name: 'Booked', done: isBooked(lead.bookingStatus) },
    { name: 'Work done', done: finished },
    { name: 'Paid', done: total > 0 && balance <= 0 },
    {
      name: lead.postStatus === "Don't Post" ? 'No post wanted' : 'Posted',
      done: finished && missingForPost(lead).length === 0,
    },
  ];
  const next = steps.findIndex(({ done }) => !done);
  return (
    <ol className="lead-progress" aria-label="Progress">
      {steps.map(({ name, done }, index) => (
        <li
          key={name}
          className={done ? 'progress-done' : undefined}
          aria-current={index === next ? 'step' : undefined}
        >
          <span className="progress-dot" aria-hidden="true">
            {done ? '✓' : index + 1}
          </span>
          {name}
          {done && <span className="sr-only"> (done)</span>}
        </li>
      ))}
    </ol>
  );
}
