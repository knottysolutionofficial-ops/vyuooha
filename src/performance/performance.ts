import { worksOf } from '../billing/added';
import { artistOf, followUpView } from '../leads/workflow';
import { bookingValue, conversionsIn, enquiriesIn, type Period } from '../reports/report';
import type { IsoDate, Lead } from '../types/lead';

export interface MonthOption {
  /** 2026-12 */
  key: string;
  /** Dec */
  short: string;
  /** December 2026 */
  name: string;
  period: Period;
}

/** This month up to today and the whole months before it, oldest first. */
export function recentMonths(today: IsoDate, howMany = 6): MonthOption[] {
  const [year = 0, month = 0] = today.split('-').map(Number);
  return Array.from({ length: howMany }, (_, index) => {
    const back = howMany - 1 - index;
    const first = new Date(year, month - 1 - back, 1);
    const key = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}`;
    const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    return {
      key,
      short: first.toLocaleDateString('en-IN', { month: 'short' }),
      name: first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
      period: { from: `${key}-01`, to: back === 0 ? today : `${key}-${lastDay}` },
    };
  });
}

export interface AdminWork {
  /** Enquiries that came to them in the period */
  leads: number;
  /** Customers who paid an advance in the period */
  booked: number;
  /** Rupees, the full value of those bookings */
  value: number;
}

export function adminWork(leads: readonly Lead[], name: string, period: Period): AdminWork {
  const mine = leads.filter((lead) => lead.executive === name);
  const booked = conversionsIn(mine, period);
  return {
    leads: enquiriesIn(mine, period).length,
    booked: booked.length,
    value: booked.reduce((sum, lead) => sum + bookingValue(lead), 0),
  };
}

/** Calls whose day has passed, as they stand now. */
export const lateCalls = (leads: readonly Lead[], name: string, today: IsoDate) =>
  leads.filter((lead) => lead.executive === name && followUpView(lead, today) === 'overdue').length;

const inPeriod = (date: IsoDate | null, { from, to }: Period) =>
  date !== null && date >= from && date <= to;

/** An artist's finished work, paid in full or not. A removal counts once, after its last set. */
export function finishedBy(leads: readonly Lead[], name: string, period: Period): Lead[] {
  return leads
    .filter((lead) => artistOf(lead) === name && inPeriod(lead.bookingCompletedDate, period))
    .sort((a, b) => (b.bookingCompletedDate ?? '').localeCompare(a.bookingCompletedDate ?? ''));
}

/** What customers gave, 1 to 5 with one decimal, or null when nobody has rated. */
export function customerRating(leads: readonly Lead[]): number | null {
  const stars = leads.flatMap((lead) => lead.starRating ?? []);
  if (stars.length === 0) return null;
  return Math.round((stars.reduce((sum, star) => sum + star, 0) / stars.length) * 10) / 10;
}

export interface ArtistWork {
  works: number;
  /** Rupees. Only for the MD and manager: artists do not see money. */
  amount: number;
  sets: number;
  rating: number | null;
}

export function artistWork(leads: readonly Lead[], name: string, period: Period): ArtistWork {
  const works = finishedBy(leads, name, period);
  return {
    works: worksOf(works).length,
    amount: works.reduce((sum, lead) => sum + bookingValue(lead), 0),
    sets: leads
      .flatMap((lead) => (lead.service === 'Removal' ? lead.sittings : []))
      .filter((sitting) => sitting.artist === name && inPeriod(sitting.date, period)).length,
    rating: customerRating(works),
  };
}
