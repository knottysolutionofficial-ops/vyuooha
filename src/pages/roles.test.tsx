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

const WORK = [
  '/dashboard', '/leads', '/appointments', '/clients', '/billing', '/stock', '/purchases',
];

describe('what each role can open', () => {
  it.each([
    ['md', [...WORK, '/attendance', '/reports', '/users']],
    ['manager', [...WORK, '/my-attendance', '/attendance', '/reports', '/users']],
    ['admin1', [...WORK, '/my-performance', '/my-attendance']],
    ['admin2', [...WORK, '/my-performance', '/my-attendance']],
    ['vetri', ['/dashboard', '/my-bookings', '/my-performance', '/my-attendance']],
  ])('%s', async (username, pages) => {
    await logIn(username);
    expect(menu()).toEqual(pages);
  });

  it.each([
    ['U-1', '/leads', ['/leads', '/follow-ups']],
    ['U-1', '/follow-ups', ['/leads', '/follow-ups']],
    ['U-1', '/billing', ['/billing', '/prices']],
    ['U-1', '/stock', ['/stock', '/stock?view=work', '/stock?view=history']],
    ['U-1', '/backup', ['/users', '/backup']],
    ['U-4', '/clients', ['/clients', '/posts']],
    ['U-3', '/clients', null],
    ['U-1', '/reports', null],
  ])('links %s on %s to the other pages of that menu entry', (userId, path, pages) => {
    sessionStorage.setItem('vyuooha-crm-user-id', userId);
    sessionStorage.setItem('vyuooha-crm-branch', `${userId} Coimbatore`);
    open(path);
    const nav = screen.queryByRole('navigation', { name: /^More in / });
    expect(nav && within(nav).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(pages);
    if (nav) expect(within(nav).getByRole('link', { current: 'page' })).toHaveAttribute('href', path);
  });

  it.each([
    ['admin1', '/posts'],
    ['admin2', '/users'],
    ['admin1', '/reports'],
    ['admin1', '/attendance'],
    ['vetri', '/attendance'],
    ['vetri', '/reports'],
    ['vetri', '/leads/CBE-TAT-0001/view'],
  ])('sends %s away from %s', (username, path) => {
    const ids: Record<string, string> = { admin2: 'U-4', admin1: 'U-3', vetri: 'U-5' };
    sessionStorage.setItem('vyuooha-crm-user-id', ids[username] ?? '');
    open(path);
    expect(screen.getByRole('heading', { level: 1, name: /^Good .*, Vyuooha$/ })).toBeInTheDocument();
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
    await user.click(await screen.findByRole('link', { name: /^Enquiries/ }));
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
