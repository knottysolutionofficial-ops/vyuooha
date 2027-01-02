import { describe, expect, it } from 'vitest';
import { createMockLeads } from '../data/mockLeads';
import type { Lead } from '../types/lead';
import { readLines, emptyLine } from './lines';
import { STARTER_PRODUCTS } from './starterList';
import {
  countText, fullName, howManyToBuy, jobsOf, jobsToRecord, lastPurchase, needsOf, skuOf, statusOf, stockIn, toBuy, usedLately,
  valueOf, type Product, type StockEntry,
} from './stock';

const product = (id: string, patch: Partial<Product> = {}): Product => ({
  id, name: id, size: '', category: 'Ink', unit: 'bottle', packSize: null, usedBy: 'Artists', reusable: false, lowAt: 2,
  image: null, active: true, ...patch,
});
let number = 0;
const entry = (patch: Partial<StockEntry>): StockEntry => ({
  id: `e${++number}`, kind: 'Purchase', date: '2026-12-01', at: '2026-12-01T05:00:00.000Z', branch: 'Coimbatore',
  by: 'MD', lines: [], note: '', ...patch,
});

describe('the stock', () => {
  const entries = [
    entry({ lines: [{ productId: 'black', quantity: 10, cost: 5000 }] }),
    entry({ kind: 'Work', date: '2026-12-10', lines: [{ productId: 'black', quantity: -0.1 }, { productId: 'black', quantity: -0.2, kit: true }] }),
    entry({ kind: 'Transfer', toBranch: 'Ramanathapuram', lines: [{ productId: 'black', quantity: -3 }] }),
    entry({ kind: 'Damaged', lines: [{ productId: 'black', quantity: -1 }] }),
    entry({ date: '2026-12-05', branch: 'Ramanathapuram', supplier: 'B', lines: [{ productId: 'black', quantity: 2, cost: 1200 }] }),
  ];

  it('is the sum of its records, and a transfer moves it between the branches', () => {
    expect(stockIn(entries, 'Coimbatore').get('black')).toBe(5.7);
    expect(stockIn(entries, 'Ramanathapuram').get('black')).toBe(5);
    expect(stockIn(entries, 'Coimbatore').has('white')).toBe(false);
  });

  it('uses the latest price for the value, and counts only real use', () => {
    expect(lastPurchase(entries, 'black')?.price).toBe(600);
    expect(valueOf(entries, [{ productId: 'black', quantity: 2 }, { productId: 'white', quantity: 5 }])).toBe(1200);
    expect(usedLately(entries, 'Coimbatore', 'black', '2026-12-31')).toBe(0.3);
    expect(usedLately(entries, 'Coimbatore', 'black', '2027-01-31')).toBe(0);
  });

  it('asks to buy what is low or gone, but not what nobody counted or uses', () => {
    const products = [product('black', { lowAt: 6 }), product('white'), product('old', { active: false })];
    expect(toBuy({ products, entries, lists: {} }, 'Coimbatore').map(({ id }) => id)).toEqual(['black']);
    expect(statusOf(product('a', { lowAt: 0 }), 1)).toBe('In stock');
    expect([2, 3, 4].map((have) => statusOf(product('a', { lowAt: 2 }), have))).toEqual(['Reorder', 'Low soon', 'In stock']);
    expect(statusOf(product('a', { lowAt: 0 }), 0)).toBe('Out of stock');
    expect(howManyToBuy(product('a', { lowAt: 10 }), 4, 3)).toBe(16);
    expect(howManyToBuy(product('a', { lowAt: 10, packSize: 20 }), 4, 30)).toBe(40);
  });

  it('writes counts as words', () => {
    expect([countText(1, 'piece'), countText(2, 'box'), countText(1500, 'piece')]).toEqual(['1 piece', '2 boxes', '1,500 pieces']);
  });
});

it('makes a code for every item, and no two of the studio’s list share one', () => {
  const codes = STARTER_PRODUCTS.map(skuOf);
  expect(codes).toContain('NEE-3RL');
  expect(codes).toContain('INK-BLACK');
  expect(new Set(codes).size).toBe(codes.length);
  expect(skuOf(product('a', { sku: 'CRT-1' }))).toBe('CRT-1');
});

it('gives the tattoo’s free kit with every service, until a service has its own list', () => {
  const kit = [{ productId: 'ointment', quantity: 1 }];
  const lists = { Tattoo: { work: [{ productId: 'black', quantity: 1 }], kit }, Piercing: { work: [], kit: [] } };
  expect(needsOf(lists, 'Removal')).toEqual({ work: [], kit });
  expect(needsOf(lists, 'Academy').kit).toEqual(kit);
  expect(needsOf(lists, 'Birthday').kit).toEqual(kit);
  expect(needsOf(lists, 'Piercing').kit).toEqual([]);
  expect(needsOf({}, 'Removal').kit).toEqual([]);
});

it('reads typed rows, with full boxes as pieces', () => {
  const needle = product('n', { name: 'Needle', size: '3RS', packSize: 20 });
  const row = (patch: object) => ({ ...emptyLine(), ...patch });
  expect(readLines([row({ product: 'Needle 3RS', quantity: '2', boxes: true, cost: '900' }), emptyLine()], [needle], true))
    .toMatchObject({ ok: true, lines: [{ productId: 'n', quantity: 40, cost: 900 }] });
  for (const wrong of ['', '0', '-1', 'two']) {
    expect(readLines([row({ product: 'Needle 3RS', quantity: wrong })], [needle]).ok).toBe(false);
  }
});

it('has every product of the paper list once', () => {
  const names = STARTER_PRODUCTS.map(fullName);
  expect(names).toHaveLength(53);
  expect(new Set(names).size).toBe(53);
  expect(new Set(STARTER_PRODUCTS.map(({ id }) => id)).size).toBe(53);
  expect(names).toEqual(expect.arrayContaining(['Needle 23RM', 'Ink Purple', 'Ink cup Big', 'Gloves Large', 'A&D client ointment']));
});

describe('finished works', () => {
  const [base] = createMockLeads(new Date(2026, 11, 20)).filter((item) => item.service === 'Tattoo');
  const done = { ...base, leadId: 'L1', branch: 'Coimbatore', bookingCompletedDate: '2026-12-12', bill: null } as Lead;
  const removal = {
    ...done, leadId: 'L2', service: 'Removal', set: 'Set 02', tattooDetails: null,
    sittings: [{ set: 'Set 01', date: '2026-11-01', artist: 'A' }, { set: 'Set 02', date: '2026-12-15', artist: 'B' }],
  } as Lead;

  it('are one for a tattoo, one for each removal set, and one for a service added on the bill', () => {
    expect(jobsOf({ ...done, bookingCompletedDate: null })).toEqual([]);
    expect(jobsOf(removal).map(({ key, artist }) => [key, artist])).toEqual([['L2/Set 01', 'A'], ['L2/Set 02', 'B']]);
    const item = { date: '2026-12-13', price: 500, discount: 0 };
    const bill = { items: [{ ...item, description: 'Tattoo' }, { ...item, description: 'Piercing' }], offerPercent: 0, payments: [], revision: 1 };
    expect(jobsOf({ ...done, bill }).map(({ key }) => key)).toEqual(['L1', 'L1/added Piercing 1']);
  });

  it('wait only from the day the branch started its stock, until their items are written down', () => {
    const start = entry({ at: '2026-12-10T05:00:00.000Z', lines: [] });
    const waiting = (entries: StockEntry[]) =>
      jobsToRecord([done, removal], { products: [], entries, lists: {} }, 'Coimbatore').map(({ key }) => key);
    expect(waiting([])).toEqual([]);
    expect(waiting([start])).toEqual(['L2/Set 02', 'L1']);
    expect(waiting([start, entry({ kind: 'Work', at: '2026-12-12T05:00:00.000Z', jobKey: 'L1' })])).toEqual(['L2/Set 02']);
  });
});
