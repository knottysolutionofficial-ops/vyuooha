import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { openDashboard } from '../test/app';
import type { Lead } from '../types/lead';
import { targetProgress } from './target';

const paid = (...payments: [string, number][]) =>
  [{ bill: { payments: payments.map(([date, amount]) => ({ date, amount, method: 'UPI' })) } }] as unknown as Lead[];
const december = { annual: 12_00_000, startMonth: 12 };

describe('the sales target', () => {
  it('adds what was missed to the next month, and takes off what was extra', () => {
    expect(targetProgress(paid(['2026-12-10', 60_000], ['2027-01-02', 30_000]), december, '2027-01-02')).toMatchObject({
      monthTarget: 1_40_000, monthDone: 30_000, carried: 40_000, yearDone: 90_000, yearTarget: 12_00_000,
    });
    expect(targetProgress(paid(['2026-12-10', 1_30_000]), december, '2027-01-02')).toMatchObject({ monthTarget: 70_000, carried: -30_000 });
    expect(targetProgress(paid(['2026-12-10', 5_00_000]), december, '2027-01-02').monthTarget).toBe(0);
  });

  it('asks for all that is left in the last month, then starts again', () => {
    const leads = paid(['2027-02-10', 9_00_000], ['2027-12-01', 50_000]);
    expect(targetProgress(leads, december, '2027-11-30')).toMatchObject({ monthTarget: 3_00_000, yearLeft: 3_00_000 });
    expect(targetProgress(leads, december, '2027-12-01')).toMatchObject({ monthTarget: 1_00_000, carried: 0, yearDone: 50_000 });
  });

  it('leaves out the months before "Count from", with their payments, in that year only', () => {
    const april = { annual: 12_00_000, startMonth: 4, countFrom: '2027-01' };
    const leads = paid(['2026-12-31', 70_000], ['2027-01-02', 40_000]);
    expect(targetProgress(leads, april, '2027-01-20')).toMatchObject({
      countStart: '2027-01-01', monthsCounted: 3, yearTarget: 3_00_000, monthTarget: 1_00_000, carried: 0, yearDone: 40_000,
    });
    expect(targetProgress(leads, april, '2027-02-01')).toMatchObject({ monthTarget: 1_60_000, carried: 60_000 });
    expect(targetProgress(leads, april, '2027-04-01')).toMatchObject({ monthsCounted: 12, yearTarget: 12_00_000, monthTarget: 1_00_000, carried: 0 });
  });
});

it('starts a new target from this month, and can count from the start of its year', async () => {
  const user = await openDashboard();
  await user.click(screen.getByRole('button', { name: 'Set target' }));
  // A year that started 11 months ago
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const name = (date: Date) => date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  await user.type(screen.getByLabelText('Annual target (₹)'), '1200000000');
  await user.selectOptions(screen.getByLabelText('Year starts in'), name(start).split(' ')[0] ?? '');
  expect(screen.getByLabelText('Count from')).toHaveValue(name(now));
  await user.click(screen.getByRole('button', { name: 'Save target' }));
  const month = () => within(screen.getByRole('region', { name: /^This month/ }));
  expect(month().getByText('₹10,00,00,000')).toBeInTheDocument();
  expect(screen.getByText(/^For 1 of the 12 months/)).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Change target' }));
  await user.selectOptions(screen.getByLabelText('Count from'), name(start));
  await user.click(screen.getByRole('button', { name: 'Save target' }));
  expect(month().getByText(/^Includes .* missed in earlier months$/)).toBeInTheDocument();
  expect(screen.queryByText(/of the 12 months/)).not.toBeInTheDocument();
});
