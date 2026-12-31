import type { Branch, IsoDate } from '../types/lead';
import type { Role } from '../types/user';
import { addDays, daysBetween, toIsoDate } from '../utils/dates';

/** 18:30 */
export type ClockTime = string;

export const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;
export type Weekday = (typeof WEEKDAYS)[number];

/** What was recorded for one person on one day. A day nobody touched has no record. */
export interface AttendanceDay {
  userId: string;
  date: IsoDate;
  login: ClockTime | null;
  /** Earlier than the login when the work went past midnight */
  logout: ClockTime | null;
  /** The office they logged in from. Where exactly they stood is never kept */
  branch: Branch | null;
  /** The manager's decision for a day without work */
  mark: 'off' | 'leave' | null;
  /** Who corrected the day by hand */
  changedBy: string | null;
}

/** A value that holds from a day on, so a change does not rewrite the months before. */
interface From<Value> {
  from: IsoDate;
  value: Value;
}

/** What the manager decides for one person. */
export interface StaffTerms {
  userId: string;
  /** Days before this are not counted, so they are not leave */
  start: IsoDate;
  weekOff: readonly From<Weekday>[];
  /** Rupees a month */
  salary: readonly From<number>[];
}

export interface Point {
  lat: number;
  lng: number;
}

export interface AttendanceRules {
  /** From login to logout, with the break */
  hours: number;
  breakHours: number;
  weekOffs: number;
  /** 1 pays an overtime hour like a normal one */
  overtimeRate: number;
  /** Metres from the office where a login still counts */
  radius: number;
  offices: Record<Branch, Point | null>;
  /** Only their own, on My attendance */
  staffSeeSalary: boolean;
}

/** Built in before, but it is the hospital opposite the studio. */
export const OLD_COIMBATORE: Point = { lat: 11.0231, lng: 76.9776 };

export const FIRST_RULES: AttendanceRules = {
  hours: 9,
  breakHours: 1,
  weekOffs: 4,
  overtimeRate: 1,
  radius: 150,
  // Built in, so every browser knows it without anyone typing it on the Settings page
  offices: { Coimbatore: { lat: 11.023047, lng: 76.978371 }, Ramanathapuram: null },
  staffSeeSalary: true,
};

/** Temporary: a second place where login works, for testing away from the studio. Remove it after. */
export const EXTRA_PLACES: Partial<Record<Branch, Point>> = {
  Coimbatore: { lat: 11.056847, lng: 76.959961 },
};

/** Only the MD has no attendance. */
export const hasAttendance = (role: Role) => role !== 'MD';
/** Artists are paid for longer days. */
export const earnsOvertime = (role: Role) => role === 'Artist';

/** The value that holds on a day. The first one also holds for the days before it. */
export function valueOn<Value>(list: readonly From<Value>[], date: IsoDate): Value | null {
  const sorted = [...list].sort((a, b) => a.from.localeCompare(b.from));
  return (sorted.filter(({ from }) => from <= date).at(-1) ?? sorted[0])?.value ?? null;
}

/** Adds a value from a day on, in place of one that starts on the same day. */
export const withValue = <Value>(list: readonly From<Value>[], from: IsoDate, value: Value) =>
  valueOn(list, from) === value ? list : [...list.filter((item) => item.from !== from), { from, value }];

const minutesOf = (time: ClockTime) => {
  const [hour = 0, minute = 0] = time.split(':').map(Number);
  return hour * 60 + minute;
};

export const clockTime = (date: Date): ClockTime =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

/** Minutes from login to logout, also past midnight. Null until both are there. */
export function minutesAt({ login, logout }: Pick<AttendanceDay, 'login' | 'logout'>): number | null {
  if (!login || !logout) return null;
  return (minutesOf(logout) - minutesOf(login) + 1440) % 1440;
}

export const formatMinutes = (minutes: number) => `${Math.floor(minutes / 60)} h ${minutes % 60} min`;

/** A login without a logout can still be closed for this long, for work that goes past midnight. */
const OPEN_MINUTES = 18 * 60;

/** The day a person is working on now: today, or yesterday when they are still at it. */
export function openDay(days: readonly AttendanceDay[], userId: string, now: Date): AttendanceDay | null {
  const today = toIsoDate(now);
  return (
    days.find((day) => {
      if (day.userId !== userId || !day.login || day.logout) return false;
      const passed =
        daysBetween(day.date, today) * 1440 + minutesOf(clockTime(now)) - minutesOf(day.login);
      return passed >= 0 && passed < OPEN_MINUTES;
    }) ?? null
  );
}

export type DayStatus = 'Present' | 'Week off' | 'Leave' | 'Not logged in yet';

export interface DayResult {
  date: IsoDate;
  weekday: Weekday;
  status: DayStatus;
  record: AttendanceDay | null;
  /** Null while the logout is missing */
  minutes: number | null;
  overtime: number;
  /** They came although it was their week off */
  workedWeekOff: boolean;
}

const weekdayOf = (date: IsoDate) =>
  WEEKDAYS[new Date(`${date}T00:00:00`).getDay()] ?? 'Sunday';

/** Every day of a month up to today, first day first. `month` is 2026-12. */
export function monthDays(
  month: string,
  today: IsoDate,
  { userId, role }: { userId: string; role: Role },
  days: readonly AttendanceDay[],
  terms: StaffTerms | undefined,
  rules: AttendanceRules,
): DayResult[] {
  const mine = new Map(days.filter((day) => day.userId === userId).map((day) => [day.date, day]));
  const results: DayResult[] = [];
  let weekOffs = 0;
  for (
    let date = `${month}-01`;
    date.startsWith(month) && date <= today;
    date = toIsoDate(addDays(new Date(`${date}T00:00:00`), 1))
  ) {
    const record = mine.get(date) ?? null;
    const counted = terms !== undefined && date >= terms.start;
    if (!record && !counted) continue;
    const weekday = weekdayOf(date);
    const isOff =
      counted && weekOffs < rules.weekOffs && valueOn(terms.weekOff, date) === weekday;
    const status: DayStatus = record?.login
      ? 'Present'
      : record?.mark === 'leave'
        ? 'Leave'
        : record?.mark === 'off' || isOff
          ? 'Week off'
          : date === today
            ? 'Not logged in yet'
            : 'Leave';
    if (status === 'Week off') weekOffs += 1;
    const minutes = record ? minutesAt(record) : null;
    const workedWeekOff = status === 'Present' && isOff;
    results.push({
      date,
      weekday,
      status,
      record,
      minutes,
      overtime: earnsOvertime(role) && minutes !== null ? overtimeOf(minutes, workedWeekOff, rules) : 0,
      workedWeekOff,
    });
  }
  return results;
}

/** Minutes past the normal day. On a week off all the work is extra, without the break of a long day. */
function overtimeOf(minutes: number, onWeekOff: boolean, { hours, breakHours }: AttendanceRules): number {
  if (!onWeekOff) return Math.max(0, minutes - hours * 60);
  return minutes > (hours * 60) / 2 ? Math.max(0, minutes - breakHours * 60) : minutes;
}

export interface MonthTotals {
  present: number;
  weekOffs: number;
  leave: number;
  overtime: number;
  missingLogout: number;
}

export function totalsOf(results: readonly DayResult[], open: AttendanceDay | null = null): MonthTotals {
  const having = (status: DayStatus) => results.filter((day) => day.status === status).length;
  return {
    present: having('Present'),
    weekOffs: having('Week off'),
    leave: having('Leave'),
    overtime: results.reduce((sum, day) => sum + day.overtime, 0),
    missingLogout: results.filter(
      ({ record }) => record?.login && !record.logout && record.date !== open?.date,
    ).length,
  };
}

export interface Pay {
  salary: number;
  /** Rupees taken off for leave */
  leaveCut: number;
  overtimePay: number;
  /** For the days up to today, or the whole month once it is over */
  payable: number;
}

/** A day is the salary divided by the days in the month. Days worked and week offs are paid, leave is
    not, and overtime is paid by the hour. Null until the salary is set. */
export function payFor(
  month: string,
  totals: MonthTotals,
  terms: StaffTerms | undefined,
  rules: AttendanceRules,
): Pay | null {
  const [year = 0, number = 0] = month.split('-').map(Number);
  const daysInMonth = new Date(year, number, 0).getDate();
  const salary = terms ? valueOn(terms.salary, `${month}-${daysInMonth}`) : null;
  if (salary === null) return null;
  const day = salary / daysInMonth;
  const hour = day / Math.max(1, rules.hours - rules.breakHours);
  const overtimePay = (totals.overtime / 60) * hour * rules.overtimeRate;
  return {
    salary,
    leaveCut: Math.round(day * totals.leave),
    overtimePay: Math.round(overtimePay),
    payable: Math.round(day * (totals.present + totals.weekOffs) + overtimePay),
  };
}
