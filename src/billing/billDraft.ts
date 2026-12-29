import { parseAmount } from '../leads/leadForm';
import { serviceNamed, serviceText } from '../leads/serviceText';
import { priceOf, type PriceChoice } from '../pricing/prices';
import {
  PAYMENT_METHODS,
  type Bill,
  type IsoDate,
  type Lead,
  type Service,
} from '../types/lead';

/** What the billing page holds while someone types. Amounts stay text until they are saved. */
export interface ItemDraft {
  description: string;
  date: string;
  price: string;
  discount: string;
  /** The name is typed, because it is not one of the studio's services. */
  other?: boolean;
  /** What the calculator has for this line. Only its price is saved. */
  choice?: PriceChoice;
}
export interface PaymentDraft {
  date: string;
  amount: string;
  method: string;
}
export interface BillDraft {
  items: ItemDraft[];
  offerPercent: string;
  payments: PaymentDraft[];
}

/** The service a line is for, or none for a typed name. */
export const serviceOf = ({ description, other }: ItemDraft): Service | undefined =>
  other ? undefined : serviceNamed(description);

export const NO_CHOICE: PriceChoice = { kind: '', size: '' };
export const OTHER_SERVICE = 'Other';

/** Puts another service on a line. A price worked out for the earlier one does not count. */
export function withService(item: ItemDraft, picked: string, choice = item.choice): Partial<ItemDraft> {
  const before = serviceOf(item);
  const worked = before && choice && priceOf(before, choice)?.amount;
  const other = picked === OTHER_SERVICE;
  return {
    other,
    // A name typed earlier can be corrected instead of typed again
    description: !other ? picked : before ? '' : item.description,
    choice: NO_CHOICE,
    ...(worked && item.price === String(worked) ? { price: '' } : {}),
  };
}

const amountText = (amount: number) => (amount === 0 ? '' : String(amount));

export const newItem = (date: IsoDate): ItemDraft => ({
  description: '',
  date,
  price: '',
  discount: '',
});

export const newPayment = (date: IsoDate, balance: number): PaymentDraft => ({
  date,
  amount: balance > 0 ? String(balance) : '',
  method: 'Cash',
});

/** The saved bill, or a first one with the lead's own service on it. */
export function billToDraft(lead: Lead, today: IsoDate): BillDraft {
  if (!lead.bill) {
    return {
      items: [
        {
          description: serviceText(lead),
          date: lead.bookingCompletedDate ?? lead.appointmentDate ?? today,
          price: amountText(lead.actualBudget ?? lead.budget),
          discount: '',
        },
      ],
      offerPercent: '',
      payments: [],
    };
  }
  return {
    items: lead.bill.items.map((item) => ({
      description: item.description,
      date: item.date,
      price: String(item.price),
      discount: amountText(item.discount),
    })),
    offerPercent: amountText(lead.bill.offerPercent),
    payments: lead.bill.payments.map((payment) => ({
      date: payment.date,
      amount: String(payment.amount),
      method: payment.method,
    })),
  };
}

/** Text that is not an amount counts as 0, so the totals still work while someone types. */
export function draftToBill(draft: BillDraft): Omit<Bill, 'revision'> {
  return {
    items: draft.items.map((item) => ({
      description: item.description.trim(),
      date: item.date,
      price: parseAmount(item.price) ?? 0,
      discount: parseAmount(item.discount) ?? 0,
    })),
    offerPercent: parseAmount(draft.offerPercent) ?? 0,
    payments: draft.payments.map((payment) => ({
      date: payment.date,
      amount: parseAmount(payment.amount) ?? 0,
      method: PAYMENT_METHODS.find((method) => method === payment.method) ?? 'Cash',
    })),
  };
}

/** Errors by field, such as "items.0.price". */
export function draftErrors(draft: BillDraft, today: IsoDate): Record<string, string> {
  const errors: Record<string, string> = {};
  const badAmount = 'Enter an amount in rupees, such as 2500';

  draft.items.forEach((item, index) => {
    const price = parseAmount(item.price);
    const discount = item.discount ? parseAmount(item.discount) : 0;
    if (!item.description.trim()) errors[`items.${index}.description`] =
        item.other ? 'Enter the name' : 'Choose the service';
    if (!item.date) errors[`items.${index}.date`] = 'Choose the date';
    if (price === null) errors[`items.${index}.price`] = badAmount;
    if (discount === null) errors[`items.${index}.discount`] = badAmount;
    else if (price !== null && discount > price) {
      errors[`items.${index}.discount`] = 'The discount is more than the price';
    }
  });
  if (draft.offerPercent) {
    const percent = parseAmount(draft.offerPercent);
    if (percent === null || percent > 100) errors.offerPercent = 'Enter a number from 0 to 100';
  }
  draft.payments.forEach((payment, index) => {
    if (!parseAmount(payment.amount)) errors[`payments.${index}.amount`] = badAmount;
    if (!payment.date) errors[`payments.${index}.date`] = 'Choose the date';
    else if (payment.date > today) {
      errors[`payments.${index}.date`] = 'This cannot be in the future';
    }
  });
  return errors;
}
