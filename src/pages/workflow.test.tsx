import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { openDashboard } from '../test/app';

type User = Awaited<ReturnType<typeof openDashboard>>;
const go = (user: User, page: RegExp) =>
  user.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: page }));

describe('follow-ups', () => {
  it('logs a call, moves the lead on, and can undo it', async () => {
    const user = await openDashboard();
    await go(user, /Follow-ups/);
    expect(screen.getByRole('link', { name: 'Today 8' })).toHaveAttribute('aria-current', 'page');

    await user.click(screen.getByRole('button', { name: 'Log call with Vimal N' }));
    await user.click(screen.getByRole('button', { name: 'Save call' }));
    expect(screen.getByText('Choose what happened')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'No answer' }));
    await user.click(screen.getByRole('button', { name: 'Save call' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Vimal N is now Follow-up 1.');
    expect(screen.getByRole('link', { name: 'Today 7' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('link', { name: 'Today 8' })).toBeInTheDocument();
  });

  it('drops a lead that is not interested from every list and cancels its booking', async () => {
    const user = await openDashboard();
    await go(user, /Follow-ups/);
    await user.click(screen.getByRole('button', { name: 'Log call with Vimal N' }));
    await user.click(screen.getByRole('radio', { name: 'Not interested' }));
    expect(screen.queryByLabelText('Next follow-up date')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save call' }));
    await go(user, /Bookings/);
    await user.click(screen.getByRole('link', { name: 'Cancelled 8' }));
    expect(screen.getByRole('link', { name: 'Vimal N' })).toBeInTheDocument();
  });
});

describe('bookings', () => {
  it('moves a booking along the board', async () => {
    const user = await openDashboard();
    await go(user, /Bookings/);
    const column = (name: string) => within(screen.getByRole('region', { name }));
    expect(column('Pending').getAllByRole('listitem')).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'Advance received: Janani B' }));
    expect(column('Pending').getAllByRole('listitem')).toHaveLength(2);
    expect(column('Advance received').getByRole('link', { name: 'Janani B' })).toBeInTheDocument();
  });

  it('completes a booking in the form and comes back to the board', async () => {
    const user = await openDashboard();
    await go(user, /Bookings/);
    await user.click(screen.getAllByRole('link', { name: /^Complete:/ })[0] as HTMLElement);
    expect(screen.getByLabelText('Lead status')).toHaveValue('Completed');
    await user.click(screen.getByRole('button', { name: 'Save lead' }));
    expect(screen.getByRole('heading', { name: 'Bookings' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Completed 51' })).toBeInTheDocument();
  });
});

describe('tattoo numbers', () => {
  it('waits for the paper count, continues from it, and can be corrected or undone', async () => {
    const user = await openDashboard();
    await go(user, /Bookings/);
    await user.click(screen.getByRole('link', { name: 'Completed 50' }));
    const table = () => within(screen.getByRole('table', { name: 'Completed bookings' }));
    /** Adds up every page of the list. */
    const waiting = async () => {
      let total = 0;
      for (const page of ['Page 1', 'Page 2', 'Page 3']) {
        await user.click(screen.getByRole('button', { name: page }));
        total += table().queryAllByText('Waiting').length;
      }
      return total;
    };
    expect(await waiting()).toBe(30);

    const input = () => screen.getByLabelText('Last Coimbatore number on paper');
    const save = () => user.click(screen.getByRole('button', { name: 'Save the Coimbatore number' }));
    await user.type(input(), 'abc');
    await save();
    expect(screen.getByText('Enter the last number as digits, such as 1250')).toBeInTheDocument();
    await user.clear(input());
    await user.type(input(), '1250');
    await save();
    // The oldest work has the lowest number, on the last page
    expect(await waiting()).toBe(11); // Ramnad has its own count
    expect(table().getByText('CBE-1251')).toBeInTheDocument();
    expect(screen.getByText('Next: CBE-1270')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Correct the Coimbatore number' }));
    await user.clear(input());
    await user.type(input(), '1300');
    await save();
    expect(table().getByText('CBE-1301')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByText('Next: CBE-1270')).toBeInTheDocument();
  });
});

describe('posts', () => {
  it('opens from the dashboard and records sharing with the client', async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('link', { name: 'Posts due today: Instagram, Facebook' }));
    expect(screen.getByRole('link', { name: 'Today 2' })).toBeInTheDocument();
    const [box] = screen.getAllByRole('checkbox');
    await user.click(box as HTMLElement);
    expect(screen.getAllByRole('checkbox')[0]).toBeChecked();
    expect(screen.getByRole('status')).toHaveTextContent('marked as shared');
  });
});
