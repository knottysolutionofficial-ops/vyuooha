import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Lead } from '../types/lead';
import { logIn, open } from '../test/app';

const menu = () =>
  within(screen.getByRole('navigation', { name: 'Main' }))
    .getAllByRole('link')
    .map((link) => link.getAttribute('href'));
const stored = () =>
  JSON.parse(localStorage.getItem('vyuooha-crm-leads-v11') ?? '[]') as Lead[];

const WORK = ['/dashboard', '/leads', '/follow-ups', '/bookings', '/billing'];

describe('what each role can open', () => {
  it.each([
    ['md', [...WORK, '/posts', '/clients', '/reports', '/backup', '/users']],
    ['manager', [...WORK, '/posts', '/clients', '/reports', '/backup']],
    ['admin1', [...WORK, '/clients']],
    ['admin2', [...WORK, '/posts', '/clients']],
    ['vetri', ['/my-bookings']],
  ])('%s', async (username, pages) => {
    await logIn(username);
    expect(menu()).toEqual(pages);
  });

  it.each([
    ['admin1', '/posts', 'Dashboard'],
    ['manager', '/users', 'Dashboard'],
    ['vetri', '/leads/LD-0001/view', 'My bookings'],
  ])('sends %s away from %s', (username, path, heading) => {
    const ids: Record<string, string> = { manager: 'U-2', admin1: 'U-3', vetri: 'U-5' };
    sessionStorage.setItem('vyuooha-crm-user-id', ids[username] ?? '');
    sessionStorage.setItem('vyuooha-crm-branch', 'Coimbatore');
    open(path);
    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  });
});

describe('an artist', () => {
  it('sees only their own booked customers, without phone numbers, and fills in the tattoo', async () => {
    const user = await logIn('munish');
    const mine = stored().filter(
      (lead) => lead.artist === 'Artist Munish' && lead.bookingStatus === 'Advance Received',
    );
    const tattoo = mine.find((lead) => lead.service === 'Tattoo');
    if (!tattoo) throw new Error('No tattoo booked with Artist Munish');
    const rows = within(screen.getByRole('table', { name: 'My bookings' })).getAllByRole('row');
    expect(rows).toHaveLength(mine.length + 1);
    expect(document.body).not.toHaveTextContent(tattoo.mobile);

    await user.click(
      screen.getByRole('button', { name: `Tattoo details for ${tattoo.customerName}` }),
    );
    await user.type(screen.getByLabelText('Tattoo type'), 'Mandala');
    await user.type(screen.getByLabelText('Size'), '4 x 4 in');
    await user.click(screen.getByRole('button', { name: 'Save details' }));
    expect(stored().find((lead) => lead.leadId === tattoo.leadId)).toMatchObject({
      bookingStatus: 'Advance Received',
      tattooDetails: { tattooType: 'Mandala', size: '4 x 4 in', artist: 'Artist Munish' },
    });

    // An admin's later edit of the lead keeps what the artist wrote
    await user.click(screen.getByRole('button', { name: 'Account menu for Artist Munish' }));
    await user.click(screen.getByRole('button', { name: 'Log out' }));
    await user.type(screen.getByLabelText('Username'), 'admin1');
    await user.type(screen.getByLabelText('Password'), 'secret1');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    await user.click(await screen.findByRole('button', { name: tattoo.branch }));
    await user.click(screen.getByRole('link', { name: 'Leads' }));
    await user.type(screen.getByLabelText('Search'), tattoo.leadId);
    await user.click(screen.getByRole('link', { name: tattoo.customerName }));
    expect(screen.getByLabelText('Tattoo type')).toHaveValue('Mandala');
    await user.click(screen.getByRole('button', { name: 'Save lead' }));
    expect(stored().find((lead) => lead.leadId === tattoo.leadId)?.tattooDetails).toMatchObject({
      tattooType: 'Mandala',
    });
  });
});
