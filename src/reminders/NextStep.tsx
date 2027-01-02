import { useState } from 'react';
import { createPortal } from 'react-dom';
import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { amountsOf } from '../billing/bill';
import { PostDatesDialog } from '../clients/PostDatesDialog';
import { Button } from '../components/Button';
import { LeadLink } from '../leads/LeadCells';
import { LogCallDialog } from '../leads/LogCallDialog';
import { bookingStage, postView } from '../leads/workflow';
import type { IsoDate, Lead } from '../types/lead';
import { daysBetween, formatDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { useToday } from '../utils/useToday';
import { REMINDER_KINDS, reminderDate, reminderFor, type ReminderLevel } from './reminders';

const count = (days: number) => (days === 1 ? '1 day' : `${days} days`);

/** Nothing is late, and a day is fixed for the work. */
const isComingUp = (lead: Lead, today: IsoDate) =>
  lead.leadStatus !== 'Lost' &&
  lead.leadStatus !== 'Completed' &&
  !postView(lead, today) &&
  bookingStage(lead, today) === 'upcoming' &&
  lead.appointmentDate !== null;

/** What to do next for a customer, in one short line. */
function stepText(lead: Lead, today: IsoDate): string {
  const kind = reminderFor(lead, today);
  if (!kind) {
    if (lead.leadStatus === 'Lost') return 'Lost';
    if (lead.leadStatus === 'Completed') return 'Completed';
    if (postView(lead, today) === 'upcoming' && lead.igFbPostDate) {
      return `Post on ${formatDate(lead.igFbPostDate)}`;
    }
    if (bookingStage(lead, today) && lead.appointmentDate) {
      return `Appointment on ${formatDate(lead.appointmentDate)}`;
    }
    if (lead.followUpDate) return `Follow up on ${formatDate(lead.followUpDate)}`;
    return lead.directVisit ? 'Came to the studio' : 'Nothing to do';
  }
  const date = reminderDate(kind, lead);
  const days = date ? daysBetween(date, today) : 0;
  switch (kind) {
    case 'appointment-missed':
      return `Appointment missed ${count(days)} ago`;
    case 'call-missed':
      return `Follow-up is ${count(days)} late`;
    case 'post-late':
      return `Post is ${count(days)} late`;
    case 'appointment-today':
      return 'Appointment today';
    case 'call-today':
      return 'Follow up today';
    case 'balance':
      return `${formatRupees(amountsOf(lead).balance)} to collect`;
    case 'post-waiting':
      return lead.postStatus ? 'Post to finish' : 'Ask about the post';
    case 'no-appointment-date':
      return 'Advance paid, day not fixed';
  }
}

export function NextStepText({ lead }: { lead: Lead }) {
  const today = useToday();
  const kind = reminderFor(lead, today);
  const level: ReminderLevel | 'booked' | 'none' = kind
    ? REMINDER_KINDS[kind].level
    : isComingUp(lead, today)
      ? 'booked'
      : 'none';
  return <strong className={`next-step level-${level}`}>{stepText(lead, today)}</strong>;
}

/** The one button that does the next step. Finished customers have none. */
export function NextStepButton({ lead }: { lead: Lead }) {
  const me = useSignedInUser();
  const today = useToday();
  const [open, setOpen] = useState<'call' | 'post' | null>(null);
  const kind = reminderFor(lead, today);
  const now = kind !== null && REMINDER_KINDS[kind].level !== 'open';
  const style = `button button-small${now ? '' : ' button-secondary'}`;
  const name = lead.customerName;
  const close = () => setOpen(null);

  if (lead.leadStatus === 'Lost' || lead.leadStatus === 'Completed') return null;

  if (postView(lead, today)) {
    if (!can(me, 'posts')) return null;
    return (
      <>
        <Button className={style} aria-label={`Edit post for ${name}`} onClick={() => setOpen('post')}>
          Edit post
        </Button>
        {open === 'post' &&
          createPortal(<PostDatesDialog lead={lead} choice={lead.postStatus} onClose={close} />, document.body)}
      </>
    );
  }
  if (kind === 'balance') {
    return (
      <LeadLink lead={lead} page="bill" className={style} label={`Take payment: ${name}`}>
        Take payment
      </LeadLink>
    );
  }
  if (kind === 'appointment-missed' || kind === 'no-appointment-date') {
    return (
      <LeadLink lead={lead} section="booking" className={style} label={`Set the day: ${name}`}>
        Set the day
      </LeadLink>
    );
  }
  if (kind === 'appointment-today' || (!kind && bookingStage(lead, today))) {
    return (
      <LeadLink lead={lead} complete section="booking" className={style} label={`Complete: ${name}`}>
        Complete
      </LeadLink>
    );
  }
  return (
    <>
      <Button className={style} aria-label={`Log a call with ${name}`} onClick={() => setOpen('call')}>
        Log call
      </Button>
      {open === 'call' && createPortal(<LogCallDialog lead={lead} onClose={close} />, document.body)}
    </>
  );
}
