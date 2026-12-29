import type { Service } from '../types/lead';
import { formatRupees } from '../utils/money';

/** The studio's price list. Change prices here only. All amounts are in rupees. */
const TATTOO_PER_INCH = {
  'Name Tattoo': 350,
  'Design Tattoo': 400,
  'Cover-up Tattoo': 500,
} as const;
const TATTOO_MINIMUM = 1200;
/** Added to the price in black, for every inch. */
const COLOUR_PER_INCH = 200;

/** The first row that reaches the size sets the price of every inch. 8 inches is in the 6 to 8 row. */
const REMOVAL_PER_INCH = [
  { upTo: 2, rate: 900 },
  { upTo: 5, rate: 800 },
  { upTo: 8, rate: 700 },
  { upTo: 10, rate: 600 },
  { upTo: Infinity, rate: 850 },
] as const;
const REMOVAL_SMALLEST = 2;

const PIERCINGS: Record<string, number> = {
  'Piercing gun': 250,
  'Ear or nose, needle (with stud)': 500,
  'Belly piercing': 1000,
};

export const LARGEST = 30;
const COLOUR = ', colour';

const inches = (from: number) =>
  Array.from({ length: LARGEST - from + 1 }, (_, index) => {
    const size = from + index;
    return size === 1 ? '1 inch' : `${size} inches`;
  });

export const TATTOO_STYLES: readonly string[] = Object.keys(TATTOO_PER_INCH).flatMap((style) => [
  style,
  style + COLOUR,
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
    kinds: Object.keys(PIERCINGS),
    sizes: [],
    note: 'For other piercings, type the total yourself.',
  },
};

export interface PriceChoice {
  kind: string;
  size: string;
}

export interface Price {
  amount: number;
  /** How the amount was worked out. */
  working: string;
}

/** "5 inches" as 5, or 0 when nothing from the list is chosen. */
export const inchesOf = (size: string) => Number(/^(\d+) inch(es)?$/.exec(size)?.[1] ?? 0);

/** The price from the list, or null until enough is chosen. */
export function priceOf(service: Service, { kind, size }: PriceChoice): Price | null {
  if (service === 'Piercing') {
    const amount = PIERCINGS[kind];
    return amount === undefined ? null : { amount, working: 'Fixed price' };
  }
  const length = inchesOf(size);
  if (!length) return null;

  if (service === 'Removal') {
    const rate = REMOVAL_PER_INCH.find(({ upTo }) => length <= upTo)?.rate;
    if (!rate || length < REMOVAL_SMALLEST) return null;
    return { amount: length * rate, working: `${size} × ${formatRupees(rate)}` };
  }
  if (service === 'Tattoo') {
    const colour = kind.endsWith(COLOUR);
    const style = colour ? kind.slice(0, -COLOUR.length) : kind;
    const rate = Object.entries(TATTOO_PER_INCH).find(([name]) => name === style)?.[1];
    if (!rate) return null;
    const base = Math.max(length * rate, TATTOO_MINIMUM);
    const parts = [
      length * rate < TATTOO_MINIMUM
        ? `Minimum charge ${formatRupees(TATTOO_MINIMUM)}`
        : `${size} × ${formatRupees(rate)}`,
      ...(colour ? [`colour ${size} × ${formatRupees(COLOUR_PER_INCH)}`] : []),
    ];
    return { amount: base + (colour ? length * COLOUR_PER_INCH : 0), working: parts.join(' + ') };
  }
  return null;
}

/** Keeps a style or size typed before the price list, so an old lead does not lose it. */
export const withSaved = (options: readonly string[], saved: string): readonly string[] =>
  saved && !options.includes(saved) ? [...options, saved] : options;
