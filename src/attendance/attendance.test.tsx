import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { logIn } from '../test/app';
import { toIsoDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import {
  costOf,
  FIRST_RULES,
  lunchFits,
  minutesAt,
  monthDays,
  openDay,
  payFor,
  plannedWeekOffs,
  totalsOf,
  valueOn,
  withValue,
  type AttendanceBook,
  type AttendanceDay,
  type DayResult,
  type LeaveRequest,
  type Person,
  type StaffTerms,
  type WeekOffPlan,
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
const bookOf = (days: AttendanceDay[], more: Partial<AttendanceBook> = {}): AttendanceBook => ({
  days,
  terms: [terms],
  requests: [],
  // Without a shift a day is 9 hours
  rules: { ...FIRST_RULES, sandwich: false },
  ...more,
});
const december = (days: AttendanceDay[], person: Person = artist, today = '2027-01-01', more = {}) =>
  monthDays('2026-12', today, person, bookOf(days, more));
const on = (results: readonly DayResult[], date: string) => results.find((item) => item.date === date);
const ask = (request: Partial<LeaveRequest>): LeaveRequest => ({
  id: 'R', userId: 'A', kind: 'Leave', from: '2026-12-09', to: '2026-12-09', reason: 'Home',
  askedOn: '2026-12-01', status: 'Approved', decidedBy: 'Manager', ...request,
});

describe('a month of attendance', () => {
  it('gives four week offs, and counts every other day without work as absent', () => {
    // December 2026 has five Tuesdays: 1, 8, 15, 22 and 29
    expect(totalsOf(december([]))).toMatchObject({ present: 0, weekOffs: 4, leave: 27, absent: 27 });
    expect(on(december([]), '2026-12-29')?.status).toBe('Absent');
    expect(december([], artist, '2026-12-02').at(-1)?.status).toBe('Not logged in yet');
  });

  it('mentions work on a week off, which uses it up, full or half', () => {
    const worked = december([day('2026-12-01', '10:00', '19:00'), day('2026-12-08', '10:00', '14:00')]);
    expect(worked[0]).toMatchObject({ status: 'Present', workedWeekOff: true });
    expect(on(worked, '2026-12-29')?.status).toBe('Absent');
    expect(totalsOf(worked)).toMatchObject({ weekOffs: 4, weekOffWorked: 1, weekOffHalf: 1, half: 0 });
  });

  it('moves a week off when the manager or an approved request says so', () => {
    const marked = { ...day('2026-12-02', null, null, 'off'), insteadOf: '2026-12-01' };
    const moved = december([day('2026-12-01', '10:00', '19:00'), marked]);
    expect(on(moved, '2026-12-01')?.workedWeekOff).toBe(false);
    expect(totalsOf(moved).weekOffs).toBe(4);
    const request = ask({ kind: 'Change week off', insteadOf: '2026-12-08' });
    const asked = december([], artist, undefined, { requests: [request] });
    expect([on(asked, '2026-12-08')?.status, on(asked, '2026-12-09')?.status]).toEqual(['Absent', 'Week off']);
    const waiting = december([], artist, undefined, { requests: [{ ...request, status: 'Waiting' }] });
    expect(on(waiting, '2026-12-08')?.status).toBe('Week off');
  });

  it('counts a short day as half, unless the manager decided', () => {
    const days = [
      day('2026-12-02', '10:00', '15:59'),
      day('2026-12-03', '10:00', '16:00'),
      { ...day('2026-12-04', '10:00', '13:00'), half: false },
      { ...day('2026-12-05', '10:00', '20:00'), half: true },
      day('2026-12-07', '10:00', null),
    ];
    expect(december(days).slice(1, 5).map(({ status }) => status)).toEqual(['Half day', 'Present', 'Present', 'Half day']);
    expect(totalsOf(december(days))).toMatchObject({ present: 2, half: 2, missingLogout: 1 });
  });

  it('measures late and overtime against the shift of the person', () => {
    const vetri = { ...artist, username: 'vetri' }; // 11 AM to 9 PM
    const days = [day('2026-12-02', '11:10', '21:30'), day('2026-12-03', '11:25', '23:25'), day('2026-12-04', '16:00', '21:00')];
    const requests = [ask({ kind: 'Half day', from: '2026-12-04', to: '2026-12-04', part: 'First half' })];
    const results = december(days, vetri, undefined, { requests });
    expect(results.slice(1, 4).map(({ late, overtime }) => [late, overtime])).toEqual([[0, 0], [25, 120], [0, 0]]);
    expect(on(results, '2026-12-04')?.status).toBe('Half day');
    const own = { ...terms, shift: [{ from: '2026-12-03', value: { start: '11:30', end: '20:30' } }] };
    expect(on(december(days, vetri, undefined, { terms: [own] }), '2026-12-03')).toMatchObject({ late: 0, overtime: 180 });
  });

  it('counts overtime for artists and admins, not managers, also past midnight', () => {
    const days = [
      day('2026-12-02', '10:00', '21:30'), // 2 h 30 over
      day('2026-12-03', '16:00', '01:30'), // 30 min over
      day('2026-12-04', '10:00', '17:00'), // short, nothing over
      day('2026-12-05', '10:00', null), // logout forgotten
      day('2026-12-08', '10:00', '20:00'), // week off: the day is paid extra, and 1 h over
    ];
    expect(totalsOf(december(days))).toMatchObject({ overtime: 150 + 30 + 60, missingLogout: 1 });
    expect(totalsOf(december(days, executive)).overtime).toBe(240);
    expect(totalsOf(december(days, { userId: 'A', role: 'Manager' })).overtime).toBe(0);
    expect(minutesAt({ login: '16:00', logout: '01:30' })).toBe(570);
  });

  it('counts overtime only from 30 extra minutes in a day, and then all of them', () => {
    const days = [day('2026-12-02', '10:00', '19:29'), day('2026-12-03', '10:00', '19:30')];
    const extra = (rules = FIRST_RULES) =>
      december(days, executive, undefined, { rules }).slice(1, 3).map(({ overtime }) => overtime);
    expect(extra()).toEqual([0, 30]);
    expect(extra({ ...FIRST_RULES, overtimeFrom: 0 })).toEqual([29, 30]);
  });

  it('lets work past midnight be closed the next day, but not a login forgotten the day before', () => {
    const days = [day('2026-12-02', '16:00', null)];
    expect(openDay(days, 'A', new Date(2026, 11, 3, 1, 30))?.date).toBe('2026-12-02');
    expect(openDay(days, 'A', new Date(2026, 11, 3, 10, 30))).toBeNull();
    expect(openDay(days, 'B', new Date(2026, 11, 2, 18, 0))).toBeNull();
  });
});

describe('weekends shared by two admins', () => {
  const first = 'First and last Saturday, Sundays between';
  const second = 'First and last Sunday, Saturdays between';
  const offs = (month: string, plan: WeekOffPlan) => plannedWeekOffs(month, plan, 4).map((date) => Number(date.slice(8)));

  it('gives one day a weekend, as in the attendance sheet of December', () => {
    expect(offs('2026-12', first)).toEqual([5, 13, 20, 26]);
    expect(offs('2026-12', second)).toEqual([6, 12, 19, 27]);
  });

  it('stays at four in a month with five weekends, and keeps the first and last', () => {
    expect(offs('2027-01', first)).toEqual([2, 10, 17, 30]);
    expect(offs('2027-01', second)).toEqual([3, 9, 16, 31]);
  });
});

describe('sandwich leave', () => {
  const rules = FIRST_RULES;
  const full = (date: string) => day(date, '10:00', '19:00');

  it('turns a week off between two days of leave into leave', () => {
    // Away on Monday 7 and Wednesday 9, with the week off on Tuesday 8
    const days = ['2026-12-05', '2026-12-06', '2026-12-10'].map(full);
    const results = december(days, artist, '2026-12-11', { rules });
    expect(on(results, '2026-12-08')).toMatchObject({ status: 'Leave', sandwich: true });
    expect(on(december([...days, full('2026-12-09')], artist, '2026-12-11', { rules }), '2026-12-08')?.status).toBe('Week off');
    expect(on(december(days, artist, '2026-12-11', { rules: { ...rules, sandwich: false } }), '2026-12-08')?.status).toBe('Week off');
    const kept = [...days, day('2026-12-08', null, null, 'off')];
    expect(on(december(kept, artist, '2026-12-11', { rules }), '2026-12-08')?.status).toBe('Week off');
    const half = [...days, day('2026-12-09', '10:00', '13:00')];
    expect(on(december(half, artist, '2026-12-11', { rules }), '2026-12-08')?.status).toBe('Week off');
  });

  it('reaches over the end of a month', () => {
    const own = { ...terms, weekOff: [{ from: '2026-12-01', value: 'Thursday' }] as StaffTerms['weekOff'], start: '2026-12-20' };
    const book = bookOf([], { terms: [own], rules: { ...rules, weekOffs: 5 } });
    // Thursday 31 December, with nobody there on 30 December and 1 January
    expect(on(monthDays('2026-12', '2027-01-02', artist, book), '2026-12-31')?.sandwich).toBe(true);
  });

  it('is worked out before a request is approved', () => {
    const request = ask({ from: '2026-12-07', to: '2026-12-09', status: 'Waiting' });
    const book = bookOf([], { rules, requests: [request] });
    expect(costOf(request, '2026-12-03', artist, book)).toEqual({ days: 2, sandwich: ['2026-12-08'] });
    const one = { ...request, to: '2026-12-07' };
    expect(costOf(one, '2026-12-03', artist, book)).toEqual({ days: 1, sandwich: [] });
  });
});

describe('salary', () => {
  const none = { ...totalsOf([]), whole: true };
  const earning = (salary: number): StaffTerms => ({ ...terms, salary: [{ from: '2026-11-01', value: salary }] });

  it.each([
    ['employee 1', 18000, { leave: 6, shortDays: 0.5, weekOffDays: 0.5 }, 13846.15],
    ['employee 2', 12000, { leave: 4, weekOffDays: 2 }, 11076.92],
    ['employee 3', 15000, { leave: 6, weekOffDays: 2 }, 12692.31],
    ['employee 4', 30000, { leave: 7, weekOffDays: 1 }, 23076.92],
    ['employee 5', 20000, { leave: 4, weekOffDays: 3 }, 19230.77],
    ['employee 6', 25000, { leave: 5, weekOffDays: 4 }, 24038.46],
  ])('agrees with the November payroll sheet for %s, to the rupee', (_, salary, days, net) => {
    const pay = payFor('2026-11', { ...none, ...days }, earning(salary), FIRST_RULES);
    expect(Math.abs((pay?.payable ?? 0) - net)).toBeLessThanOrEqual(1);
  });

  it('agrees with the December salary slip', () => {
    expect(payFor('2026-12', { ...none, leave: 1 }, earning(18000), FIRST_RULES)).toMatchObject({ day: 667, payable: 17333 });
  });

  it('pays overtime by the hour, and nothing below zero', () => {
    // 27000 over 27 days is 1000 a day, so 125 an hour for 8 hours of work
    const totals = { ...none, overtimeDays: 2 / 8 };
    expect(payFor('2026-12', totals, earning(27000), FIRST_RULES)?.overtimePay).toBe(250);
    expect(payFor('2026-12', totals, earning(27000), { ...FIRST_RULES, overtimeRate: 2 })?.overtimePay).toBe(500);
    expect(payFor('2026-12', { ...none, leave: 31 }, earning(27000), FIRST_RULES)?.payable).toBe(0);
    expect(payFor('2026-12', none, { ...terms, salary: [] }, FIRST_RULES)).toBeNull();
  });

  it('pays by the hours worked, and cuts at least an hour after 10 minutes late', () => {
    const admin = { ...executive, username: 'admin1' }; // 9:45 AM to 6:45 PM, 8 hours of work
    const days = [
      day('2026-12-02', '09:55', '18:45'), // 10 minutes are fine
      day('2026-12-03', '09:56', '18:45'), // 11 minutes short, and 49 more for coming late
      day('2026-12-04', '11:45', '18:45'), // 2 hours short, which covers the hour
      day('2026-12-05', '14:45', '18:45'), // 4 hours are half the day
      day('2026-12-07', '09:45', '16:45'), // left 2 hours early
      day('2026-12-08', '14:45', '18:45'), // week off, half a day extra
      day('2026-12-09', '09:45', '20:45'), // 2 hours of overtime
    ];
    const results = december(days, admin);
    expect(results.slice(1, 9).map(({ short }) => short)).toEqual([0, 11, 120, 240, 0, 120, 240, 0]);
    const totals = totalsOf(results);
    expect(totals).toMatchObject({ lateDays: 3, half: 1, short: 491, weekOffDays: 0.5, overtime: 120 });
    expect(totals.shortDays).toBeCloseTo(491 / 480);
    expect(totals.lateCutDays).toBeCloseTo(49 / 480);
    const pay = payFor('2026-12', { ...totals, leave: 0, whole: true }, earning(27000), FIRST_RULES);
    expect(pay).toMatchObject({ shortCut: 1023, lateCut: 102, weekOffPay: 500, overtimePay: 250, payable: 26625 });
    // 11 AM to 9 PM is 9 hours of work, so an hour is a smaller part of the day
    const vetri = { ...artist, username: 'vetri' };
    expect(on(december([day('2026-12-02', '11:11', '21:00')], vetri), '2026-12-02')?.lateCutDays).toBeCloseTo(49 / 540);
    const off = { rules: { ...FIRST_RULES, lateCutHours: 0 } };
    expect(totalsOf(december(days, admin, undefined, off)).lateCutDays).toBe(0);
  });

  it('works out the hours from the marked lunch, or takes 1 hour', () => {
    const lunch = (date: string, lunchOut: string, lunchIn: string | null, logout = '18:45') =>
      ({ ...day(date, '09:45', logout), lunchOut, lunchIn });
    const admin = { ...executive, username: 'admin1' }; // 8 hours of work
    const days = [
      lunch('2026-12-02', '13:00', '14:00'),
      lunch('2026-12-03', '13:00', '14:48'), // 48 minutes short
      lunch('2026-12-04', '13:00', null), // never marked the end
      lunch('2026-12-05', '12:00', '17:00'), // 9 hours less 4 over: a half day
      day('2026-12-07', '09:45', '18:45'), // no lunch times
    ];
    const results = december(days, admin);
    expect(['02', '03', '04', '07'].map((date) => on(results, `2026-12-${date}`)?.worked)).toEqual([480, 432, 480, 480]);
    const totals = totalsOf(results);
    expect(totals).toMatchObject({ present: 4, half: 1, short: 48 + 240, missingLunch: 1 });
    // An artist who stays 30 minutes longer after 30 minutes more lunch did no overtime
    const long = { ...day('2026-12-02', '11:00', '21:30'), lunchOut: '14:00', lunchIn: '15:30' };
    expect(on(december([long], { ...artist, username: 'vetri' }), '2026-12-02')?.overtime).toBe(0);
    expect(lunchFits({ login: '16:00', logout: '01:00', lunchOut: '23:30', lunchIn: '00:15' })).toBe(true);
    expect(lunchFits({ login: '10:00', logout: '19:00', lunchOut: '14:00', lunchIn: '13:00' })).toBe(false);
  });

  it('pays only the days so far, or since someone started', () => {
    const own = earning(27000);
    const days = [day('2026-12-02', '10:00', '19:00'), day('2026-12-03', '10:00', '19:00')];
    const soFar = totalsOf(december(days, artist, '2026-12-04'));
    expect(payFor('2026-12', soFar, own, FIRST_RULES)).toMatchObject({ notCounted: 25000, leaveCut: 0, payable: 2000 });
    const late = { ...own, start: '2026-12-30' };
    const joined = totalsOf(december([day('2026-12-30', '10:00', '19:00')], artist, undefined, { terms: [late] }));
    expect(payFor('2026-12', joined, late, FIRST_RULES)?.payable).toBe(1000);
  });

  it('keeps the old salary for the months before a raise', () => {
    const raised = { ...terms, salary: withValue(terms.salary, '2027-01-01', 40000) };
    expect(payFor('2026-12', none, raised, FIRST_RULES)?.salary).toBe(31000);
    expect(payFor('2027-01', none, raised, FIRST_RULES)?.salary).toBe(40000);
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
    await user.click(screen.getByRole('link', { name: 'Staff & Artists' }));
    await user.click(screen.getByRole('link', { name: 'Attendance settings' }));
    expect(screen.getByLabelText('Coimbatore office location')).toHaveValue('11.023047, 76.978371');
    expect(screen.getByLabelText('Ramanathapuram office location')).toHaveValue('11, 77');
    expect(screen.getByLabelText(/^Radius around the office/)).toHaveValue('200');
  });

  it('is set up by the manager, works only at the office, and shows staff only their own salary', async () => {
    const user = await logIn('manager');
    await user.click(screen.getByRole('link', { name: 'Staff & Artists' }));
    await user.click(screen.getByRole('link', { name: 'Attendance settings' }));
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
    // The dashboard shows what they earned so far. Today counts after the logout
    const earned = within(screen.getByRole('region', { name: /^My salary, / }));
    expect(earned.getByText('Earned so far').nextElementSibling).toHaveTextContent(/^₹0$/);
    await artistUser.click(screen.getByRole('link', { name: 'My attendance' }));
    expect(screen.getByText('Present')).toBeInTheDocument();
    const salary = within(screen.getByRole('region', { name: /^My salary, / }));
    expect(salary.getByText('₹31,000')).toBeInTheDocument();
    expect(salary.getByText('Overtime pay')).toBeInTheDocument();
    // Lunch needs the office too, and is there once a day
    standAt(11.05);
    await artistUser.click(screen.getByRole('button', { name: 'Start lunch' }));
    expect(await screen.findByText(/^You are 5\.6 km/)).toBeInTheDocument();
    standAt(11);
    await artistUser.click(screen.getByRole('button', { name: 'Start lunch' }));
    expect(await screen.findByText(/^At lunch since/)).toBeInTheDocument();
    await artistUser.click(screen.getByRole('button', { name: 'End lunch' }));
    expect(await screen.findByText(/^Lunch .* 0 h 0 min$/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /lunch$/ })).not.toBeInTheDocument();
    // Another tab or a new visit finds the login again, and the logout needs the office too
    standAt(11.05);
    await artistUser.click(screen.getByRole('button', { name: 'Mark logout' }));
    expect(await screen.findByText(/^You are 5\.6 km/)).toBeInTheDocument();
    standAt(11);
    await artistUser.click(screen.getByRole('button', { name: 'Mark logout' }));
    expect(await screen.findByText(/worked\. If a time is wrong/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Mark/ })).not.toBeInTheDocument();

    // Someone else sees nothing of it
    cleanup();
    sessionStorage.clear();
    const other = await logIn('pranav');
    expect(screen.queryByRole('region', { name: /^My salary/ })).not.toBeInTheDocument();
    await other.click(screen.getByRole('link', { name: 'My attendance' }));
    expect(screen.getByText('Your salary is not set yet. Ask the manager.')).toBeInTheDocument();
    expect(document.querySelector('main')).not.toHaveTextContent('₹');
  });

  it('hides the salary from staff when the manager switches it off', async () => {
    const user = await logIn('manager');
    await user.click(screen.getByRole('link', { name: 'Staff & Artists' }));
    await user.click(screen.getByRole('link', { name: 'Attendance settings' }));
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
    await user.click(screen.getByRole('link', { name: 'Staff & Artists' }));
    expect(within(screen.getByRole('table', { name: 'Attendance today' })).getByText('Manager')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Attendance settings' }));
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

  it('leaves the week off of an admin to the manager, and never to the admin', async () => {
    const user = await logIn('manager');
    await user.click(screen.getByRole('link', { name: 'Staff & Artists' }));
    await user.click(screen.getByRole('link', { name: 'Attendance settings' }));
    await user.click(screen.getByRole('button', { name: 'Set week off and salary of Executive Coimbatore' }));
    const weekOff = () => within(screen.getByRole('dialog')).getByLabelText(/^Week off/);
    expect(weekOff()).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Choose the week off')).toBeInTheDocument();
    await user.selectOptions(weekOff(), 'First and last Saturday, Sundays between');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      within(screen.getByRole('table', { name: 'Week off, shift and salary' })).getByText('First and last Saturday, Sundays between'),
    ).toBeInTheDocument();

    cleanup();
    sessionStorage.clear();
    await logIn('admin1');
    expect(screen.queryByRole('link', { name: /^Staff & Artists/ })).not.toBeInTheDocument();
  });

  it('sends leave to the manager, who approves it, and staff see the answer', async () => {
    const artistUser = await logIn('vetri');
    await artistUser.click(screen.getByRole('link', { name: 'My attendance' }));
    expect(screen.getByText(/Your shift is 11:00 AM to 9:00 PM/)).toBeInTheDocument();
    await artistUser.click(screen.getByRole('button', { name: 'Ask for leave' }));
    await artistUser.click(screen.getByRole('button', { name: 'Send request' }));
    expect(screen.getByText('Enter the reason')).toBeInTheDocument();
    await artistUser.click(screen.getByRole('radio', { name: 'Half day' }));
    await artistUser.type(screen.getByLabelText('Reason'), 'Doctor');
    await artistUser.click(screen.getByRole('button', { name: 'Send request' }));
    expect(screen.getByText('Waiting')).toBeInTheDocument();

    cleanup();
    sessionStorage.clear();
    const user = await logIn('manager');
    await user.click(screen.getByRole('link', { name: 'Staff & Artists, 1 waiting' }));
    await user.click(screen.getByRole('link', { name: 'Leave and week offs 1' }));
    const table = () => within(screen.getByRole('table', { name: 'Leave requests' }));
    expect(table().getByText('Half day, away in the first half')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Approve Artist Vetri/ }));
    expect(table().getByText('Approved')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Employee'), 'Artist Pranav');
    expect(screen.getByText('No leave asked and no week off changed.')).toBeInTheDocument();

    cleanup();
    sessionStorage.clear();
    const again = await logIn('vetri');
    await again.click(screen.getByRole('link', { name: 'My attendance' }));
    expect(screen.getByText('By Manager')).toBeInTheDocument();
  });

  it('gives a payslip after the month, which later corrections do not change', async () => {
    const now = new Date();
    const last = toIsoDate(new Date(now.getFullYear(), now.getMonth() - 1, 1)).slice(0, 7);
    const own = { userId: 'U-5', start: `${last}-01`, weekOff: [{ from: `${last}-01`, value: 'Sunday' }], salary: [{ from: `${last}-01`, value: 31000 }], fullName: 'Vetri Velavan' };
    const length = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    const days = Array.from({ length }, (_, index) => `${last}-${String(index + 1).padStart(2, '0')}`)
      .filter((date) => new Date(`${date}T00:00:00`).getDay() !== 0)
      .map((date) => ({ ...day(date, '11:00', '21:00'), userId: 'U-5' }));
    localStorage.setItem('vyuooha-crm-attendance-v1', JSON.stringify({ terms: [own], days }));
    const user = await logIn('manager');
    await user.click(screen.getByRole('link', { name: 'Staff & Artists' }));
    await user.click(screen.getByRole('link', { name: 'Month and salary' }));
    expect(screen.queryByRole('button', { name: /^Give payslip/ })).not.toBeInTheDocument();
    const months = within(screen.getByLabelText('Month')).getAllByRole('option');
    await user.selectOptions(screen.getByLabelText('Month'), months[1] as HTMLElement);
    await user.click(screen.getByRole('button', { name: 'Give payslip to Artist Vetri' }));
    expect(screen.getByRole('button', { name: /^Download payslip of Vetri Velavan/ })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Employee'), 'Artist Vetri');
    await user.click(screen.getAllByRole('button', { name: /^Correct / })[0] as HTMLElement);
    await user.selectOptions(within(screen.getByRole('dialog')).getByLabelText('Status'), 'Leave');
    await user.click(screen.getByRole('button', { name: 'Save day' }));
    expect(screen.getByRole('button', { name: 'Give payslip to Artist Vetri' })).toHaveTextContent('Changed, give again');

    cleanup();
    sessionStorage.clear();
    const artistUser = await logIn('vetri');
    await artistUser.click(screen.getByRole('link', { name: 'My attendance' }));
    const saved = JSON.parse(localStorage.getItem('vyuooha-crm-attendance-v1') ?? '{}') as { payslips: { pay: { payable: number } }[] };
    expect(within(screen.getByRole('table', { name: 'My payslips' })).getByText(formatRupees(saved.payslips[0]?.pay.payable ?? 0))).toBeInTheDocument();
  });
});
