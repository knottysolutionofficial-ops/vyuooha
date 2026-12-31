import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { logIn } from '../test/app';
import { toIsoDate } from '../utils/dates';
import {
  FIRST_RULES,
  minutesAt,
  monthDays,
  openDay,
  payFor,
  totalsOf,
  valueOn,
  withValue,
  type AttendanceDay,
  type StaffTerms,
} from './attendance';
import { checkOffice, distance, parsePoint } from './location';

const day = (date: string, login: string | null, logout: string | null, mark: AttendanceDay['mark'] = null) =>
  ({ userId: 'A', date, login, logout, branch: 'Coimbatore', mark, changedBy: null }) as AttendanceDay;
const terms: StaffTerms = {
  userId: 'A',
  start: '2026-12-01',
  weekOff: [{ from: '2026-12-01', value: 'Tuesday' }],
  salary: [{ from: '2026-12-01', value: 31000 }],
};
const artist = { userId: 'A', role: 'Artist' } as const;
const executive = { userId: 'A', role: 'Lead Admin' } as const;
const december = (days: AttendanceDay[], person: typeof artist | typeof executive = artist, today = '2027-01-01') =>
  monthDays('2026-12', today, person, days, terms, FIRST_RULES);

describe('a month of attendance', () => {
  it('gives four week offs, and counts every other day without work as leave', () => {
    // December 2026 has five Tuesdays: 1, 8, 15, 22 and 29
    const totals = totalsOf(december([]));
    expect(totals).toMatchObject({ present: 0, weekOffs: 4, leave: 27 });
    expect(december([]).find(({ date }) => date === '2026-12-29')?.status).toBe('Leave');
    expect(december([], artist, '2026-12-02').at(-1)?.status).toBe('Not logged in yet');
  });

  it('keeps the week off for later when someone worked on it, or when it was moved', () => {
    const worked = december([day('2026-12-01', '10:00', '19:00')]);
    expect(worked[0]).toMatchObject({ status: 'Present', workedWeekOff: true });
    expect(worked.find(({ date }) => date === '2026-12-29')?.status).toBe('Week off');
    const moved = december([day('2026-12-01', '10:00', '19:00'), day('2026-12-02', null, null, 'off')]);
    expect(totalsOf(moved).weekOffs).toBe(4);
  });

  it('counts overtime for artists only, also past midnight and on a week off', () => {
    const days = [
      day('2026-12-02', '10:00', '21:30'), // 2 h 30 over
      day('2026-12-03', '16:00', '01:30'), // 30 min over
      day('2026-12-04', '10:00', '15:00'), // short, nothing over
      day('2026-12-05', '10:00', null), // logout forgotten
      day('2026-12-08', '10:00', '15:00'), // week off: 5 h less the break
    ];
    expect(totalsOf(december(days))).toMatchObject({ overtime: 150 + 30 + 240, missingLogout: 1 });
    expect(totalsOf(december(days, executive)).overtime).toBe(0);
    expect(minutesAt({ login: '16:00', logout: '01:30' })).toBe(570);
  });

  it('lets work past midnight be closed the next day, but not a login forgotten the day before', () => {
    const days = [day('2026-12-02', '16:00', null)];
    expect(openDay(days, 'A', new Date(2026, 11, 3, 1, 30))?.date).toBe('2026-12-02');
    expect(openDay(days, 'A', new Date(2026, 11, 3, 10, 30))).toBeNull();
    expect(openDay(days, 'B', new Date(2026, 11, 2, 18, 0))).toBeNull();
  });
});

describe('salary', () => {
  const totals = { present: 26, weekOffs: 4, leave: 1, overtime: 120, missingLogout: 0 };

  it('takes off leave and adds overtime', () => {
    // 31000 over 31 days is 1000 a day, and 125 an hour for 8 hours of work
    expect(payFor('2026-12', totals, terms, FIRST_RULES)).toEqual({
      salary: 31000,
      leaveCut: 1000,
      overtimePay: 250,
      payable: 30250,
    });
    expect(payFor('2026-12', totals, terms, { ...FIRST_RULES, overtimeRate: 2 })?.payable).toBe(30500);
    expect(payFor('2026-12', totals, { ...terms, salary: [] }, FIRST_RULES)).toBeNull();
  });

  it('keeps the old salary for the months before a raise', () => {
    const raised = { ...terms, salary: withValue(terms.salary, '2027-01-01', 40000) };
    expect(payFor('2026-12', totals, raised, FIRST_RULES)?.salary).toBe(31000);
    expect(payFor('2027-01', totals, raised, FIRST_RULES)?.salary).toBe(40000);
    expect(valueOn(raised.salary, '2026-11-30')).toBe(31000);
  });
});

/** Made-up places, 111 metres apart for each 0.001 of latitude. */
const OFFICE = { lat: 11, lng: 77 };
const standAt = (lat: number, accuracy = 20, lng = 77) =>
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      watchPosition: (ok: (at: unknown) => void) => {
        ok({ coords: { latitude: lat, longitude: lng, accuracy } });
        return 1;
      },
      clearWatch: () => undefined,
    },
  });
afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, 'geolocation');
});

describe('the office check', () => {
  const rules = { ...FIRST_RULES, offices: { Coimbatore: OFFICE, Ramanathapuram: null } };

  it('accepts only an exact position near the own office', async () => {
    expect(distance(OFFICE, { lat: 11.001, lng: 77 })).toBeCloseTo(111, 0);
    standAt(11.001);
    expect(await checkOffice(rules, 'Coimbatore')).toEqual({ branch: 'Coimbatore' });
    expect(await checkOffice(rules, 'All')).toEqual({ branch: 'Coimbatore' });
    expect(await checkOffice(rules, 'Ramanathapuram')).toEqual({ problem: expect.stringContaining('not set') });
    standAt(11.02);
    expect(await checkOffice(rules, 'Coimbatore')).toEqual({ problem: expect.stringContaining('2.2 km') });
    vi.useFakeTimers();
    standAt(11, 900);
    const vague = checkOffice(rules, 'Coimbatore');
    await vi.advanceTimersByTimeAsync(12_000);
    expect(await vague).toEqual({ problem: expect.stringContaining('not exact') });
  });

  it('also accepts the extra Coimbatore place, for that branch only', async () => {
    standAt(11.056847, 20, 76.959961);
    expect(await checkOffice(FIRST_RULES, 'Coimbatore')).toEqual({ branch: 'Coimbatore' });
    const both = { ...FIRST_RULES, offices: { ...FIRST_RULES.offices, Ramanathapuram: { lat: 9.37, lng: 78.83 } } };
    expect(await checkOffice(both, 'Ramanathapuram')).toEqual({ problem: expect.stringContaining('km') });
    standAt(11.023047, 20, 76.978371);
    expect(await checkOffice(FIRST_RULES, 'Coimbatore')).toEqual({ branch: 'Coimbatore' });
  });

  it('allows for how exact the position is, up to 100 metres', async () => {
    vi.useFakeTimers();
    const check = async (lat: number, accuracy: number) => {
      standAt(lat, accuracy);
      const result = checkOffice(rules, 'Coimbatore');
      await vi.advanceTimersByTimeAsync(12_000);
      return result;
    };
    // 200 metres away, with a radius of 150
    expect(await check(11.0018, 60)).toEqual({ branch: 'Coimbatore' });
    expect(await check(11.0018, 20)).toEqual({ problem: expect.stringContaining('200 metres') });
    // 289 metres away: the circle reaches, but it is too vague to count in full
    expect(await check(11.0026, 180)).toEqual({ problem: expect.stringContaining('within 150 metres') });
  });

  it('waits for a better position when the first one is far off', async () => {
    let send: (lat: number, accuracy: number) => void = () => undefined;
    const clearWatch = vi.fn();
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        watchPosition: (ok: (at: unknown) => void) => {
          send = (latitude, accuracy) => ok({ coords: { latitude, longitude: 77, accuracy } });
          return 7;
        },
        clearWatch,
      },
    });
    const result = checkOffice(rules, 'Coimbatore');
    send(11.02, 1500);
    send(11.0005, 40);
    expect(await result).toEqual({ branch: 'Coimbatore' });
    expect(clearWatch).toHaveBeenCalledWith(7);
  });

  it('reads a place copied from Google Maps', () => {
    expect(parsePoint('11.0231, 76.9661')).toEqual({ lat: 11.0231, lng: 76.9661 });
    expect(parsePoint('Siddhapudur')).toBeNull();
    expect(parsePoint('95, 76')).toBeNull();
  });
});

describe('marking attendance', () => {
  it.each([
    ['blank', null],
    ['the place built in before', { lat: 11.0231, lng: 76.9776 }],
  ])('knows the Coimbatore office in every browser, also where it was saved as %s', async (_, saved) => {
    localStorage.setItem(
      'vyuooha-crm-attendance-v1',
      JSON.stringify({ rules: { ...FIRST_RULES, radius: 200, offices: { Coimbatore: saved, Ramanathapuram: OFFICE } } }),
    );
    const user = await logIn('manager');
    await user.click(screen.getByRole('link', { name: 'Staff attendance' }));
    await user.click(screen.getByRole('link', { name: 'Settings' }));
    expect(screen.getByLabelText('Coimbatore office location')).toHaveValue('11.023047, 76.978371');
    expect(screen.getByLabelText('Ramanathapuram office location')).toHaveValue('11, 77');
    expect(screen.getByLabelText(/^Radius around the office/)).toHaveValue('200');
  });

  it('is set up by the manager, works only at the office, and shows staff only their own salary', async () => {
    const user = await logIn('manager');
    await user.click(screen.getByRole('link', { name: 'Staff attendance' }));
    await user.click(screen.getByRole('link', { name: 'Settings' }));
    await user.clear(screen.getByLabelText('Coimbatore office location'));
    await user.type(screen.getByLabelText('Coimbatore office location'), '11, 77');
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    await user.click(screen.getByRole('button', { name: 'Set week off and salary of Artist Vetri' }));
    await user.selectOptions(within(screen.getByRole('dialog')).getByLabelText(/^Week off/), 'Sunday');
    await user.type(screen.getByLabelText('Salary a month (₹)'), '31000');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    // The manager's own salary is the MD's business
    expect(screen.queryByRole('button', { name: /salary of Manager/ })).not.toBeInTheDocument();

    cleanup();
    sessionStorage.clear();
    const artistUser = await logIn('vetri');
    standAt(11.05);
    await artistUser.click(screen.getByRole('button', { name: 'Mark login' }));
    expect(await screen.findByText(/^You are 5\.6 km from the Coimbatore office/)).toBeInTheDocument();
    standAt(11);
    await artistUser.click(screen.getByRole('button', { name: 'Mark login' }));
    expect(await screen.findByText(/^Working since/)).toBeInTheDocument();
    await artistUser.click(screen.getByRole('link', { name: 'My attendance' }));
    expect(screen.getByText('Present')).toBeInTheDocument();
    const salary = within(screen.getByRole('region', { name: /^My salary, / }));
    expect(salary.getByText('₹31,000')).toBeInTheDocument();
    expect(salary.getByText('Overtime pay')).toBeInTheDocument();
    // Another tab or a new visit finds the login again, and the logout needs the office too
    standAt(11.05);
    await artistUser.click(screen.getByRole('button', { name: 'Mark logout' }));
    expect(await screen.findByText(/^You are 5\.6 km/)).toBeInTheDocument();
    standAt(11);
    await artistUser.click(screen.getByRole('button', { name: 'Mark logout' }));
    expect(await screen.findByText(/at the studio\. If a time is wrong/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Mark/ })).not.toBeInTheDocument();

    // Someone else sees nothing of it
    cleanup();
    sessionStorage.clear();
    const other = await logIn('pranav');
    await other.click(screen.getByRole('link', { name: 'My attendance' }));
    expect(screen.getByText('Your salary is not set yet. Ask the manager.')).toBeInTheDocument();
    expect(document.querySelector('main')).not.toHaveTextContent('₹');
  });

  it('hides the salary from staff when the manager switches it off', async () => {
    const user = await logIn('manager');
    await user.click(screen.getByRole('link', { name: 'Staff attendance' }));
    await user.click(screen.getByRole('link', { name: 'Settings' }));
    const allowed = screen.getByLabelText('Staff can see their own salary');
    expect(allowed).toBeChecked();
    await user.click(allowed);
    await user.type(screen.getByLabelText('Ramanathapuram office location'), '9, 78');
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    cleanup();
    sessionStorage.clear();
    const artistUser = await logIn('vetri');
    await artistUser.click(screen.getByRole('link', { name: 'My attendance' }));
    expect(screen.queryByRole('region', { name: /^My salary/ })).not.toBeInTheDocument();
  });

  it('lets the manager correct a day, and the MD see the manager too', async () => {
    const user = await logIn('md');
    const today = toIsoDate(new Date());
    await user.click(screen.getByRole('link', { name: 'Staff attendance' }));
    expect(within(screen.getByRole('table', { name: 'Attendance today' })).getByText('Manager')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Settings' }));
    await user.click(screen.getByRole('button', { name: 'Set week off and salary of Artist Vetri' }));
    const tomorrow = new Date(Date.now() + 86_400_000).toLocaleDateString('en-US', { weekday: 'long' });
    await user.selectOptions(within(screen.getByRole('dialog')).getByLabelText(/^Week off/), tomorrow);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await user.click(screen.getByRole('link', { name: 'Month and salary' }));
    await user.click(screen.getByRole('button', { name: 'Artist Vetri' }));
    await user.click(screen.getByRole('button', { name: /^Correct / }));
    const dialog = within(screen.getByRole('dialog'));
    await user.selectOptions(dialog.getByLabelText('Status'), 'Leave');
    await user.click(dialog.getByRole('button', { name: 'Save day' }));
    const saved = JSON.parse(localStorage.getItem('vyuooha-crm-attendance-v1') ?? '{}') as { days: AttendanceDay[] };
    expect(saved.days).toMatchObject([{ userId: 'U-5', date: today, mark: 'leave', changedBy: 'MD' }]);
  });
});
