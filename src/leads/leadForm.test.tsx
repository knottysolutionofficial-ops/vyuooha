import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { choose, fillNewLead, openLeads, save } from '../test/app';

describe('lead form', () => {
  it('explains what is missing and focuses the first problem', async () => {
    const user = await openLeads();
    await user.click(screen.getByRole('link', { name: 'Add lead' }));
    await save(user);
    expect(screen.getByLabelText('Customer name')).toHaveFocus();
    expect(screen.getByText('Enter a 10-digit mobile number')).toBeInTheDocument();
    expect(screen.getByText('Choose a service')).toBeInTheDocument();
  });

  it('hides and drops the post dates for "Don\'t Post"', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Piercing');
    await choose(user, 'Hot');
    await user.type(screen.getByLabelText('Budget (₹)'), '1000');
    await user.selectOptions(screen.getByLabelText('Booking status'), 'Completed');
    await user.type(screen.getByLabelText('Full payment received (₹)'), '1000');
    expect(screen.queryByLabelText('Main page date')).not.toBeInTheDocument();
    await choose(user, 'With Face');
    const today = (screen.getByLabelText('Work completed') as HTMLInputElement).value;
    await user.type(screen.getByLabelText('Instagram/Facebook post date'), today);
    await user.type(screen.getByLabelText('Main page date'), today);
    await choose(user, "Don't Post");
    expect(screen.queryByLabelText('Main page date')).not.toBeInTheDocument();
    await save(user);
    // Nothing is left to do, so it is in Clients and only a search finds it here
    expect(screen.queryByRole('link', { name: 'Test Customer' })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Search'), 'Test');
    expect(screen.getByRole('link', { name: 'Test Customer' }).closest('tr')).toHaveTextContent('Hot');
    await user.click(screen.getByRole('link', { name: 'Dashboard' }));
    expect(screen.getByText('Posts due today').parentElement?.querySelector('dd')).toHaveTextContent('2');
  });

  it('offers the set for removals and picks the only Ramnad executive', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Removal');
    expect(screen.getByLabelText('Set')).toBeInTheDocument();
    const branches = screen.getAllByLabelText('Branch');
    await user.selectOptions(branches[branches.length - 1] as HTMLElement, 'Ramanathapuram');
    expect(screen.getByLabelText('Executive')).toHaveValue('Executive Ramnad');
  });

  it('tracks progress, notes a repeat customer and fills a quick follow-up date', async () => {
    const user = await openLeads();
    await user.click(screen.getByRole('link', { name: 'Add lead' }));
    expect(screen.getByText('1 of 6 required fields done')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Mobile'), '9000000001');
    expect(screen.getByText('2 of 6 required fields done')).toBeInTheDocument();
    expect(screen.getByText('Also on LD-0024 (Arun Kumar)')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tomorrow' }));
    expect(screen.getByLabelText('Follow-up date')).not.toHaveValue('');
    await choose(user, 'Cold');
    await user.click(screen.getByRole('button', { name: 'Clear interest level' }));
    expect(screen.getByRole('radio', { name: 'Cold' })).not.toBeChecked();
    await save(user);
    expect(screen.getByRole('link', { name: /Enquiry/ })).toHaveTextContent('3 to fix');
  });

  it('searches and filters the list', async () => {
    const user = await openLeads();
    const rows = () => within(screen.getByRole('table', { name: 'Leads' })).getAllByRole('row').slice(1);
    expect(rows()).toHaveLength(20);
    expect(screen.getByText('1–20 of 46')).toBeInTheDocument(); // 88 without the 42 in Clients
    await user.click(screen.getByRole('button', { name: 'Page 3' }));
    expect(rows()).toHaveLength(6);
    await user.selectOptions(screen.getByLabelText('Lead status'), 'Completed');
    expect(screen.getByText('1–20 of 42')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Lead status'), '');
    // A filter starts again from the first page
    await user.selectOptions(screen.getByLabelText('Service'), 'Removal');
    expect(rows().length).toBeGreaterThan(2);
    await user.selectOptions(screen.getByLabelText('Set'), 'Set 02');
    expect(rows()).toHaveLength(1);
    await user.type(screen.getByLabelText('Search'), 'nobody');
    expect(screen.getByText('No leads match these filters.')).toBeInTheDocument();
  });
});
