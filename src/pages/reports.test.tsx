import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { openDashboard } from '../test/app';

describe('reports', () => {
  it('shows every tab and keeps the chosen period between them', async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('link', { name: 'Reports' }));
    expect(screen.getByRole('link', { name: 'Daily work report' })).toHaveAttribute('aria-current', 'page');
    await user.click(screen.getByRole('button', { name: 'Last 3 months' }));

    await user.click(screen.getByRole('link', { name: 'Total report' }));
    const executives = within(screen.getByRole('table', { name: 'Executive performance' }));
    expect(executives.getAllByRole('row')[1]).toHaveTextContent(/^1Executive/);

    await user.click(screen.getByRole('link', { name: 'Work dashboard' }));
    expect(screen.getByRole('table', { name: 'Completed works by month' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Artist ranking' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Daily work report' }));
    expect(screen.getByRole('button', { name: 'Last 3 months' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('table', { name: 'Artists' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Branch report' }));
    expect(
      within(screen.getByRole('table', { name: 'Enquiry value by source' })).getAllByText('Earlier'),
    ).toHaveLength(3); // the two executives of the branch and the total

    await user.click(screen.getByRole('link', { name: 'OTD delivery' }));
    const rows = within(screen.getByRole('table', { name: 'Days to convert by executive' })).getAllByRole('row');
    expect(rows).toHaveLength(3); // the header and two executives
    expect(screen.getByLabelText('Planned days')).toHaveValue(3);
    expect(screen.getByRole('table', { name: 'OTD delivery' })).toBeInTheDocument();
  });
});
