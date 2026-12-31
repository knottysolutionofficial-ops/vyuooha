import { addedNumbers } from '../billing/added';
import { isDueNow } from '../billing/ledger';
import { postView } from '../leads/workflow';
import { reminderFor } from '../reminders/reminders';
import {
  BRANCH_CODES,
  SERVICE_CODES,
  type AddedId,
  type Branch,
  type BranchFilter,
  type IsoDate,
  type Lead,
  type Service,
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

/** Only leads still being called. Once booked, the appointment date is the one that counts. */
export function needsFollowUp(lead: Lead): boolean {
  return (
    lead.bookingStatus !== 'Advance Received' &&
    !lead.bookingCompletedDate &&
    lead.leadStatus !== 'Lost'
  );
}

/** Calls for today. A lead without a date is one too, unless they came to the studio: the same rule as
    followUpView in leads/workflow.ts. */
export function followUpsDueToday(leads: readonly Lead[], today: IsoDate): Lead[] {
  return leads.filter(
    (lead) =>
      needsFollowUp(lead) &&
      (lead.followUpDate ? lead.followUpDate === today : !lead.directVisit),
  );
}

export function overdueFollowUps(leads: readonly Lead[], today: IsoDate): Lead[] {
  return leads.filter(
    (lead) => needsFollowUp(lead) && lead.followUpDate !== null && lead.followUpDate < today,
  );
}

type IdParts = Pick<Lead, 'branch' | 'service'>;

/** CBE-TAT-0041 when Coimbatore's highest tattoo so far is CBE-TAT-0040. Each service has its own
    count in each branch. */
export function nextLeadId(
  leads: readonly Pick<Lead, 'leadId'>[],
  { branch, service }: IdParts,
): string {
  const start = `${BRANCH_CODES[branch]}-${SERVICE_CODES[service]}-`;
  const last = leads.reduce(
    (highest, { leadId }) =>
      leadId.startsWith(start) ? Math.max(highest, Number(leadId.slice(start.length))) : highest,
    0,
  );
  return `${start}${String(last + 1).padStart(4, '0')}`;
}

/** Leads saved with an earlier kind of ID (LD-0001 or TAT-0001) get one of their own branch and
    service, in the same order. */
export function withBranchIds(leads: readonly Lead[]): Lead[] {
  const isNew = ({ leadId }: Lead) => /^[A-Z]+-[A-Z]+-\d+$/.test(leadId);
  const done = leads.filter(isNew);
  return leads.map((lead) => {
    if (isNew(lead)) return lead;
    const renamed = { ...lead, leadId: nextLeadId(done, lead) };
    done.push(renamed);
    return renamed;
  });
}

/** The last tattoo number each branch reached on paper. 0 until someone enters it. */
export type OldNumbers = Readonly<Record<Branch, number>>;

/** CBE-1251. The same number exists once in each service, so show the service next to it. */
export function formatServiceNumber(branch: Branch, number: number): string {
  return `${BRANCH_CODES[branch]}-${number}`;
}

/** The highest number a service has reached in a branch, in the CRM or on paper. */
export function lastActualId(
  leads: readonly Lead[],
  { branch, service }: IdParts,
  oldNumber: number,
): number {
  return leads
    .filter((lead) => lead.branch === branch)
    .flatMap((lead) => [
      ...(lead.service === service ? [lead.actualId ?? 0] : []),
      ...addedNumbers(lead).flatMap((item) => (item.service === service ? [item.actualId ?? 0] : [])),
    ])
    .reduce((last, number) => Math.max(last, number), oldNumber);
}

/** Numbers completed work that has no actualId yet, earliest completion first. Each service has its
    own count in each branch, so always pass every lead. A removal is one lead, so it keeps one number
    through all its sets. A service added on the bill gets its own number.
    Tattoos continue from the paper count. The other services start at 1. */
export function assignActualIds(leads: readonly Lead[], oldNumbers: OldNumbers): Lead[] {
  const waiting = leads
    .filter((lead) => lead.bookingStatus === 'Completed')
    .flatMap((lead) => {
      const { leadId, branch, bookingCompletedDate, lastUpdated } = lead;
      const date = bookingCompletedDate ?? lastUpdated;
      const work = (service: Service, added: boolean) => ({ leadId, branch, service, date, added });
      return [
        ...(lead.actualId === null ? [work(lead.service, false)] : []),
        ...addedNumbers(lead).flatMap(({ service, actualId }) =>
          actualId === null ? [work(service, true)] : [],
        ),
      ];
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  const last = new Map<string, number>();
  const newIds = new Map<string, number>();
  const newAdded = new Map<string, AddedId[]>();
  for (const { leadId, branch, service, added } of waiting) {
    const oldNumber = service === 'Tattoo' ? oldNumbers[branch] : 0;
    const count = `${branch} ${service}`;
    const actualId = (last.get(count) ?? lastActualId(leads, { branch, service }, oldNumber)) + 1;
    last.set(count, actualId);
    if (added) newAdded.set(leadId, [...(newAdded.get(leadId) ?? []), { service, actualId }]);
    else newIds.set(leadId, actualId);
  }
  return leads.map((lead) => {
    // A line taken off the bill gives its number back
    const kept = addedNumbers(lead).flatMap(({ service, actualId }) =>
      actualId === null ? [] : [{ service, actualId }],
    );
    const addedIds = [...kept, ...(newAdded.get(lead.leadId) ?? [])];
    const actualId = newIds.get(lead.leadId) ?? lead.actualId;
    const same = actualId === lead.actualId && addedIds.length === (lead.addedIds?.length ?? 0) && !newAdded.has(lead.leadId);
    return same ? lead : { ...lead, actualId, ...(addedIds.length || lead.addedIds ? { addedIds } : {}) };
  });
}

/** Moves every tattoo number the CRM gave in a branch, after its paper count was corrected. */
export function shiftActualIds(leads: readonly Lead[], branch: Branch, by: number): Lead[] {
  return leads.map((lead) => {
    if (lead.branch !== branch) return lead;
    const own = lead.service === 'Tattoo' && lead.actualId !== null ? lead.actualId + by : lead.actualId;
    const addedIds = lead.addedIds?.map((item) =>
      item.service === 'Tattoo' ? { ...item, actualId: item.actualId + by } : item,
    );
    return { ...lead, actualId: own, ...(addedIds ? { addedIds } : {}) };
  });
}

export function getDashboardStats(leads: readonly Lead[], today: IsoDate): DashboardStats {
  const count = (test: (lead: Lead) => boolean) => leads.filter(test).length;
  return {
    newLeads: count((lead) => lead.leadStatus === 'New'),
    dueToday: followUpsDueToday(leads, today).length,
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
