import { isDueNow } from '../billing/ledger';
import { postView } from '../leads/workflow';
import { reminderFor } from '../reminders/reminders';
import {
  BRANCH_CODES,
  type Branch,
  type BranchFilter,
  type IsoDate,
  type Lead,
} from '../types/lead';

export interface DashboardStats {
  newLeads: number;
  dueToday: number;
  overdue: number;
  postsDueToday: number;
  /** Advance paid, work not finished or a balance left */
  booked: number;
  /** Booked appointments whose day has come */
  appointmentsDue: number;
  /** Of those, the ones whose day has passed */
  appointmentsMissed: number;
  /** Finished work that is not fully paid */
  balancesDue: number;
  /** Posts that need work now, as in the To do list */
  postsToDo: number;
  /** Of those, the ones whose post date has passed */
  postsLate: number;
  /** Paid in full, but the post is not finished */
  postPending: number;
  completed: number;
}

export interface CategoryCount {
  label: string;
  count: number;
}

export function filterByBranch(leads: readonly Lead[], branch: BranchFilter): Lead[] {
  return leads.filter((lead) => branch === 'All' || lead.branch === branch);
}

/** Leads with finished work and lost leads no longer need a follow-up. */
export function needsFollowUp(lead: Lead): boolean {
  return !lead.bookingCompletedDate && lead.leadStatus !== 'Lost';
}

export function followUpsDueOn(leads: readonly Lead[], day: IsoDate): Lead[] {
  return leads.filter((lead) => needsFollowUp(lead) && lead.followUpDate === day);
}

export function overdueFollowUps(leads: readonly Lead[], today: IsoDate): Lead[] {
  return leads.filter(
    (lead) => needsFollowUp(lead) && lead.followUpDate !== null && lead.followUpDate < today,
  );
}

/** LD-0041 when the highest so far is LD-0040. */
export function nextLeadId(leads: readonly Lead[]): string {
  const last = Math.max(0, ...leads.map((lead) => Number(lead.leadId.replace('LD-', ''))));
  return `LD-${String(last + 1).padStart(4, '0')}`;
}

/** Only completed tattoos count towards a branch's running total. */
function isCompletedTattoo(lead: Lead): lead is Extract<Lead, { service: 'Tattoo' }> {
  return lead.service === 'Tattoo' && lead.bookingStatus === 'Completed';
}

/** The last number each branch reached on paper, or null while nobody has entered it. */
export type OldNumbers = Readonly<Record<Branch, number | null>>;

/** CBE-1251 */
export function formatTattooNumber(branch: Branch, number: number): string {
  return `${BRANCH_CODES[branch]}-${number}`;
}

/** The highest tattoo number a branch has reached, in the CRM or on paper. */
export function lastActualId(leads: readonly Lead[], branch: Branch, oldNumber: number): number {
  return leads.reduce(
    (last, lead) => (lead.branch === branch ? Math.max(last, lead.actualId ?? 0) : last),
    oldNumber,
  );
}

/** Numbers completed tattoos that have no actualId yet, earliest completion first.
    Each branch continues its own count, so always pass every lead. A branch whose paper count is
    unknown gets no numbers, because a guess could repeat one that a customer already has. */
export function assignActualIds(leads: readonly Lead[], oldNumbers: OldNumbers): Lead[] {
  const completedOn = (lead: Lead) => lead.bookingCompletedDate ?? lead.lastUpdated;
  const waiting = leads
    .filter((lead) => isCompletedTattoo(lead) && lead.actualId === null)
    .sort((a, b) => completedOn(a).localeCompare(completedOn(b)));

  const last = new Map<Branch, number>();
  const newIds = new Map<string, number>();
  for (const { leadId, branch } of waiting) {
    const oldNumber = oldNumbers[branch];
    if (oldNumber === null) continue;
    const next = (last.get(branch) ?? lastActualId(leads, branch, oldNumber)) + 1;
    last.set(branch, next);
    newIds.set(leadId, next);
  }
  return leads.map((lead) => {
    const actualId = newIds.get(lead.leadId);
    return actualId !== undefined && isCompletedTattoo(lead) ? { ...lead, actualId } : lead;
  });
}

/** Moves every number the CRM gave in a branch, after its paper count was corrected. */
export function shiftActualIds(leads: readonly Lead[], branch: Branch, by: number): Lead[] {
  return leads.map((lead) =>
    lead.branch === branch && lead.service === 'Tattoo' && lead.actualId !== null
      ? { ...lead, actualId: lead.actualId + by }
      : lead,
  );
}

export function getDashboardStats(leads: readonly Lead[], today: IsoDate): DashboardStats {
  const count = (test: (lead: Lead) => boolean) => leads.filter(test).length;
  return {
    newLeads: count((lead) => lead.leadStatus === 'New'),
    dueToday: followUpsDueOn(leads, today).length,
    overdue: overdueFollowUps(leads, today).length,
    postsDueToday: count(
      (lead) => lead.leadStatus === 'Post Pending' && lead.igFbPostDate === today,
    ),
    booked: count((lead) => lead.bookingStatus === 'Advance Received'),
    appointmentsDue: count(
      (lead) =>
        lead.bookingStatus === 'Advance Received' &&
        !lead.bookingCompletedDate &&
        lead.appointmentDate !== null &&
        lead.appointmentDate <= today,
    ),
    appointmentsMissed: count((lead) => reminderFor(lead, today) === 'appointment-missed'),
    postsLate: count((lead) => reminderFor(lead, today) === 'post-late'),
    balancesDue: count(isDueNow),
    postsToDo: count((lead) => postView(lead, today) === 'todo'),
    postPending: count((lead) => lead.leadStatus === 'Post Pending'),
    completed: count((lead) => lead.bookingStatus === 'Completed'),
  };
}

/** Counts every category, including those with no leads, in the given order. */
export function countBy<T extends string>(
  leads: readonly Lead[],
  categories: readonly T[],
  pick: (lead: Lead) => T,
): CategoryCount[] {
  return categories.map((label) => ({
    label,
    count: leads.filter((lead) => pick(lead) === label).length,
  }));
}
