import { describe, expect, it } from 'vitest';
import { createMockLeads } from '../data/mockLeads';
import { formToLead, leadToForm, validateLeadForm } from '../leads/leadForm';
import { SERVICES, SOURCES, type Lead } from '../types/lead';
import { toIsoDate } from './dates';
import { assignActualIds, countBy, formatTattooNumber, filterByBranch, getDashboardStats } from './leads';

const now = new Date(2026, 11, 25, 0, 30);
const today = toIsoDate(now);
const leads = assignActualIds(createMockLeads(now), { Coimbatore: 0, Ramanathapuram: 0 });

describe('dashboard numbers', () => {
  it('uses the local date just after midnight', () => {
    expect(today).toBe('2026-12-25');
  });

  it('matches a hand count of the fake leads', () => {
    expect(getDashboardStats(leads, today)).toEqual({
      newLeads: 5,
      dueToday: 8,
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
        lead.actualId === null ? [] : [formatTattooNumber(lead.branch, lead.actualId)],
      )
      .sort();

  const numbered = (code: string, first: number, last: number) =>
    Array.from({ length: last - first + 1 }, (_, index) => `${code}-${first + index}`);

  it('records a sitting only for removals', () => {
    const withSet = leads.filter((lead) => lead.set !== null);
    expect(new Set(withSet.map((lead) => lead.set))).toEqual(new Set(['Set 01', 'Set 02', 'Set 03']));
    expect(withSet.every((lead) => lead.service === 'Removal')).toBe(true);
  });

  it('gives an actualId and tattoo details to completed tattoos and nothing else', () => {
    for (const lead of leads) {
      expect(lead.actualId !== null).toBe(isDoneTattoo(lead));
      expect(lead.tattooDetails !== null).toBe(isDoneTattoo(lead));
    }
    expect(idsOf(leads)).toEqual([...numbered('CBE', 1, 19), ...numbered('RMD', 1, 11)].sort());
  });

  it('continues each branch from its own highest number and keeps the ones already given', () => {
    const oldNumbers = { Coimbatore: 0, Ramanathapuram: 0 };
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

  it('continues from paper, and numbers nothing in a branch whose paper count is unknown', () => {
    const fresh = createMockLeads(now);
    const ids = idsOf(assignActualIds(fresh, { Coimbatore: 1250, Ramanathapuram: null }));
    expect(ids).toEqual(numbered('CBE', 1251, 1269));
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
