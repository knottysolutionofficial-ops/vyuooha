import { cleanup, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { logIn, open, openDashboard } from '../test/app';
import type { Lead } from '../types/lead';

type User = Awaited<ReturnType<typeof openDashboard>>;
const go = (user: User, page: RegExp) =>
  user.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: page }));

describe('follow-ups', () => {
  it('logs a call, moves the lead on, and can undo it', async () => {
    const user = await openDashboard();
    await go(user, /Follow-ups/);
    expect(screen.getByRole('link', { name: 'Overdue 2' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Today 3' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^(No date|Call now)/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /^Today \d/ }));
    await user.click(screen.getByRole('button', { name: 'Log call with Vimal N' }));
    await user.click(screen.getByRole('button', { name: 'Save call' }));
    expect(screen.getByText('Choose what happened')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'No answer' }));
    await user.click(screen.getByRole('button', { name: 'Save call' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Vimal N is now Follow-up 1.');
    expect(screen.getByRole('link', { name: 'Today 2' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('link', { name: 'Today 3' })).toBeInTheDocument();
  });

  it('drops a lead that is not interested from every list and cancels its booking', async () => {
    const user = await openDashboard();
    await go(user, /Follow-ups/);
    await user.click(screen.getByRole('link', { name: /^Today \d/ }));
    await user.click(screen.getByRole('button', { name: 'Log call with Vimal N' }));
    await user.click(screen.getByRole('radio', { name: 'Not interested' }));
    expect(screen.queryByLabelText('Next follow-up date')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save call' }));
    await go(user, /^Appointments/);
    await user.click(screen.getByRole('link', { name: 'Cancelled 6' }));
    expect(screen.getByRole('link', { name: 'Vimal N' })).toBeInTheDocument();
  });
});

describe('appointments', () => {
  it('opens on the calendar, and an old bookings address opens the list', async () => {
    const user = await openDashboard();
    await go(user, /^Appointments/);
    expect(screen.getByRole('link', { name: 'Calendar' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('group', { name: 'Appointments' })).toBeInTheDocument();
    cleanup();
    open('/bookings?view=cancelled');
    expect(screen.getByRole('heading', { level: 1, name: 'Appointments' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Cancelled appointments' })).toBeInTheDocument();
    cleanup();
    open('/bookings');
    expect(screen.getByRole('region', { name: 'Coming up' })).toBeInTheDocument();
  });

  it('groups booked appointments by day', async () => {
    const user = await openDashboard();
    await go(user, /^Appointments/);
    await user.click(screen.getByRole('link', { name: /^Booked \d/ }));
    const column = (name: string) => within(screen.getByRole('region', { name }));
    expect(column('Today and earlier').getAllByRole('listitem')).toHaveLength(1);
    expect(column('Coming up').getAllByRole('listitem')).toHaveLength(4);
  });

  it('leaves finished work with a balance to Billing', async () => {
    await openDashboard();
    const key = 'vyuooha-crm-leads-v11';
    const leads = JSON.parse(localStorage.getItem(key) ?? '[]') as Lead[];
    const waiting = leads.filter(
      (lead) => lead.bookingStatus === 'Advance Received' && lead.branch === 'Coimbatore',
    );
    const done = waiting.find((lead) => lead.bill && lead.appointmentDate) as Lead;
    done.bookingCompletedDate = done.date;
    localStorage.setItem(key, JSON.stringify(leads));
    cleanup();
    open('/appointments?view=booked');
    expect(screen.getByRole('link', { name: `Booked ${waiting.length - 1}` })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Balance to collect' })).not.toBeInTheDocument();
    expect(screen.queryByText(done.customerName)).not.toBeInTheDocument();
    expect(screen.queryByText(/to collect/)).not.toBeInTheDocument();
    cleanup();
    open('/billing');
    expect(screen.getByRole('link', { name: done.customerName })).toBeInTheDocument();
  });

  it('completes a booking from its details, and the card shows only who, what and when', async () => {
    const user = await openDashboard();
    await go(user, /^Appointments/);
    await user.click(screen.getByRole('link', { name: /^Booked \d/ }));
    const card = within(screen.getByRole('region', { name: 'Coming up' })).getAllByRole('listitem')[0];
    expect(card).toHaveTextContent(/20\d\d/);
    expect(card).not.toHaveTextContent(/₹|Artist|Booked on|Complete|Cancel/);
    await user.click(within(card as HTMLElement).getByRole('link'));
    expect(screen.getByText('Booked on')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel booking' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Complete' }));
    expect(screen.getByRole('radio', { name: 'Completed' })).toBeChecked();
    const balance = /Balance ₹([\d,]+)/.exec(document.body.textContent ?? '')?.[1] ?? '';
    await user.type(screen.getByLabelText('Full payment received (₹)'), balance);
    await user.click(screen.getByRole('button', { name: 'Save lead' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Appointments' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Completed 31' })).toBeInTheDocument();
  });
});

describe('tattoo numbers', () => {
  it('counts from 1, and can continue from the paper count, be corrected or undone', async () => {
    const user = await openDashboard();
    await go(user, /^Appointments/);
    await user.click(screen.getByRole('link', { name: 'Completed 30' }));
    const table = () => within(screen.getByRole('table', { name: 'Completed appointments' }));
    expect(screen.queryByText('Waiting')).not.toBeInTheDocument();
    expect(screen.getByText('Next: CBE-20')).toBeInTheDocument();
    expect(screen.queryByText(/^Next: RMD/)).not.toBeInTheDocument();
    // The oldest work has the lowest number, on the last page
    await user.click(screen.getByRole('button', { name: 'Page 2' }));
    await user.click(screen.getByRole('button', { name: 'Correct the Coimbatore number' }));

    const input = () => screen.getByLabelText('Last Coimbatore number on paper');
    const save = () => user.click(screen.getByRole('button', { name: 'Save the Coimbatore number' }));
    await user.clear(input());
    await user.type(input(), 'abc');
    await save();
    expect(screen.getByText('Enter the last number as digits, such as 1250')).toBeInTheDocument();
    await user.clear(input());
    await user.type(input(), '1250');
    await save();
    expect(table().getByText('CBE-1251')).toBeInTheDocument();
    expect(screen.getByText('Next: CBE-1270')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Correct the Coimbatore number' }));
    await user.clear(input());
    await user.type(input(), '1300');
    await save();
    expect(table().getByText('CBE-1301')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByText('Next: CBE-1270')).toBeInTheDocument();

    // Ramnad has its own count
    cleanup();
    sessionStorage.clear();
    const other = await logIn('md', 'Ramanathapuram');
    await go(other, /^Appointments/);
    await other.click(screen.getByRole('link', { name: 'Completed 20' }));
    expect(screen.getByText('Next: RMD-12')).toBeInTheDocument();
  });
});

describe('posts', () => {
  it('asks about the post first, and moves a client who wants none straight to Clients', async () => {
    const user = await logIn('md', 'Ramanathapuram');
    await go(user, /^Posts/);
    expect(screen.getByRole('link', { name: 'To do 4' })).toHaveAttribute('aria-current', 'page');
    const row = screen.getAllByText('Ask about the post')[0]?.closest('tr') as HTMLElement;
    await user.click(within(row).getByRole('button', { name: /^Edit post/ }));
    await user.click(screen.getByRole('radio', { name: "Don't Post" }));
    await user.click(screen.getByRole('button', { name: 'Save post' }));
    expect(screen.getByRole('status')).toHaveTextContent('Now in Clients.');
    expect(screen.getByRole('link', { name: 'To do 3' })).toBeInTheDocument();
  });

  it('records sharing with the client', async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('link', { name: /^Posts/ }));
    expect(screen.getByRole('link', { name: 'To do 3' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Edit post for Suresh Babu' }));
    await user.click(screen.getByLabelText('Shared with client'));
    await user.click(screen.getByRole('button', { name: 'Save post' }));
    const row = screen.getByRole('link', { name: 'Suresh Babu' }).closest('tr');
    expect(row).toHaveTextContent('Upload to social media');
    expect(row).not.toHaveTextContent('Share with client');
  });
});
