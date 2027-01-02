import { cleanup, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { choose, fillNewLead, logIn, open, openDashboard, openDashboardIn, openLeads, openMore, openStep, save } from '../test/app';
import type { Branch } from '../types/lead';

type User = Awaited<ReturnType<typeof openDashboard>>;
// Some links also say how many are on the page
const navLink = (page: string) =>
  within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', {
    name: new RegExp(`^${page}(,|$)`),
  });
const go = (user: User, page: string) => user.click(navLink(page));

describe('clients', () => {
  it('shows the same number of clients in the sidebar as on the page', async () => {
    const user = await openDashboard();
    await go(user, 'Clients');
    const count = () => navLink('Clients').textContent?.replace('Clients', '') ?? '';
    const all = Number(count());
    expect(all).toBeGreaterThan(0);
    expect(screen.getByText(`${all} shown`)).toBeInTheDocument();
    cleanup();
    sessionStorage.clear();
    await go(await openDashboardIn('Ramanathapuram'), 'Clients');
    expect(Number(count())).toBeLessThan(all);
    expect(screen.getByText(`${count()} shown`)).toBeInTheDocument();
  });

  it('books a client again with the details of the client, and keeps them one client', async () => {
    const user = await openDashboard();
    await go(user, 'Clients');
    const before = screen.getByText(/ shown$/).textContent;
    const link = screen.getAllByRole('link', { name: /^Book again for / })[0] as HTMLElement;
    const name = link.getAttribute('aria-label')?.replace('Book again for ', '') ?? '';
    await user.click(link);
    expect(screen.getByRole('heading', { level: 1, name: `Book again for ${name}` })).toBeInTheDocument();
    expect(screen.getByLabelText('Customer name')).toHaveValue(name);
    expect(screen.getByLabelText('Mobile')).not.toHaveValue('');
    expect(screen.getByRole('heading', { name: 'Other enquiries' })).toBeInTheDocument();
    // What they want this time is asked again
    await choose(user, 'Google');
    await openStep(user, 'Service');
    expect(screen.getByRole('radio', { name: 'Tattoo' })).not.toBeChecked();
    expect(screen.getByLabelText('Budget (₹)')).toHaveValue('');
    await choose(user, 'Academy');
    await openStep(user, 'Booking and payment');
    await save(user);
    expect(screen.getByRole('heading', { level: 1, name: 'Clients' })).toBeInTheDocument();
    expect(screen.getByText(before ?? '')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: `View ${name}` }));
    expect(screen.getByText(/Academy, New/)).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: `Book again for ${name}` }));
    expect(screen.getByLabelText('Customer name')).toHaveValue(name);
  });

  it('moves a paid lead to Clients once the post is uploaded and shared', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Piercing');
    await openStep(user, 'Service');
    await user.type(screen.getByLabelText('Budget (₹)'), '1000');
    await openStep(user, 'Booking and payment');
    await user.click(screen.getByRole('radio', { name: 'Completed' }));
    await user.type(screen.getByLabelText('Full payment received (₹)'), '1000');
    await save(user);
    await go(user, 'Clients');
    const search = () => screen.getByLabelText('Search');
    await user.type(search(), '9000012345');
    expect(screen.getByText('No clients match.')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /more waiting in Posts/ }));
    await user.click(screen.getByRole('button', { name: 'Edit post for Test Customer' }));
    await user.click(screen.getByRole('radio', { name: 'With Face' }));
    // The date is today already
    await user.click(screen.getByRole('button', { name: 'Save post' }));
    expect(screen.getByRole('status')).toHaveTextContent('With Face, post on');
    await user.click(screen.getByRole('button', { name: 'Edit post for Test Customer' }));
    await user.click(screen.getByLabelText('Uploaded to social media'));
    await user.click(screen.getByLabelText('Shared with client'));
    await user.click(screen.getByRole('button', { name: 'Save post' }));
    expect(screen.getByRole('status')).toHaveTextContent('Now in Clients.');
    await go(user, 'Clients');
    await user.type(search(), '9000012345');
    const row = screen.getByRole('link', { name: 'Test Customer' }).closest('tr') as HTMLElement;
    expect(within(row).getAllByRole('cell')[3]).toHaveTextContent('1');
  }, 40_000); // the longest path through the CRM
});

describe('view and edit icons', () => {
  it('shows the details without the full Aadhaar number, then opens the form', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Piercing');
    await openStep(user, 'Customer');
    await user.type(screen.getByLabelText('Aadhaar number'), '234567890123');
    await openStep(user, 'Booking and payment');
    await save(user);
    await openMore(user, 'Test Customer');
    await user.click(screen.getByRole('link', { name: 'View Test Customer' }));
    expect(screen.getByText('•••• •••• 0123')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('23456789');
    await user.click(screen.getByRole('link', { name: 'Back' }));
    await openMore(user, 'Test Customer');
    await user.click(screen.getByRole('link', { name: 'Edit Test Customer' }));
    expect(screen.getByLabelText('Customer name')).toHaveValue('Test Customer');
  });
});

describe('removals', () => {
  it('finds a customer by mobile and adds the next set to the same ID', async () => {
    const user = await logIn('md', 'Ramanathapuram');
    await go(user, 'Leads');
    await user.selectOptions(screen.getByLabelText('Service'), 'Removal');
    await user.type(screen.getByLabelText('Search'), '90000 00005');
    await openMore(user, 'Praveen Raj');
    await user.click(screen.getByRole('button', { name: 'Add Set 04 for Praveen Raj' }));
    await user.type(screen.getByLabelText('Price (₹)'), '2000');
    await user.type(screen.getByLabelText('Paid now (₹)'), '500');
    await user.click(screen.getByRole('button', { name: 'Save set' }));
    expect(screen.getByRole('status')).toHaveTextContent('Balance ₹1,500.');
    await openMore(user, 'Praveen Raj');
    expect(screen.getByRole('button', { name: 'Add Set 05 for Praveen Raj' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Bill for Praveen Raj' }));
    // Saved lines are text until someone opens one
    expect(screen.queryByLabelText('Name of service 2')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Edit service 2' }));
    expect(screen.getByLabelText('Name of service 2')).toHaveValue('Removal, Set 04');
    expect(screen.queryByLabelText('Name of service 1')).not.toBeInTheDocument();

    // The same mobile on a new removal lead points back to that ID
    await go(user, 'Leads');
    await user.click(screen.getByRole('link', { name: 'Add lead' }));
    await user.type(screen.getByLabelText('Customer name'), 'Praveen Raj');
    await user.type(screen.getByLabelText('Mobile'), '9000000005');
    await choose(user, 'Google');
    await openStep(user, 'Service');
    await choose(user, 'Removal');
    expect(screen.getByRole('link', { name: 'Add the next set there' })).toBeInTheDocument();
  });

  it('opens the old page as a filter in Leads, finished customers included', async () => {
    await logIn('md', 'Ramanathapuram');
    cleanup();
    const user = open('/removals');
    expect(screen.getByLabelText('Service')).toHaveValue('Removal');
    expect(screen.getAllByText('Completed').length).toBeGreaterThan(1);
    await user.selectOptions(screen.getByLabelText('Set'), 'Set 03');
    const rows = within(screen.getByRole('table', { name: 'Leads' })).getAllByRole('row');
    expect(rows).toHaveLength(2);
    expect(rows[1]).toHaveTextContent('Praveen Raj');
  });
});

describe('billing', () => {
  it('bills a lead, then adds a second tattoo with a bigger offer and a new revision', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Tattoo');
    await openStep(user, 'Service');
    await user.type(screen.getByLabelText('Budget (₹)'), '5000');
    await openStep(user, 'Booking and payment');
    await save(user);
    await openMore(user, 'Test Customer');
    await user.click(screen.getByRole('link', { name: 'Bill for Test Customer' }));
    const sheet = () => screen.getByRole('region', { name: 'Bill' });
    expect(screen.getByRole('button', { name: 'Print bill' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Send on WhatsApp' })).toBeDisabled();
    // The service and date come from the lead, so only the amounts are open
    expect(screen.queryByLabelText('Name of service 1')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Discount on service 1'), '6000');
    await user.click(screen.getByRole('button', { name: 'Save bill' }));
    expect(screen.getByText('The discount is more than the price')).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Discount on service 1'));
    await user.type(screen.getByLabelText('Discount on service 1'), '1000');
    await user.type(screen.getByLabelText('Offer (% of the actual amount)'), '10');
    await user.click(screen.getByRole('button', { name: 'Add payment' }));
    expect(screen.getByLabelText('Amount of payment 1')).toHaveValue('3600');
    await user.click(screen.getByRole('button', { name: 'Save bill' }));
    expect(screen.getByRole('button', { name: 'Print bill' })).toBeEnabled();
    expect(screen.getByRole('status')).toHaveTextContent('the appointment is booked');
    expect(screen.queryByLabelText('Amount of payment 1')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Price of service 1')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add another service' }));
    const name = screen.getByLabelText('Name of service 2');
    expect(within(name).getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Choose', 'Tattoo', 'Piercing', 'Removal', 'Academy', 'Birthday', 'Other',
    ]);
    await user.click(screen.getByRole('button', { name: 'Save bill' }));
    expect(screen.getByText('Choose the service')).toBeInTheDocument();
    // A service with a price list brings its calculator, and its price goes with it
    await user.selectOptions(name, 'Piercing');
    await user.selectOptions(screen.getByLabelText('Piercing', { selector: 'select' }), 'Belly piercing');
    expect(screen.getByLabelText('Price of service 2')).toHaveValue('1000');
    await user.selectOptions(name, 'Other');
    expect(screen.queryByRole('group', { name: 'Price calculator' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Price of service 2')).toHaveValue('');
    await user.type(screen.getByLabelText('Other name of service 2'), 'Second tattoo');
    await user.type(screen.getByLabelText('Price of service 2'), '2000');
    await user.click(screen.getByRole('button', { name: 'Save bill' }));
    expect(screen.getByRole('status')).toHaveTextContent('no longer valid');
    expect(sheet()).toHaveTextContent('Redeem offer (10%)−₹600');
    expect(sheet()).toHaveTextContent('Revision2');
    expect(sheet()).toHaveTextContent('Balance due₹1,800');
    expect(sheet()).toHaveTextContent('Part paid');
    expect(sheet()).toHaveTextContent('Rupees Five Thousand Four Hundred Only');
    expect(within(sheet()).getByRole('img', { name: 'Vyuooha Tattoo Studio' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send on WhatsApp' })).toBeEnabled();
  });
});

describe('sales target', () => {
  it('is set for each branch on its own, and changing one leaves the other alone', async () => {
    let user = await openDashboard();
    const setTarget = async (button: string, amount: string) => {
      await user.click(screen.getByRole('button', { name: button }));
      await user.clear(screen.getByLabelText('Annual target (₹)'));
      await user.type(screen.getByLabelText('Annual target (₹)'), amount);
      await user.click(screen.getByRole('button', { name: 'Save target' }));
    };
    const switchTo = async (branch: Branch) => {
      cleanup();
      sessionStorage.clear();
      user = await logIn('md', branch);
    };
    const year = () => screen.getByRole('region', { name: /^This year/ });
    const achieved = () => within(year()).getByText('Achieved').nextElementSibling?.textContent;

    expect(screen.getAllByRole('button', { name: 'Set target' })).toHaveLength(1);
    await setTarget('Set target', '30,00,000');
    expect(year()).toHaveTextContent('₹30,00,000');
    const inCoimbatore = achieved();

    await switchTo('Ramanathapuram');
    expect(screen.getByText('No sales target is set for Ramanathapuram yet.')).toBeInTheDocument();
    await setTarget('Set target', '10,00,000');
    expect(year()).toHaveTextContent('₹10,00,000');
    expect(achieved()).not.toBe(inCoimbatore); // only this branch's payments count
    await setTarget('Change target', '12,00,000');

    await switchTo('Coimbatore');
    expect(year()).toHaveTextContent('₹30,00,000');
    expect(achieved()).toBe(inCoimbatore);
  });
});
