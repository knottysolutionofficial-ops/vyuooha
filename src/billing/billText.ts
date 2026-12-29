import { STUDIO } from '../data/studio';
import type { Bill, Lead } from '../types/lead';
import { formatRupees } from '../utils/money';
import { billTotals, toPaise, type BillTotals } from './bill';

export interface BillStatus {
  label: string;
  tone: 'good' | 'warm' | 'bad';
}

/** How the bill stands, in the words the customer sees. */
export function billStatus(
  { bookingStatus }: Pick<Lead, 'bookingStatus'>,
  { paid, balance }: Pick<BillTotals, 'paid' | 'balance'>,
): BillStatus {
  if (bookingStatus === 'Cancelled') return { label: 'Cancelled', tone: 'bad' };
  if (balance < 0) return { label: 'Refund due', tone: 'warm' };
  if (balance === 0) return { label: 'Paid', tone: 'good' };
  return { label: paid > 0 ? 'Part paid' : 'Unpaid', tone: 'warm' };
}

/** The short message that goes with the PDF on WhatsApp. */
export function billMessage(
  lead: Pick<Lead, 'customerName' | 'leadId' | 'bookingStatus'>,
  bill: Bill,
): string {
  const { total, paid, balance } = billTotals(bill);
  const start = `Hi ${lead.customerName}, `;
  if (lead.bookingStatus === 'Cancelled') {
    return `${start}your booking with ${STUDIO.name} is cancelled. Your bill ${lead.leadId} is attached.`;
  }
  const money =
    balance < 0
      ? `Total ${formatRupees(total)}, paid ${formatRupees(paid)}. We will give back ${formatRupees(-balance)}.`
      : balance === 0
        ? `Total ${formatRupees(total)}, fully paid.`
        : paid > 0
          ? `Total ${formatRupees(total)}, paid ${formatRupees(paid)}, balance ${formatRupees(balance)}.`
          : `Total ${formatRupees(total)}, to be paid.`;
  const replaces = bill.revision > 1 ? ' This replaces the bill given earlier.' : '';
  return `${start}thank you for choosing ${STUDIO.name}. Your bill ${lead.leadId} is attached. ${money}${replaces}`;
}

const SMALL = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
  'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const STEPS = [
  [1_00_00_000, 'Crore'],
  [1_00_000, 'Lakh'],
  [1_000, 'Thousand'],
  [100, 'Hundred'],
] as const;

function words(number: number): string {
  if (number < 20) return SMALL[number] ?? '';
  if (number < 100) return `${TENS[Math.floor(number / 10)]} ${words(number % 10)}`.trim();
  const [size, name] = STEPS.find(([step]) => number >= step) ?? [100, 'Hundred'];
  return `${words(Math.floor(number / size))} ${name} ${words(number % size)}`.trim();
}

/** 1300 becomes "Rupees One Thousand Three Hundred Only". */
export function amountInWords(amount: number): string {
  const all = Math.round(toPaise(amount) * 100);
  const rupees = Math.floor(all / 100);
  const paise = all % 100;
  return `Rupees ${words(rupees) || 'Zero'}${paise ? ` and ${words(paise)} Paise` : ''} Only`;
}
