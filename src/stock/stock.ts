import { worksOf } from '../billing/added';
import { artistOf } from '../leads/workflow';
import { isRemoval } from '../removals/sittings';
import type { Branch, IsoDate, Lead, PaymentMethod, Service } from '../types/lead';
import { addDays, toIsoDate } from '../utils/dates';

export const USED_BY = ['Artists', 'Office', 'Clients'] as const;
export type UsedBy = (typeof USED_BY)[number];

/** One thing the studio keeps. Every size or colour is a product of its own, because each can run out. */
export interface Product {
  id: string;
  name: string;
  /** 3RS, Black or Big. Empty when there is only one kind */
  size: string;
  /** The studio's own code. Without one a code is made from the name. See skuOf */
  sku?: string;
  category: string;
  /** What is counted: piece, bottle, roll */
  unit: string;
  /** How many units a full box has, when it is bought by the box */
  packSize: number | null;
  usedBy: UsedBy;
  /** Machines and scissors stay after a work, so they are never taken off for one */
  reusable: boolean;
  /** At this number or below it is time to buy. 0 warns only when nothing is left */
  lowAt: number;
  /** A small picture as a data address */
  image: string | null;
  /** False for what the studio no longer buys. Its record stays */
  active: boolean;
}

export interface StockLine {
  productId: string;
  /** In units. More than 0 comes in, less than 0 goes out */
  quantity: number;
  /** Rupees for the whole line of a purchase */
  cost?: number;
  /** Given to the customer as the free aftercare kit. It is never on the bill */
  kit?: true;
}

export type EntryKind = 'Purchase' | 'Work' | 'Taken' | 'Damaged' | 'Count' | 'Transfer';

/** One change of the stock. The stock is always the sum of these, so nothing can change it unseen. */
export interface StockEntry {
  id: string;
  kind: EntryKind;
  date: IsoDate;
  /** The moment it was saved */
  at: string;
  branch: Branch;
  /** Only for a transfer: what leaves `branch` arrives here */
  toBranch?: Branch;
  by: string;
  lines: readonly StockLine[];
  note: string;
  supplier?: string;
  billNo?: string;
  method?: PaymentMethod | '';
  /** Who took it */
  person?: string;
  /** Which finished work it was used for. See Job */
  jobKey?: string;
  leadId?: string;
}

/** What one service normally needs. Quantities are more than 0 here. */
export interface ServiceList {
  work: readonly StockLine[];
  kit: readonly StockLine[];
}

export interface StockBook {
  products: readonly Product[];
  entries: readonly StockEntry[];
  lists: Partial<Record<Service, ServiceList>>;
}

/** INK-BLACK for black ink: three letters of the first word, one of each further word, then the size. */
export function skuOf({ sku, name, size }: Pick<Product, 'sku' | 'name' | 'size'>): string {
  if (sku) return sku;
  const [first = '', ...others] = name.toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
  const code = first.slice(0, 3) + others.map((word) => word[0]).join('');
  return [code, size.toUpperCase().replace(/[^A-Z0-9]+/g, '-')].filter(Boolean).join('-');
}

/** Every service gives the free aftercare kit. Until a service has a list of its own, it gives the same
    kit as a tattoo. A saved list without a kit gives none. */
export const needsOf = (lists: StockBook['lists'], service: Service): ServiceList =>
  lists[service] ?? { work: [], kit: lists.Tattoo?.kit ?? [] };

export const fullName = ({ name, size }: Pick<Product, 'name' | 'size'>) => (size ? `${name} ${size}` : name);

/** Two decimals, so 0.1 + 0.2 stays 0.3. */
export const tidy = (value: number) => Math.round(value * 100) / 100;

/** 1 piece, 3 pieces, 2 boxes. */
export function countText(quantity: number, unit: string) {
  const plural = /(x|s|ch|sh)$/.test(unit) ? `${unit}es` : `${unit}s`;
  return `${tidy(quantity).toLocaleString('en-IN')} ${Math.abs(quantity) === 1 ? unit : plural}`;
}

export interface Movement {
  entry: StockEntry;
  line: StockLine;
  /** As this branch sees it: a transfer leaves one branch and arrives in the other */
  quantity: number;
}

/** Everything that changed a branch's stock, latest first. */
export function movementsIn(entries: readonly StockEntry[], branch: Branch): Movement[] {
  return entries
    .flatMap((entry) =>
      entry.lines.flatMap((line): Movement[] => {
        if (entry.branch === branch) return [{ entry, line, quantity: line.quantity }];
        return entry.toBranch === branch ? [{ entry, line, quantity: -line.quantity }] : [];
      }),
    )
    .sort((a, b) => b.entry.date.localeCompare(a.entry.date) || b.entry.at.localeCompare(a.entry.at));
}

/** How many of each product a branch has. A product without any record is left out: nobody counted it yet. */
export function stockIn(entries: readonly StockEntry[], branch: Branch): Map<string, number> {
  const stock = new Map<string, number>();
  for (const { line, quantity } of movementsIn(entries, branch)) {
    stock.set(line.productId, tidy((stock.get(line.productId) ?? 0) + quantity));
  }
  return stock;
}

export type StockStatus = 'In stock' | 'Low soon' | 'Reorder' | 'Out of stock' | 'Not counted';

export function statusOf(product: Product, have: number | undefined): StockStatus {
  if (have === undefined) return 'Not counted';
  if (have <= 0) return 'Out of stock';
  if (have <= product.lowAt) return 'Reorder';
  return have <= product.lowAt * 1.5 ? 'Low soon' : 'In stock';
}

/** What a branch should buy: products in use that are low or gone. */
export function toBuy({ products, entries }: StockBook, branch: Branch): Product[] {
  const stock = stockIn(entries, branch);
  return products.filter((product) => {
    const status = statusOf(product, stock.get(product.id));
    return product.active && (status === 'Reorder' || status === 'Out of stock');
  });
}

/** Used for works, kits and the studio in the 30 days up to today. */
export function usedLately(entries: readonly StockEntry[], branch: Branch, productId: string, today: IsoDate) {
  const from = toIsoDate(addDays(new Date(`${today}T00:00:00`), -29));
  return tidy(
    movementsIn(entries, branch)
      .filter(
        ({ entry, line }) =>
          line.productId === productId && (entry.kind === 'Work' || entry.kind === 'Taken') && entry.date >= from,
      )
      .reduce((sum, { quantity }) => sum - quantity, 0),
  );
}

/** Enough for another month, or twice the low number when that is more. In full boxes when it comes in boxes. */
export function howManyToBuy(product: Product, have: number, used: number) {
  const missing = Math.max(1, Math.ceil(Math.max(product.lowAt * 2, used + product.lowAt) - have));
  const { packSize } = product;
  return packSize ? Math.ceil(missing / packSize) * packSize : missing;
}

export interface LastPurchase {
  entry: StockEntry;
  /** Rupees for one unit */
  price: number;
}

/** The latest purchase of a product in any branch, for its price and its shop. */
export function lastPurchase(entries: readonly StockEntry[], productId: string): LastPurchase | null {
  let last: LastPurchase | null = null;
  for (const entry of entries) {
    if (entry.kind !== 'Purchase') continue;
    for (const line of entry.lines) {
      if (line.productId !== productId || !line.cost || line.quantity <= 0) continue;
      if (last && (last.entry.date > entry.date || (last.entry.date === entry.date && last.entry.at > entry.at))) continue;
      last = { entry, price: line.cost / line.quantity };
    }
  }
  return last;
}

/** Rupees at the latest prices. */
export const valueOf = (entries: readonly StockEntry[], lines: readonly Pick<StockLine, 'productId' | 'quantity'>[]) =>
  Math.round(
    lines.reduce(
      (sum, { productId, quantity }) =>
        sum + Math.max(0, quantity) * (lastPurchase(entries, productId)?.price ?? 0),
      0,
    ),
  );

export const costOf = (entry: StockEntry) => tidy(entry.lines.reduce((sum, { cost = 0 }) => sum + cost, 0));

/** One finished work that uses stock. Every removal set is one, because each uses new items. */
export interface Job {
  key: string;
  lead: Lead;
  service: Service;
  /** Set 02 of a removal */
  set: string;
  date: IsoDate;
  artist: string;
}

export function jobsOf(lead: Lead): Job[] {
  if (!lead.bookingCompletedDate) return [];
  const [, ...added] = worksOf([lead]);
  const own: Job[] =
    isRemoval(lead) && lead.sittings.length > 0
      ? lead.sittings.map(({ set, date, artist }) => ({
          key: `${lead.leadId}/${set}`, lead, service: lead.service, set, date, artist: artist || artistOf(lead),
        }))
      : [{
          key: lead.leadId, lead, service: lead.service, set: '', date: lead.bookingCompletedDate, artist: artistOf(lead),
        }];
  const seen: Partial<Record<Service, number>> = {};
  return [
    ...own,
    ...added.map(({ service, bill }): Job => {
      const number = (seen[service] = (seen[service] ?? 0) + 1);
      return {
        key: `${lead.leadId}/added ${service} ${number}`,
        lead,
        service,
        set: '',
        date: bill?.items[0]?.date ?? lead.bookingCompletedDate ?? '',
        artist: artistOf(lead),
      };
    }),
  ];
}

/** Courses and birthdays use stock only when they have a list or a kit. */
const ALWAYS: readonly Service[] = ['Tattoo', 'Piercing', 'Removal'];

/** Finished works of a branch that need their items written down, latest first. Work from before the
    branch started its stock is left out. */
export function jobsToRecord(leads: readonly Lead[], { entries, lists }: StockBook, branch: Branch): Job[] {
  const starts = entries
    .filter((entry) => entry.branch === branch || entry.toBranch === branch)
    .map(({ at }) => toIsoDate(new Date(at)))
    .sort();
  const since = starts[0];
  if (!since) return [];
  const done = new Set(entries.map(({ jobKey }) => jobKey));
  return leads
    .filter((lead) => lead.branch === branch)
    .flatMap(jobsOf)
    .filter(({ key, service, date }) => {
      const { work, kit } = needsOf(lists, service);
      const uses = ALWAYS.includes(service) || work.length + kit.length > 0;
      return uses && date >= since && !done.has(key);
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}
