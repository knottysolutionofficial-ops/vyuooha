import { describe, expect, it } from 'vitest';
import { createMockLeads } from '../data/mockLeads';
import type { Bill, Lead } from '../types/lead';
import { DEFAULT_TARGET, targetProgress } from '../target/target';
import { billTotals, reviseBill } from './bill';

const item = (price: number, discount = 0) => ({
  description: 'Tattoo',
  date: '2026-12-01',
  price,
  discount,
});
const pay = (amount: number, date: string) => ({ amount, date, method: 'UPI' as const });
const bill = (changes: Partial<Bill>): Bill => ({
  items: [item(5000, 500)],
  offerPercent: 10,
  payments: [],
  revision: 1,
  ...changes,
});

describe('bills', () => {
  it('takes off the discount, then the redeem offer', () => {
    expect(billTotals(bill({ payments: [pay(1000, '2026-12-01')] }))).toEqual({
      price: 5000,
      discount: 500,
      actual: 4500,
      offer: 450,
      total: 4050,
      paid: 1000,
      balance: 3050,
    });
  });

  it('raises the offer with the price, and replaces a bill that was already paid on', () => {
    const paid = bill({ payments: [pay(4050, '2026-12-01')] });
    const more = reviseBill(paid, { ...paid, items: [...paid.items, item(3000)] });
    expect(billTotals(more)).toMatchObject({ actual: 7500, offer: 750, total: 6750, balance: 2700 });
    expect(more.revision).toBe(2);
    // Taking a payment changes nothing about the bill itself
    expect(reviseBill(more, { ...more, payments: [] }).revision).toBe(2);
    // Nothing was given yet, so there is nothing to replace
    expect(reviseBill(bill({}), bill({ items: [item(1)] })).revision).toBe(1);
  });
});

describe('sales target', () => {
  const [sample] = createMockLeads(new Date(2026, 11, 25));
  const paid = (...payments: Bill['payments']) => [{ ...sample, bill: bill({ payments }) } as Lead];

  const fromApril = { ...DEFAULT_TARGET, startMonth: 4 };

  it('starts fresh in December, then carries what December missed', () => {
    expect(targetProgress([], DEFAULT_TARGET, '2026-12-25')).toMatchObject({
      yearStart: '2026-12-01',
      carried: 0,
      monthTarget: 3_83_333,
    });
    expect(targetProgress([], DEFAULT_TARGET, '2027-01-10')).toMatchObject({
      carried: 3_83_333,
      monthTarget: 7_66_667,
    });
  });

  it('adds what a month missed to the next one', () => {
    const april = targetProgress(paid(pay(1_00_000, '2026-04-10')), fromApril, '2026-04-30');
    expect(april).toMatchObject({ monthTarget: 3_83_333, carried: 0, monthDone: 1_00_000 });
    const may = targetProgress(paid(pay(1_00_000, '2026-04-10')), fromApril, '2026-05-01');
    expect(may).toMatchObject({ carried: 2_83_333, monthTarget: 6_66_667, monthDone: 0 });
  });

  it('asks for exactly the rest of the year in the last month', () => {
    const leads = paid(pay(6_00_000, '2026-12-05'), pay(50_000, '2027-03-02'));
    const settings = { ...fromApril, earlier: { year: 2026, amount: 20_00_000 } };
    expect(targetProgress(leads, settings, '2027-03-15')).toMatchObject({
      yearDone: 26_50_000,
      yearLeft: 19_50_000,
      monthTarget: 20_00_000,
      monthLeft: 19_50_000,
    });
    // A new year starts again, without the earlier sales
    expect(targetProgress(leads, settings, '2027-04-01')).toMatchObject({
      yearDone: 0,
      monthTarget: 3_83_333,
    });
  });
});
