import { cleanup, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createMockLeads } from '../data/mockLeads';
import { logIn } from '../test/app';
import type { Lead } from '../types/lead';
import { adminWork, artistWork, customerRating, recentMonths } from './performance';

const [sample] = createMockLeads(new Date(2026, 11, 28)).filter((lead) => lead.service === 'Piercing');
if (!sample) throw new Error('No piercing among the fake leads');
const lead = (patch: Partial<Lead>) =>
  ({ ...sample, executive: 'A', artist: 'B', starRating: null, ...patch }) as Lead;
const december = { from: '2026-12-01', to: '2026-12-28' };

const switchTo = async (username: string) => {
  cleanup();
  sessionStorage.clear();
  return logIn(username);
};

describe('counting work', () => {
  it('lists this month to date and the whole months before it, across a new year', () => {
    const months = recentMonths('2027-02-10', 4);
    expect(months.map(({ key }) => key)).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']);
    expect(months[0]?.period).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(months[3]?.period).toEqual({ from: '2027-02-01', to: '2027-02-10' });
  });

  it('counts an admin by enquiry day and advance day', () => {
    const leads = [
      lead({ date: '2026-12-02', bookingConfirmedDate: null }),
      lead({ date: '2026-11-20', bookingConfirmedDate: '2026-12-05', actualBudget: 3000 }),
      lead({ date: '2026-12-02', bookingConfirmedDate: '2026-12-05', executive: 'Other' }),
    ];
    expect(adminWork(leads, 'A', december)).toEqual({ leads: 1, booked: 1, value: 3000 });
  });

  it('counts an artist by the day the work was finished, and averages only given ratings', () => {
    const leads = [
      lead({ bookingCompletedDate: '2026-12-05', actualBudget: 1000, starRating: 5 }),
      lead({ bookingCompletedDate: '2026-12-06', actualBudget: 2000, starRating: 4 }),
      lead({ bookingCompletedDate: '2026-12-07', actualBudget: 500 }),
      lead({ bookingCompletedDate: '2026-11-30', actualBudget: 9000, starRating: 1 }),
      lead({ bookingCompletedDate: null }),
    ];
    expect(artistWork(leads, 'B', december)).toEqual({ works: 3, amount: 3500, sets: 0, rating: 4.5 });
    expect(customerRating([])).toBeNull();
  });
});

describe('star ratings', () => {
  it('are separate for each branch, and the manager sees the branch chosen after the login', async () => {
    const first = await logIn('manager', 'Ramanathapuram');
    await first.click(screen.getByRole('button', { name: 'Rate Executive Ramnad, Ramanathapuram' }));
    await first.click(screen.getByRole('radio', { name: '2' }));
    await first.click(screen.getByRole('button', { name: 'Save rating' }));

    const user = await switchTo('manager');
    expect(screen.getByRole('button', { name: 'Rate Executive Coimbatore, Coimbatore' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Staff performance, Coimbatore' })).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Staff performance, Ramanathapuram' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Artist Munish')).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /^Enquiries/ }));
    expect(screen.getByText('28 shown')).toBeInTheDocument();

    await switchTo('admin2');
    const own = within(screen.getByRole('region', { name: 'Ramanathapuram' }));
    expect(own.getByRole('img', { name: '2 of 5 stars' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Coimbatore' })).not.toBeInTheDocument();
  });

  it('are given by the manager and seen only by the person rated', async () => {
    const user = await logIn('manager');
    await user.click(screen.getByRole('button', { name: 'Artists' }));
    await user.click(screen.getByRole('button', { name: 'Rate Artist Vetri, Coimbatore' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.click(dialog.getByRole('button', { name: 'Save rating' }));
    expect(dialog.getByText('Choose 1 to 5 stars')).toBeInTheDocument();
    await user.click(dialog.getByRole('radio', { name: '4' }));
    await user.type(dialog.getByLabelText('Note'), 'Neat line work');
    await user.click(dialog.getByRole('button', { name: 'Save rating' }));
    expect(
      screen.getByRole('button', { name: 'Change rating for Artist Vetri, Coimbatore' }),
    ).toBeInTheDocument();

    await switchTo('vetri');
    const mine = within(screen.getByRole('region', { name: 'My performance' }));
    expect(mine.getByRole('img', { name: '4 of 5 stars' })).toBeInTheDocument();
    expect(mine.getByText('Neat line work')).toBeInTheDocument();
    expect(mine.getByText('Rated by Manager')).toBeInTheDocument();
    expect(screen.getByText('Coimbatore branch')).toBeInTheDocument();
    expect(document.querySelector('main')).not.toHaveTextContent('₹');

    await switchTo('pranav');
    expect(screen.getByText('Not rated for this month yet')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('Neat line work');
  });

  it('can be undone, and an admin cannot give them', async () => {
    const user = await logIn('md', 'Ramanathapuram');
    await user.click(screen.getByRole('button', { name: 'Rate Executive Ramnad, Ramanathapuram' }));
    await user.click(screen.getByRole('radio', { name: '5' }));
    await user.click(screen.getByRole('button', { name: 'Save rating' }));
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('button', { name: 'Rate Executive Ramnad, Ramanathapuram' })).toBeInTheDocument();

    await switchTo('admin1');
    expect(screen.getByRole('region', { name: 'My performance' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Rate / })).not.toBeInTheDocument();
    expect(screen.queryByText(/^Staff performance/)).not.toBeInTheDocument();
  });
});

describe('the staff performance filters', () => {
  const open = async () => {
    const user = await logIn('md');
    return { user, card: within(screen.getByRole('region', { name: 'Staff performance, Coimbatore' })) };
  };

  it('show one team at a time, and only the people not rated yet', async () => {
    const { user, card } = await open();
    expect(card.queryByText('Artist Vetri')).not.toBeInTheDocument();
    await user.click(card.getByRole('button', { name: 'Artists' }));
    expect(card.queryByRole('button', { name: 'See Executive Coimbatore' })).not.toBeInTheDocument();

    await user.selectOptions(card.getByLabelText('Show'), 'Not rated yet');
    await user.click(card.getByRole('button', { name: 'Rate Artist Vetri, Coimbatore' }));
    await user.click(screen.getByRole('radio', { name: '4' }));
    await user.click(screen.getByRole('button', { name: 'Save rating' }));
    expect(card.queryByRole('button', { name: 'See Artist Vetri' })).not.toBeInTheDocument();
    expect(card.getByText(/^1 of 5 rated for/)).toBeInTheDocument();

    await user.click(card.getByRole('button', { name: 'Clear filters' }));
    expect(card.getByRole('button', { name: 'See Artist Vetri' })).toBeInTheDocument();
  });

  it('show one person beside the month before, with a link to their late calls', async () => {
    const { user, card } = await open();
    await user.click(card.getByRole('button', { name: 'See Executive Coimbatore' }));
    expect(card.getByLabelText('Employee')).toHaveValue('Executive Coimbatore');
    expect(card.queryByRole('table')).not.toBeInTheDocument();
    expect(card.getAllByText(/^By this day last month: /)).toHaveLength(3);
    await user.click(card.getByRole('link', { name: 'See these calls' }));
    expect(screen.getByLabelText('Executive')).toHaveValue('Executive Coimbatore');
  });

  it('sort by name, and leave out late calls for an earlier month', async () => {
    const { user, card } = await open();
    await user.click(card.getByRole('button', { name: 'Artists' }));
    await user.selectOptions(card.getByLabelText('Sort by'), 'Name');
    const names = card.getAllByRole('button', { name: /^See / }).map((button) => button.textContent ?? '');
    expect(names).toEqual([...names].sort());

    await user.click(card.getByRole('button', { name: 'Executives' }));
    await user.selectOptions(card.getByLabelText('Show'), 'With late calls');
    const month = card.getByLabelText<HTMLSelectElement>('Month');
    await user.selectOptions(month, month.options[1]?.value ?? '');
    expect(card.getByLabelText('Show')).toHaveValue('Everyone');
    expect(card.queryByText('Late calls now')).not.toBeInTheDocument();
  });
});

describe('the My performance page', () => {
  it('shows an executive only their own leads, and what to improve', async () => {
    const user = await logIn('admin1');
    await user.click(screen.getByRole('link', { name: 'My performance' }));
    expect(screen.getByRole('heading', { level: 1, name: 'My performance' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open overdue follow-ups' })).toHaveAttribute(
      'href',
      '/follow-ups?view=overdue',
    );
    const leads = JSON.parse(localStorage.getItem('vyuooha-crm-leads-v11') ?? '[]') as Lead[];
    const waiting = within(screen.getByRole('table', { name: 'My leads waiting too long' }));
    const ids = waiting.getAllByText(/^(CBE|RMD)-/).map((cell) => cell.textContent);
    expect(ids.length).toBeGreaterThan(0);
    expect(
      ids.every((id) => leads.find((item) => item.leadId === id)?.executive === 'Executive Coimbatore'),
    ).toBe(true);
    expect(document.querySelector('main')).not.toHaveTextContent(/SPL|Ramnad|Artist/);
  });

  it('shows an artist their work without money or other artists', async () => {
    const user = await logIn('vetri');
    await user.click(screen.getByRole('link', { name: 'My performance' }));
    await user.selectOptions(screen.getByLabelText('Month'), screen.getAllByRole('option')[1] as HTMLElement);
    const leads = JSON.parse(localStorage.getItem('vyuooha-crm-leads-v11') ?? '[]') as Lead[];
    const rows = within(screen.getByRole('table', { name: 'My work report' })).getAllByRole('row').slice(1);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const name = within(row).getAllByRole('cell')[1]?.textContent;
      expect(leads.some((item) => item.customerName === name && item.artist === 'Artist Vetri')).toBe(true);
    }
    const main = document.querySelector('main');
    expect(main).not.toHaveTextContent(/₹|Pranav|Dinesh Sir|Munish/);
    expect(main).not.toHaveTextContent(/\d{5} \d{5}/);
  });
});
