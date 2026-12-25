import { serviceText } from '../leads/serviceText';
import type { Bill, Lead, Payment } from '../types/lead';

export interface BillTotals {
  price: number;
  discount: number;
  /** After the discounts */
  actual: number;
  /** What the redeem offer takes off */
  offer: number;
  total: number;
  paid: number;
  /** Still to pay. Negative when the customer has paid too much. */
  balance: number;
}

export const toPaise = (amount: number) => Math.round(amount * 100) / 100;

export function billTotals({ items, offerPercent, payments }: Omit<Bill, 'revision'>): BillTotals {
  const sum = (amounts: number[]) => toPaise(amounts.reduce((total, amount) => total + amount, 0));
  const price = sum(items.map((item) => item.price));
  const discount = sum(items.map((item) => item.discount));
  const actual = toPaise(price - discount);
  const offer = Math.round((actual * offerPercent) / 100);
  const total = toPaise(actual - offer);
  const paid = sum(payments.map((payment) => payment.amount));
  return { price, discount, actual, offer, total, paid, balance: toPaise(total - paid) };
}

/** The bill to save in place of `before`. A new total after a payment makes the earlier bill invalid. */
export function reviseBill(before: Bill | null, next: Omit<Bill, 'revision'>): Bill {
  if (!before) return { ...next, revision: 1 };
  const changed = billTotals(before).total !== billTotals(next).total;
  const given = before.payments.length > 0;
  return { ...next, revision: before.revision + (changed && given ? 1 : 0) };
}

/** What a lead costs, and what is paid and left. Without a bill it is the agreed amount, unpaid. */
export function amountsOf(lead: Pick<Lead, 'bill' | 'actualBudget' | 'budget'>) {
  if (lead.bill) return billTotals(lead.bill);
  const total = lead.actualBudget ?? lead.budget;
  return { total, paid: 0, balance: total };
}

/** Adds a payment to the lead's bill. The first payment starts the bill with the agreed amount. */
export function withPayment(lead: Lead, payment: Payment): Bill {
  const bill = lead.bill ?? {
    items: [
      {
        description: serviceText(lead),
        date: lead.bookingCompletedDate ?? lead.appointmentDate ?? payment.date,
        price: amountsOf(lead).total,
        discount: 0,
      },
    ],
    offerPercent: 0,
    payments: [],
  };
  return reviseBill(lead.bill, { ...bill, payments: [...bill.payments, payment] });
}

/** Money received, whichever lead it came from. Both days are included. */
export function receivedBetween(leads: readonly Lead[], from: string, to: string): number {
  return leads
    .flatMap((lead) => lead.bill?.payments ?? [])
    .filter(({ date }) => date >= from && date <= to)
    .reduce((sum, { amount }) => sum + amount, 0);
}

export const receivedFrom = (leads: readonly Lead[]) =>
  leads.reduce((sum, lead) => sum + (lead.bill ? billTotals(lead.bill).paid : 0), 0);
