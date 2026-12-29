import type { Period } from '../reports/report';
import { PAYMENT_METHODS, type Lead, type Payment, type PaymentMethod } from '../types/lead';
import { amountsOf } from './bill';

/** Bills with money still to come. A cancelled booking has nothing left to collect. */
export const isUnpaid = (lead: Lead) =>
  lead.bill !== null && lead.bookingStatus !== 'Cancelled' && amountsOf(lead).balance > 0;

/** Nothing left to pay. A cancelled booking is neither paid nor due. */
export const isPaid = (lead: Lead) =>
  lead.bill !== null && lead.bookingStatus !== 'Cancelled' && amountsOf(lead).balance <= 0;

/** The work is done but not fully paid, so this money is due now. */
export const isDueNow = (lead: Lead) => isUnpaid(lead) && lead.bookingCompletedDate !== null;

/** Money due now first, the longest waiting at the top. Then booked work, nearest appointment first. */
export function toCollect(leads: readonly Lead[]): Lead[] {
  const day = (lead: Lead) => lead.bookingCompletedDate ?? lead.appointmentDate ?? '9999';
  return leads
    .filter(isUnpaid)
    .sort((a, b) => Number(isDueNow(b)) - Number(isDueNow(a)) || day(a).localeCompare(day(b)));
}

export const balanceOf = (leads: readonly Lead[]) =>
  leads.reduce((sum, lead) => sum + amountsOf(lead).balance, 0);

export interface PaymentLine {
  /** Where the payment sits on its bill, because one lead can pay twice in a day */
  key: string;
  lead: Lead;
  payment: Payment;
}

/** Every payment received in the period, latest first. Both days are included. */
export function paymentsIn(leads: readonly Lead[], { from, to }: Period): PaymentLine[] {
  return leads
    .flatMap((lead) =>
      (lead.bill?.payments ?? []).map((payment, index) => ({
        key: `${lead.leadId} ${index}`,
        lead,
        payment,
      })),
    )
    .filter(({ payment }) => payment.date >= from && payment.date <= to)
    .sort((a, b) => b.payment.date.localeCompare(a.payment.date));
}

/** What came in by each method, for checking the cash box and the bank. */
export function byMethod(lines: readonly PaymentLine[]): { method: PaymentMethod; amount: number }[] {
  return PAYMENT_METHODS.map((method) => ({
    method,
    amount: lines.reduce(
      (sum, { payment }) => sum + (payment.method === method ? payment.amount : 0),
      0,
    ),
  }));
}
