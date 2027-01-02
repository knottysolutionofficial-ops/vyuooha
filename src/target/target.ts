import { receivedBetween } from '../billing/bill';
import type { Branch, IsoDate, Lead } from '../types/lead';

export interface TargetSettings {
  /** Rupees for the whole year */
  annual: number;
  /** The month the target year starts in: 12 for December, 4 for April */
  startMonth: number;
  /** 2027-01: the first month that counts, when the CRM was not used from the start of that year. Months
      before it are left out, not counted as missed. Missing on targets saved before it was asked. */
  countFrom?: string;
}

/** Each branch has its own target. A branch is missing until someone sets one. */
export type BranchTargets = Partial<Record<Branch, TargetSettings>>;

/** The studio starts counting fresh in December 2026, so nothing from before is carried in. */
export const FIRST_START_MONTH = 12;

/** The calendar year in which the current target year started. */
export function targetYear(startMonth: number, today: IsoDate): number {
  const [year = 0, month = 0] = today.split('-').map(Number);
  return month >= startMonth ? year : year - 1;
}

/** How many months of the target year are over before this one. */
export const monthsBefore = (startMonth: number, today: IsoDate) => (Number(today.slice(5, 7)) - startMonth + 12) % 12;

export interface TargetProgress {
  /** The first day that counts in this target year */
  countStart: IsoDate;
  /** 12, or fewer in a year that is counted from a later month */
  monthsCounted: number;
  /** A twelfth of the annual target for each counted month */
  yearTarget: number;
  yearDone: number;
  yearLeft: number;
  /** One twelfth of the year, before anything is carried over */
  monthShare: number;
  /** Missed in earlier months and added to this one. Negative when they went over. */
  carried: number;
  monthTarget: number;
  monthDone: number;
  monthLeft: number;
}

/** Each month gets a twelfth of the year plus whatever earlier counted months missed, so the last
    month's target is exactly what is left of the year. */
export function targetProgress(
  leads: readonly Lead[],
  { annual, startMonth, countFrom = '' }: TargetSettings,
  today: IsoDate,
): TargetProgress {
  const year = targetYear(startMonth, today);
  const yearStart = `${year}-${String(startMonth).padStart(2, '0')}`;
  const thisMonth = today.slice(0, 7);
  // Only in the year it was set for: the next year counts from its own start
  const first = countFrom > yearStart && countFrom <= thisMonth ? countFrom : yearStart;
  const skipped = monthsBefore(startMonth, `${first}-01`);
  const before = monthsBefore(startMonth, today) - skipped;
  const countStart = `${first}-01`;
  const yearTarget = Math.round((annual * (12 - skipped)) / 12);

  const monthDone = receivedBetween(leads, `${thisMonth}-01`, today);
  const yearDone = receivedBetween(leads, countStart, today);
  const doneBefore = yearDone - monthDone;
  const monthTarget = Math.max(0, Math.round((annual * (before + 1)) / 12 - doneBefore));
  return {
    countStart,
    monthsCounted: 12 - skipped,
    yearTarget,
    yearDone,
    yearLeft: Math.max(0, yearTarget - yearDone),
    monthShare: Math.round(annual / 12),
    carried: Math.round((annual * before) / 12 - doneBefore),
    monthTarget,
    monthDone,
    monthLeft: Math.max(0, monthTarget - monthDone),
  };
}
