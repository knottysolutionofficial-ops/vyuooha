import type { Lead } from '../types/lead';
import { formatDate } from '../utils/dates';
import { needsFollowUp } from '../utils/leads';
import { followUpDatesOf } from './workflow';

/** Every follow-up date so far, one on each line. */
export function FollowUpDates({ lead }: { lead: Lead }) {
  const dates = followUpDatesOf(lead);
  const open = needsFollowUp(lead) && lead.followUpDate !== null;
  return (
    <span className="pre-line">
      {dates
        .map((date, index) => formatDate(date) + (open && index === dates.length - 1 ? ' (current)' : ''))
        .join('\n') || 'Not set'}
    </span>
  );
}
