import type { FollowUpRecord, IsoDate, Lead } from '../types/lead';
import { toIsoDate } from '../utils/dates';
import { needsFollowUp } from '../utils/leads';
import { followUpDatesOf, isCallStatus } from './workflow';

/** What was said on a call, given only by the Log call dialog. */
export interface CallMade {
  outcome: string;
  note: string;
}

const dueDate = (lead: Lead) => (needsFollowUp(lead) ? lead.followUpDate : null);

/** What a saved change did to the follow-up, or null when it did nothing. LeadsContext runs this on
    every save, so a date cannot be moved, cleared or closed without a line saying who did it. */
export function recordOf(
  after: Lead,
  before: Lead | undefined,
  by: string,
  at: Date,
  call?: CallMade,
): FollowUpRecord | null {
  if (!before) return null;
  const due = dueDate(before);
  const next = dueDate(after);
  const base = { at: at.toISOString(), by, due, next, call: false, note: '' };
  if (call) return { ...base, call: true, what: call.outcome, note: call.note.trim() };
  if (needsFollowUp(before) && !needsFollowUp(after)) {
    const lost = after.leadStatus === 'Lost';
    return { ...base, what: lost ? 'Marked lost' : after.bookingCompletedDate ? 'Completed' : 'Booked' };
  }
  if (due !== next) {
    return { ...base, what: !next ? 'Date removed' : due ? 'Date changed' : 'Date set' };
  }
  if (
    before.leadStatus !== after.leadStatus &&
    isCallStatus(before.leadStatus) &&
    isCallStatus(after.leadStatus)
  ) {
    const note = `${before.leadStatus} to ${after.leadStatus}`;
    return { ...base, due: null, what: 'Status changed', note };
  }
  return null;
}

export const recordDay = (record: FollowUpRecord): IsoDate => toIsoDate(new Date(record.at));

export type FollowUpState =
  | 'Called'
  | 'Called late'
  | 'Booked'
  | 'Not called'
  | 'Overdue'
  | 'To call'
  | 'No record';

/** One follow-up that was due on a day, and what became of it. */
export interface FollowUpItem {
  key: string;
  lead: Lead;
  date: IsoDate;
  state: FollowUpState;
  record?: FollowUpRecord;
}

function stateOf(record: FollowUpRecord, due: IsoDate): FollowUpState {
  if (record.call) return recordDay(record) <= due ? 'Called' : 'Called late';
  return record.what === 'Booked' || record.what === 'Completed' ? 'Booked' : 'Not called';
}

/** Every follow-up that was ever due, also the ones that were moved or closed since. */
export function followUpItems(leads: readonly Lead[], today: IsoDate): FollowUpItem[] {
  return leads.flatMap((lead) => {
    const closed = (lead.callLog ?? []).flatMap((record, index): FollowUpItem[] =>
      record.due && !record.undone
        ? [
            {
              key: `${lead.leadId} ${index}`,
              lead,
              date: record.due,
              state: stateOf(record, record.due),
              record,
            },
          ]
        : [],
    );
    const current = dueDate(lead);
    const known = new Set([current, ...closed.map(({ date }) => date)]);
    // Dates from before calls were recorded
    const older = followUpDatesOf(lead)
      .filter((date) => !known.has(date))
      .map((date): FollowUpItem => ({ key: `${lead.leadId} ${date}`, lead, date, state: 'No record' }));
    return [
      ...older,
      ...closed,
      ...(current
        ? [
            {
              key: `${lead.leadId} now`,
              lead,
              date: current,
              state: current < today ? ('Overdue' as const) : ('To call' as const),
            },
          ]
        : []),
    ];
  });
}

export const isMissed = ({ state }: FollowUpItem) => state === 'Overdue' || state === 'Not called';

export interface RecordLine {
  key: string;
  lead: Lead;
  record: FollowUpRecord;
}

/** Every line of every lead's record, latest first. */
export const recordLines = (leads: readonly Lead[]): RecordLine[] =>
  leads
    .flatMap((lead) =>
      (lead.callLog ?? []).map((record, index) => ({ key: `${lead.leadId} ${index}`, lead, record })),
    )
    .sort((a, b) => b.record.at.localeCompare(a.record.at));
