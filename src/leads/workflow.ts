import type { BookingStatus, IsoDate, Lead, LeadStatus } from '../types/lead';
import { needsFollowUp } from '../utils/leads';

/** The fields that the Follow-ups, Bookings and Posts pages change without opening the form. */
export type LeadPatch = Partial<
  Pick<
    Lead,
    | 'leadStatus'
    | 'bookingStatus'
    | 'bookingConfirmedDate'
    | 'appointmentDate'
    | 'actualBudget'
    | 'followUpDate'
    | 'remarks'
    | 'clientPostShared'
    | 'postUploaded'
    | 'bill'
  >
>;

/* Follow-ups */

export type FollowUpView = 'overdue' | 'today' | 'upcoming' | 'no-date';

/** Which follow-up list a lead belongs in, or null when it is finished. */
export function followUpView(lead: Lead, today: IsoDate): FollowUpView | null {
  if (!needsFollowUp(lead)) return null;
  if (!lead.followUpDate) return 'no-date';
  if (lead.followUpDate < today) return 'overdue';
  return lead.followUpDate === today ? 'today' : 'upcoming';
}

const INTEREST_ORDER = { Hot: 0, Warm: 1, Cold: 2 } as const;

/** Oldest date first, and the hottest leads first within a day. */
export function byFollowUpPriority(a: Lead, b: Lead): number {
  const rank = (lead: Lead) => (lead.interest ? INTEREST_ORDER[lead.interest] : 3);
  return (a.followUpDate ?? '').localeCompare(b.followUpDate ?? '') || rank(a) - rank(b);
}

export const CALL_OUTCOMES = ['No answer', 'Call again', 'Booked', 'Not interested'] as const;
export type CallOutcome = (typeof CALL_OUTCOMES)[number];

/** New > Contacted > Follow-up 1 > 2 > 3, then it stays at 3. */
const NEXT_STEP: Partial<Record<LeadStatus, LeadStatus>> = {
  New: 'Contacted',
  'Not Answered': 'Contacted',
  Contacted: 'Follow-up 1',
  'Follow-up 1': 'Follow-up 2',
  'Follow-up 2': 'Follow-up 3',
};

function statusAfterCall(status: LeadStatus, outcome: CallOutcome): LeadStatus {
  if (outcome === 'Booked') return 'Appointment Booked';
  if (outcome === 'Not interested') return 'Lost';
  if (outcome === 'No answer' && status === 'New') return 'Not Answered';
  if (outcome === 'No answer' && status === 'Not Answered') return 'Not Answered';
  return NEXT_STEP[status] ?? status;
}

/** What one call changes. The remark ends with the date, as in the sheet: "No answer 25.12.26". */
export function logCall(
  lead: Lead,
  outcome: CallOutcome,
  nextDate: IsoDate | null,
  note: string,
  today: IsoDate,
): LeadPatch {
  const [year = '', month = '', day = ''] = today.split('-');
  const text = note.trim() ? `${outcome}: ${note.trim()}` : outcome;
  const remark = `${text} ${day}.${month}.${year.slice(2)}`;
  const lost = outcome === 'Not interested';
  return {
    leadStatus: statusAfterCall(lead.leadStatus, outcome),
    followUpDate: lost ? null : nextDate,
    remarks: lead.remarks ? `${lead.remarks}\n${remark}` : remark,
    ...(lost ? { bookingStatus: 'Cancelled' as const } : {}),
  };
}

export function lastRemark(lead: Lead): string {
  return lead.remarks.split('\n').at(-1) ?? '';
}

/* Bookings */

/** A booking counts as converted from Confirmed on. Cancelling it takes that back. */
export function isConfirmed(status: string): boolean {
  return status === 'Confirmed' || status === 'Completed';
}

/** Every lead starts as Pending, so a pending one is a booking only with an appointment. */
export function isBooking(lead: Lead): boolean {
  return lead.bookingStatus !== 'Pending' || lead.leadStatus === 'Appointment Booked';
}

export const ACTIVE_BOOKINGS = [
  { status: 'Pending', title: 'Pending', next: 'Advance Received', action: 'Advance received' },
  /** Confirming asks for dates and the amount, so it opens a dialog. */
  { status: 'Advance Received', title: 'Advance received', next: 'Confirmed', action: 'Confirm' },
  /** Completing needs more details, so it opens the form. */
  { status: 'Confirmed', title: 'Confirmed', next: null, action: 'Complete' },
] as const satisfies readonly {
  status: BookingStatus;
  title: string;
  next: BookingStatus | null;
  action: string;
}[];

/* Clients */

/** What still has to happen before a completed lead moves to Clients. Empty when it is there. */
export function missingForClient(lead: Lead): string[] {
  if (lead.leadStatus !== 'Completed') return ['Complete the work'];
  return [
    ...(lead.clientPostShared ? [] : ['Share with client']),
    // Someone who does not want a post has nothing to upload
    ...(lead.postUploaded || lead.postStatus === "Don't Post" ? [] : ['Upload to social media']),
  ];
}

export const isClient = (lead: Lead) => missingForClient(lead).length === 0;

/* Posts */

export type PostView = 'plan' | 'today' | 'upcoming' | 'past';

/** Which post list a lead belongs in, or null when there is nothing to post. */
export function postView(lead: Lead, today: IsoDate): PostView | null {
  if (lead.leadStatus !== 'Completed' || lead.postStatus === "Don't Post") return null;
  if (!lead.igFbPostDate) return 'plan';
  if (lead.igFbPostDate === today) return 'today';
  return lead.igFbPostDate > today ? 'upcoming' : 'past';
}
