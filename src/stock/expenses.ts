import type { Branch, IsoDate, PaymentMethod } from '../types/lead';
import { costOf, tidy, type StockEntry } from './stock';

/** Money the studio spent on anything but stock and salaries. Purchases and payslips have their own
    records, so they are counted from there and never typed again. */
export interface Expense {
  id: string;
  branch: Branch;
  date: IsoDate;
  /** Rent, Electricity or any other word */
  category: string;
  /** Rupees */
  amount: number;
  paidTo: string;
  /** Empty while it is not paid */
  method: PaymentMethod | '';
  note: string;
  /** It comes back each month, so the CRM asks for the next one */
  monthly: boolean;
  by: string;
  at: string;
}

/** Only to choose from. Any other word can be typed, and is offered from then on. */
export const FIRST_CATEGORIES = [
  'Rent', 'Electricity', 'Internet and phone', 'Water', 'Tea and snacks', 'Cleaning', 'Travel', 'Advertising', 'Repairs', 'Other',
] as const;
export const PURCHASES = 'Stock purchases';

/** An expense or a purchase, as one line of the list. */
export interface Spending {
  id: string;
  date: IsoDate;
  at: string;
  category: string;
  amount: number;
  paidTo: string;
  method: PaymentMethod | '';
  note: string;
  by: string;
  /** Missing for a purchase: that is changed in Purchases */
  expense?: Expense;
}

/** Everything a branch spent in a month (2026-12), purchases too, latest first. */
export function spendingIn(
  expenses: readonly Expense[],
  entries: readonly StockEntry[],
  branch: Branch,
  month: string,
): Spending[] {
  return [
    ...expenses.map((expense) => ({ ...expense, expense })),
    ...entries
      .filter(({ kind }) => kind === 'Purchase')
      .map((entry) => ({
        id: entry.id,
        branch: entry.branch,
        date: entry.date,
        at: entry.at,
        category: PURCHASES,
        amount: costOf(entry),
        paidTo: entry.supplier ?? '',
        method: entry.method ?? ('' as const),
        note: entry.note,
        by: entry.by,
      })),
  ]
    .filter((item) => item.branch === branch && item.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at));
}

export const totalOf = (items: readonly { amount: number }[]) => tidy(items.reduce((sum, { amount }) => sum + amount, 0));

/** Highest first. */
export function byCategory(items: readonly Spending[]): { label: string; count: number }[] {
  return [...new Set(items.map(({ category }) => category))]
    .map((label) => ({ label, count: totalOf(items.filter(({ category }) => category === label)) }))
    .sort((a, b) => b.count - a.count);
}

/** Monthly expenses, such as the rent, that are not in this month yet. It asks until the latest one is
    saved without "every month". */
export function monthlyDue(expenses: readonly Expense[], branch: Branch, today: IsoDate): Expense[] {
  const latest = new Map<string, Expense>();
  for (const expense of expenses) {
    if (expense.branch !== branch) continue;
    const key = `${expense.category} ${expense.paidTo}`.toLowerCase();
    const other = latest.get(key);
    if (!other || `${other.date} ${other.at}` < `${expense.date} ${expense.at}`) latest.set(key, expense);
  }
  return [...latest.values()].filter(({ monthly, date }) => monthly && date.slice(0, 7) < today.slice(0, 7));
}
