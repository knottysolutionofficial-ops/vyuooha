import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Lead } from '../types/lead';
import { fillNewLead, openDashboard, openLeads, save } from '../test/app';
import { addDays, toIsoDate } from '../utils/dates';

const stored = (name: string) =>
  (JSON.parse(sessionStorage.getItem('vyuooha-crm-leads-v10') ?? '[]') as Lead[]).find(
    (lead) => lead.customerName === name,
  );
const day = (offset: number) => toIsoDate(addDays(new Date(), offset));

describe('booking an appointment', () => {
  it('needs an advance when a call ends in a booking', async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('link', { name: /^Follow-ups,/ }));
    await user.click(screen.getByRole('button', { name: 'Log call with Vimal N' }));
    await user.click(screen.getByRole('radio', { name: 'Booked' }));
    await user.type(screen.getByLabelText('Note'), 'Wants a mandala');
    await user.click(screen.getByRole('button', { name: 'Next: advance payment' }));

    const dialog = within(screen.getByRole('dialog'));
    const submit = () => user.click(dialog.getByRole('button', { name: 'Book appointment' }));
    await submit();
    expect(dialog.getByText('Enter the advance they paid')).toBeInTheDocument();
    expect(stored('Vimal N')).toMatchObject({ bookingStatus: 'Pending' });

    const total = dialog.getByLabelText('Total amount (₹)');
    await user.clear(total);
    await user.type(total, '6,000');
    await user.type(dialog.getByLabelText('Advance received (₹)'), '7000');
    expect(dialog.getByText('This is more than the total amount')).toBeInTheDocument();
    await user.clear(dialog.getByLabelText('Advance received (₹)'));
    await user.type(dialog.getByLabelText('Advance received (₹)'), '2000');
    fireEvent.change(dialog.getByLabelText('Appointment date'), { target: { value: day(5) } });
    await submit();

    const lead = stored('Vimal N');
    expect(lead).toMatchObject({
      leadStatus: 'Appointment Booked',
      bookingStatus: 'Advance Received',
      bookingConfirmedDate: day(0),
      appointmentDate: day(5),
      actualBudget: 6000,
    });
    expect(lead?.remarks).toContain('Booked: Wants a mandala');
    expect(lead?.bill?.payments).toMatchObject([{ amount: 2000 }]);
  });

  it('completes in the form only after full payment, then waits for the post', async () => {
    const user = await openLeads();
    await fillNewLead(user, 'Piercing');
    await user.type(screen.getByLabelText('Budget (₹)'), '3000');
    await user.selectOptions(screen.getByLabelText('Lead status'), 'Appointment Booked');
    await save(user);
    expect(screen.getByText(/booked only after an advance/)).toBeInTheDocument();
    await user.type(screen.getByLabelText('Advance received (₹)'), '1000');
    await save(user);
    expect(stored('Test Customer')).toMatchObject({ bookingStatus: 'Advance Received' });

    await user.click(screen.getByRole('link', { name: 'Test Customer' }));
    await user.selectOptions(screen.getByLabelText('Booking status'), 'Completed');
    await user.type(screen.getByLabelText('Full payment received (₹)'), '500');
    await save(user);
    expect(screen.getByText(/The balance is ₹2,000/)).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Full payment received (₹)'));
    await user.type(screen.getByLabelText('Full payment received (₹)'), '2000');
    await save(user);
    expect(stored('Test Customer')).toMatchObject({
      leadStatus: 'Post Pending',
      bookingStatus: 'Completed',
      bookingCompletedDate: day(0),
      actualBudget: 3000,
    });
  });

  it('clears the dates when a booking is cancelled, and keeps the advance on the bill', async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('link', { name: /^Bookings/ }));
    await user.click(screen.getByRole('button', { name: 'Cancel booking: Manoj Prabhu' }));
    const lead = stored('Manoj Prabhu');
    expect(lead).toMatchObject({
      leadStatus: 'Lost',
      bookingStatus: 'Cancelled',
      bookingConfirmedDate: null,
      appointmentDate: null,
    });
    expect(lead?.bill?.payments).toHaveLength(1);
  });
});
