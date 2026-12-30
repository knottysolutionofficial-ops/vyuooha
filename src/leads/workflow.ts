import { amountsOf } from '../billing/bill';
import type { IsoDate, Lead, LeadStatus } from '../types/lead';
import { needsFollowUp } from '../utils/leads';

/** The fields that the Follow-ups, Appointments and Posts pages change without opening the form. */
export type LeadPatch = Partial<
  Pick<
    Lead,
    | 'leadStatus'
    | 'bookingStatus'
    | 'bookingConfirmedDate'
    | 'appointmentDate'
    | 'appointmentTime'
    | 'actualBudget'
    | 'followUpDate'
    | 'remarks'
    | 'postStatus'
    | 'igFbPostDate'
    | 'ytPostDate'
    | 'mainPageDate'
    | 'clientPostShared'
    | 'postUploaded'
    | 'bill'
  >
>;

/* The order every lead goes through */

/** Statuses for a lead that is still being called. Staff choose these themselves. */
export const CALL_STATUSES = [
  'New',
  'Contacted',
  'Follow-up 1',
  'Follow-up 2',
  'Follow-up 3',
  'Not Answered',
] as const satisfies readonly LeadStatus[];

export const isCallStatus = (status: string) => CALL_STATUSES.some((item) => item === status);

/** What is left to do about the post. Someone who does not want one has nothing left. */
export function missingForPost(
  lead: Pick<Lead, 'clientPostShared' | 'postUploaded'> & { postStatus: string | null },
): string[] {
  if (!lead.postStatus) return ['Ask about the post'];
  if (lead.postStatus === "Don't Post") return [];
  return [
    ...(lead.postUploaded ? [] : ['Upload to social media']),
    ...(lead.clientPostShared ? [] : ['Share with client']),
  ];
}

/** Works out both statuses from what has really happened. Every saved change goes through this.
    An advance books the appointment, and its date replaces the follow-up. Finished work with nothing left to pay completes the booking.
    The post then completes the lead, which makes the customer a client. */
export function settle(lead: Lead): Lead {
  const { total, paid, balance } = amountsOf(lead);
  const settled = { ...lead, actualBudget: lead.bill ? total : lead.actualBudget };

  if (lead.bookingStatus === 'Cancelled' || (lead.leadStatus === 'Lost' && paid > 0)) {
    return {
      ...settled,
      leadStatus: 'Lost',
      bookingStatus: 'Cancelled',
      bookingConfirmedDate: null,
      appointmentDate: null,
      appointmentTime: null,
      bookingCompletedDate: null,
    };
  }
  if (paid <= 0 && !lead.bookingCompletedDate) {
    return {
      ...settled,
      leadStatus: isCallStatus(lead.leadStatus) || lead.leadStatus === 'Lost' ? lead.leadStatus : 'Contacted',
      bookingStatus: 'Pending',
      bookingConfirmedDate: null,
      appointmentDate: null,
      appointmentTime: null,
    };
  }
  const bookingConfirmedDate =
    lead.bookingConfirmedDate ?? lead.bill?.payments[0]?.date ?? lead.bookingCompletedDate;
  if (!lead.bookingCompletedDate || balance > 0) {
    return {
      ...settled,
      leadStatus: 'Appointment Booked',
      bookingStatus: 'Advance Received',
      bookingConfirmedDate,
      followUpDate: null,
    };
  }
  return {
    ...settled,
    leadStatus: missingForPost(lead).length === 0 ? 'Completed' : 'Post Pending',
    bookingStatus: 'Completed',
    bookingConfirmedDate,
  };
}

/* Follow-ups */

/** Every follow-up date so far, the newest last. Older leads only know their current one. */
export const followUpDatesOf = (lead: Lead): readonly IsoDate[] =>
  lead.followUpDates ?? (lead.followUpDate ? [lead.followUpDate] : []);

/** Adds a new follow-up date to the earlier ones, so a later date, a booking or a lost lead never wipes them. */
export function keepFollowUps(lead: Lead, before: Lead | undefined): Lead {
  const dates = before ? followUpDatesOf(before) : [];
  const next = lead.followUpDate;
  return { ...lead, followUpDates: next && next !== dates.at(-1) ? [...dates, next] : [...dates] };
}

export type FollowUpView = 'overdue' | 'today' | 'upcoming' | 'no-date';

/** Which follow-up list a lead belongs in, or null when it is booked, finished or lost. */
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
/** Booked is not here, because it needs an advance: see BookAppointmentDialog. */
export type CallOutcome = Exclude<(typeof CALL_OUTCOMES)[number], 'Booked'>;

/** New > Contacted > Follow-up 1 > 2 > 3, then it stays at 3. */
const NEXT_STEP: Partial<Record<LeadStatus, LeadStatus>> = {
  New: 'Contacted',
  'Not Answered': 'Contacted',
  Contacted: 'Follow-up 1',
  'Follow-up 1': 'Follow-up 2',
  'Follow-up 2': 'Follow-up 3',
};

function statusAfterCall(status: LeadStatus, outcome: CallOutcome): LeadStatus {
  if (outcome === 'Not interested') return 'Lost';
  if (outcome === 'No answer' && status === 'New') return 'Not Answered';
  if (outcome === 'No answer' && status === 'Not Answered') return 'Not Answered';
  return NEXT_STEP[status] ?? status;
}

/** The remarks with one more line. It ends with the date, as in the sheet: "No answer 25.12.26". */
export function addRemark(lead: Lead, what: string, note: string, today: IsoDate): string {
  const [year = '', month = '', day = ''] = today.split('-');
  const text = note.trim() ? `${what}: ${note.trim()}` : what;
  const remark = `${text} ${day}.${month}.${year.slice(2)}`;
  return lead.remarks ? `${lead.remarks}\n${remark}` : remark;
}

/** What one call changes. */
export function logCall(
  lead: Lead,
  outcome: CallOutcome,
  nextDate: IsoDate | null,
  note: string,
  today: IsoDate,
): LeadPatch {
  const lost = outcome === 'Not interested';
  return {
    leadStatus: statusAfterCall(lead.leadStatus, outcome),
    followUpDate: lost ? null : nextDate,
    remarks: addRemark(lead, outcome, note, today),
    ...(lost ? { bookingStatus: 'Cancelled' as const } : {}),
  };
}

export function lastRemark(lead: Lead): string {
  return lead.remarks.split('\n').at(-1) ?? '';
}

/* Bookings */

/** A lead becomes a booking when the advance is paid. */
export const isBooked = (status: string) =>
  status === 'Advance Received' || status === 'Completed';

/** The artist who sees this customer in their own login. */
export const artistOf = (lead: Lead) => lead.tattooDetails?.artist || lead.artist;

export type BookingStage = 'due' | 'upcoming' | 'balance';

/** The columns of the Booked list. Finished work with a balance is about money, so Billing lists it. */
export const BOOKING_STAGES: readonly { stage: BookingStage; title: string }[] = [
  { stage: 'due', title: 'Today and earlier' },
  { stage: 'upcoming', title: 'Coming up' },
];

/** Where an open booking stands, or null when it is not open. */
export function bookingStage(lead: Lead, today: IsoDate): BookingStage | null {
  if (lead.bookingStatus !== 'Advance Received') return null;
  if (lead.bookingCompletedDate) return 'balance';
  return lead.appointmentDate && lead.appointmentDate <= today ? 'due' : 'upcoming';
}

/* Clients */

/** What still has to happen before a lead moves to Clients. Empty when it is there. */
export function missingForClient(lead: Lead): string[] {
  if (!isBooked(lead.bookingStatus)) return ['Book with an advance'];
  if (lead.bookingStatus !== 'Completed') {
    return [lead.bookingCompletedDate ? 'Collect the balance' : 'Finish the work and take full payment'];
  }
  return missingForPost(lead);
}

export const isClient = (lead: Lead) => missingForClient(lead).length === 0;

/* Posts */

export type PostView = 'todo' | 'upcoming' | 'done';

/** Which post list a lead belongs in, or null while the work is not finished and paid. Only a post
    planned for a later day is upcoming: one to ask about, without a date, due or late needs work now. */
export function postView(lead: Lead, today: IsoDate): PostView | null {
  if (lead.bookingStatus !== 'Completed') return null;
  if (isClient(lead)) return 'done';
  return lead.postStatus && lead.igFbPostDate && lead.igFbPostDate > today ? 'upcoming' : 'todo';
}
