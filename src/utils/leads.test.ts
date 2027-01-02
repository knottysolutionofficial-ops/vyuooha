import { describe, expect, it } from 'vitest';
import { createMockLeads } from '../data/mockLeads';
import { formToLead, leadToForm, validateLeadForm } from '../leads/leadForm';
import { addSitting, isRemoval } from '../removals/sittings';
import { BRANCHES, SERVICES, SOURCES, type Lead } from '../types/lead';
import { toIsoDate } from './dates';
import { assignActualIds, countBy, filterByBranch, getDashboardStats, NO_OLD_NUMBERS, withBranchIds } from './leads';

const now = new Date(2026, 11, 25, 0, 30);
const today = toIsoDate(now);
const leads = assignActualIds(createMockLeads(now), NO_OLD_NUMBERS);

describe('lead IDs', () => {
  it('counts each service on its own in each branch, and changes older IDs once', () => {
    const old = (leadId: string, service: string, branch = 'Coimbatore') =>
      ({ ...leads[0], leadId, service, branch }) as Lead;
    const once = withBranchIds([
      old('LD-0001', 'Tattoo'),
      old('LD-0002', 'Removal'),
      old('TAT-0003', 'Tattoo', 'Ramanathapuram'),
      old('TAT-0004', 'Tattoo'),
      old('CBE-TAT-0007', 'Tattoo'),
    ]);
    expect(once.map(({ leadId }) => leadId)).toEqual([
      'CBE-TAT-0008', 'CBE-REM-0001', 'RMD-TAT-0001', 'CBE-TAT-0009', 'CBE-TAT-0007',
    ]);
    expect(withBranchIds(once)).toEqual(once);
    expect(new Set(leads.map(({ leadId }) => leadId)).size).toBe(leads.length);
  });
});

describe('dashboard numbers', () => {
  it('uses the local date just after midnight', () => {
    expect(today).toBe('2026-12-25');
  });

  it('matches a hand count of the fake leads', () => {
    expect(getDashboardStats(leads, today)).toEqual({
      newLeads: 5,
      dueToday: 7,
      overdue: 5,
      postsDueToday: 2,
      booked: 6,
      appointmentsDue: 1,
      appointmentsMissed: 0,
      balancesDue: 0,
      postsLate: 0,
      postsToDo: 7,
      postPending: 8,
      completed: 50,
    });
  });

  it('splits every number between the two branches', () => {
    const all = getDashboardStats(leads, today);
    const cbe = getDashboardStats(filterByBranch(leads, 'Coimbatore'), today);
    const rmd = getDashboardStats(filterByBranch(leads, 'Ramanathapuram'), today);
    for (const key of Object.keys(all) as (keyof typeof all)[]) {
      expect(cbe[key] + rmd[key]).toBe(all[key]);
    }
    expect(cbe.dueToday).toBeGreaterThan(0);
    expect(rmd.dueToday).toBeGreaterThan(0);
  });

  it('counts each lead once in both charts', () => {
    const sum = (items: { count: number }[]) => items.reduce((total, item) => total + item.count, 0);
    expect(sum(countBy(leads, SOURCES, (lead) => lead.source))).toBe(leads.length);
    expect(sum(countBy(leads, SERVICES, (lead) => lead.service))).toBe(leads.length);
  });

  it('never dates a follow-up or completion before the lead, or a completion in the future', () => {
    for (const lead of leads) {
      if (lead.followUpDate) expect(lead.followUpDate >= lead.date).toBe(true);
      if (lead.bookingCompletedDate) {
        expect(lead.bookingCompletedDate >= lead.date && lead.bookingCompletedDate <= today).toBe(true);
      }
    }
  });
});

describe('business rules', () => {
  const isDoneTattoo = (lead: Lead) => lead.service === 'Tattoo' && lead.bookingStatus === 'Completed';
  const idsOf = (items: readonly Lead[]) =>
    items
      .flatMap((lead) =>
        lead.service !== 'Tattoo' || lead.actualId === null ? [] : [`${lead.branch === 'Coimbatore' ? 'CBE' : 'RMD'}-${lead.actualId}`],
      )
      .sort();

  const numbered = (code: string, first: number, last: number) =>
    Array.from({ length: last - first + 1 }, (_, index) => `${code}-${first + index}`);

  it('records a sitting only for removals', () => {
    const withSet = leads.filter((lead) => lead.set !== null);
    expect(new Set(withSet.map((lead) => lead.set))).toEqual(new Set(['Set 01', 'Set 02', 'Set 03']));
    expect(withSet.every((lead) => lead.service === 'Removal')).toBe(true);
  });

  it('gives an actualId to all completed work, and tattoo details only to tattoos', () => {
    for (const lead of leads) {
      expect(lead.actualId !== null).toBe(lead.bookingStatus === 'Completed');
      expect(lead.tattooDetails !== null).toBe(isDoneTattoo(lead));
    }
    expect(idsOf(leads)).toEqual([...numbered('CBE', 1, 19), ...numbered('RMD', 1, 11)].sort());
  });

  it('continues each branch from its own highest number and keeps the ones already given', () => {
    const oldNumbers = NO_OLD_NUMBERS;
    const booked = leads.find(
      (lead) =>
        lead.service === 'Tattoo' &&
        lead.leadStatus === 'Appointment Booked' &&
        lead.branch === 'Ramanathapuram',
    );
    if (!booked) throw new Error('No booked Ramnad tattoo in the fake leads');
    const before = leads.map((lead): Lead => {
      if (lead.leadId === booked.leadId) {
        return { ...lead, bookingStatus: 'Completed', bookingCompletedDate: today };
      }
      return lead.service === 'Tattoo' && lead.branch === 'Ramanathapuram' && lead.actualId === 11
        ? { ...lead, actualId: 50 }
        : lead;
    });
    const after = assignActualIds(before, oldNumbers);
    expect(after.find((lead) => lead.leadId === booked.leadId)?.actualId).toBe(51);
    expect(idsOf(after)).toEqual(
      [...numbered('CBE', 1, 19), ...numbered('RMD', 1, 10), 'RMD-50', 'RMD-51'].sort(),
    );
    expect(assignActualIds(after, oldNumbers)).toEqual(after);
  });

  it('counts each service from 1 in each branch', () => {
    const numbered = assignActualIds(createMockLeads(now), NO_OLD_NUMBERS);
    for (const service of SERVICES) {
      for (const branch of BRANCHES) {
        const done = numbered.filter(
          (lead) =>
            lead.service === service && lead.branch === branch && lead.bookingStatus === 'Completed',
        );
        expect(done.map((lead) => lead.actualId).sort((a, b) => Number(a) - Number(b))).toEqual(
          done.map((_, index) => index + 1),
        );
      }
    }
  });

  it('counts a removal once, however many sets are added', () => {
    const oldNumbers = NO_OLD_NUMBERS;
    const removal = leads.filter(isRemoval).find((lead) => lead.bookingStatus === 'Completed');
    if (!removal) throw new Error('No completed removal in the fake leads');
    const added = ['Set 08', 'Set 09'] as const;
    const more = added.reduce(
      (lead, set) => addSitting(lead, { set, date: today, artist: lead.artist }, 0),
      removal,
    );
    const after = assignActualIds(
      leads.map((lead) => (lead.leadId === removal.leadId ? more : lead)),
      oldNumbers,
    );
    expect(more.sittings.length).toBe(removal.sittings.length + 2);
    expect(after.map((lead) => lead.actualId)).toEqual(leads.map((lead) => lead.actualId));
  });

  it('continues each service from its own paper count, and from 1 without one', () => {
    const fresh = createMockLeads(now);
    const after = assignActualIds(fresh, { Coimbatore: { Tattoo: 1250, Piercing: 400 }, Ramanathapuram: {} });
    const ids = idsOf(after);
    const lowest = (service: string) =>
      Math.min(...after.flatMap((lead) => (lead.branch === 'Coimbatore' && lead.service === service && lead.actualId ? [lead.actualId] : [])));
    expect([lowest('Piercing'), lowest('Removal')]).toEqual([401, 1]);
    expect(ids).toEqual([...numbered('CBE', 1251, 1269), ...numbered('RMD', 1, 11)].sort());
  });

  it('plans posts only for completed work, on or after the completion date', () => {
    for (const lead of leads) {
      if (!lead.igFbPostDate) {
        expect(lead.clientPostShared).toBe(false);
        continue;
      }
      expect(lead.bookingStatus).toBe('Completed');
      expect(lead.igFbPostDate >= (lead.bookingCompletedDate ?? '9999')).toBe(true);
    }
  });
});

describe('lead form values', () => {
  it('opens and saves every fake lead without changing it', () => {
    for (const lead of leads) {
      const values = leadToForm(lead);
      expect(validateLeadForm(values, today, lead.bill)).toEqual({});
      expect(formToLead(values, lead.leadId, lead, lead.lastUpdated)).toEqual(lead);
    }
  });
});
