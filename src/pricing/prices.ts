import { SERVICES, type IsoDate, type Service } from '../types/lead';
import { formatRupees } from '../utils/money';

interface Rate {
  id: string;
  service: Service;
  label: string;
  /** Rupees, until the MD or a manager changes it on the Price calculator page */
  amount: number;
  perInch: boolean;
}

/** Everything on the studio's price list, with its first prices. Read the current ones with loadPriceList. */
export const RATES = [
  { id: 'name', service: 'Tattoo', label: 'Name Tattoo', amount: 350, perInch: true },
  { id: 'design', service: 'Tattoo', label: 'Design Tattoo', amount: 400, perInch: true },
  { id: 'coverUp', service: 'Tattoo', label: 'Cover-up Tattoo', amount: 500, perInch: true },
  { id: 'colour', service: 'Tattoo', label: 'Extra for colour', amount: 200, perInch: true },
  { id: 'minimum', service: 'Tattoo', label: 'Minimum charge', amount: 1200, perInch: false },
  { id: 'removal2', service: 'Removal', label: '2 inches', amount: 900, perInch: true },
  { id: 'removal5', service: 'Removal', label: '3 to 5 inches', amount: 800, perInch: true },
  { id: 'removal8', service: 'Removal', label: '6 to 8 inches', amount: 700, perInch: true },
  { id: 'removal10', service: 'Removal', label: '9 to 10 inches', amount: 600, perInch: true },
  { id: 'removalOver', service: 'Removal', label: '11 inches and more', amount: 850, perInch: true },
  { id: 'gun', service: 'Piercing', label: 'Piercing gun', amount: 250, perInch: false },
  { id: 'needle', service: 'Piercing', label: 'Ear or nose, needle (with stud)', amount: 500, perInch: false },
  { id: 'belly', service: 'Piercing', label: 'Belly piercing', amount: 1000, perInch: false },
] as const satisfies readonly Rate[];

export type RateId = (typeof RATES)[number]['id'];
export type Prices = Record<RateId, number>;

export interface SavedPrices {
  prices: Prices;
  /** Missing until someone changes the first prices. */
  changedBy?: string;
  changedOn?: IsoDate;
}

const STORAGE_KEY = 'vyuooha-crm-prices-v1';
const FIRST_PRICES = Object.fromEntries(RATES.map(({ id, amount }) => [id, amount])) as Prices;

export function loadPriceList(): SavedPrices {
  const text = localStorage.getItem(STORAGE_KEY);
  if (!text) return { prices: FIRST_PRICES };
  const saved = JSON.parse(text) as SavedPrices;
  return { ...saved, prices: { ...FIRST_PRICES, ...saved.prices } };
}

export const savePriceList = (next: SavedPrices) =>
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));

/** The first row that reaches the size sets the price of every inch. 8 inches is in the 6 to 8 row. */
const REMOVAL_ROWS: readonly { upTo: number; id: RateId }[] = [
  { upTo: 2, id: 'removal2' },
  { upTo: 5, id: 'removal5' },
  { upTo: 8, id: 'removal8' },
  { upTo: 10, id: 'removal10' },
  { upTo: Infinity, id: 'removalOver' },
];
const REMOVAL_SMALLEST = 2;
const STYLE_IDS: readonly RateId[] = ['name', 'design', 'coverUp'];
const TATTOO_RATES = RATES.filter(({ id }) => STYLE_IDS.includes(id));
const PIERCING_RATES = RATES.filter(({ service }) => service === 'Piercing');

/** The last size in the dropdown. A larger one is typed as a custom size. */
export const LARGEST = 30;
const COLOUR = ', colour';

const sizeText = (size: number) => (size === 1 ? '1 inch' : `${size} inches`);
const inches = (from: number) =>
  Array.from({ length: LARGEST - from + 1 }, (_, index) => sizeText(from + index));

/** A typed "45" as "45 inches". Empty when it is not a size from the smallest to 999. */
export function sizeFrom(text: string, smallest: number): string {
  const size = /^\d{1,3}(\.\d{0,2})?$/.test(text.trim()) ? Number(text) : 0;
  return size > 0 && size >= smallest ? sizeText(size) : '';
}

export const TATTOO_STYLES: readonly string[] = TATTOO_RATES.flatMap(({ label }) => [
  label,
  label + COLOUR,
]);
export const TATTOO_SIZES: readonly string[] = inches(1);

interface PriceList {
  /** What the first dropdown is called, or null when only the size matters. */
  kindLabel: string | null;
  kinds: readonly string[];
  /** Empty when the size does not matter. */
  sizes: readonly string[];
  note?: string;
}

/** What the calculator asks for. Services without a price list have no calculator. */
export const PRICE_LISTS: Partial<Record<Service, PriceList>> = {
  Tattoo: { kindLabel: 'Style', kinds: TATTOO_STYLES, sizes: TATTOO_SIZES },
  Removal: {
    kindLabel: null,
    kinds: [],
    sizes: inches(REMOVAL_SMALLEST),
    note: 'The final price may vary with the tattoo colour, ink depth and number of sessions.',
  },
  Piercing: {
    kindLabel: 'Piercing',
    kinds: PIERCING_RATES.map(({ label }) => label),
    sizes: [],
    note: 'For other piercings, type the total yourself.',
  },
};

export const PRICED_SERVICES = SERVICES.filter((service) => PRICE_LISTS[service]);

export interface PriceChoice {
  kind: string;
  size: string;
}

export interface Price {
  amount: number;
  /** How the amount was worked out. */
  working: string;
}

/** "5 inches" as 5, or 0 when no size is chosen. */
export const inchesOf = (size: string) => Number(/^(\d+(?:\.\d+)?) inch(es)?$/.exec(size)?.[1] ?? 0);

/** The price from the current list, or null until enough is chosen. */
export function priceOf(service: Service, { kind, size }: PriceChoice): Price | null {
  const { prices } = loadPriceList();
  if (service === 'Piercing') {
    const found = PIERCING_RATES.find(({ label }) => label === kind);
    return found ? { amount: prices[found.id], working: 'Fixed price' } : null;
  }
  const length = inchesOf(size);
  if (!length) return null;

  if (service === 'Removal') {
    const row = REMOVAL_ROWS.find(({ upTo }) => length <= upTo);
    if (!row || length < REMOVAL_SMALLEST) return null;
    const rate = prices[row.id];
    return { amount: Math.round(length * rate), working: `${size} × ${formatRupees(rate)}` };
  }
  if (service === 'Tattoo') {
    const colour = kind.endsWith(COLOUR);
    const style = colour ? kind.slice(0, -COLOUR.length) : kind;
    const found = TATTOO_RATES.find(({ label }) => label === style);
    if (!found) return null;
    const rate = prices[found.id];
    const base = Math.max(length * rate, prices.minimum);
    const parts = [
      length * rate < prices.minimum
        ? `Minimum charge ${formatRupees(prices.minimum)}`
        : `${size} × ${formatRupees(rate)}`,
      ...(colour ? [`colour ${size} × ${formatRupees(prices.colour)}`] : []),
    ];
    return { amount: Math.round(base + (colour ? length * prices.colour : 0)), working: parts.join(' + ') };
  }
  return null;
}

/** Keeps a style or size typed before the price list, so an old lead does not lose it. */
export const withSaved = (options: readonly string[], saved: string): readonly string[] =>
  saved && !options.includes(saved) ? [...options, saved] : options;
