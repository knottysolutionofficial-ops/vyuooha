import { cleanup, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { changeField, emptyLeadForm } from '../leads/leadForm';
import { createMockLeads } from '../data/mockLeads';
import { outcomesOf } from '../reports/report';
import type { Lead } from '../types/lead';
import { logIn, openDashboard } from '../test/app';

describe('reminders on screen', () => {
  it('shows missed work on the dashboard, and logging the call clears it', async () => {
    const user = await openDashboard();
    const card = within(screen.getByRole('region', { name: 'Needs attention' }));
    const missed = () => Number(/(\d+) missed/.exec(screen.getByRole('button', { name: /^Reminders/ }).getAttribute('aria-label') ?? '')?.[1]);
    const before = missed();
    expect(before).toBeGreaterThan(0);
    await user.click(card.getByRole('button', { name: /^Missed calls/ }));
    await user.click(card.getAllByRole('button', { name: /^Log a call with/ })[0] as HTMLElement);
    await user.click(screen.getByRole('radio', { name: 'No answer' }));
    await user.click(screen.getByRole('button', { name: 'Save call' }));
    expect(missed()).toBe(before - 1);

    await user.click(screen.getByRole('button', { name: /^Reminders/ }));
    await user.click(screen.getByRole('link', { name: /^Missed calls/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'Follow-ups' })).toBeInTheDocument();
    expect(document.title).toMatch(/^\(\d+\) Vyuooha/);
  });

  it('keeps changes for the next tab', async () => {
    const user = await openDashboard();
    await user.click(screen.getAllByRole('button', { name: /^Log a call with/ })[0] as HTMLElement);
    await user.click(screen.getByRole('radio', { name: 'No answer' }));
    await user.click(screen.getByRole('button', { name: 'Save call' }));
    const label = screen.getByRole('button', { name: /^Reminders/ }).getAttribute('aria-label');
    cleanup();
    sessionStorage.clear();
    await logIn('md');
    expect(screen.getByRole('button', { name: /^Reminders/ })).toHaveAttribute('aria-label', label);
  });
});

describe('rules that were wrong before', () => {
  it('moves the reminder call when the appointment moves, but not a different follow-up date', () => {
    const today = '2026-12-26';
    const form = { ...emptyLeadForm(today, 'Coimbatore', 'Admin 1'), appointmentDate: '2026-12-28', followUpDate: '2026-12-28' };
    expect(changeField(form, 'appointmentDate', '2026-12-30', today).followUpDate).toBe('2026-12-30');
    const own = { ...form, followUpDate: '2026-12-27' };
    expect(changeField(own, 'appointmentDate', '2026-12-30', today).followUpDate).toBe('2026-12-27');
  });

  it('does not report a lost lead as pending', () => {
    const [lead] = createMockLeads(new Date());
    const lost = { ...lead, leadStatus: 'Lost', bookingStatus: 'Pending' } as Lead;
    expect(outcomesOf([lost])).toEqual({ total: 1, completed: 0, pending: 0, cancelled: 1, lost: 1 });
  });
});
