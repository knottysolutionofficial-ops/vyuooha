import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { openLeads } from '../test/app';
import { pageNumbers, withoutPages } from './Paged';

describe('pages of a list', () => {
  it('shows the ends and the neighbours of the current page', () => {
    expect(pageNumbers(1, 3)).toEqual([1, 2, 3]);
    expect(pageNumbers(5, 9)).toEqual([1, null, 4, 5, 6, null, 9]);
  });

  it('forgets every page but keeps the filters', () => {
    const params = new URLSearchParams('view=active&page=2&page-pending=3');
    expect(withoutPages(params).toString()).toBe('view=active');
  });

  it('comes back to the same page after viewing a lead', async () => {
    const user = await openLeads();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    const table = () => within(screen.getByRole('table', { name: 'Leads' }));
    const [more] = table().getAllByRole('button', { name: /^More for / });
    await user.click(more as HTMLElement);
    await user.click(table().getByRole('link', { name: /^View / }));
    await user.click(screen.getByRole('link', { name: 'Back' }));
    expect(screen.getByText('21–28 of 28')).toBeInTheDocument();
  });
});
