import { cleanup, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Lead } from '../types/lead';
import { enter, logIn, open, openStep } from '../test/app';

const menu = () =>
  within(screen.getByRole('navigation', { name: 'Main' }))
    .getAllByRole('link')
    .map((link) => link.getAttribute('href'));
const stored = () =>
  JSON.parse(localStorage.getItem('vyuooha-crm-leads-v11') ?? '[]') as Lead[];

const WORK = ['/dashboard', '/leads', '/follow-ups', '/appointments', '/billing', '/stock', '/prices'];

describe('what each role can open', () => {
  it.each([
    ['md', [...WORK, '/posts', '/clients', '/attendance', '/reports', '/backup', '/users']],
    ['manager', [...WORK, '/posts', '/clients', '/my-attendance', '/attendance', '/reports', '/backup', '/users']],
    ['admin1', [...WORK, '/clients', '/my-performance', '/my-attendance']],
    ['admin2', [...WORK, '/posts', '/clients', '/my-performance', '/my-attendance']],
    ['vetri', ['/dashboard', '/my-bookings', '/my-performance', '/my-attendance']],
  ])('%s', async (username, pages) => {
    await logIn(username);
    expect(menu()).toEqual(pages);
  });

  it.each([
    ['admin1', '/posts', 'Dashboard'],
    ['admin2', '/users', 'Dashboard'],
    ['admin1', '/reports', 'Dashboard'],
    ['admin1', '/attendance', 'Dashboard'],
    ['vetri', '/attendance', 'Dashboard'],
    ['vetri', '/reports', 'Dashboard'],
    ['vetri', '/leads/CBE-TAT-0001/view', 'Dashboard'],
  ])('sends %s away from %s', (username, path, heading) => {
    const ids: Record<string, string> = { admin2: 'U-4', admin1: 'U-3', vetri: 'U-5' };
    sessionStorage.setItem('vyuooha-crm-user-id', ids[username] ?? '');
    open(path);
    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  });
});

describe('an artist', () => {
  it('sees only their own booked customers, without phone numbers, and only reads the tattoo details', async () => {
    const user = await logIn('munish');
    await user.click(screen.getByRole('link', { name: 'My bookings' }));
    await user.click(screen.getByRole('link', { name: /^Booked/ }));
    const mine = stored().filter(
      (lead) => lead.artist === 'Artist Munish' && lead.bookingStatus === 'Advance Received',
    );
    const tattoo = mine.find((lead) => lead.service === 'Tattoo');
    if (!tattoo) throw new Error('No tattoo booked with Artist Munish');
    const rows = within(screen.getByRole('table', { name: 'My bookings' })).getAllByRole('row');
    expect(rows).toHaveLength(mine.length + 1);
    expect(document.body).not.toHaveTextContent(tattoo.mobile);

    expect(screen.queryByRole('button', { name: /details/i })).not.toBeInTheDocument();

    // The executive fills them in on the lead, and the artist sees them
    await user.click(screen.getByRole('button', { name: 'Account menu for Artist Munish' }));
    await user.click(screen.getByRole('button', { name: 'Log out' }));
    await user.type(screen.getByLabelText('Username'), 'admin2');
    await user.type(screen.getByLabelText('Password'), 'secret1');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    await enter(user);
    await user.click(await screen.findByRole('link', { name: 'Leads' }));
    await user.type(screen.getByLabelText('Search'), tattoo.leadId);
    await user.click(screen.getByRole('link', { name: tattoo.customerName }));
    await openStep(user, 'Service');
    await user.clear(screen.getByLabelText('Body placement'));
    await user.type(screen.getByLabelText('Body placement'), 'Forearm');
    await user.clear(screen.getByLabelText('Tattoo size'));
    await user.type(screen.getByLabelText('Tattoo size'), '4');
    await user.click(screen.getByRole('button', { name: 'Save lead' }));
    cleanup();
    sessionStorage.clear();
    const artist = await logIn('munish');
    await artist.click(screen.getByRole('link', { name: 'My bookings' }));
    await artist.click(screen.getByRole('link', { name: /^Booked/ }));
    const row = screen.getByText(tattoo.customerName).closest('tr');
    expect(row).toHaveTextContent('Forearm');
    expect(row).toHaveTextContent('4 inches');
  });
});
