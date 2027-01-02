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

/** Two people share the weekends like this, so one of them is always there. */
const WEEKEND_PATTERNS = {
  'First and last Saturday, Sundays between': { ends: 'Saturday', between: 'Sunday' },
  'First and last Sunday, Saturdays between': { ends: 'Sunday', between: 'Saturday' },
} as const satisfies Record<string, { ends: Weekday; between: Weekday }>;
type WeekendPattern = keyof typeof WEEKEND_PATTERNS;
/** The same day every week, or a weekend pattern. */
export type WeekOffPlan = Weekday | WeekendPattern;
export const WEEK_OFF_PLANS = [
  ...WEEKDAYS,
  ...(Object.keys(WEEKEND_PATTERNS) as WeekendPattern[]),
] as const satisfies readonly WeekOffPlan[];

export interface Shift {
  start: ClockTime;
  /** Earlier than the start when it ends after midnight */
  end: ClockTime;
}

/** What was recorded for one person on one day. A day nobody touched has no record. */
export interface AttendanceDay {
  userId: string;
  date: IsoDate;
  login: ClockTime | null;
  /** Earlier than the login when the work went past midnight */
  logout: ClockTime | null;
  /** When they went for lunch and came back. Left out on a day without lunch times */
  lunchOut?: ClockTime | null;
  lunchIn?: ClockTime | null;
  /** The office they logged in from. Where exactly they stood is never kept */
  branch: Branch | null;
  /** The manager's decision for a day without work */
  mark: 'off' | 'leave' | null;
  /** The manager's decision for a day with work. Left out, the hours decide */
  half?: boolean;
  /** For a week off on another day: the usual week off it replaces. Null for one extra */
  insteadOf?: IsoDate | null;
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
  weekOff: readonly From<WeekOffPlan>[];
  /** Rupees a month */
  salary: readonly From<number>[];
  /** Left out until someone sets it. FIRST_TERMS or the hours in the rules count then */
  shift?: readonly From<Shift>[];
  /** For the payslip, when the login has another name */
  fullName?: string;
}

export const REQUEST_KINDS = ['Leave', 'Half day', 'Change week off'] as const;
export const HALVES = ['First half', 'Second half'] as const;

/** What someone asks for, and what the manager or MD decided. */
export interface LeaveRequest {
  id: string;
  userId: string;
  kind: (typeof REQUEST_KINDS)[number];
  from: IsoDate;
  /** The same as `from` unless it is leave for several days */
  to: IsoDate;
  /** The half they are away, for a half day */
  part?: (typeof HALVES)[number];
  /** The usual week off they work on instead */
  insteadOf?: IsoDate;
  reason: string;
  askedOn: IsoDate;
  status: 'Waiting' | 'Approved' | 'Not approved';
  decidedBy: string | null;
}

/** Everything the month of a person is worked out from. */
export interface AttendanceBook {
  days: readonly AttendanceDay[];
  terms: readonly StaffTerms[];
  requests: readonly LeaveRequest[];
  rules: AttendanceRules;
}

export interface Person {
  userId: string;
  role: Role;
  username?: string;
}

export interface Point {
  lat: number;
  lng: number;
}

export interface AttendanceRules {
  /** From login to logout, with the break, for someone without a shift */
  hours: number;
  weekOffs: number;
  /** A shorter day than this counts as half */
  halfDayHours: number;
  /** Minutes after the start of the shift that are not late yet */
  graceMinutes: number;
  /** Hours of salary taken off for a day they came late */
  lateCutHours: number;
  /** A week off with leave on both sides counts as leave too */
  sandwich: boolean;
  /** 1 pays an overtime hour like a normal one */
  overtimeRate: number;
  /** Extra minutes in a day that are needed before any of them count as overtime */
  overtimeFrom: number;
  /** Metres from the office where a login still counts */
  radius: number;
  offices: Record<Branch, Point | null>;
  /** Only their own, on My attendance */
  staffSeeSalary: boolean;
}

/** Built in before, but it is the hospital opposite the studio. */
export const OLD_COIMBATORE: Point = { lat: 11.0231, lng: 76.9776 };

/** Minutes of lunch in a working day, the same for everyone. Counted when nobody marked the lunch. */
export const LUNCH = 60;

export const FIRST_RULES: AttendanceRules = {
  hours: 9,
  weekOffs: 4,
  halfDayHours: 6,
  graceMinutes: 10,
  lateCutHours: 1,
  sandwich: true,
  overtimeRate: 1,
  overtimeFrom: 30,
  radius: 150,
  // Built in, so every browser knows it without anyone typing it on the Settings page
  offices: { Coimbatore: { lat: 11.023047, lng: 76.978371 }, Ramanathapuram: null },
  staffSeeSalary: true,
};

/** Temporary: a second place where login works, for testing away from the studio. Remove it after. */
export const EXTRA_PLACES: Partial<Record<Branch, Point>> = {
  Coimbatore: { lat: 11.056847, lng: 76.959961 },
};

/** What the studio told us about its first logins, by username. The Settings page can change it. */
export const FIRST_TERMS: Readonly<Record<string, { shift: Shift; weekOff?: WeekOffPlan }>> = {
  vetri: { shift: { start: '11:00', end: '21:00' } },
  pranav: { shift: { start: '11:00', end: '21:00' } },
  admin1: {
    shift: { start: '09:45', end: '18:45' },
    weekOff: 'First and last Saturday, Sundays between',
  },
  admin3: {
    shift: { start: '11:00', end: '20:30' },
    weekOff: 'First and last Sunday, Saturdays between',
  },
};

/** Only the MD has no attendance. */
export const hasAttendance = (role: Role) => role !== 'MD';
/** Artists and admins are paid for longer days. Managers are not. */
export const earnsOvertime = (role: Role) => role !== 'MD' && role !== 'Manager';

/** The value that holds on a day. The first one also holds for the days before it. */
export function valueOn<Value>(list: readonly From<Value>[], date: IsoDate): Value | null {
  const sorted = [...list].sort((a, b) => a.from.localeCompare(b.from));
  return (sorted.filter(({ from }) => from <= date).at(-1) ?? sorted[0])?.value ?? null;
}

/** Adds a value from a day on, in place of one that starts on the same day. */
export const withValue = <Value>(list: readonly From<Value>[], from: IsoDate, value: Value) =>
  JSON.stringify(valueOn(list, from)) === JSON.stringify(value)
    ? list
    : [...list.filter((item) => item.from !== from), { from, value }];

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

/** Minutes of lunch. Null until they are back, or without lunch times. */
export const lunchMinutes = ({ lunchOut, lunchIn }: Pick<AttendanceDay, 'lunchOut' | 'lunchIn'>) =>
  minutesAt({ login: lunchOut ?? null, logout: lunchIn ?? null });

/** True when lunch lies between login and logout, also for work past midnight. */
export function lunchFits({ login, logout, lunchOut, lunchIn }: Pick<AttendanceDay, 'login' | 'logout' | 'lunchOut' | 'lunchIn'>) {
  const after = (time: ClockTime | null | undefined) => minutesAt({ login, logout: time ?? null });
  const times = [after(lunchOut), after(lunchIn), after(logout)].filter((time) => time !== null);
  return times.every((time, index) => index === 0 || time >= (times[index - 1] ?? 0));
}

/** The working time of a person on a day. Null when nobody set one. */
export const shiftOn = (person: Person, terms: StaffTerms | undefined, date: IsoDate): Shift | null =>
  valueOn(terms?.shift ?? [], date) ?? FIRST_TERMS[person.username ?? '']?.shift ?? null;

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

const dayAfter = (date: IsoDate, days: number) =>
  toIsoDate(addDays(new Date(`${date}T00:00:00`), days));

const weekdayOf = (date: IsoDate) =>
  WEEKDAYS[new Date(`${date}T00:00:00`).getDay()] ?? 'Sunday';

const daysInMonth = (month: string) => {
  const [year = 0, number = 0] = month.split('-').map(Number);
  return new Date(year, number, 0).getDate();
};

const datesOf = (month: string): IsoDate[] =>
  Array.from({ length: daysInMonth(month) }, (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`);

/** The week offs a plan gives in a month, never more than the rules allow. In a weekend pattern the
    first and last stay, and there is one a weekend: no Sunday right after a Saturday off. */
export function plannedWeekOffs(month: string, plan: WeekOffPlan, most: number): IsoDate[] {
  const on = (weekday: Weekday) => datesOf(month).filter((date) => weekdayOf(date) === weekday);
  if (!(plan in WEEKEND_PATTERNS)) return on(plan as Weekday).slice(0, most);
  const { ends, between } = WEEKEND_PATTERNS[plan as WeekendPattern];
  const all = on(ends);
  const first = all[0] ?? '';
  const last = all.at(-1) ?? '';
  const middle = on(between).filter((date) => daysBetween(first, date) > 1 && daysBetween(date, last) > 1);
  return [first, ...middle.slice(0, Math.max(0, most - 2)), last].slice(0, most);
}

/** The week offs of a person in a month, with the ones moved to another day. Sorted. */
export function weekOffsOf(month: string, userId: string, { days, terms, requests, rules }: AttendanceBook): IsoDate[] {
  const mine = terms.find((item) => item.userId === userId);
  const plans = [...new Set(mine?.weekOff.map(({ value }) => value))];
  const usual = plans.flatMap((plan) =>
    plannedWeekOffs(month, plan, rules.weekOffs).filter(
      (date) => mine && date >= mine.start && valueOn(mine.weekOff, date) === plan,
    ),
  );
  const marked = days.filter((day) => day.userId === userId && day.mark && day.date.startsWith(month));
  const moved = [
    ...marked
      .filter(({ mark }) => mark === 'off')
      .map(({ date, insteadOf }) => ({ date, insteadOf: insteadOf ?? null })),
    ...requests
      .filter(
        (item) =>
          item.userId === userId &&
          item.kind === 'Change week off' &&
          item.status === 'Approved' &&
          item.from.startsWith(month) &&
          // What the manager marks on the day itself counts more
          !marked.some(({ date }) => date === item.from),
      )
      .map(({ from, insteadOf }) => ({ date: from, insteadOf: insteadOf ?? null })),
  ];
  const replaced = new Set(moved.map(({ insteadOf }) => insteadOf));
  return [...new Set([...usual.filter((date) => !replaced.has(date)), ...moved.map(({ date }) => date)])].sort();
}

/** Leave is approved or entered by the manager. Absent is a day without work that nobody approved.
    Neither is paid. */
export type DayStatus = 'Present' | 'Half day' | 'Week off' | 'Leave' | 'Absent' | 'Not logged in yet';

export interface DayResult {
  date: IsoDate;
  weekday: Weekday;
  status: DayStatus;
  record: AttendanceDay | null;
  /** Null while the logout is missing */
  minutes: number | null;
  overtime: number;
  /** The same overtime as a part of that day's working time, which pays it */
  overtimeDays: number;
  /** Minutes after the start of the shift, once past the grace time */
  late: number;
  /** Minutes missing from the working time of the day. The grace time is not missing */
  short: number;
  /** The part of a day's salary they earned by the hours, from 0 to 1. Without a logout it goes by the status */
  earned: number;
  /** What coming late takes off on top of the missing minutes, as a part of the day */
  lateCutDays: number;
  /** Minutes from login to logout without lunch. Null while the logout is missing */
  worked: number | null;
  isWeekOff: boolean;
  /** They came although it was their week off */
  workedWeekOff: boolean;
  /** A week off that counts as leave, because there is leave on both sides */
  sandwich: boolean;
}

const unpaid = (day: DayResult | undefined) => day?.status === 'Leave' || day?.status === 'Absent';

/** Every day from one date to another that counts for a person. Days after today are only as planned. */
function daysFrom(from: IsoDate, to: IsoDate, today: IsoDate, person: Person, book: AttendanceBook): DayResult[] {
  const { rules } = book;
  const { userId, role } = person;
  const terms = book.terms.find((item) => item.userId === userId);
  const mine = new Map(book.days.filter((day) => day.userId === userId).map((day) => [day.date, day]));
  const approved = book.requests.filter((item) => item.userId === userId && item.status === 'Approved');
  const offs = new Map<string, IsoDate[]>();
  const isOff = (date: IsoDate) => {
    const month = date.slice(0, 7);
    if (!offs.has(month)) offs.set(month, weekOffsOf(month, userId, book));
    return offs.get(month)?.includes(date) ?? false;
  };

  const results: DayResult[] = [];
  for (let date = from; date <= to; date = dayAfter(date, 1)) {
    const record = mine.get(date) ?? null;
    if (!record && !(terms && date >= terms.start)) continue;
    const asked = approved.find((item) => item.kind !== 'Change week off' && item.from <= date && date <= item.to);
    const isWeekOff = record?.mark !== 'leave' && isOff(date);
    const minutes = record ? minutesAt(record) : null;
    const shift = shiftOn(person, terms, date);
    const length = shift ? minutesAt({ login: shift.start, logout: shift.end }) || 1440 : rules.hours * 60;
    const halfDay = rules.halfDayHours * 60;
    const marked = record && lunchMinutes(record);
    // Nobody is taken to have had lunch on a half day, unless they marked it
    const lunch = marked ?? Math.min(LUNCH, Math.max(0, (minutes ?? 0) - halfDay));
    const worked = minutes === null ? null : Math.max(0, minutes - lunch);
    const half =
      record?.half ??
      (minutes === null ? asked?.kind === 'Half day' : minutes - Math.max(0, lunch - LUNCH) < halfDay);
    const status: DayStatus = record?.login
      ? half
        ? 'Half day'
        : 'Present'
      : record?.mark === 'leave'
        ? 'Leave'
        : isWeekOff
          ? 'Week off'
          : asked?.kind === 'Leave'
            ? 'Leave'
            : date >= today
              ? 'Not logged in yet'
              : 'Absent';
    const working = Math.max(60, length - LUNCH);
    const extra = earnsOvertime(role) && worked !== null ? Math.max(0, worked - working) : 0;
    const overtime = extra >= rules.overtimeFrom ? extra : 0;
    const behind =
      record?.login && shift && !isWeekOff && asked?.part !== 'First half'
        ? minutesOf(record.login) - minutesOf(shift.start)
        : 0;
    const late = behind > rules.graceMinutes ? behind : 0;
    const forgiven = late ? 0 : Math.max(0, behind);
    const short = !record?.login
      ? 0
      : worked === null
        ? half
          ? Math.round(working / 2)
          : 0
        : Math.max(0, working - worked - forgiven);
    const lateCut = late ? Math.min(working, rules.lateCutHours * 60) : 0;
    results.push({
      date,
      weekday: weekdayOf(date),
      status,
      record,
      minutes,
      overtime,
      overtimeDays: overtime / working,
      late,
      short,
      earned: record?.login ? 1 - short / working : 0,
      // The hour includes the minutes they missed, so nothing is cut twice
      lateCutDays: Math.max(0, lateCut - short) / working,
      worked,
      isWeekOff,
      workedWeekOff: isWeekOff && Boolean(record?.login),
      sandwich: false,
    });
  }
  return rules.sandwich ? withSandwich(results) : results;
}

/** Turns week offs with leave right before and after them into leave. A week off the manager marked on
    the day itself stays one. */
function withSandwich(results: readonly DayResult[]): DayResult[] {
  const next = [...results];
  const follows = (index: number) => {
    const [a, b] = [results[index - 1], results[index]];
    return a !== undefined && b !== undefined && daysBetween(a.date, b.date) === 1;
  };
  for (let start = 0; start < results.length; start += 1) {
    if (results[start]?.status !== 'Week off') continue;
    let end = start;
    while (results[end + 1]?.status === 'Week off' && follows(end + 1)) end += 1;
    const run = results.slice(start, end + 1);
    const closed =
      follows(start) && follows(end + 1) && unpaid(results[start - 1]) && unpaid(results[end + 1]);
    if (closed && run.every(({ record }) => record?.mark !== 'off')) {
      run.forEach((day, index) => {
        next[start + index] = { ...day, status: 'Leave', isWeekOff: false, sandwich: true };
      });
    }
    start = end;
  }
  return next;
}

/** Every day of a month up to today, first day first. `month` is 2026-12. */
export function monthDays(month: string, today: IsoDate, person: Person, book: AttendanceBook): DayResult[] {
  const last = `${month}-${daysInMonth(month)}`;
  // A week at each end, because a sandwich can reach into the next month
  return daysFrom(dayAfter(`${month}-01`, -7), dayAfter(last, 7), today, person, book).filter(
    ({ date }) => date.startsWith(month) && date <= today,
  );
}

/** What a request takes, as if it were approved: the days of leave in it, and the week offs that
    become leave because of it. */
export function costOf(request: LeaveRequest, today: IsoDate, person: Person, book: AttendanceBook) {
  const others = book.requests.filter(({ id }) => id !== request.id);
  const around = (requests: readonly LeaveRequest[]) =>
    daysFrom(dayAfter(request.from, -8), dayAfter(request.to, 8), today, person, { ...book, requests });
  const before = new Set(around(others).flatMap((day) => (day.sandwich ? [day.date] : [])));
  const after = around([...others, { ...request, status: 'Approved' }]);
  return {
    days:
      request.kind === 'Half day'
        ? 0.5
        : request.kind === 'Leave'
          ? after.filter(
              (day) => day.date >= request.from && day.date <= request.to && day.status === 'Leave' && !day.sandwich,
            ).length
          : 0,
    sandwich: after.flatMap((day) => (day.sandwich && !before.has(day.date) ? [day.date] : [])),
  };
}

export interface MonthTotals {
  /** Whole days with login and logout, also on a week off */
  present: number;
  /** Not on a week off, which is paid anyway */
  half: number;
  /** All days off without pay: the leave, the absent days and the sandwiches */
  leave: number;
  /** How many of them nobody approved */
  absent: number;
  sandwich: number;
  /** Also the ones they worked on */
  weekOffs: number;
  weekOffWorked: number;
  weekOffHalf: number;
  missingLogout: number;
  lateDays: number;
  lateCutDays: number;
  /** Went for lunch, but never marked that they came back */
  missingLunch: number;
  worked: number;
  short: number;
  /** Days of salary lost by the missing hours, not on a week off */
  shortDays: number;
  /** Days of salary earned on week offs, by the hours */
  weekOffDays: number;
  overtime: number;
  overtimeDays: number;
  /** Days so far that were to be worked */
  workDays: number;
  /** The month is over and every day of it counted */
  whole: boolean;
}

export function totalsOf(results: readonly DayResult[], open: AttendanceDay | null = null): MonthTotals {
  const count = (test: (day: DayResult) => boolean) => results.filter(test).length;
  const sum = (pick: (day: DayResult) => number) => results.reduce((total, day) => total + pick(day), 0);
  const missing = ({ record }: DayResult) =>
    Boolean(record?.login && !record.logout && record.date !== open?.date);
  const first = results[0];
  // The day they are working on now counts for the salary after the logout
  const isOpen = ({ record }: DayResult) => Boolean(record && open && record.date === open.date);
  const done = (day: DayResult) => (isOpen(day) ? 0 : 1);
  return {
    present: count((day) => day.status === 'Present' && !missing(day)),
    half: count((day) => day.status === 'Half day' && !day.workedWeekOff),
    leave: count(unpaid),
    absent: count(({ status }) => status === 'Absent'),
    sandwich: count(({ sandwich }) => sandwich),
    weekOffs: count(({ isWeekOff }) => isWeekOff),
    weekOffWorked: count((day) => day.workedWeekOff && day.status === 'Present'),
    weekOffHalf: count((day) => day.workedWeekOff && day.status === 'Half day'),
    missingLogout: count(missing),
    lateDays: count(({ late }) => late > 0),
    lateCutDays: sum((day) => done(day) * day.lateCutDays),
    missingLunch: count(({ record }) => Boolean(record?.lunchOut && !record.lunchIn && record.date !== open?.date)),
    worked: sum(({ worked }) => worked ?? 0),
    short: sum((day) => (day.isWeekOff ? 0 : done(day) * day.short)),
    shortDays: sum((day) => (day.isWeekOff || !day.record?.login ? 0 : done(day) * (1 - day.earned))),
    weekOffDays: sum((day) => (day.isWeekOff ? done(day) * day.earned : 0)),
    overtime: sum(({ overtime }) => overtime),
    overtimeDays: sum(({ overtimeDays }) => overtimeDays),
    workDays: count((day) => !day.isWeekOff && !day.sandwich && !isOpen(day) && day.status !== 'Not logged in yet'),
    whole:
      first !== undefined &&
      results.length === daysInMonth(first.date.slice(0, 7)) &&
      results.every((day) => day.status !== 'Not logged in yet' && !isOpen(day)),
  };
}

/** Whole rupees, so the lines of a payslip add up. */
export interface Pay {
  salary: number;
  /** One working day */
  day: number;
  /** For the days of the month that are still to come, or before they started */
  notCounted: number;
  leaveCut: number;
  /** For the hours missing on the days they came */
  shortCut: number;
  /** The rest of the hour that coming late costs */
  lateCut: number;
  weekOffPay: number;
  overtimePay: number;
  /** For the days up to today, or the whole month once it is over */
  payable: number;
}

/** As in the studio's payroll sheet: a day is the salary divided by the days of the month without the
    week offs. Leave takes a day off. The days they came are paid by the hours worked, and so is work on a week off,
    on top. Coming late takes off at least an hour. Overtime is paid by the hour. Null until the salary is set. */
export function payFor(
  month: string,
  totals: MonthTotals,
  terms: StaffTerms | undefined,
  rules: AttendanceRules,
): Pay | null {
  const length = daysInMonth(month);
  const salary = terms ? valueOn(terms.salary, `${month}-${length}`) : null;
  if (salary === null) return null;
  const day = salary / (length - rules.weekOffs);
  const notCounted = totals.whole ? 0 : Math.max(0, Math.round(salary - day * totals.workDays));
  const leaveCut = Math.round(day * totals.leave);
  const shortCut = Math.round(day * totals.shortDays);
  const lateCut = Math.round(day * totals.lateCutDays);
  const weekOffPay = Math.round(day * totals.weekOffDays);
  const overtimePay = Math.round(day * totals.overtimeDays * rules.overtimeRate);
  return {
    salary,
    day: Math.round(day),
    notCounted,
    leaveCut,
    shortCut,
    lateCut,
    weekOffPay,
    overtimePay,
    payable: Math.max(0, salary - notCounted - leaveCut - shortCut - lateCut + weekOffPay + overtimePay),
  };
}

/** A month as it was when the manager gave it to the person. Later corrections do not change it. */
export interface Payslip {
  userId: string;
  month: string;
  name: string;
  role: Role;
  branch: Branch | null;
  totals: MonthTotals;
  pay: Pay;
  givenBy: string;
  givenOn: IsoDate;
}

/** True when the month was corrected after the payslip was given. */
export const isOutdated = (slip: Payslip, totals: MonthTotals, pay: Pay | null) =>
  JSON.stringify([slip.totals, slip.pay]) !== JSON.stringify([totals, pay]);

/** The figures of a month in the order of the studio's salary slip. Used on screen and in the PDF. */
export function payslipLines({ totals, pay, role }: Pick<Payslip, 'totals' | 'pay' | 'role'>) {
  const some = (label: string, value: number, show = true) => (show ? [{ label, value }] : []);
  return {
    days: [
      { label: 'Present days', value: totals.present },
      { label: 'Half days', value: totals.half },
      { label: 'Leave days', value: totals.leave },
      ...some('Of these, sandwich leave', totals.sandwich, totals.sandwich > 0),
      { label: 'Week offs', value: totals.weekOffs },
      { label: 'Week offs worked, full day', value: totals.weekOffWorked },
      { label: 'Week offs worked, half day', value: totals.weekOffHalf },
      { label: 'Logout missing', value: totals.missingLogout },
      { label: 'Days late', value: totals.lateDays },
      { label: 'Hours worked', value: formatMinutes(totals.worked) },
      { label: 'Hours short', value: formatMinutes(totals.short) },
    ],
    money: [
      { label: 'Salary a month', value: pay.salary },
      ...some('Days not counted', 0 - pay.notCounted, pay.notCounted > 0),
      { label: 'Cut for leave', value: 0 - pay.leaveCut },
      { label: 'Cut for hours short', value: 0 - pay.shortCut },
      { label: 'Cut for coming late', value: 0 - pay.lateCut },
      { label: 'Extra for week offs worked', value: pay.weekOffPay },
      ...some('Overtime pay', pay.overtimePay, earnsOvertime(role)),
    ],
  };
}
