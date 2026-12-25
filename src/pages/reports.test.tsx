import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { openDashboard } from '../test/app';

describe('reports', () => {
  it('shows every tab and keeps the chosen period between them', async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('link', { name: 'Reports' }));
    expect(screen.getByRole('table', { name: 'Admin performance' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Last 3 months' }));

    await user.click(screen.getByRole('link', { name: 'Work' }));
    expect(screen.getByRole('button', { name: 'Last 3 months' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('table', { name: 'Artists' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Amount' }));
    expect(
      within(screen.getByRole('table', { name: 'Enquiry value by source' })).getAllByText('Earlier'),
    ).toHaveLength(3); // two admins and the total

    await user.click(screen.getByRole('link', { name: 'OTD delivery' }));
    const rows = within(screen.getByRole('table', { name: 'Delivery by admin' })).getAllByRole('row');
    expect(rows).toHaveLength(3);
  });
});
