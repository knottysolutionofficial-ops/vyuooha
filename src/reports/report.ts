import type { BookingStatus, IsoDate, Lead } from '../types/lead';
import { addDays, daysBetween, formatDate, toIsoDate } from '../utils/dates';

/** Both days are included. */
export interface Period {
  from: IsoDate;
  to: IsoDate;
}

const parts = (date: IsoDate) => date.split('-').map(Number) as [number, number, number];
const daysInMonth = (year: number, month: number) => new Date(year, month, 0).getDate();
const iso = (year: number, month: number, day: number): IsoDate =>
  [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-');

/** The same day `by` months away, or that month's last day when it is shorter. */
function shiftMonths(date: IsoDate, by: number, toMonthEnd = false): IsoDate {
  const [year, month, day] = parts(date);
  const index = year * 12 + (month - 1) + by;
  const newYear = Math.floor(index / 12);
  const newMonth = (index % 12) + 1;
  const last = daysInMonth(newYear, newMonth);
  return iso(newYear, newMonth, toMonthEnd ? last : Math.min(day, last));
}

export function thisMonth(today: IsoDate): Period {
  return { from: `${today.slice(0, 8)}01`, to: today };
}

const isDate = (value: string | null): value is string =>
  value !== null && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

/** The period in the page address, or this month while none is chosen. */
export function periodFrom(params: URLSearchParams, today: IsoDate): Period {
  const from = params.get('from');
  const to = params.get('to');
  return isDate(from) && isDate(to) ? { from, to } : thisMonth(today);
}

export function lastMonth(today: IsoDate): Period {
  const from = shiftMonths(`${today.slice(0, 8)}01`, -1);
  return { from, to: shiftMonths(from, 0, true) };
}

export function lastThreeMonths(today: IsoDate): Period {
  return { from: shiftMonths(`${today.slice(0, 8)}01`, -2), to: today };
}

export function monthsIn({ from, to }: Period): number {
  const [fromYear, fromMonth] = parts(from);
  const [toYear, toMonth] = parts(to);
  return (toYear - fromYear) * 12 + (toMonth - fromMonth) + 1;
}

/** 1 to 18 Dec compares with 1 to 18 Nov, and a whole month with the whole month before it.
    A longer period moves back by as many months as it touches, so the two never overlap. */
export function previousPeriod(period: Period): Period {
  const by = -monthsIn(period);
  const [year, month, day] = parts(period.to);
  return {
    from: shiftMonths(period.from, by),
    to: shiftMonths(period.to, by, day === daysInMonth(year, month)),
  };
}

const within = (date: IsoDate | null, { from, to }: Period) =>
  date !== null && date >= from && date <= to;

/** Leads that enquired in the period. */
export function enquiriesIn(leads: readonly Lead[], period: Period): Lead[] {
  return leads.filter((lead) => within(lead.date, period));
}

/** Work completed in the period, whenever the enquiry came. Oldest first. */
export function worksIn(leads: readonly Lead[], period: Period): Lead[] {
  return leads
    .filter(
      (lead) => lead.bookingStatus === 'Completed' && within(lead.bookingCompletedDate, period),
    )
    .sort((a, b) =>
      (a.bookingCompletedDate ?? '').localeCompare(b.bookingCompletedDate ?? ''),
    );
}

/** Leads converted in the period: their advance came, and the booking was not cancelled since. */
export function conversionsIn(leads: readonly Lead[], period: Period): Lead[] {
  return leads.filter((lead) => within(lead.bookingConfirmedDate, period));
}

export const count = (leads: readonly Lead[]) => leads.length;
export const actualAmount = (leads: readonly Lead[]) =>
  leads.reduce((sum, lead) => sum + (lead.actualBudget ?? 0), 0);
/** The final amount told to the customer, or the first budget while that is not entered. */
export const bookingValue = (lead: Lead) => lead.actualBudget ?? lead.budget;
export const quotedAmount = (leads: readonly Lead[]) =>
  leads.reduce((sum, lead) => sum + lead.budget, 0);

export interface Outcomes {
  total: number;
  completed: number;
  /** Not finished yet: Pending or Advance Received, unless the lead is lost */
  pending: number;
  /** Cancelled bookings, and leads lost before they booked */
  cancelled: number;
  /** Counted from the lead status, so every lost lead is under cancelled too */
  lost: number;
}

export function outcomesOf(leads: readonly Lead[]): Outcomes {
  const lost = leads.filter((lead) => lead.leadStatus === 'Lost');
  const having = (...statuses: BookingStatus[]) =>
    leads.filter((lead) => lead.leadStatus !== 'Lost' && statuses.includes(lead.bookingStatus))
      .length;
  return {
    total: leads.length,
    completed: having('Completed'),
    pending: having('Pending', 'Advance Received'),
    cancelled: having('Cancelled') + lost.length,
    lost: lost.length,
  };
}

/** Percentage change, or null when there is nothing to compare with. */
export function changePercent(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

/* OTD delivery, as in the studio's sheet: the work should be done a set number of days after the enquiry */

/** Planned days in the studio's sheet. */
export const PLANNED_DAYS = 3;

export type DeliveryStatus = 'On time' | 'Delayed' | 'Pending';

export interface WorkDelivery {
  lead: Lead;
  due: IsoDate;
  status: DeliveryStatus;
  /** Days after the due date: when it was done, or so far while it is not */
  delay: number;
}

/** Every enquiry of the period with its due date, oldest first. Lost and cancelled ones have no work to do. */
export function workDeliveries(
  leads: readonly Lead[],
  period: Period,
  plannedDays: number,
  today: IsoDate,
): WorkDelivery[] {
  return enquiriesIn(leads, period)
    .filter((lead) => lead.bookingStatus !== 'Cancelled' && lead.leadStatus !== 'Lost')
    .map((lead): WorkDelivery => {
      const due = toIsoDate(addDays(new Date(`${lead.date}T00:00:00`), plannedDays));
      const done = lead.bookingCompletedDate;
      const delay = Math.max(0, daysBetween(due, done ?? today));
      return { lead, due, status: !done ? 'Pending' : delay > 0 ? 'Delayed' : 'On time', delay };
    })
    .sort((a, b) => a.lead.date.localeCompare(b.lead.date) || a.lead.leadId.localeCompare(b.lead.leadId));
}

/** The columns of the completed works chart: one a day, or one a month when the days would not fit. */
export function chartSteps({ from, to }: Period): { short: string; name: string; period: Period }[] {
  if (to < from) return [];
  const days = daysBetween(from, to) + 1;
  if (days <= 31) {
    return Array.from({ length: days }, (_, index) => {
      const day = toIsoDate(addDays(new Date(`${from}T00:00:00`), index));
      const name = formatDate(day);
      return { short: name.replace(/ \d{4}$/, ''), name, period: { from: day, to: day } };
    });
  }
  return Array.from({ length: monthsIn({ from, to }) }, (_, index) => {
    const first = shiftMonths(`${from.slice(0, 8)}01`, index);
    const last = shiftMonths(first, 0, true);
    const name = formatDate(first).replace(/^\d+ /, '');
    return {
      short: name,
      name,
      period: { from: first < from ? from : first, to: last > to ? to : last },
    };
  });
}

/** The place of each one, highest first. Equal figures share a place: 1, 1, 3. */
export const rankOf = (value: number, all: readonly number[]) =>
  1 + all.filter((other) => other > value).length;

/* Converting: days from the enquiry to the advance payment */

export function deliveryDays(lead: Lead): number | null {
  return lead.bookingConfirmedDate ? daysBetween(lead.date, lead.bookingConfirmedDate) : null;
}

export const SPEEDS = [
  { label: 'Same day', max: 0 },
  { label: '1 to 3 days', max: 3 },
  { label: '4 to 7 days', max: 7 },
  { label: '8 to 14 days', max: 14 },
  { label: 'Over 14 days', max: Infinity },
] as const;

export function speedOf(lead: Lead): string {
  const days = deliveryDays(lead) ?? Infinity;
  return SPEEDS.find(({ max }) => days <= max)?.label ?? 'Over 14 days';
}

/** Not booked or lost, and already waiting longer than planned. */
export const isOpenLate = (lead: Lead, plannedDays: number, today: IsoDate) =>
  lead.bookingConfirmedDate === null &&
  lead.bookingStatus !== 'Cancelled' &&
  lead.leadStatus !== 'Lost' &&
  daysBetween(lead.date, today) > plannedDays;

export interface Delivery {
  executive: string;
  converted: number;
  average: number | null;
  fastest: number | null;
  slowest: number | null;
  /** Share booked within the target, 0 to 100 */
  onTimePercent: number | null;
  /** Rupees, from bookingValue */
  value: number;
  /** Leads not booked or lost, already waiting longer than the target */
  openLate: number;
}

const average = (values: readonly number[]) =>
  values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;

/** One row per executive: best on-time share first, then the most leads converted. */
export function deliveryByExecutive(
  executives: readonly string[],
  conversions: readonly Lead[],
  allLeads: readonly Lead[],
  target: number,
  today: IsoDate,
): Delivery[] {
  return executives
    .map((executive) => {
      const mine = conversions.filter((lead) => lead.executive === executive);
      const days = mine.flatMap((lead) => deliveryDays(lead) ?? []);
      return {
        executive,
        converted: mine.length,
        average: average(days),
        fastest: days.length ? Math.min(...days) : null,
        slowest: days.length ? Math.max(...days) : null,
        onTimePercent: days.length
          ? (days.filter((day) => day <= target).length / days.length) * 100
          : null,
        value: mine.reduce((sum, lead) => sum + bookingValue(lead), 0),
        openLate: allLeads.filter(
          (lead) => lead.executive === executive && isOpenLate(lead, target, today),
        ).length,
      };
    })
    .sort(
      (a, b) => (b.onTimePercent ?? -1) - (a.onTimePercent ?? -1) || b.converted - a.converted,
    );
}
