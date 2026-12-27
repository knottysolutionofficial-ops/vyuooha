import { cleanup, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { choose, fillNewLead, open, openDashboard, openLeads, save } from '../test/app';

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
    await user.click(screen.getByRole('link', { name: 'Change branch' }));
    await user.click(screen.getByRole('button', { name: 'Ramanathapuram' }));
    await go(user, 'Clients');
    expect(Number(count())).toBeLessThan(all);
    expect(screen.getByText(`${count()} shown`)).toBeInTheDocument();
  });

  it('moves a paid lead to Clients once the post is uploaded and shared', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Piercing');
    await user.type(screen.getByLabelText('Budget (₹)'), '1000');
    await user.selectOptions(screen.getByLabelText('Booking status'), 'Completed');
    await user.type(screen.getByLabelText('Full payment received (₹)'), '1000');
    await save(user);
    await go(user, 'Clients');
    const search = () => screen.getByLabelText('Search');
    await user.type(search(), '9000012345');
    expect(screen.getByText('No clients match.')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /more waiting in Posts/ }));
    await user.selectOptions(screen.getByLabelText('Post choice for Test Customer'), 'With Face');
    // The date is today already
    await user.click(screen.getByRole('button', { name: 'Save post' }));
    expect(screen.getByRole('status')).toHaveTextContent('With Face, post on');
    await user.click(screen.getByRole('checkbox', { name: 'Uploaded for Test Customer' }));
    await user.click(screen.getByRole('checkbox', { name: 'Shared with Test Customer' }));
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
    await user.type(screen.getByLabelText('Aadhaar number'), '234567890123');
    await save(user);
    await user.click(screen.getByRole('link', { name: 'View Test Customer' }));
    expect(screen.getByText('•••• •••• 0123')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('23456789');
    await user.click(screen.getByRole('link', { name: 'Back' }));
    await user.click(screen.getByRole('link', { name: 'Edit Test Customer' }));
    expect(screen.getByLabelText('Customer name')).toHaveValue('Test Customer');
  });
});

describe('removals', () => {
  it('finds a customer by mobile and adds the next set to the same ID', async () => {
    const user = await openDashboard('Ramanathapuram');
    await go(user, 'Leads');
    await user.selectOptions(screen.getByLabelText('Service'), 'Removal');
    await user.type(screen.getByLabelText('Search'), '90000 00005');
    await user.click(screen.getByRole('button', { name: 'Add Set 04 for Praveen Raj' }));
    await user.type(screen.getByLabelText('Price (₹)'), '2000');
    await user.type(screen.getByLabelText('Paid now (₹)'), '500');
    await user.click(screen.getByRole('button', { name: 'Save set' }));
    expect(screen.getByRole('status')).toHaveTextContent('Balance ₹1,500.');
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
    await user.type(screen.getByLabelText('Mobile'), '9000000005');
    await choose(user, 'Removal');
    expect(screen.getByRole('link', { name: 'Add the next set there' })).toBeInTheDocument();
  });

  it('opens the old page as a filter in Leads, finished customers included', async () => {
    await openDashboard('Ramanathapuram');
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
    await user.type(screen.getByLabelText('Budget (₹)'), '5000');
    await save(user);
    await user.click(screen.getByRole('link', { name: 'Bill for Test Customer' }));
    const sheet = () => screen.getByRole('region', { name: 'Bill' });
    expect(screen.getByRole('button', { name: 'Print bill' })).toBeDisabled();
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
    await user.type(screen.getByLabelText('Name of service 2'), 'Second tattoo');
    await user.type(screen.getByLabelText('Price of service 2'), '2000');
    await user.click(screen.getByRole('button', { name: 'Save bill' }));
    expect(screen.getByRole('status')).toHaveTextContent('no longer valid');
    expect(sheet()).toHaveTextContent('Redeem offer (10%)−₹600');
    expect(sheet()).toHaveTextContent('Revision 2');
    expect(sheet()).toHaveTextContent('Balance₹1,800');
  });
});

describe('sales target', () => {
  it('is set for each branch on its own, and changing one leaves the other alone', async () => {
    const user = await openDashboard('Coimbatore');
    const setTarget = async (button: string, amount: string) => {
      await user.click(screen.getByRole('button', { name: button }));
      await user.clear(screen.getByLabelText('Annual target (₹)'));
      await user.type(screen.getByLabelText('Annual target (₹)'), amount);
      await user.click(screen.getByRole('button', { name: 'Save target' }));
    };
    const switchTo = async (branch: string) => {
      await user.click(screen.getByRole('link', { name: 'Change branch' }));
      await user.click(screen.getByRole('button', { name: branch }));
    };
    const year = () => screen.getByRole('region', { name: /^This year/ });
    const achieved = () => within(year()).getByText('Achieved').nextElementSibling?.textContent;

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
