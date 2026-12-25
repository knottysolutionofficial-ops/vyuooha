import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Lead } from '../types/lead';
import { openDashboard } from '../test/app';
import { addDays, formatDate, toIsoDate } from '../utils/dates';

const stored = (name: string) =>
  (JSON.parse(sessionStorage.getItem('vyuooha-crm-leads-v9') ?? '[]') as Lead[]).find(
    (lead) => lead.customerName === name,
  );
const day = (offset: number) => toIsoDate(addDays(new Date(), offset));

describe('confirming a booking', () => {
  it('asks when they booked, when they come and the final amount', async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('link', { name: /^Bookings/ }));
    await user.click(screen.getByRole('button', { name: 'Confirm: Manoj Prabhu' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByLabelText('Booked on')).toHaveValue(day(0));

    fireEvent.change(dialog.getByLabelText('Booked on'), { target: { value: day(-2) } });
    fireEvent.change(dialog.getByLabelText('Appointment date'), { target: { value: day(-3) } });
    await user.click(dialog.getByRole('button', { name: 'Confirm booking' }));
    expect(dialog.getByText('This is before the day they booked')).toBeInTheDocument();

    fireEvent.change(dialog.getByLabelText('Appointment date'), { target: { value: day(5) } });
    await user.clear(dialog.getByLabelText('Actual budget (₹)'));
    await user.type(dialog.getByLabelText('Actual budget (₹)'), '7,250');
    await user.click(dialog.getByRole('button', { name: 'Confirm booking' }));
    expect(stored('Manoj Prabhu')).toMatchObject({
      bookingStatus: 'Confirmed',
      bookingConfirmedDate: day(-2),
      appointmentDate: day(5),
      actualBudget: 7250,
    });
    const confirmed = screen.getByRole('region', { name: 'Confirmed' });
    expect(confirmed).toHaveTextContent(`Appointment ${formatDate(day(5))}`);

    await user.click(screen.getByRole('link', { name: 'Manoj Prabhu' }));
    expect(screen.getByLabelText('Booked on')).toHaveValue(day(-2));
    expect(screen.getByLabelText('Appointment date')).toHaveValue(day(5));

    await user.click(screen.getByRole('link', { name: /^Bookings/ }));
    await user.click(screen.getByRole('button', { name: 'Cancel booking: Manoj Prabhu' }));
    expect(stored('Manoj Prabhu')).toMatchObject({
      bookingConfirmedDate: null,
      appointmentDate: null,
    });
  });
});
