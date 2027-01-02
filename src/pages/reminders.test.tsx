import { cleanup, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { followUpView } from '../leads/workflow';
import { createMockLeads } from '../data/mockLeads';
import { outcomesOf } from '../reports/report';
import type { Lead } from '../types/lead';
import { fillNewLead, logIn, openLeads, openMore, save } from '../test/app';

describe('reminders on screen', () => {
  it('shows an admin missed work on the dashboard, and logging the call clears it', async () => {
    const user = await logIn('admin1');
    const card = within(screen.getByRole('region', { name: 'Needs attention' }));
    const missed = () => Number(/(\d+) missed/.exec(screen.getByRole('button', { name: /^Reminders/ }).getAttribute('aria-label') ?? '')?.[1]);
    const before = missed();
    expect(before).toBeGreaterThan(0);
    await user.click(card.getByRole('button', { name: /^Overdue follow-ups/ }));
    await user.click(card.getAllByRole('button', { name: /^Log a call with/ })[0] as HTMLElement);
    await user.click(screen.getByRole('radio', { name: 'No answer' }));
    await user.click(screen.getByRole('button', { name: 'Save call' }));
    expect(missed()).toBe(before - 1);

    await user.click(screen.getByRole('button', { name: /^Reminders/ }));
    await user.click(screen.getByRole('link', { name: /^Overdue follow-ups/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'Follow-ups' })).toBeInTheDocument();
    expect(document.title).toMatch(/^\(\d+\) Vyuooha/);
  });

  it('keeps changes for the next tab', async () => {
    const user = await logIn('admin1');
    await user.click(screen.getAllByRole('button', { name: /^Log a call with/ })[0] as HTMLElement);
    await user.click(screen.getByRole('radio', { name: 'No answer' }));
    await user.click(screen.getByRole('button', { name: 'Save call' }));
    const label = screen.getByRole('button', { name: /^Reminders/ }).getAttribute('aria-label');
    cleanup();
    sessionStorage.clear();
    await logIn('md', 'Coimbatore');
    expect(screen.getByRole('button', { name: /^Reminders/ })).toHaveAttribute('aria-label', label);
  });
});

describe('rules that were wrong before', () => {
  it('has a follow-up date only until the booking, then only the appointment', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Piercing');
    await user.click(screen.getByRole('button', { name: 'Tomorrow' }));
    expect(screen.getByLabelText('Follow-up date')).not.toHaveValue('');
    await user.click(screen.getByRole('radio', { name: 'Booked' }));
    expect(screen.queryByLabelText('Follow-up date')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Total amount (₹)'), '1000');
    await user.type(screen.getByLabelText('Advance received (₹)'), '500');
    await save(user);
    await openMore(user, 'Test Customer');
    await user.click(screen.getByRole('link', { name: 'View Test Customer' }));
    expect(screen.queryByText('Follow-up')).not.toBeInTheDocument();
    expect(screen.getByText('Appointment').nextElementSibling).toHaveTextContent('Day not fixed');
    const [lead] = createMockLeads(new Date()).filter((item) => item.bookingStatus === 'Advance Received');
    expect(lead?.followUpDate).toBeNull();
    // Saved before this rule, with a date that has passed
    expect(followUpView({ ...lead, followUpDate: '2020-01-01' } as Lead, '2026-12-26')).toBeNull();
  });

  it('does not report a lost lead as pending', () => {
    const [lead] = createMockLeads(new Date());
    const lost = { ...lead, leadStatus: 'Lost', bookingStatus: 'Pending' } as Lead;
    expect(outcomesOf([lost])).toEqual({ total: 1, completed: 0, pending: 0, cancelled: 1, lost: 1 });
  });
});
