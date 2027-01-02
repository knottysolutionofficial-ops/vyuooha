import { cleanup, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { logIn } from '../test/app';
import { addDays, toIsoDate } from '../utils/dates';
import { byCategory, monthlyDue, spendingIn, totalOf, type Expense } from './expenses';
import type { StockEntry } from './stock';

const KEY = 'vyuooha-crm-stock-v1';
const rent: Expense = {
  id: 'r', branch: 'Coimbatore', date: '2026-12-01', category: 'Rent', amount: 15000, paidTo: 'Owner', method: 'UPI',
  note: '', monthly: true, by: 'MD', at: '2026-12-01T05:00:00.000Z',
};
const purchase: StockEntry = {
  id: 'p', kind: 'Purchase', branch: 'Coimbatore', date: '2026-12-05', at: '2026-12-05T05:00:00.000Z', by: 'MD', note: '',
  supplier: 'Ink World', lines: [{ productId: 'a', quantity: 2, cost: 400 }, { productId: 'b', quantity: 1, cost: 100.5 }],
};

describe('expenses', () => {
  it('count purchases by themselves, but no other stock record', () => {
    const list = spendingIn(
      [rent, { ...rent, id: 'x', branch: 'Ramanathapuram' }, { ...rent, id: 'y', date: '2026-11-30' }],
      [purchase, { ...purchase, id: 'd', kind: 'Damaged' }], 'Coimbatore', '2026-12',
    );
    expect(list.map(({ id }) => id)).toEqual(['p', 'r']);
    expect(totalOf(list)).toBe(15500.5);
    expect(byCategory(list)).toEqual([{ label: 'Rent', count: 15000 }, { label: 'Stock purchases', count: 500.5 }]);
  });

  it('ask for a monthly one until it is added or stopped', () => {
    const due = (items: Expense[]) => monthlyDue(items, 'Coimbatore', '2027-01-10').map(({ id }) => id);
    expect(due([rent])).toEqual(['r']);
    expect(due([rent, { ...rent, id: 'jan', date: '2027-01-02' }])).toEqual([]);
    expect(due([rent, { ...rent, id: 'last', date: '2026-12-20', monthly: false }])).toEqual([]);
    expect(monthlyDue([rent], 'Coimbatore', '2026-12-31')).toEqual([]);
  });
});

const openExpenses = async (username: string) => {
  const user = await logIn(username);
  await user.click(screen.getByRole('link', { name: /^Inventory and expenses/ }));
  await user.click(screen.getByRole('link', { name: /^Expenses/ }));
  return user;
};
const figure = (label: string) =>
  within(screen.getByRole('region', { name: 'Expenses' })).getAllByText(label).find((item) => item.tagName === 'DT')?.nextSibling;

it('adds last month’s rent again, and shows salaries and income only to the manager and MD', async () => {
  const today = new Date();
  const before = toIsoDate(addDays(new Date(today.getFullYear(), today.getMonth(), 1), -1));
  localStorage.setItem(KEY, JSON.stringify({ expenses: [{ ...rent, date: before }] }));
  localStorage.setItem(
    'vyuooha-crm-attendance-v1',
    JSON.stringify({ payslips: [{ userId: 'U-3', month: toIsoDate(today).slice(0, 7), branch: 'Coimbatore', givenOn: toIsoDate(today), pay: { payable: 9000 } }] }),
  );
  const user = await openExpenses('md');
  await user.click(screen.getByRole('button', { name: /^Add Rent for / }));
  await user.click(screen.getByRole('button', { name: 'Save expense' }));
  expect(screen.queryByRole('button', { name: /^Add Rent for / })).not.toBeInTheDocument();
  expect(figure('Spent')).toHaveTextContent('₹15,000');
  expect(figure('Not paid yet')).toHaveTextContent('₹15,000');
  expect(figure('Salaries')).toHaveTextContent('₹9,000');

  cleanup();
  sessionStorage.clear();
  const admin = await openExpenses('admin1');
  expect(figure('Spent')).toHaveTextContent('₹15,000');
  for (const hidden of ['Salaries', 'Left over', 'Money received']) expect(screen.queryByText(hidden)).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^(Edit|Delete) Rent/ })).not.toBeInTheDocument();

  await admin.click(screen.getByRole('button', { name: 'Add expense' }));
  const dialog = within(screen.getByRole('dialog'));
  await admin.type(dialog.getByLabelText('What for'), 'stock purchases');
  await admin.click(dialog.getByRole('button', { name: 'Save expense' }));
  expect(dialog.getByText('Use Record purchase, so the stock goes up too')).toBeInTheDocument();
  await admin.clear(dialog.getByLabelText('What for'));
  await admin.type(dialog.getByLabelText('What for'), 'tea and snacks');
  await admin.type(dialog.getByLabelText('Amount (₹)'), '120');
  await admin.selectOptions(dialog.getByLabelText('Paid by'), 'Cash');
  await admin.click(dialog.getByRole('button', { name: 'Save expense' }));
  expect(figure('Spent')).toHaveTextContent('₹15,120');
  expect(within(screen.getByRole('table', { name: 'Expenses' })).getByText('Tea and snacks')).toBeInTheDocument();
});
