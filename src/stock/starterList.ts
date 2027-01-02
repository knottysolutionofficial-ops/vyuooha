import type { Product, ServiceList, UsedBy } from './stock';

/** The studio's own list on paper. It is only offered while the stock is empty: once added, these are
    ordinary products that the manager or MD changes, switches off or deletes. */
type Row = [category: string, name: string, sizes: string, unit: string, lowAt: number, usedBy?: UsedBy, reusable?: true];

const ROWS: readonly Row[] = [
  ['Needles', 'Needle', '3RS, 3RL, 5RL, 5RS, 7RL, 7RS, 9RS, 13RM, 5RM, 9RM, 23RM', 'piece', 10],
  ['Ink', 'Ink', 'Black, White, Red, Blue, Orange, Yellow, Purple', 'bottle', 1],
  ['Ink', 'Ink cup', 'Small, Medium, Big', 'piece', 20],
  ['Ink', 'Ink mixer', '', 'piece', 2],
  ['Tattoo supplies', 'Lox', '', 'piece', 2],
  ['Tattoo supplies', 'Water cup', '', 'piece', 10],
  ['Tattoo supplies', 'Green foam', '', 'bottle', 1],
  ['Tattoo supplies', 'Wrap', 'Big, Small', 'roll', 1],
  ['Tattoo supplies', 'Grip', 'Big, Small', 'piece', 2],
  ['Tattoo supplies', 'A&D jar', '', 'jar', 1],
  ['Tattoo supplies', 'Viveta sticker', '', 'piece', 10],
  ['Tattoo supplies', 'Butter sheet', '', 'piece', 10],
  ['Tattoo supplies', 'Masking tape', '', 'roll', 1],
  ['Cleaning', 'Gloves', 'Medium, Large', 'pair', 20],
  ['Cleaning', 'Tissue', '', 'pack', 2],
  ['Cleaning', 'Dustbin cover', '', 'piece', 10],
  ['Cleaning', 'Cleaning water', '', 'bottle', 1],
  ['Cleaning', 'Water', '', 'bottle', 1],
  ['Cleaning', 'Sanitizer', '', 'bottle', 1],
  ['Cleaning', 'Spirit', '', 'bottle', 1],
  ['Cleaning', 'Bed sheet', '', 'piece', 2],
  ['Client care', 'Client cleaning water', '', 'bottle', 5, 'Clients'],
  ['Client care', 'A&D client ointment', '', 'piece', 5, 'Clients'],
  ['Office', 'Pen', '', 'piece', 2, 'Office'],
  ['Office', 'A4 sheet', '', 'piece', 50, 'Office'],
  ['Office', 'A5 sheet', '', 'piece', 50, 'Office'],
  ['Equipment', 'Scissor', '', 'piece', 0, 'Artists', true],
  ['Equipment', 'Tattoo machine', '', 'piece', 0, 'Artists', true],
  ['Equipment', 'Tray', '', 'piece', 0, 'Artists', true],
  ['Equipment', 'Bed towel', '', 'piece', 0, 'Artists', true],
  ['Equipment', 'Tab', '', 'piece', 0, 'Office', true],
  ['Equipment', 'Charger', '', 'piece', 0, 'Office', true],
];

export const STARTER_PRODUCTS: readonly Product[] = ROWS.flatMap(
  ([category, name, sizes, unit, lowAt, usedBy = 'Artists', reusable = false]) =>
    sizes.split(', ').map((size) => ({
      id: `first-${name}-${size}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name, size, category, unit, packSize: null, usedBy, reusable, lowAt, image: null, active: true,
    })),
);

/** The free kit starts with the ointment for clients. Other services give the same one. See needsOf */
export const STARTER_KIT: ServiceList = {
  work: [],
  kit: STARTER_PRODUCTS.filter(({ name }) => name === 'A&D client ointment').map(({ id }) => ({
    productId: id,
    quantity: 1,
  })),
};
