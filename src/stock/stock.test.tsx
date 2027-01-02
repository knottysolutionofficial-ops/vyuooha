import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { logIn } from '../test/app';
import type { Lead } from '../types/lead';
import { toIsoDate } from '../utils/dates';
import * as picture from './picture';
import { fullName, stockIn, type StockBook } from './stock';

const KEY = 'vyuooha-crm-stock-v1';
const book = () => JSON.parse(localStorage.getItem(KEY) ?? '{}') as StockBook;
const have = (name: string) => {
  const { products, entries } = book();
  return stockIn(entries, 'Coimbatore').get(products.find((item) => fullName(item) === name)?.id ?? '');
};
type User = Awaited<ReturnType<typeof logIn>>;
const openStock = async (username = 'md') => {
  const user = await logIn(username);
  await user.click(screen.getByRole('link', { name: /^Inventory/ }));
  return user;
};
const press = (user: User, name: string | RegExp) => user.click(screen.getByRole('button', { name }));
const dialog = () => within(screen.getByRole('dialog'));
const again = (username: string) => {
  cleanup();
  sessionStorage.clear();
  return logIn(username);
};

/** The studio's list, with 30 needles 3RL and 12 ointments on the shelf. */
async function openCounted() {
  const user = await openStock();
  await press(user, 'Add the studio’s list');
  await press(user, 'More for the inventory');
  await press(user, 'Count stock');
  await user.type(dialog().getByLabelText('Counted Needle 3RL'), '30');
  await user.type(dialog().getByLabelText('Counted A&D client ointment'), '12');
  await press(user, 'Save count');
  return user;
}

afterEach(() => vi.restoreAllMocks());

describe('the stock page', () => {
  it('shows the groups as tabs, with the supplier, cost and status of each item', async () => {
    const user = await openCounted();
    const items = () => within(screen.getByRole('table', { name: 'Items' })).getAllByRole('row').slice(1);
    await user.click(screen.getByRole('link', { name: 'Client care' }));
    expect(items()).toHaveLength(2);
    expect(items()[0]).toHaveTextContent('SKU ADCO');
    await press(user, 'New purchase');
    await user.type(dialog().getByLabelText('Bought from'), 'Ink World');
    await user.selectOptions(dialog().getByLabelText('Product'), 'A&D client ointment');
    await user.type(dialog().getByLabelText('Quantity'), '8');
    await user.type(dialog().getByLabelText('Price of this row (₹)'), '400');
    await press(user, 'Save purchase');
    for (const text of ['Ink World', '20 pieces', '₹50', 'In stock']) expect(items()[0]).toHaveTextContent(text);
    await user.click(screen.getByRole('link', { name: /^All items/ }));
    await user.type(screen.getByRole('searchbox', { name: 'Search items' }), 'nee-3rl');
    expect(items()).toHaveLength(1);
  });

  it('starts empty, adds the list in one step, and warns about nothing before it is counted', async () => {
    const user = await openStock();
    expect(screen.queryByRole('button', { name: 'New purchase' })).not.toBeInTheDocument();
    await press(user, 'Add the studio’s list');
    expect(book().products).toHaveLength(53);
    expect(screen.getByRole('link', { name: 'Low stock 0' })).toBeInTheDocument();
    await press(user, 'Undo');
    expect(book().products).toHaveLength(0);
  });

  it('adds several sizes at once with a photo and a first count', async () => {
    vi.spyOn(picture, 'smallPicture').mockResolvedValue('data:image/jpeg;base64,AAAA');
    const user = await openStock();
    await press(user, '+ Add item');
    await user.type(dialog().getByLabelText('Product name'), 'Stencil');
    await user.type(dialog().getByLabelText('Sizes or colours'), 'Small, Big');
    await user.type(dialog().getByLabelText('Group'), 'Paper');
    await user.type(dialog().getByLabelText('Warn when this many are left'), '3');
    await user.upload(dialog().getByLabelText('Product photo'), new File(['x'], 'a.png', { type: 'image/png' }));
    await user.type(dialog().getByLabelText('In stock now, of each, Coimbatore'), '2');
    await user.click(dialog().getByRole('button', { name: 'Add 2 items' }));
    expect(book().products.map(fullName)).toEqual(['Stencil Small', 'Stencil Big']);
    expect(book().products[0]?.image).toMatch(/^data:image/);
    expect(have('Stencil Big')).toBe(2);
    expect(screen.getByRole('link', { name: 'Low stock 2' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Inventory, 2 waiting' })).toBeInTheDocument();

    await press(user, '+ Add item');
    await user.type(dialog().getByLabelText('Product name'), 'stencil small');
    await user.click(dialog().getByRole('button', { name: 'Add item' }));
    expect(dialog().getByText('stencil small is already in the list')).toBeInTheDocument();
  });

  it('adds a purchase, and takes it off again when the purchase is deleted', async () => {
    const user = await openCounted();
    await press(user, 'New purchase');
    await press(user, 'Save purchase');
    expect(dialog().getByText('Add at least one product')).toBeInTheDocument();
    await user.type(dialog().getByLabelText('Bought from'), 'Ink World');
    await user.selectOptions(dialog().getByLabelText('Product'), 'Needle 3RL');
    await user.type(dialog().getByLabelText('Quantity'), '20');
    await user.type(dialog().getByLabelText('Price of this row (₹)'), '400');
    await press(user, 'Save purchase');
    expect(have('Needle 3RL')).toBe(50);

    await user.click(screen.getByRole('link', { name: 'Purchases' }));
    const table = within(screen.getByRole('table', { name: 'Purchases' }));
    expect(table.getByText('Not paid yet')).toBeInTheDocument();
    await user.click(table.getByRole('button', { name: /^Delete purchase from Ink World/ }));
    expect(have('Needle 3RL')).toBe(30);
  });

  it('never takes out more than there is, and keeps the history', async () => {
    const user = await openCounted();
    await press(user, 'More for Needle 3RL');
    await press(user, 'Take out Needle 3RL');
    await user.type(dialog().getByLabelText('Quantity'), '31');
    await user.click(dialog().getByRole('button', { name: 'Take out' }));
    expect(dialog().getByRole('alert')).toHaveTextContent('There are only 30 pieces of Needle 3RL');
    await user.clear(dialog().getByLabelText('Quantity'));
    await user.type(dialog().getByLabelText('Quantity'), '5');
    await user.selectOptions(dialog().getByLabelText('Why'), 'Send to Ramanathapuram');
    await user.click(dialog().getByRole('button', { name: 'Take out' }));
    expect(have('Needle 3RL')).toBe(25);

    await press(user, 'History of Needle 3RL');
    const table = within(screen.getByRole('table', { name: 'Stock history' }));
    expect(table.getAllByRole('row')).toHaveLength(3);
    expect(table.getByText('Sent to Ramanathapuram')).toBeInTheDocument();
  });

  it('lets an admin add items, buy and take out, but not change products, counts or records', async () => {
    await openCounted();
    const user = await again('admin1');
    await user.click(screen.getByRole('link', { name: /^Inventory/ }));
    expect(screen.getByRole('button', { name: 'New purchase' })).toBeInTheDocument();
    await press(user, '+ Add item');
    await user.type(dialog().getByLabelText(/^Product name/), 'Stencil paper');
    await user.type(dialog().getByLabelText(/^Group/), 'Tattoo supplies');
    await user.type(dialog().getByLabelText(/^In stock now/), '20');
    await user.click(dialog().getByRole('button', { name: 'Add item' }));
    expect(have('Stencil paper')).toBe(20);
    await press(user, 'More for Needle 3RL');
    expect(screen.queryByRole('button', { name: 'Edit Needle 3RL' })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Search items'), 'stencil');
    await press(user, 'More for Stencil paper');
    for (const name of ['Count stock', 'Edit Stencil paper']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    }
    await user.click(screen.getByRole('link', { name: 'History' }));
    expect(screen.queryByRole('button', { name: /^Delete/ })).not.toBeInTheDocument();
  });
});

it('starts every service with the free kit, and undo brings it back', async () => {
  const user = await openCounted();
  await user.click(screen.getByRole('link', { name: /^Used for work/ }));
  expect(screen.getAllByText(/^Aftercare kit: A&D client ointment/)).toHaveLength(5);
  await press(user, 'Change the list for Piercing');
  const kit = within(dialog().getByRole('group', { name: 'Free aftercare kit' }));
  expect(kit.getByLabelText('Product')).toHaveValue('A&D client ointment');
  await user.selectOptions(kit.getByLabelText('Product'), '');
  await user.clear(kit.getByLabelText('Quantity'));
  await press(user, 'Save list');
  expect(screen.getAllByText(/^Aftercare kit: A&D client ointment/)).toHaveLength(4);
  await press(user, 'Undo');
  expect(screen.getAllByText(/^Aftercare kit: A&D client ointment/)).toHaveLength(5);
});

it('takes the needles and the free kit off the stock when an artist writes them down', async () => {
  await openCounted();
  const leads = JSON.parse(localStorage.getItem('vyuooha-crm-leads-v11') ?? '[]') as Lead[];
  const lead = leads.find((item) => item.service === 'Tattoo' && item.branch === 'Coimbatore' && item.bookingCompletedDate);
  if (!lead?.tattooDetails) throw new Error('No finished tattoo');
  const today = toIsoDate(new Date());
  const finished = {
    ...lead, artist: 'Artist Vetri', bookingCompletedDate: today, tattooDetails: { ...lead.tattooDetails, artist: 'Artist Vetri' },
  };
  localStorage.setItem('vyuooha-crm-leads-v11', JSON.stringify(leads.map((item) => (item === lead ? finished : item))));

  const user = await again('vetri');
  await user.click(screen.getByRole('link', { name: 'My bookings' }));
  await user.click(screen.getByRole('link', { name: /^Finished/ }));
  const label = new RegExp(`for ${lead.customerName}, Tattoo$`);
  await user.click(screen.getAllByRole('button', { name: label })[0] as HTMLElement);
  const work = within(dialog().getByRole('group', { name: 'Used for the work' }));
  const kit = within(dialog().getByRole('group', { name: 'Aftercare kit' }));
  expect(kit.getByLabelText('Product')).toHaveValue('A&D client ointment');
  await user.selectOptions(work.getByLabelText('Product'), 'Needle 3RL');
  await user.type(work.getByLabelText('Quantity'), '2');
  expect(screen.getByRole('dialog')).not.toHaveTextContent('₹');
  await press(user, 'Save items');
  expect([have('Needle 3RL'), have('A&D client ointment')]).toEqual([28, 11]);

  // The artist only sees it now
  expect(screen.queryByRole('button', { name: label })).not.toBeInTheDocument();
  expect(screen.getByText('Aftercare kit: A&D client ointment: 1 piece')).toBeInTheDocument();

  // So does the MD
  const md = await again('md');
  await md.click(screen.getByRole('link', { name: /^Inventory/ }));
  await md.click(screen.getByRole('link', { name: /^Used for work/ }));
  await md.selectOptions(screen.getByLabelText('Show'), 'Items entered');
  expect(screen.getByRole('link', { name: lead.customerName })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^Edit items/ })).not.toBeInTheDocument();

  // The admin corrects it. That replaces the record, so nothing is taken off twice
  const admin = await again('admin1');
  await admin.click(screen.getByRole('link', { name: /^Inventory/ }));
  await admin.click(screen.getByRole('link', { name: /^Used for work/ }));
  await admin.selectOptions(screen.getByLabelText('Show'), 'Items entered');
  await admin.click(screen.getByRole('button', { name: /^Edit items/ }));
  await admin.clear(dialog().getAllByLabelText('Quantity')[0] as HTMLElement);
  await admin.type(dialog().getAllByLabelText('Quantity')[0] as HTMLElement, '3');
  await press(admin, 'Save items');
  expect(have('Needle 3RL')).toBe(27);
  expect(book().entries.filter(({ kind }) => kind === 'Work')).toHaveLength(1);
});
