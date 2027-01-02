import { act, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { logIn, openDashboard } from '../test/app';
import type { Lead } from '../types/lead';

it('finds a customer from any page', async () => {
  const user = await openDashboard();
  await user.type(screen.getByRole('searchbox', { name: 'Search customers' }), 'Vimal N{Enter}');
  expect(screen.getByRole('heading', { level: 1, name: 'Enquiries' })).toBeInTheDocument();
  const rows = within(screen.getByRole('table', { name: 'Leads' })).getAllByRole('row');
  expect(rows).toHaveLength(2);
  expect(rows[1]).toHaveTextContent('Vimal N');
});

it('finds a customer by the whole Aadhaar number, and keeps it out of the address', async () => {
  const user = await openDashboard();
  const key = 'vyuooha-crm-leads-v11';
  const leads = JSON.parse(localStorage.getItem(key) ?? '[]') as Lead[];
  const saved = JSON.stringify(
    leads.map((lead) => (lead.customerName === 'Vimal N' ? { ...lead, aadhaarNumber: '234567890123' } : lead)),
  );
  localStorage.setItem(key, saved);
  act(() => void window.dispatchEvent(new StorageEvent('storage', { key, newValue: saved })));
  await user.type(screen.getByRole('searchbox', { name: 'Search customers' }), '2345 6789 0123{Enter}');
  const rows = () => within(screen.getByRole('table', { name: 'Leads' })).getAllByRole('row');
  expect(rows()).toHaveLength(2);
  expect(rows()[1]).toHaveTextContent('Vimal N');
  expect(document.body).not.toHaveTextContent('0123');
  // Part of the number finds nobody
  await user.type(screen.getByLabelText('Search'), '{Backspace}');
  expect(screen.getByText(/enter all 12 digits/)).toBeInTheDocument();
  await user.clear(screen.getByLabelText('Search'));
  await user.type(screen.getByLabelText('Search'), 'Vimal');
  expect(screen.getByLabelText('Search')).toHaveValue('Vimal');
  expect(rows()).toHaveLength(2);
});

it('starts a new booking', async () => {
  const user = await openDashboard();
  await user.click(screen.getByRole('link', { name: '+ New Booking' }));
  expect(screen.getByRole('heading', { level: 1, name: 'Add lead' })).toBeInTheDocument();
});

it('gives an artist no search and no booking button', async () => {
  await logIn('vetri');
  expect(screen.queryByRole('searchbox', { name: 'Search customers' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: '+ New Booking' })).not.toBeInTheDocument();
});

it('lists today’s appointments and the newest leads for the MD', async () => {
  await openDashboard();
  const today = within(screen.getByRole('region', { name: 'Today’s appointments' }));
  expect(today.getByText(/^\d+ to come, \d+ done$/)).toBeInTheDocument();
  expect(within(screen.getByRole('region', { name: 'Latest leads' })).getAllByRole('listitem')).toHaveLength(5);
});
