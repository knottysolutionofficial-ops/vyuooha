import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LeaveRequest } from '../attendance/attendance';
import { logIn } from '../test/app';
import { addDays, formatDate, toIsoDate } from '../utils/dates';

const today = toIsoDate(new Date());
const request = (more: Partial<LeaveRequest>): LeaveRequest => ({
  id: 'R1', userId: 'U-5', kind: 'Leave', from: today, to: today, reason: 'Hospital', askedOn: today,
  status: 'Waiting', decidedBy: null, ...more,
});
const save = (...requests: LeaveRequest[]) =>
  localStorage.setItem('vyuooha-crm-attendance-v1', JSON.stringify({ requests }));
const again = (username: string) => {
  cleanup();
  sessionStorage.clear();
  return logIn(username);
};
const bell = () => screen.getByRole('button', { name: /^Reminders/ });
afterEach(() => {
  cleanup(); // while the app can still find what it listens to
  Reflect.deleteProperty(globalThis, 'Notification');
  for (const name of ['setAppBadge', 'clearAppBadge', 'serviceWorker']) Reflect.deleteProperty(navigator, name);
});

describe('notifications', () => {
  it('tells the manager about a request of either branch, and the person about the answer', async () => {
    save(request({}), request({ id: 'R2', userId: 'U-8' }));
    const user = await logIn('manager'); // looks at Coimbatore, and U-8 is in Ramnad
    expect(bell()).toHaveAccessibleName(/, 2 about leave and salary$/);
    await user.click(bell());
    expect(screen.queryByText(/Hospital/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /^Artist Munish asks: Leave/ }));
    await user.click(screen.getByRole('button', { name: /^Approve Artist Vetri/ }));
    expect(bell()).toHaveAccessibleName(/, 1 about leave and salary$/);

    const artist = await again('vetri');
    expect(bell()).toHaveAccessibleName(/, 1 about leave and salary$/);
    await artist.click(bell());
    await artist.click(screen.getByRole('link', { name: `Leave approved: ${formatDate(today)}` }));
    expect(screen.getByRole('heading', { level: 1, name: 'My attendance' })).toBeInTheDocument();
    await waitFor(() => expect(bell()).not.toHaveAccessibleName(/about leave/));
    await again('pranav');
    expect(bell()).not.toHaveAccessibleName(/about leave/);
  });

  it('puts the number on the app icon and shows each notice on the device once', async () => {
    const setAppBadge = vi.fn(() => Promise.resolve());
    const clearAppBadge = vi.fn(() => Promise.resolve());
    const showNotification = vi.fn(() => Promise.resolve());
    const registration = { showNotification, getNotifications: () => Promise.resolve([]) };
    const serviceWorker = Object.assign(new EventTarget(), {
      register: () => Promise.resolve(registration),
      ready: Promise.resolve(registration),
      getRegistration: () => Promise.resolve(registration),
    });
    for (const [name, value] of Object.entries({ setAppBadge, clearAppBadge, serviceWorker })) {
      Object.defineProperty(navigator, name, { configurable: true, value });
    }
    Object.defineProperty(globalThis, 'Notification', { configurable: true, value: { permission: 'granted' } });
    save(request({ status: 'Approved', decidedBy: 'Manager' }));
    await logIn('vetri');
    const title = `Leave approved: ${formatDate(today)}`;
    const shown = () => (showNotification.mock.calls as unknown as [string, { body: string }][]).filter(([, { body }]) => body === title);
    await waitFor(() => expect(shown()).toHaveLength(1));
    expect(setAppBadge).toHaveBeenCalled();
    await again('vetri');
    await waitFor(() => expect(bell()).toHaveAccessibleName(/1 about leave/));
    expect(shown()).toHaveLength(1);
    expect(clearAppBadge).toHaveBeenCalled(); // after leaving
  });
});

describe('week offs', () => {
  it('are changed only by the manager or MD, also ahead of time, and the person is told', async () => {
    const next = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1);
    const first = Array.from({ length: 7 }, (_, index) => addDays(next, index)).find((date) => date.getDay() === 2) as Date;
    const day = toIsoDate(addDays(first, 1));
    localStorage.setItem(
      'vyuooha-crm-attendance-v1',
      JSON.stringify({ terms: [{ userId: 'U-3', start: today, weekOff: [{ from: today, value: 'Tuesday' }], salary: [] }] }),
    );
    const user = await logIn('manager');
    await user.click(screen.getByRole('link', { name: 'Staff attendance' }));
    await user.click(screen.getByRole('link', { name: 'Leave and week offs' }));
    await user.click(screen.getByRole('button', { name: 'Change a week off' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.selectOptions(dialog.getByLabelText('Who'), 'Executive Coimbatore');
    await user.type(dialog.getByLabelText('New week off'), day);
    await user.selectOptions(dialog.getByLabelText('Instead of'), dialog.getAllByRole('option', { name: /^Tuesday/ })[0] as HTMLElement);
    await user.click(dialog.getByRole('button', { name: 'Save week off' }));
    expect(screen.getByRole('button', { name: /^Remove the changed week off of Executive Coimbatore/ })).toBeInTheDocument();

    const admin = await again('admin1');
    await admin.click(bell());
    expect(screen.getByRole('link', { name: `Your week off is now ${formatDate(day)}, not ${formatDate(toIsoDate(first))}` })).toBeInTheDocument();
    await admin.click(screen.getByRole('link', { name: 'My attendance' }));
    await admin.click(screen.getByRole('button', { name: 'Ask for leave' }));
    expect(within(screen.getByRole('dialog')).getAllByRole('radio').map((item) => item.getAttribute('value'))).toEqual(
      expect.not.arrayContaining(['Change week off']),
    );
  });
});
