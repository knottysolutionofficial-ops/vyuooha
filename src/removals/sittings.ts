import { SETS, type Lead, type RemovalSet, type Sitting } from '../types/lead';
import { billTotals, reviseBill } from '../billing/bill';

export type RemovalLead = Extract<Lead, { service: 'Removal' | 'Removal existing' }>;

export function isRemoval(lead: Lead): lead is RemovalLead {
  return lead.service === 'Removal' || lead.service === 'Removal existing';
}

/** Adds a sitting, or replaces the one already saved for that set. */
export function withSitting(sittings: readonly Sitting[], sitting: Sitting): Sitting[] {
  return [...sittings.filter((item) => item.set !== sitting.set), sitting].sort((a, b) =>
    a.set.localeCompare(b.set),
  );
}

/** The sets that can come next. A booked first set comes before any that is finished. */
export function openSets({ set, sittings }: RemovalLead): readonly RemovalSet[] {
  const last = sittings.at(-1);
  if (last) return SETS.slice(SETS.indexOf(last.set) + 1);
  return set ? SETS.slice(SETS.indexOf(set)) : SETS;
}

/** Saves the next set on the same lead, with its price as a new line on the same bill. */
export function addSitting(lead: RemovalLead, sitting: Sitting, price: number): RemovalLead {
  const changed: RemovalLead = {
    ...lead,
    set: sitting.set,
    sittings: withSitting(lead.sittings, sitting),
  };
  if (price === 0) return changed;

  const item = {
    description: `${lead.service}, ${sitting.set}`,
    date: sitting.date,
    price,
    discount: 0,
  };
  const last = lead.sittings.at(-1);
  // Earlier sets may have an agreed amount but no bill. It must not disappear from the total.
  const earlier =
    !lead.bill && last && lead.actualBudget
      ? [
          {
            description: `${lead.service}, up to ${last.set}`,
            date: last.date,
            price: lead.actualBudget,
            discount: 0,
          },
        ]
      : [];
  const bill = lead.bill ?? { items: earlier, offerPercent: 0, payments: [] };
  const next = reviseBill(lead.bill, { ...bill, items: [...bill.items, item] });
  return { ...changed, bill: next, actualBudget: billTotals(next).total };
}

/** Takes back the last set. Its price stays on the bill, because it may already be paid. */
export function removeLastSitting(lead: RemovalLead): RemovalLead {
  const sittings = lead.sittings.slice(0, -1);
  return { ...lead, sittings, set: sittings.at(-1)?.set ?? null };
}
