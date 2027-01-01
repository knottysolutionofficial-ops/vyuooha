import { serviceNamed } from '../leads/serviceText';
import { artistOf } from '../leads/workflow';
import type { BillItem, Lead, Service } from '../types/lead';
import { billTotals, toPaise } from './bill';

export interface AddedService {
  service: Service;
  item: BillItem;
}

/** The services added on the bill that count as work of their own. The first line is the lead's own
    service. A removal counts once, so its further sets are left out, and so are names typed by hand. */
export function addedServices(lead: Pick<Lead, 'service' | 'bill'>): AddedService[] {
  let removalCounted = lead.service === 'Removal';
  return (lead.bill?.items.slice(1) ?? []).flatMap((item) => {
    const service = serviceNamed(item.description);
    if (!service || (service === 'Removal' && removalCounted)) return [];
    if (service === 'Removal') removalCounted = true;
    return [{ service, item }];
  });
}

/** Whether the lead is for this service, or has it added on its bill. */
export const hasService = (lead: Pick<Lead, 'service' | 'bill'>, service: string) =>
  lead.service === service || addedServices(lead).some((added) => added.service === service);

/** The number of each added service, in the order of addedServices. Null until it is given. */
export function addedNumbers(lead: Pick<Lead, 'service' | 'bill' | 'addedIds'>) {
  const left = [...(lead.addedIds ?? [])];
  return addedServices(lead).map(({ service }) => {
    const at = left.findIndex((item) => item.service === service);
    return { service, actualId: at < 0 ? null : (left.splice(at, 1)[0]?.actualId ?? null) };
  });
}

/** Every work on its own, for counting by service: the lead's, then each service added on its bill.
    The total and the payments are shared out by price, so the sums stay the same. */
export function worksOf(leads: readonly Lead[]): Lead[] {
  return leads.flatMap((lead) => {
    const { bill } = lead;
    const added = addedServices(lead);
    if (!bill || added.length === 0) return [lead];
    const { actual, total } = billTotals(bill);
    const numbers = addedNumbers(lead);

    let ownTotal = total;
    const ownPayments = bill.payments.map((payment) => ({ ...payment }));
    const works = added.map(({ service, item }, index) => {
      const share = actual > 0 ? (item.price - item.discount) / actual : 0;
      const amount = toPaise(total * share);
      ownTotal = toPaise(ownTotal - amount);
      const payments = bill.payments.map((payment, at) => {
        const part = toPaise(payment.amount * share);
        const own = ownPayments[at];
        if (own) own.amount = toPaise(own.amount - part);
        return { ...payment, amount: part };
      });
      return {
        ...lead,
        service,
        set: null,
        sittings: [],
        tattooDetails: null,
        artist: artistOf(lead),
        actualId: numbers[index]?.actualId ?? null,
        addedIds: [],
        actualBudget: amount,
        bill: { ...bill, items: [item], payments },
      } as Lead;
    });
    const items = bill.items.filter((item) => !added.some((other) => other.item === item));
    return [
      { ...lead, addedIds: [], actualBudget: ownTotal, bill: { ...bill, items, payments: ownPayments } },
      ...works,
    ];
  });
}
