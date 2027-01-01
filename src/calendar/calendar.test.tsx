import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { choose, logIn, openDashboard, openStep, save } from '../test/app';
import type { Lead } from '../types/lead';
import { addDays, formatDate, toIsoDate } from '../utils/dates';
import { weeksOf } from './MonthCalendar';

const stored = (name: string) =>
  (JSON.parse(localStorage.getItem('vyuooha-crm-leads-v11') ?? '[]') as Lead[]).find(
    (lead) => lead.customerName === name,
  );
const day = (offset: number) => toIsoDate(addDays(new Date(), offset));
type User = Awaited<ReturnType<typeof openDashboard>>;

/** Presses a day, turning the page when it is in the next month. */
async function pick(user: User, inside: ReturnType<typeof within>, date: string) {
  const name = new RegExp(`^${formatDate(date)},`);
  if (!inside.queryByRole('button', { name })) {
    await user.click(inside.getByRole('button', { name: 'Next month' }));
  }
  await user.click(inside.getByRole('button', { name }));
}
const page = () => within(screen.getByRole('main'));

describe('the appointment calendar', () => {
  it('puts each day under its weekday', () => {
    const weeks = weeksOf('2026-12'); // starts on a Tuesday
    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    expect(weeksOf('2027-02').flat().filter(Boolean)).toHaveLength(28);
  });

  it("shows today's customers first, and moves an appointment to another day", async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('link', { name: /^Appointments(,|$)/ }));
    expect(screen.getByRole('link', { name: 'Manoj Prabhu' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Change the day: Manoj Prabhu' }));
    const dialog = within(screen.getByRole('dialog'));
    await pick(user, dialog, day(9));
    expect(dialog.getByText(/No one else is booked|Also booked/)).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Save day' }));
    expect(stored('Manoj Prabhu')).toMatchObject({ appointmentDate: day(9), followUpDate: null });
    expect(screen.queryByRole('link', { name: 'Manoj Prabhu' })).not.toBeInTheDocument();
    await pick(user, page(), day(9));
    expect(screen.getByRole('link', { name: 'Manoj Prabhu' })).toBeInTheDocument();
  });

  it('books a customer on the day chosen, once the advance is paid', async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('link', { name: /^Appointments(,|$)/ }));
    await pick(user, page(), day(8));
    await user.click(screen.getByRole('button', { name: 'Next: advance payment' }));
    expect(screen.getByText('Choose a customer', { selector: 'p' })).toBeInTheDocument();
    const option = screen.getByRole('option', { name: /^Vimal N,/ });
    await user.selectOptions(screen.getByLabelText('Customer'), option);
    await user.click(screen.getByRole('button', { name: 'Next: advance payment' }));

    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByLabelText('Appointment date')).toHaveValue(day(8));
    const total = dialog.getByLabelText('Total amount (₹)');
    await user.clear(total);
    await user.type(total, '6000');
    await user.type(dialog.getByLabelText('Advance received (₹)'), '1000');
    await user.click(dialog.getByRole('button', { name: 'Book appointment' }));
    expect(stored('Vimal N')).toMatchObject({
      bookingStatus: 'Advance Received',
      appointmentDate: day(8),
    });
    expect(screen.getByRole('link', { name: 'Vimal N' })).toBeInTheDocument();
  });

  it('moves an appointment by dragging, to a later day only, and can undo it', async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('link', { name: /^Appointments(,|$)/ }));
    await user.click(screen.getByRole('button', { name: 'Week' }));
    const slot = (date: string, time: string) =>
      page().getByRole('button', { name: `${formatDate(date)}, ${time}` }).closest('td') as HTMLElement;
    const drag = (to: HTMLElement) => {
      fireEvent.dragStart(page().getByText(/Manoj Prabhu/, { selector: '.calendar-name' }), {
        dataTransfer: { setData: () => undefined },
      });
      fireEvent.drop(to);
    };
    drag(slot(day(0), '4:00 PM'));
    expect(stored('Manoj Prabhu')).toMatchObject({ appointmentDate: day(0), appointmentTime: '16:00' });
    expect(page().getByText('4:00 PM Manoj Prabhu')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(stored('Manoj Prabhu')?.appointmentTime ?? null).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Previous week' }));
    await user.click(screen.getByRole('button', { name: 'Month' }));
    const yesterday = page().queryByRole('button', { name: new RegExp(`^${formatDate(day(-1))},`) });
    if (yesterday && page().queryByText('Manoj Prabhu', { selector: '.calendar-name' })) {
      drag(yesterday.closest('td') as HTMLElement);
      expect(stored('Manoj Prabhu')).toMatchObject({ appointmentDate: day(0) });
      expect(screen.getByText(/only to today or a later day/)).toBeInTheDocument();
    }
  });

  it('shows only the appointments for the chosen service, in every list', async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('link', { name: /^Appointments(,|$)/ }));
    expect(screen.queryByLabelText('From time')).not.toBeInTheDocument();
    const own = stored('Manoj Prabhu')?.service ?? '';
    const other = own === 'Academy' ? 'Tattoo' : 'Academy';
    const filter = (service: string) => user.selectOptions(screen.getByLabelText('Type of service'), service);
    const name = () => screen.queryByRole('link', { name: /^Manoj Prabhu/ });
    await filter(own);
    expect(name()).toBeInTheDocument();
    await filter(other);
    expect(name()).not.toBeInTheDocument();

    // Booking still offers every customer, and says who else comes that day
    await user.click(screen.getByRole('button', { name: 'Book on this day' }));
    expect(screen.getByRole('option', { name: /^Vimal N,/ })).toBeInTheDocument();
    expect(screen.getByText(/Already booked on this day: .*Manoj Prabhu/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Go back' }));

    // The choice stays when changing lists, and the counts follow it
    await user.click(screen.getByRole('link', { name: /^Booked \d/ }));
    expect(screen.getByLabelText('Type of service')).toHaveValue(other);
    expect(name()).not.toBeInTheDocument();
    await filter('All services');
    expect(name()).toBeInTheDocument();

    const count = () => Number(screen.getByRole('link', { name: /^Completed \d/ }).textContent?.replace(/\D/g, ''));
    await user.click(screen.getByRole('link', { name: /^Completed \d/ }));
    const all = count();
    await filter('Piercing');
    expect(count()).toBeGreaterThan(0);
    expect(count()).toBeLessThan(all);
  });

  it('does not book on a day that is over, and says so', async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('link', { name: /^Appointments(,|$)/ }));
    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    await user.click(page().getAllByRole('button', { name: /appointments?$/ })[0] as HTMLElement);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText(/This day is over/)).toBeInTheDocument();
  });

  it('books at a time clicked in the week', async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('link', { name: /^Appointments(,|$)/ }));
    await user.click(screen.getByRole('button', { name: 'Week' }));
    await user.click(screen.getByRole('button', { name: `${formatDate(day(0))}, 11:00 AM` }));
    expect(screen.getByRole('heading', { name: `Book on ${formatDate(day(0))}, 11:00 AM` })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'New customer, not in the list' }));
    expect(screen.getByLabelText('Appointment time')).toHaveValue('11:00');
  });

  it('books someone new from a day, and comes back to that day', async () => {
    const user = await openDashboard();
    await user.click(screen.getByRole('link', { name: /^Appointments(,|$)/ }));
    await pick(user, page(), day(8));
    await user.click(screen.getByRole('link', { name: 'New customer, not in the list' }));
    expect(screen.getByLabelText('Appointment date')).toHaveValue(day(8));
    await user.type(screen.getByLabelText('Customer name'), 'Test Customer');
    await user.type(screen.getByLabelText('Mobile'), '9000012345');
    await choose(user, 'Walk-in');
    await openStep(user, 'Service');
    await choose(user, 'Piercing');
    await openStep(user, 'Booking and payment');
    await user.type(screen.getByLabelText('Total amount (₹)'), '1500');
    await user.type(screen.getByLabelText('Advance received (₹)'), '500');
    await save(user);
    expect(stored('Test Customer')).toMatchObject({
      bookingStatus: 'Advance Received',
      appointmentDate: day(8),
      followUpDate: null,
    });
    expect(screen.getByRole('heading', { level: 1, name: 'Appointments' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Test Customer' })).toBeInTheDocument();
  });

  it('shows an artist their own customers without buttons to change them', async () => {
    const user = await logIn('munish');
    await user.click(screen.getByRole('link', { name: 'My bookings' }));
    expect(screen.getByRole('group', { name: 'Appointments' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Book on this day' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /the day:/ })).not.toBeInTheDocument();
  });
});
