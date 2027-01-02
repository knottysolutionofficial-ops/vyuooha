import { screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { logIn, openDashboard } from '../test/app';

it('finds a customer from any page', async () => {
  const user = await openDashboard();
  await user.type(screen.getByRole('searchbox', { name: 'Search customers' }), 'Vimal N{Enter}');
  expect(screen.getByRole('heading', { level: 1, name: 'Enquiries' })).toBeInTheDocument();
  const rows = within(screen.getByRole('table', { name: 'Leads' })).getAllByRole('row');
  expect(rows).toHaveLength(2);
  expect(rows[1]).toHaveTextContent('Vimal N');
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
