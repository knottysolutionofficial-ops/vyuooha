import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { byMethod, isDueNow, paymentsIn, toCollect } from '../billing/ledger';
import { createMockLeads } from '../data/mockLeads';
import type { Lead } from '../types/lead';
import { openDashboard } from '../test/app';

const [sample] = createMockLeads(new Date(2026, 11, 26));
const lead = (leadId: string, paid: number, changes: Partial<Lead> = {}) =>
  ({
    ...sample,
    leadId,
    bookingStatus: 'Advance Received',
    bookingCompletedDate: null,
    appointmentDate: null,
    bill: {
      items: [{ description: 'Tattoo', date: '2026-12-20', price: 1000, discount: 0 }],
      offerPercent: 0,
      payments: [
        { date: '2026-12-10', amount: paid - 100, method: 'UPI' },
        { date: '2026-12-26', amount: 100, method: 'Cash' },
      ],
      revision: 1,
    },
    ...changes,
  }) as Lead;

describe('the ledger', () => {
  it('collects finished work first, and nothing from paid or cancelled bills', () => {
    const leads = [
      lead('soon', 400, { appointmentDate: '2026-12-28' }),
      lead('paid', 1000),
      lead('done', 400, { bookingCompletedDate: '2026-12-24' }),
      lead('cancelled', 400, { bookingStatus: 'Cancelled' }),
      lead('waiting longer', 400, { bookingCompletedDate: '2026-12-01' }),
    ];
    expect(toCollect(leads).map(({ leadId }) => leadId)).toEqual(['waiting longer', 'done', 'soon']);
    expect(leads.filter(isDueNow)).toHaveLength(2);
  });

  it('adds up payments by the day they came, by method', () => {
    const lines = paymentsIn([lead('a', 400), lead('b', 600)], { from: '2026-12-26', to: '2026-12-26' });
    expect(lines).toHaveLength(2);
    expect(byMethod(lines).filter(({ amount }) => amount > 0)).toEqual([{ method: 'Cash', amount: 200 }]);
  });
});

describe('the Billing page', () => {
  it('takes a payment from the list, then shows it under Payments', async () => {
    const user = await openDashboard();
    await user.click(
      within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: /^Billing/ }),
    );
    expect(screen.getByRole('link', { name: 'To collect 6' })).toHaveAttribute('aria-current', 'page');
    const take = screen.getAllByRole('link', { name: /^Take payment/ })[0] as HTMLElement;
    const name = (take.getAttribute('aria-label') ?? '').replace('Take payment: ', '');
    await user.click(take);
    await user.click(screen.getByRole('button', { name: 'Add payment' }));
    await user.click(screen.getByRole('button', { name: 'Save bill' }));
    await user.click(screen.getByRole('link', { name: 'Back' }));
    expect(screen.getByRole('link', { name: 'To collect 5' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Payments' }));
    await user.click(screen.getByRole('button', { name: 'Today' }));
    const table = within(screen.getByRole('table', { name: 'Payments' }));
    expect(table.getByRole('link', { name })).toBeInTheDocument();
  });
});
