import { cleanup, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createMockLeads } from '../data/mockLeads';
import { logIn, open, openStep } from '../test/app';
import type { FollowUpRecord, Lead } from '../types/lead';
import { addDays, formatDate, toIsoDate } from '../utils/dates';
import { followUpItems, recordOf } from './callLog';

const KEY = 'vyuooha-crm-leads-v11';
const saved = () => JSON.parse(localStorage.getItem(KEY) ?? '[]') as Lead[];
const day = (count: number) => toIsoDate(addDays(new Date(), count));
const open1 = createMockLeads(new Date()).find((lead) => lead.leadStatus === 'Contacted') as Lead;
const lead = { ...open1, followUpDate: '2026-12-10', followUpDates: ['2026-12-10'] } as Lead;
const at = new Date(2026, 11, 12, 10, 0);

describe('the follow-up record', () => {
  it('writes down every way a follow-up can be moved or closed without a call', () => {
    const what = (change: Partial<Lead>) => recordOf({ ...lead, ...change } as Lead, lead, 'A', at);
    expect(what({ followUpDate: '2026-12-20' })).toMatchObject({
      what: 'Date changed', call: false, by: 'A', due: '2026-12-10', next: '2026-12-20',
    });
    expect(what({ followUpDate: null })?.what).toBe('Date removed');
    expect(what({ leadStatus: 'Lost' })?.what).toBe('Marked lost');
    expect(what({ bookingStatus: 'Advance Received' })?.what).toBe('Booked');
    expect(what({ leadStatus: 'Follow-up 3' })).toMatchObject({ what: 'Status changed', due: null });
    expect(what({ remarks: 'More' })).toBeNull();
  });

  it('keeps a missed follow-up on its day after the date is moved', () => {
    const states = (record: Partial<FollowUpRecord>) => {
      const line = { at: at.toISOString(), by: 'A', call: true, what: 'No answer', note: '', due: '2026-12-10', next: '2026-12-20', ...record };
      const moved = { ...lead, followUpDate: '2026-12-20', followUpDates: ['2026-12-10', '2026-12-20'], callLog: [line] } as Lead;
      return followUpItems([moved], '2026-12-15').map(({ date, state }) => [date, state]);
    };
    expect(states({ call: false })).toEqual([['2026-12-10', 'Not called'], ['2026-12-20', 'To call']]);
    expect(states({})).toEqual([['2026-12-10', 'Called late'], ['2026-12-20', 'To call']]);
    expect(states({ at: new Date(2026, 11, 10, 9).toISOString() })[0]).toEqual(['2026-12-10', 'Called']);
  });
});

describe('admins and the follow-up record', () => {
  it('cannot move a set date in the form, and Undo leaves the call in the record', async () => {
    const user = await logIn('admin1');
    await user.click(screen.getByRole('link', { name: /^Follow-ups,/ }));
    expect(screen.queryByLabelText('Executive')).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /^Today \d/ }));
    await user.click(screen.getByRole('button', { name: 'Log call with Vimal N' }));
    await user.click(screen.getByRole('radio', { name: 'No answer' }));
    await user.type(screen.getByLabelText('Note'), 'Rang twice');
    await user.click(screen.getByRole('button', { name: 'Save call' }));
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    const vimal = saved().find(({ customerName }) => customerName === 'Vimal N') as Lead;
    expect(vimal.followUpDate).toBe(day(0));
    expect(vimal.callLog).toHaveLength(1);
    expect(vimal.callLog?.[0]).toMatchObject({
      by: 'Executive Coimbatore', call: true, what: 'No answer', note: 'Rang twice', due: day(0), undone: true,
    });

    await user.click(screen.getByRole('link', { name: 'Vimal N' }));
    await openStep(user, 'Booking and payment');
    expect(screen.getByLabelText('Follow-up date')).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: 'Tomorrow' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Call status')).not.toBeInTheDocument();
    // Closing it in the form without a call is written down too
    await user.click(screen.getByRole('radio', { name: 'Cancelled' }));
    await user.click(screen.getByRole('button', { name: 'Save lead' }));

    cleanup();
    sessionStorage.clear();
    const md = await logIn('md');
    await md.click(screen.getByRole('link', { name: /^Follow-ups/ }));
    await md.click(screen.getByRole('link', { name: 'Call record' }));
    const table = screen.getByRole('table', { name: 'Call record' });
    expect(table).toHaveTextContent('Undone afterwards');
    expect(table).toHaveTextContent('Marked lostNo call logged');
    await md.click(screen.getByRole('link', { name: 'Calendar' }));
    const due = within(screen.getByRole('region', { name: `Due today, ${formatDate(day(0))}` }));
    expect(due.getByRole('link', { name: 'Vimal N' }).closest('li')).toHaveTextContent('Not called');
  });
});

describe('the follow-up lists and calendar', () => {
  it('filters the lists, and shows the calls made on a day', async () => {
    const user = await logIn('md');
    await user.click(screen.getByRole('link', { name: /^Follow-ups,/ }));
    await user.type(screen.getByLabelText('Search'), 'Vimal');
    expect(screen.getByRole('link', { name: 'Today 1' })).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Search'));
    expect(screen.getByRole('link', { name: 'Today 3' })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Service'), 'Birthday');
    expect(screen.getByRole('link', { name: 'Today 0' })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Service'), '');

    await user.click(screen.getByRole('link', { name: /^Today \d/ }));
    await user.click(screen.getByRole('button', { name: 'Log call with Vimal N' }));
    await user.click(screen.getByRole('radio', { name: 'Call again' }));
    await user.click(screen.getByRole('button', { name: 'Save call' }));
    // The call just made and the next one are two dates of the same customer
    await user.click(screen.getByRole('link', { name: /^All follow-ups \d/ }));
    const all = () => within(screen.getByRole('table', { name: 'All follow-ups' }));
    expect(all().getAllByRole('link', { name: 'Vimal N' })).toHaveLength(2);
    await user.type(screen.getByLabelText('Date'), day(0));
    expect(all().getAllByRole('row').slice(1)).toHaveLength(3);
    expect(all().getByRole('link', { name: 'Vimal N' }).closest('tr')).toHaveTextContent('Called');
    await user.click(screen.getByRole('link', { name: 'Calendar' }));
    expect(screen.getByRole('button', { name: `${formatDate(day(0))}, 3 follow-ups` })).toBeInTheDocument();
    const calls = within(screen.getByRole('region', { name: 'Calls made this day' }));
    expect(calls.getByRole('listitem')).toHaveTextContent(/Vimal N.*Call again/);
    cleanup();
    open('/follow-ups?view=calendar&service=Academy');
    expect(screen.getByLabelText('Service')).toHaveValue('Academy');
  });
});

describe('who sees what on Follow-ups', () => {
  it('gives the MD the team by executive and one button to clear the filters', async () => {
    const user = await logIn('md');
    await user.click(screen.getByRole('link', { name: /^Follow-ups,/ }));
    const team = within(screen.getByRole('table', { name: 'Follow-ups by executive' }));
    const count = () => screen.getByRole('link', { name: /^Overdue/ }).textContent;
    const before = count();
    await user.click(team.getByRole('button', { name: 'Show only Executive Coimbatore SPL' }));
    expect(screen.getByLabelText('Executive')).toHaveValue('Executive Coimbatore SPL');
    expect(count()).not.toBe(before);
    await user.type(screen.getByLabelText('Search'), 'zzz');
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByLabelText('Search')).toHaveValue('');
    expect(count()).toBe(before);
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
  });

  it('gives an admin only the calls, starting with the late ones, also from an old No date or All address', async () => {
    const user = await logIn('admin1');
    await user.click(screen.getByRole('link', { name: /^Follow-ups,/ }));
    expect(screen.queryByRole('table', { name: 'Follow-ups by executive' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^All follow-ups/ })).not.toBeInTheDocument();
    for (const view of ['all', 'no-date']) {
      cleanup();
      open(`/follow-ups?view=${view}`);
      expect(screen.getByRole('link', { name: /^Overdue/ })).toHaveAttribute('aria-current', 'page');
    }
  });
});

describe('billing filters', () => {
  it('filters bills by service and work date', async () => {
    const user = await logIn('md');
    cleanup();
    open('/billing?show=all');
    const all = () => Number(/\d+/.exec(screen.getByRole('button', { name: /^All / }).textContent ?? '')?.[0]);
    const before = all();
    await user.selectOptions(screen.getByLabelText('Service'), 'Piercing');
    const piercings = all();
    expect(piercings).toBeGreaterThan(0);
    expect(piercings).toBeLessThan(before);
    await user.selectOptions(screen.getByLabelText('Service'), '');
    await user.type(screen.getByLabelText('Work date from'), '2099-01-01');
    expect(all()).toBe(0);
    expect(screen.getByText('No bill matches.')).toBeInTheDocument();
  });
});
