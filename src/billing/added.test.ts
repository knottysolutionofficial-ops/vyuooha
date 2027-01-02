import { describe, expect, it } from 'vitest';
import { createMockLeads } from '../data/mockLeads';
import { formToLead, leadToForm } from '../leads/leadForm';
import type { Bill, Lead } from '../types/lead';
import { assignActualIds, NO_OLD_NUMBERS as none, shiftActualIds } from '../utils/leads';
import { addedNumbers, worksOf } from './added';
import { billTotals } from './bill';

const leads = assignActualIds(createMockLeads(new Date(2026, 11, 25)), none);
const done = (service: string) => {
  const lead = leads.find(
    (item) => item.service === service && item.branch === 'Coimbatore' && item.bookingStatus === 'Completed',
  );
  if (!lead) throw new Error(`No completed ${service}`);
  return lead;
};
const billOf = (...lines: [string, number][]): Bill => ({
  items: lines.map(([description, price]) => ({ description, price, date: '2026-12-20', discount: 0 })),
  offerPercent: 10,
  payments: [{ date: '2026-12-20', amount: 999, method: 'Cash' }],
  revision: 1,
});
const put = (lead: Lead, all = leads) => all.map((item) => (item.leadId === lead.leadId ? lead : item));
const find = (all: readonly Lead[], { leadId }: Lead) => all.find((lead) => lead.leadId === leadId) as Lead;
const highest = (service: string) =>
  Math.max(
    ...leads
      .filter((lead) => lead.service === service && lead.branch === 'Coimbatore')
      .map((lead) => lead.actualId ?? 0),
  );

describe('services added on a bill', () => {
  const tattoo = done('Tattoo');
  const bill = billOf(['Tattoo', 2000], ['Piercing', 1000], ['Aftercare cream', 300], ['Piercing', 700]);

  it('get the next numbers of their service, which stay when anything else changes', () => {
    const after = assignActualIds(put({ ...tattoo, bill }), none);
    const saved = find(after, tattoo);
    const next = highest('Piercing') + 1;
    expect(saved.actualId).toBe(tattoo.actualId);
    expect(addedNumbers(saved)).toEqual([
      { service: 'Piercing', actualId: next },
      { service: 'Piercing', actualId: next + 1 },
    ]);
    expect(assignActualIds(after, none)).toEqual(after);
    expect(formToLead(leadToForm(saved), saved.leadId, saved, saved.lastUpdated).addedIds).toEqual(saved.addedIds);

    // The next piercing does not get a number that is taken
    const other = { ...done('Piercing'), actualId: null };
    expect(find(assignActualIds(put(other, after), none), other).actualId).toBe(next + 2);
  });

  it('wait for the booking to be completed, and give the number back when taken off', () => {
    const open: Lead = { ...tattoo, bill, bookingStatus: 'Advance Received' };
    expect(addedNumbers(find(assignActualIds(put(open), none), tattoo))[0]?.actualId).toBeNull();
    const numbered = find(assignActualIds(put({ ...tattoo, bill }), none), tattoo);
    const without = { ...numbered, bill: billOf(['Tattoo', 2000]) };
    expect(find(assignActualIds(put(without), none), tattoo).addedIds).toEqual([]);
  });

  it('count a removal once, however many sets are on the bill', () => {
    const sets = billOf(['Removal, Set 01', 500], ['Removal, Set 02', 500], ['Removal, Set 03', 500]);
    expect(addedNumbers({ ...done('Removal'), bill: sets })).toEqual([]);
    const onTattoo = billOf(['Tattoo', 500], ['Removal', 500], ['Removal', 500]);
    expect(addedNumbers({ ...tattoo, bill: onTattoo })).toHaveLength(1);
  });

  it('move with the start number of their own service', () => {
    const piercing = { ...done('Piercing'), bill: billOf(['Piercing', 500], ['Tattoo', 1500]) };
    const saved = find(assignActualIds(put(piercing), none), piercing);
    const [before] = addedNumbers(saved);
    const [after] = addedNumbers(shiftActualIds([saved], { branch: 'Coimbatore', service: 'Tattoo' }, 100)[0] as Lead);
    expect(after?.actualId).toBe(Number(before?.actualId) + 100);
    expect(shiftActualIds([saved], { branch: 'Coimbatore', service: 'Removal' }, 100)).toEqual([saved]);
  });

  it('share the money by price without changing the sums', () => {
    const lead = { ...tattoo, bill, actualBudget: billTotals(bill).total };
    const works = worksOf([lead]);
    expect(works.map((work) => [work.service, work.actualBudget])).toEqual([
      ['Tattoo', 2070], ['Piercing', 900], ['Piercing', 630],
    ]);
    const paid = works.reduce((sum, work) => sum + (work.bill ? billTotals(work.bill).paid : 0), 0);
    expect(paid).toBeCloseTo(999);
  });
});
