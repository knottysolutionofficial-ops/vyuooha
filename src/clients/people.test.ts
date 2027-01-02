import { describe, expect, it } from 'vitest';
import { createMockLeads } from '../data/mockLeads';
import { isClient } from '../leads/workflow';
import { addSitting, isRemoval, openSets, removeLastSitting } from '../removals/sittings';
import { settle } from '../leads/workflow';
import type { Lead } from '../types/lead';
import { groupPeople, isNumber, matchesSearch, visitDates } from './people';

const leads = createMockLeads(new Date(2026, 11, 25));
const sample = leads.find((lead) => lead.service === 'Tattoo' && lead.leadStatus === 'Completed');
if (!sample) throw new Error('No completed tattoo');
const visit = (leadId: string, mobile: string, aadhaarNumber = '', changes: Partial<Lead> = {}) =>
  ({ ...sample, leadId, mobile, aadhaarNumber, ...changes }) as Lead;
const ids = (list: Lead[]) => groupPeople(list).map((p) => p.leads.map((l) => l.leadId).sort());
const [A, B] = ['234567890123', '345678901234'];

describe('customers', () => {
  it('joins leads by mobile, and by Aadhaar when the mobile changed', () => {
    expect(ids([visit('1', 'x'), visit('2', 'x', A), visit('3', 'y', A), visit('4', 'z')])).toEqual([
      ['1', '2', '3'],
      ['4'],
    ]);
  });

  it('keeps two Aadhaar numbers on one family mobile apart', () => {
    expect(ids([visit('1', 'x', A), visit('2', 'x', B)])).toEqual([['1'], ['2']]);
  });

  it('counts days, not services', () => {
    const on = (id: string, day: string) =>
      visit(id, 'x', '', { bookingCompletedDate: day, bill: null });
    expect(visitDates([on('1', '2026-12-01'), on('2', '2026-12-01'), on('3', '2026-12-09')])).toEqual([
      '2026-12-09',
      '2026-12-01',
    ]);
  });

  it('finds by mobile or the whole Aadhaar number, never part of it', () => {
    const lead = visit('1', '90000 12345', A);
    expect(matchesSearch(lead, '+91 90000 12345')).toBe(true);
    expect(matchesSearch(lead, '2345 6789 0123')).toBe(true);
    expect(matchesSearch(lead, '6789 0123')).toBe(false);
  });

  it('is a client only once uploaded and shared, or when no post is wanted', () => {
    const with_ = (changes: Partial<Lead>) => isClient(visit('1', 'x', '', changes));
    expect(with_({ clientPostShared: true, postUploaded: false, postStatus: 'With Face' })).toBe(false);
    expect(with_({ clientPostShared: false, postUploaded: true })).toBe(false);
    expect(with_({ clientPostShared: true, postUploaded: true, postStatus: 'With Face' })).toBe(true);
    expect(with_({ clientPostShared: false, postUploaded: false, postStatus: "Don't Post" })).toBe(true);
    expect(with_({ clientPostShared: true, postUploaded: true, bookingStatus: 'Advance Received' })).toBe(false);
  });
});

describe('removal sets', () => {
  it('adds the next set to the same lead and its bill, and can take it back', () => {
    const lead = leads.filter(isRemoval).find((item) => item.set === 'Set 03');
    if (!lead?.bill) throw new Error('No removal with three sets');
    expect(lead.sittings.map((sitting) => sitting.set)).toEqual(['Set 01', 'Set 02', 'Set 03']);
    expect(openSets(lead)[0]).toBe('Set 04');
    const next = addSitting(lead, { set: 'Set 04', date: '2026-12-25', artist: '' }, 2000);
    expect(next).toMatchObject({ leadId: lead.leadId, set: 'Set 04' });
    expect(next.sittings).toHaveLength(4);
    expect(settle(next).actualBudget).toBe((lead.actualBudget ?? 0) + 2000);
    expect(next.bill?.revision).toBe(2);
    expect(removeLastSitting(next)).toMatchObject({ set: 'Set 03', sittings: lead.sittings });
  });

  it('keeps the agreed amount of earlier sets when the first bill is made', () => {
    const lead = leads.filter(isRemoval).find((item) => item.set === 'Set 03');
    if (!lead) throw new Error('No removal with three sets');
    const next = addSitting(
      { ...lead, bill: null, actualBudget: 5000 },
      { set: 'Set 04', date: '2026-12-25', artist: '' },
      2000,
    );
    expect(settle(next).actualBudget).toBe(7000);
  });
});

it('knows a typed number from a name or a lead ID, so it stays out of the address', () => {
  expect(['234', '2345 6789 0123', '+91 90000-12345'].map(isNumber)).toEqual([true, true, true]);
  expect(['', 'Vimal', 'CBE-TAT-0034', '-'].map(isNumber)).toEqual([false, false, false, false]);
});
